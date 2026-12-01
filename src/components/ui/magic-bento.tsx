"use client";

/*
 * Magic Bento effects — adapted from React Bits "Magic Bento"
 * (https://reactbits.dev/components/magic-bento) by David Haz, licensed MIT + Commons Clause.
 *
 * Uses the "Mint" preset: glow #34d399, stars on with 18 specks, spotlight radius 260 px,
 * border glow and spotlight on, tilt and magnetism off.
 *
 * Re-implemented as an effect layer that any card can carry, instead of the original's fixed
 * demo grid: a pointer spotlight inside the hovered card, a 1px border glow that also lights
 * neighbouring cards by proximity, twinkling specks on hover and a staggered intro.
 * Styles live in globals.css under "Magic Bento".
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

export const MINT_PRESET = { spotlightRadius: 260, particleCount: 18 } as const;

/* Deterministic speck layout (server and client render the same markup). */
const STARS = (() => {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 40 }, () => ({
    x: next() * 100,
    y: next() * 100,
    size: 1 + next() * 1.6,
    drift: 6 + next() * 7,
    twinkle: 1.4 + next() * 2.2,
    delay: -next() * 10,
  }));
})();

/** The decorative layers of one card: spotlight, specks and border glow. Place it first inside a [data-bento] card. */
export function BentoFx({ stars = MINT_PRESET.particleCount }: { stars?: number }) {
  return (
    <>
      <span className="mb-light" aria-hidden />
      {stars > 0 && (
        <span className="mb-stars" aria-hidden>
          {STARS.slice(0, Math.min(stars, STARS.length)).map((star, index) => (
            <i
              key={index}
              style={{
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: star.size,
                height: star.size,
                animationDuration: `${star.drift}s, ${star.twinkle}s`,
                animationDelay: `${star.delay}s, ${star.delay}s`,
              }}
            />
          ))}
        </span>
      )}
      <span className="mb-border" aria-hidden />
    </>
  );
}

/**
 * Tracks the pointer over a region and feeds every descendant `[data-bento]` card its local
 * pointer position (--mb-x / --mb-y), whether it is hovered (--mb-hot, [data-hot]) and how close
 * the pointer is (--mb-near), which drives the border glow on neighbouring cards too.
 * Cards present when `refreshKey` changes get a staggered intro.
 */
export function MagicBentoScope({ children, className, spotlightRadius = MINT_PRESET.spotlightRadius, refreshKey }: {
  children: ReactNode;
  className?: string;
  spotlightRadius?: number;
  refreshKey?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reach = spotlightRadius * 0.75;
    let frame = 0;
    let pointerX = -1e4;
    let pointerY = -1e4;
    let inside = false;

    const cards = () => [...root.querySelectorAll<HTMLElement>("[data-bento]")];
    const paint = () => {
      frame = 0;
      for (const card of cards()) {
        const rect = card.getBoundingClientRect();
        const dx = Math.max(rect.left - pointerX, 0, pointerX - rect.right);
        const dy = Math.max(rect.top - pointerY, 0, pointerY - rect.bottom);
        const distance = Math.hypot(dx, dy);
        const hot = inside && distance === 0;
        const near = inside ? Math.max(0, 1 - distance / reach) : 0;
        card.style.setProperty("--mb-x", `${(pointerX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--mb-y", `${(pointerY - rect.top).toFixed(1)}px`);
        card.style.setProperty("--mb-near", near.toFixed(3));
        card.style.setProperty("--mb-hot", hot ? "1" : "0");
        card.toggleAttribute("data-hot", hot);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      inside = true;
      schedule();
    };
    const onLeave = () => { inside = false; schedule(); };

    if (!reduced) {
      cards().forEach((card, index) => {
        if (card.hasAttribute("data-intro")) return;
        card.style.setProperty("--mb-delay", `${Math.min(index, 14) * 55}ms`);
        card.setAttribute("data-intro", "");
      });
    }

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", schedule);
    };
  }, [spotlightRadius, refreshKey]);

  return (
    <div
      ref={ref}
      className={`magic-bento${className ? ` ${className}` : ""}`}
      style={{ "--mb-spot-size": `${spotlightRadius}px`, "--mb-border-size": `${spotlightRadius * 0.75}px` } as CSSProperties}
    >
      {children}
    </div>
  );
}
