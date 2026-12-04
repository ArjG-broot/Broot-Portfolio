"use client";

import { useEffect, useState } from "react";
import { Vibrant } from "node-vibrant/browser";

export type ImagePalette = {
  vibrant: string;
  dark: string;
};

export type PaletteProp = ImagePalette;

const paletteCache = new Map<string, ImagePalette>();

const DEFAULT_FALLBACK: ImagePalette = {
  vibrant: "#991b1b",
  dark: "#27272a",
};

export function fallbackPaletteFromAccent(accentColor?: string): ImagePalette {
  if (!accentColor) return { ...DEFAULT_FALLBACK };
  if (accentColor.includes("indigo")) {
    return { vibrant: "#6366f1", dark: "#312e81" };
  }
  if (accentColor.includes("gray")) {
    return { vibrant: "#71717a", dark: "#27272a" };
  }
  if (accentColor.includes("red")) {
    return { vibrant: "#dc2626", dark: "#450a0a" };
  }
  return DEFAULT_FALLBACK;
}

async function extractPalette(src: string): Promise<ImagePalette | null> {
  const cached = paletteCache.get(src);
  if (cached) return cached;

  const url = src.startsWith("http") ? src : `${window.location.origin}${src}`;

  try {
    const palette = await Vibrant.from(url)
      .quality(3)
      .maxColorCount(64)
      .getPalette();

    const vibrant = palette.Vibrant?.hex;
    const dark = palette.DarkVibrant?.hex ?? palette.DarkMuted?.hex;

    if (!vibrant || !dark) return null;

    const population = palette.Vibrant?.population ?? 0;
    const hsl = palette.Vibrant?.hsl;
    const saturation = hsl ? hsl[1] : population > 0 ? 1 : 0;

    if (saturation < 0.2) return null;

    const result: ImagePalette = { vibrant, dark };
    paletteCache.set(src, result);
    return result;
  } catch {
    return null;
  }
}

type UseImagePaletteOptions = {
  accentColor?: string;
  preset?: PaletteProp;
};

export function useImagePalette(
  src: string,
  { accentColor, preset }: UseImagePaletteOptions = {},
) {
  const [palette, setPalette] = useState<ImagePalette>(() =>
    preset ?? fallbackPaletteFromAccent(accentColor),
  );
  const [ready, setReady] = useState(Boolean(preset));

  useEffect(() => {
    if (preset) {
      setPalette(preset);
      setReady(true);
      return;
    }

    let cancelled = false;
    const fallback = fallbackPaletteFromAccent(accentColor);

    extractPalette(src).then((extracted) => {
      if (cancelled) return;
      setPalette(extracted ?? fallback);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [src, accentColor, preset]);

  return { palette, ready } as const;
}