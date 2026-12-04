import { LOADER_EXIT_CONFIG } from "./Loader";

/** Fired once when the loader column reveal finishes (see `Loader` + `page.tsx`). */
export const SITE_INTRO_START_EVENT = "site-intro-start";

/**
 * Hero intro timing — starts after `dispatchSiteIntroStart()`.
 * `START_DELAY_AFTER_COLUMNS`: extra pause once columns are gone (tweak here).
 */
export const SITE_INTRO_CONFIG = {
  START_DELAY_AFTER_COLUMNS: -0.5,
  /** Shared blur → sharp for hero intro elements. */
  INTRO_BLUR_START: "blur(10px)",
  INTRO_BLUR_END: "blur(0px)",
  /** Vertical slide distance (px) for Arijit portrait — transform Y only. */
  IMG_START_Y: 160,
  IMG_DURATION: 1,
  LOGO_DURATION: 1.5,
  COPY_DURATION: 0.5,
  CTA_DURATION: 1.2,
  NAV_DURATION: 0.8,
  LOGO_OVERLAP_IMG: 0.55,
  COPY_OVERLAP_LOGO: 0.85,
  CTA_OVERLAP_COPY: 0.25,
  NAV_OVERLAP_CTA: 0.35,
} as const;

/** Approximate seconds from mount until loader `onExitComplete` (normal motion). */
export function loaderColumnsFinishAtSec(): number {
  const maxColOffset = LOADER_EXIT_CONFIG.COLUMN_STAGGER_STEP * 2;
  return (
    LOADER_EXIT_CONFIG.INITIAL_HOLD +
    LOADER_EXIT_CONFIG.CONTENT_FADE_DURATION +
    maxColOffset +
    LOADER_EXIT_CONFIG.COLUMN_DURATION
  );
}

export function dispatchSiteIntroStart() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SITE_INTRO_START_EVENT));
}