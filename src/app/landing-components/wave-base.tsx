"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* ------------------------------------------------------------------ *
 *  CONFIG
 * ------------------------------------------------------------------ */
const VIEW_W = 1440; // reference width in SVG units
const VIEW_H = 200;

/**
 * Layers are drawn back to front. ANY wavelength works now (loop is computed per layer).
 * stretch  = widens the wave horizontally (2 = twice as wide, lower frequency)
 * amp/base = wave height and vertical position
 * duration = seconds for the wave to travel one full wavelength (higher = slower)
 * dir      = 1 moves left, -1 moves right
 */
const LAYERS = [
  { wavelength: 1040, stretch: 2, amp: 90, base: 80, duration: 50, dir: 1, fill: "fill-zinc-700/20" },
  { wavelength: 920, stretch: 2, amp: 76, base: 118, duration: 30, dir: -1, fill: "fill-zinc-600/40" },
  { wavelength: 880, stretch: 2, amp: 60, base: 156, duration: 10, dir: 1, fill: "fill-zinc-700/60" },
] as const;

type Layer = (typeof LAYERS)[number];

/** Number of whole wavelengths needed to cover the view plus one wavelength of travel. */
const periodsFor = (wavelength: number): number =>
  Math.ceil(VIEW_W / wavelength) + 1;

/** Smooth repeating wave made of exactly N whole wavelengths, so shifting by one wavelength loops perfectly. */
function buildPath(layer: Layer): string {
  const { wavelength, amp, base } = layer;
  const total = wavelength * periodsFor(wavelength);
  const half = wavelength / 2;
  let d = `M0,${base} Q${wavelength / 4},${base - amp} ${half},${base}`;
  for (let x = wavelength; x <= total + 0.001; x += half) {
    d += ` T${x},${base}`;
  }
  return `${d} L${total},${VIEW_H} L0,${VIEW_H} Z`;
}

export default function WaveBase() {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const svgs = gsap.utils.toArray<SVGSVGElement>("[data-wave]");
      const tweens = svgs.map((svg, i) => {
        const { wavelength, duration, dir } = LAYERS[i];
        const total = wavelength * periodsFor(wavelength);
        const shift = (wavelength / total) * 100; // exactly one wavelength, in % of svg width
        return gsap.fromTo(
          svg,
          { xPercent: dir === 1 ? 0 : -shift },
          {
            xPercent: dir === 1 ? -shift : 0,
            duration,
            ease: "none",
            repeat: -1,
          },
        );
      });

      // Pause while off-screen to save performance
      ScrollTrigger.create({
        trigger: wrap,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) =>
          tweens.forEach((t) => (self.isActive ? t.play() : t.pause())),
      });
    }, wrap);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-40 overflow-hidden lg:h-72"
    >
      {LAYERS.map((layer, i) => {
        const total = layer.wavelength * periodsFor(layer.wavelength);
        return (
          <svg
            key={i}
            data-wave
            viewBox={`0 0 ${total} ${VIEW_H}`}
            preserveAspectRatio="none"
            style={{ width: `${(total / VIEW_W) * layer.stretch * 100}%` }}
            className="absolute bottom-0 left-0 h-full will-change-transform"
          >
            <path d={buildPath(layer)} className={layer.fill} />
          </svg>
        );
      })}
    </div>
  );
}