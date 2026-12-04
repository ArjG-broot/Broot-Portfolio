"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Viewport heights of scroll mapped to the transition (2 = 200vh). */
export const SCROLL_MULTIPLIER = 1;

/** Horizontal overlap between adjacent columns (see column `width` calc). */
export const COLUMN_OVERLAP_PX = 2;

/** Top → bottom fill on each column (ends on --section-bg). */
export const COLUMN_GRADIENT =
  "linear-gradient(to bottom, color-mix(in srgb, #991b1b 55%, #0b0b0b) 0%, color-mix(in srgb, #991b1b 28%, #0b0b0b) 28%, color-mix(in srgb, #991b1b 10%, #0b0b0b) 52%, var(--section-bg) 100%)";

/**
 * Timeline start offset + duration for each column (left → right).
 * All columns finish at scaleY 1 by progress 1; center starts first.
 */
export const COLUMN_SCROLL_CONFIG = [
  { start: 0.2, duration: 0.8 },
  { start: 0.1, duration: 0.9 },
  { start: 0, duration: 1 },
  { start: 0.1, duration: 0.9 },
  { start: 0.2, duration: 0.8 },
] as const;

/** `hero` — full-viewport scroll while section top is pinned; `section-exit` — band at section bottom. */
export type SectionTransitionPlacement = "hero" | "section-exit";

type HeroTransitionProps = {
  sectionRef: RefObject<HTMLElement | null>;
  placement?: SectionTransitionPlacement;
};

export default function HeroTransition({
  sectionRef,
  placement = "hero",
}: HeroTransitionProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    const root = rootRef.current;
    if (!section || !root) return;

    const columns = columnRefs.current.filter(
      (el): el is HTMLDivElement => el !== null,
    );
    if (columns.length !== 5) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      gsap.set(columns, {
        scaleY: reduced ? 1 : 0,
        transformOrigin: "bottom center",
        force3D: true,
      });

      if (reduced) return;

      const scrollStart =
        placement === "hero" ? "top top" : "bottom bottom";

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: scrollStart,
          end: () => "+=" + window.innerHeight * SCROLL_MULTIPLIER,
          scrub: 1,
          invalidateOnRefresh: true,
        },
      });

      COLUMN_SCROLL_CONFIG.forEach((config, index) => {
        tl.fromTo(
          columns[index],
          { scaleY: 0 },
          { scaleY: 1, ease: "none", duration: config.duration },
          config.start,
        );
      });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    const fontsReady = document.fonts?.ready;
    fontsReady?.then(refresh);

    return () => {
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, [sectionRef, placement]);

  const rootClassName =
    placement === "hero"
      ? "pointer-events-none absolute inset-0 z-40 h-full w-full overflow-hidden"
      : "pointer-events-none absolute bottom-0 left-0 z-40 h-[100vh] w-full overflow-hidden";

  return (
    <div ref={rootRef} className={rootClassName} aria-hidden>
      {COLUMN_SCROLL_CONFIG.map((_, index) => {
        const isLast = index === COLUMN_SCROLL_CONFIG.length - 1;
        return (
          <div
            key={index}
            ref={(el) => {
              columnRefs.current[index] = el;
            }}
            className="absolute top-0 bottom-0 will-change-transform"
            style={{
              left: `calc(${index * 20}%)`,
              width: isLast ? "20%" : `calc(20% + ${COLUMN_OVERLAP_PX}px)`,
              background: COLUMN_GRADIENT,
              backfaceVisibility: "hidden",
              transform: "translateZ(0)",
            }}
          />
        );
      })}
    </div>
  );
}
