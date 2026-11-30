"use client";

/**
 * Masks over FloatingGeometry — tune in HERO_BG_MASK below.
 * Page color: globals.css :root --background (#0b0b0b).
 */
export const HERO_BG_MASK = {
  /** Must match --background on :root */
  pageBg: "var(--background)",
  /** Peak corner darkness (0–1): higher = darker at extreme edges */
  cornerFadeStrength: 0.94,
  /** How far corner vignettes reach (ellipse width × height, e.g. % or min()) */
  cornerFadeSizeX: "62%",
  cornerFadeSizeY: "52%",
  /** Desktop left overlay width (viewport % where fade completes) */
  leftMaskWidth: "72%",
  /** Gradient angle (deg): 90 = flat; <90 tilts fade toward top-right */
  leftMaskAngle: 44,
  /** Mobile overall scrim strength (0–1) while keeping a soft right reveal */
  mobileScrimStrength: 0.75,
  /**
   * Left mask: [stop%, opacity 0–1]. Opacity 1 = solid pageBg.
   */
  leftMaskStops: [
    [0, 1],
    [46, 1],
    [54, 0.94],
    [62, 0.78],
    [70, 0.55],
    [80, 0.28],
    [92, 0.08],
    [100, 0],
  ] as const,
} as const;

function maskColor(alpha: number): string {
  if (alpha >= 1) return HERO_BG_MASK.pageBg;
  if (alpha <= 0) return "transparent";
  return `color-mix(in srgb, ${HERO_BG_MASK.pageBg} ${Math.round(alpha * 100)}%, transparent)`;
}

/** Full-viewport gradient (no clipped box — avoids a visible seam). */
function buildDesktopLeftGradient(): string {
  const scale = parseFloat(HERO_BG_MASK.leftMaskWidth) / 100;
  const stops = HERO_BG_MASK.leftMaskStops.map(([pos, alpha]) => {
    const solidEnd = HERO_BG_MASK.leftMaskStops[1][0];
    const along =
      pos <= solidEnd
        ? pos * scale
        : solidEnd * scale + (pos - solidEnd) * scale * 1.2;
    return `${maskColor(alpha)} ${along.toFixed(1)}%`;
  });
  const tailEnd = Math.min(100, scale * 100 + 14);
  return `linear-gradient(${HERO_BG_MASK.leftMaskAngle}deg, ${stops.join(", ")}, transparent ${tailEnd}%)`;
}

function buildCornerVignette(): string {
  const { pageBg, cornerFadeStrength, cornerFadeSizeX, cornerFadeSizeY } =
    HERO_BG_MASK;
  const peak = Math.round(cornerFadeStrength * 100);
  const core = `color-mix(in srgb, ${pageBg} ${peak}%, transparent)`;
  const mid = `color-mix(in srgb, ${pageBg} ${Math.round(peak * 0.45)}%, transparent)`;
  const feather = (atX: string, atY: string) =>
    `radial-gradient(ellipse ${cornerFadeSizeX} ${cornerFadeSizeY} at ${atX} ${atY}, ${core} 0%, ${mid} 42%, transparent 72%)`;

  return [
    feather("0%", "0%"),
    feather("100%", "0%"),
    feather("0%", "100%"),
    feather("100%", "100%"),
  ].join(", ");
}

function buildMobileGradient(): string {
  const { pageBg, mobileScrimStrength } = HERO_BG_MASK;
  const s = Math.round(mobileScrimStrength * 100);
  const solid = `color-mix(in srgb, ${pageBg} ${s}%, transparent)`;
  const mid = `color-mix(in srgb, ${pageBg} ${Math.round(s * 0.55)}%, transparent)`;
  return `linear-gradient(${HERO_BG_MASK.leftMaskAngle}deg, ${solid} 0%, ${solid} 52%, ${mid} 74%, color-mix(in srgb, ${pageBg} 18%, transparent) 88%, transparent 100%)`;
}

const DESKTOP_LEFT_GRADIENT = buildDesktopLeftGradient();
const CORNER_VIGNETTE = buildCornerVignette();
const MOBILE_GRADIENT = buildMobileGradient();

export default function HeroBackgroundMask() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{ background: CORNER_VIGNETTE }}
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[2] md:hidden"
        style={{ background: MOBILE_GRADIENT }}
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[2] hidden md:block"
        style={{ background: DESKTOP_LEFT_GRADIENT }}
      />
    </>
  );
}