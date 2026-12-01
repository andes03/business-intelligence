"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/* "Freshly updated" animations.
   A card waits empty — numbers at 0, bars and charts not yet drawn — until it scrolls
   into view (after a reload, a menu jump or ordinary scrolling); then its numbers count
   up and its bars and charts animate in. Leaving and coming back plays it again.
   While a guided tour or a "?" explanation scrolls the page, cards simply show their
   values without animating, because that scrolling is not the reader's. */

const reducedMotion = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const tourRunning = () => document.body.classList.contains("driver-active");

/* ------------------------------------------------------------------ visibility */

type Watch = { visible: boolean; onReveal: (quiet: boolean) => void };
const watched = new Map<Element, Watch>();
let observer: IntersectionObserver | null = null;

/* Cards that enter together start one after another (top to bottom, 70 ms apart), so
   their animations never compete for the same frames — the cause of stutter when a
   whole row scrolls in at once. */
const queue: (() => void)[] = [];
let pumping = 0;
function pump() {
  const next = queue.shift();
  if (!next) {
    pumping = 0;
    return;
  }
  next();
  pumping = window.setTimeout(pump, 70);
}

function observe(el: Element, onReveal: (quiet: boolean) => void) {
  observer ??= new IntersectionObserver((entries) => {
    const fresh = entries
      .filter((entry) => {
        const watch = watched.get(entry.target);
        if (!watch) return false;
        const enters = entry.isIntersecting && !watch.visible;
        watch.visible = entry.isIntersecting;
        return enters;
      })
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
    for (const entry of fresh) {
      const watch = watched.get(entry.target)!;
      // When a tour does the scrolling: just show the values, right away.
      if (tourRunning() || reducedMotion()) watch.onReveal(true);
      else queue.push(() => watched.get(entry.target)?.onReveal(false));
    }
    if (queue.length && !pumping) pump();
  }, { threshold: 0.25 });
  watched.set(el, { visible: false, onReveal });
  observer.observe(el);
  return () => {
    watched.delete(el);
    observer?.unobserve(el);
  };
}

/* ------------------------------------------------------------------ numbers */

// English number formatting: "," groups thousands, "." starts decimals.
const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
// Dates, month names and codes (ORD-0012, Q1) are labels, not quantities.
const NOT_A_QUANTITY = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|'\d{2}\b|\b(19|20)\d{2}\b|[a-z]-?\d|\d-\d/i;
const COUNTED = ".kpi-value, .hero-figure, .hero-stats b, .hero-meta span, .gauge-text strong, .donut-center strong, .stat-row b, .attention-item strong, .branch-top b, .segment-total strong, .rank-list b, .donut-legend b, td";
const DURATION = 900;

/** The real text of every number node we have zeroed or are counting. */
const ORIGINAL = new WeakMap<Text, string>();
/** What we last wrote; if React writes something else, the node is no longer ours. */
const WRITTEN = new WeakMap<Text, string>();

type Part = string | { token: string; value: number };

function formatLike(token: string, value: number) {
  const decimals = token.split(".")[1]?.length ?? 0;
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: token.includes(",") });
}

function numberNodes(root: Element) {
  const out: { node: Text; original: string; parts: Part[] }[] = [];
  for (const holder of root.querySelectorAll(COUNTED)) {
    const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const current = node.nodeValue ?? "";
      // Ours only while it still holds what we wrote; otherwise React has new text.
      const original = WRITTEN.get(node) === current ? ORIGINAL.get(node) ?? current : current;
      if (!/\d/.test(original) || NOT_A_QUANTITY.test(original)) continue;
      const parts: Part[] = [];
      let at = 0;
      for (const match of original.matchAll(NUMBER)) {
        parts.push(original.slice(at, match.index));
        parts.push({ token: match[0], value: Number(match[0].replaceAll(",", "")) });
        at = (match.index ?? 0) + match[0].length;
      }
      parts.push(original.slice(at));
      out.push({ node, original, parts });
    }
  }
  return out;
}

const write = (node: Text, original: string, text: string) => {
  node.nodeValue = text;
  ORIGINAL.set(node, original);
  WRITTEN.set(node, text);
};
const render = (parts: Part[], k: number) => parts.map((part) => (typeof part === "string" ? part : formatLike(part.token, part.value * k))).join("");

/** Show every number in the card as 0 (before it has been seen). */
function zeroNumbers(root: Element | null) {
  if (!root) return;
  for (const { node, original, parts } of numberNodes(root)) write(node, original, render(parts, 0));
}

/** Put the real values back at once (no animation). */
function restoreNumbers(root: Element | null) {
  if (!root) return;
  for (const { node, original } of numberNodes(root)) write(node, original, original);
}

/** Count every number in the card up from 0 to its real value. */
function countUp(root: Element | null) {
  if (!root) return;
  const nodes = numberNodes(root);
  if (!nodes.length) return;
  for (const { node, original, parts } of nodes) write(node, original, render(parts, 0));
  const start = performance.now();
  const frame = (now: number) => {
    const t = Math.min(1, (now - start) / DURATION);
    const eased = 1 - (1 - t) ** 4; // fast start, long soft landing on the real value
    let running = false;
    for (const { node, original, parts } of nodes) {
      if (!node.isConnected || WRITTEN.get(node) !== node.nodeValue) continue; // React changed it
      write(node, original, t >= 1 ? original : render(parts, eased));
      running = true;
    }
    if (running && t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ bars & charts */

/** Recharts animates in JavaScript, so a chart can only replay by remounting. */
const hasChart = (el: Element) => Boolean(el.querySelector(".recharts-wrapper"));

/** Replay CSS entrance animations (bars, gauges, sparklines, map) in place — no
 *  remount, so nothing is re-laid out mid-scroll. */
function restartCss(el: Element) {
  for (const animation of el.getAnimations({ subtree: true })) {
    if (!("animationName" in animation) || String(animation.animationName).startsWith("mb-")) continue;
    animation.currentTime = 0;
    animation.play();
  }
}

/* ------------------------------------------------------------------ hook */

/** "wait": empty until seen · "play": animating in · "instant": shown without animation. */
export type RevealPhase = "wait" | "play" | "instant";

/**
 * Watches a card. Put `phase` on the card as `data-reveal` (CSS keeps bars and chart
 * series empty while waiting) and `replay` as the key of the part holding charts and
 * bars, so remounting replays their entrance animations.
 */
export function useReveal(ref: RefObject<Element | null>) {
  const [replay, setReplay] = useState(0);
  const [phase, setPhase] = useState<RevealPhase>(() => (reducedMotion() ? "instant" : "wait"));
  const phaseRef = useRef<RevealPhase>(phase);
  const pending = useRef(false);

  // Before the first paint: numbers read 0 until the card is seen.
  useLayoutEffect(() => {
    if (!reducedMotion()) zeroNumbers(ref.current);
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observe(el, (quiet) => {
      const before = phaseRef.current;
      if (quiet) {
        phaseRef.current = "instant";
        setPhase("instant");
        restoreNumbers(el);
        return;
      }
      phaseRef.current = "play";
      setPhase("play");
      if (hasChart(el)) {
        // Charts redraw from empty after remounting; numbers start counting then.
        pending.current = true;
        setReplay((key) => key + 1);
        return;
      }
      // Bars held at their first frame ("wait") resume on their own; seen before → replay.
      if (before === "play") restartCss(el);
      countUp(el);
    });
  }, [ref]);

  useEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    countUp(ref.current);
  }, [replay, ref]);

  return { replay, phase };
}
