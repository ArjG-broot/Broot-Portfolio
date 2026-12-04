function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.replace("#", "").trim();
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((c) => c + c)
          .join("")
      : normalized;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG 2.x relative luminance (0–1). */
export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const r = linearize(rgb.r);
  const g = linearize(rgb.g);
  const b = linearize(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getReadableTextColor(bgHex: string): string {
  const onWhite = getContrastRatio(bgHex, "#ffffff");
  const onBlack = getContrastRatio(bgHex, "#0a0a0a");
  return onWhite >= onBlack ? "#fafafa" : "#0f0f0f";
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.round(clamp01(v / 255) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Darken hex in HSL steps until contrast against `againstHex` reaches `minRatio`. */
export function darkenUntilContrast(
  hex: string,
  againstHex: string,
  minRatio = 4.5,
): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  if (getContrastRatio(hex, againstHex) >= minRatio) return hex;

  let { r, g, b } = rgb;
  for (let i = 0; i < 24; i++) {
    const next = rgbToHex(r * 0.92, g * 0.92, b * 0.92);
    if (getContrastRatio(next, againstHex) >= minRatio) return next;
    r *= 0.92;
    g *= 0.92;
    b *= 0.92;
  }
  return rgbToHex(r, g, b);
}

export function isColorTooLight(hex: string, threshold = 0.62): boolean {
  return relativeLuminance(hex) > threshold;
}

/** Returns `#rrggbb` with alpha 0–1 as `rgba(...)`. */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp01(alpha)})`;
}