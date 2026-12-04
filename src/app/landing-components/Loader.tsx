"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/** Loader overlay background — shared by all exit columns. */
export const LOADER_BACKGROUND = "#0b0b0b";

/** Column reveal exit animation (middle → edges). */
export const LOADER_EXIT_CONFIG = {
  COLUMN_DURATION: 0.9,
  COLUMN_STAGGER_STEP: 0.06,
  EASE: "power3.inOut" as const,
  CONTENT_FADE_DURATION: 0.3,
  /** Hold before exit begins (matches prior 3s loader beat). */
  INITIAL_HOLD: 3,
};

/**
 * Per-column timeline start offset (seconds after content fade begins).
 * Col 1 & 5 → 2 steps, col 2 & 4 → 1 step, col 3 (center) → 0.
 */
const COLUMN_START_OFFSETS = [
  LOADER_EXIT_CONFIG.COLUMN_STAGGER_STEP * 2,
  LOADER_EXIT_CONFIG.COLUMN_STAGGER_STEP,
  0,
  LOADER_EXIT_CONFIG.COLUMN_STAGGER_STEP,
  LOADER_EXIT_CONFIG.COLUMN_STAGGER_STEP * 2,
] as const;

function LoaderContent() {
  return (
    <div className="flex h-fit w-fit scale-50 items-center justify-center lg:scale-80">
      <div className="perspective-[1000px] relative ml-4 h-60 w-30 overflow-clip">
        <div className="loadingTile absolute -left-16 top-1 size-30 rotate-x-46 rotate-z-45 transform border-3 border-t-transparent border-r-red-400 border-b-red-950 border-l-transparent bg-linear-to-br from-red-800 to-red-500" />
        <div className="loadingTile2 absolute -left-3 top-22 h-29 w-13 rotate-x-46 rotate-z-45 transform border-3 border-t-transparent border-r-red-400 border-b-red-950 border-l-transparent bg-linear-to-br from-red-800 to-red-500" />
      </div>
      <div className="perspective-[1000px] absolute ml-14 h-60 w-10">
        <div className="loadingFallingTile absolute top-20 size-10 rotate-x-46 rotate-z-45 transform border-3 border-t-transparent border-r-red-400 border-b-red-950 border-l-transparent bg-linear-to-br from-red-800 to-red-500" />
        <div className="loadingFallingTile2 absolute top-35 size-10 rotate-x-46 rotate-z-45 transform border-3 border-t-transparent border-r-red-400 border-b-red-950 border-l-transparent bg-linear-to-br from-red-800 to-red-500" />
      </div>
    </div>
  );
}

type LoaderProps = {
  onExitComplete: () => void;
};

export default function Loader({ onExitComplete }: LoaderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduced) {
      onExitComplete();
      return;
    }

    const columns = columnRefs.current.filter(
      (el): el is HTMLDivElement => el != null,
    );

    const ctx = gsap.context(() => {
      gsap.set(columns, { yPercent: 0 });

      const tl = gsap.timeline({
        delay: LOADER_EXIT_CONFIG.INITIAL_HOLD,
        onComplete: onExitComplete,
      });

      const exitStart = 0;
      const columnMotionStart = exitStart + LOADER_EXIT_CONFIG.CONTENT_FADE_DURATION;

      tl.call(
        () => {
          root.style.pointerEvents = "none";
        },
        undefined,
        exitStart,
      );

      if (contentRef.current) {
        tl.to(
          contentRef.current,
          {
            opacity: 0,
            duration: LOADER_EXIT_CONFIG.CONTENT_FADE_DURATION,
            ease: "power2.out",
          },
          exitStart,
        );
      }

      columns.forEach((column, index) => {
        tl.fromTo(
          column,
          { yPercent: 0 },
          {
            yPercent: -100,
            duration: LOADER_EXIT_CONFIG.COLUMN_DURATION,
            ease: LOADER_EXIT_CONFIG.EASE,
          },
          columnMotionStart + COLUMN_START_OFFSETS[index],
        );
      });
    }, root);

    return () => ctx.revert();
  }, [onExitComplete]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[200] overflow-hidden"
    >
      {COLUMN_START_OFFSETS.map((_, index) => (
        <div
          key={index}
          ref={(el) => {
            columnRefs.current[index] = el;
          }}
          className="absolute top-0 h-full will-change-transform"
          style={{
            left: `calc(${index} * 20%)`,
            width: "calc(20% + 2px)",
            backgroundColor: LOADER_BACKGROUND,
            backfaceVisibility: "hidden",
          }}
          aria-hidden
        />
      ))}
      <div
        ref={contentRef}
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
      >
        <LoaderContent />
      </div>
    </div>
  );
}