"use client";

/*
 * Branched Menu — adapted from React Bits (https://reactbits.dev/micro/branched-menu)
 * by David Haz, licensed MIT + Commons Clause.
 *
 * A collapsible menu that branches each section from a trunk and traces a line to the
 * active pick. Changes from the original:
 *  - no icon-library dependency: `icon` is any React node (we use lucide-react);
 *  - optional controlled `active` value and `forceOpen` section, so it can follow routing;
 *  - `selectOnHead`: clicking an inactive section header selects it instead of only toggling;
 *  - a `meta` slot on section headers (badges) and ellipsis for long labels.
 * Styles live in globals.css under "Branched Menu".
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export interface BranchedMenuChild {
  value: string;
  label: string;
  icon?: ReactNode;
}

export interface BranchedMenuItem {
  label: string;
  value?: string;
  meta?: ReactNode;
  children?: BranchedMenuChild[];
}

export interface BranchedMenuProps {
  items: BranchedMenuItem[];
  defaultOpen?: number | number[];
  defaultActive?: string;
  /** Controlled active value; when set, internal selection state is ignored. */
  active?: string;
  /** A section index that is opened whenever this value changes (e.g. the current route). */
  forceOpen?: number;
  /** With `forceOpen`, collapse every other section when the forced one changes. */
  accordion?: boolean;
  /** Clicking the header of a section that does not hold the active item selects that section. */
  selectOnHead?: boolean;
  onSelect?: (value: string, item: BranchedMenuChild | BranchedMenuItem) => void;
  onToggle?: (index: number, open: boolean) => void;
  color?: string;
  accentColor?: string;
  lineColor?: string;
  width?: number;
  rowHeight?: number;
  indent?: number;
  trunk?: number;
  radius?: number;
  lineWidth?: number;
  fontSize?: number;
  drawDuration?: number;
  foldDuration?: number;
  className?: string;
}

const PAD = 6;
const MARK = 16;

const toSet = (open: number | number[]) => new Set(Array.isArray(open) ? open : open >= 0 ? [open] : []);

export default function BranchedMenu({
  items,
  defaultOpen = 0,
  defaultActive = "",
  active: activeProp,
  forceOpen,
  accordion = false,
  selectOnHead = false,
  onSelect,
  onToggle,
  color = "#f5f5f5",
  accentColor = "#f5f5f5",
  lineColor = "#3f3f46",
  width = 240,
  rowHeight = 36,
  indent = 40,
  trunk = 14,
  radius = 10,
  lineWidth = 1.5,
  fontSize = 14,
  drawDuration = 400,
  foldDuration = 300,
  className = "",
}: BranchedMenuProps) {
  const [open, setOpen] = useState<Set<number>>(() => {
    const initial = toSet(defaultOpen);
    if (forceOpen !== undefined && forceOpen >= 0) initial.add(forceOpen);
    return initial;
  });

  // Open the forced section whenever it changes (state adjusted during render, no effect needed).
  const [forced, setForced] = useState(forceOpen);
  if (forceOpen !== forced) {
    setForced(forceOpen);
    if (forceOpen !== undefined && forceOpen >= 0) {
      if (accordion) setOpen(new Set([forceOpen]));
      else if (!open.has(forceOpen)) setOpen(new Set(open).add(forceOpen));
    }
  }

  const [innerActive, setInnerActive] = useState(() => {
    if (defaultActive) return defaultActive;
    const first = items.find((item, index) => item.children && toSet(defaultOpen).has(index));
    return first?.children?.[0]?.value ?? "";
  });
  const active = activeProp ?? innerActive;

  const navRef = useRef<HTMLElement>(null);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const markerRef = useRef<HTMLSpanElement>(null);

  const activeSection = items.findIndex((item) => item.children?.some((kid) => kid.value === active));
  const markerShown = activeSection >= 0 && open.has(activeSection);

  // The trunk marker glides to the header of the section holding the active item.
  useLayoutEffect(() => {
    const place = (glide: boolean) => {
      const marker = markerRef.current;
      const head = heads.current[activeSection];
      if (!marker) return;
      const on = markerShown && head;
      if (!glide) marker.style.transition = "none";
      if (on) marker.style.top = `${head.offsetTop + (head.offsetHeight - MARK) / 2}px`;
      marker.toggleAttribute("data-on", Boolean(on));
      if (!glide) {
        void marker.offsetHeight;
        marker.style.transition = "";
      }
    };
    place(true);
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      place(false);
    });
    if (navRef.current) observer.observe(navRef.current);
    return () => observer.disconnect();
  }, [activeSection, markerShown, items, fontSize, rowHeight]);

  const select = (value: string, item: BranchedMenuChild | BranchedMenuItem) => {
    setInnerActive(value);
    onSelect?.(value, item);
  };
  const toggle = (index: number) => {
    const willOpen = !open.has(index);
    setOpen((previous) => {
      const next = new Set(previous);
      if (willOpen) next.add(index);
      else next.delete(index);
      return next;
    });
    onToggle?.(index, willOpen);
  };

  const r = Math.min(radius, rowHeight / 2 - 2);
  const endX = indent - 8;
  const rowY = (k: number) => PAD + k * rowHeight + rowHeight / 2;
  const branch = (k: number) => `M ${trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const reach = (k: number) => `M ${trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const length = (k: number) => rowY(k) - r + (Math.PI * r) / 2 + (endX - trunk - r);

  return (
    <nav
      ref={navRef}
      className={`branched-menu${className ? ` ${className}` : ""}`}
      style={{
        "--bm-w": `${width}px`,
        "--bm-ink": color,
        "--bm-accent": accentColor,
        "--bm-line": lineColor,
        "--bm-font": `${fontSize}px`,
        "--bm-row": `${rowHeight}px`,
        "--bm-indent": `${indent}px`,
        "--bm-line-w": lineWidth,
        "--bm-draw": `${drawDuration}ms`,
        "--bm-fold": `${foldDuration}ms`,
      } as CSSProperties}
    >
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      {items.map((item, index) => {
        const kids = item.children;
        const isOpen = kids ? open.has(index) : false;
        const headValue = item.value ?? item.label;
        const leafActive = !kids && headValue === active;
        const bodyHeight = kids ? PAD * 2 + kids.length * rowHeight : 0;
        return (
          <div key={headValue} className="branched-menu__section" data-open={isOpen ? "" : undefined}>
            <button
              ref={(element) => { heads.current[index] = element; }}
              type="button"
              className="branched-menu__head"
              aria-expanded={kids ? isOpen : undefined}
              aria-current={leafActive || index === activeSection ? "true" : undefined}
              data-active={leafActive || index === activeSection ? "" : undefined}
              onClick={() => {
                if (!kids) return select(headValue, item);
                if (selectOnHead && index !== activeSection) {
                  if (!isOpen) toggle(index);
                  onSelect?.(headValue, item);
                  return;
                }
                toggle(index);
              }}
            >
              <span className="branched-menu__head-label">{item.label}</span>
              {item.meta}
            </button>
            {kids ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div className="branched-menu__tree" style={{ height: bodyHeight }}>
                    <svg className="branched-menu__lines" width={indent} height={bodyHeight} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${rowY(kids.length - 1) - r}`} />
                      {kids.map((kid, k) => <path key={kid.value} className="branched-menu__base" d={branch(k)} />)}
                      {kids.map((kid, k) => (
                        <path
                          key={kid.value}
                          className="branched-menu__reach"
                          d={reach(k)}
                          style={{ strokeDasharray: length(k), strokeDashoffset: kid.value === active ? 0 : length(k) }}
                        />
                      ))}
                    </svg>
                    {kids.map((kid) => (
                      <button
                        key={kid.value}
                        type="button"
                        className="branched-menu__item"
                        aria-current={kid.value === active ? "true" : undefined}
                        data-active={kid.value === active ? "" : undefined}
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => select(kid.value, kid)}
                      >
                        {kid.icon ? <span className="branched-menu__icon" aria-hidden="true">{kid.icon}</span> : null}
                        <span className="branched-menu__label">{kid.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
