"use client";

import { useEffect, useRef } from "react";

/**
 * Neon cube field: a camera slowly drifting through a dense wall of dark cubes
 * with glowing red faces and a few glass wireframe cubes. Pure Canvas 2D, no
 * extra dependencies. Drop-in replacement for the old FloatingGeometry.
 */

type FloatingGeometryProps = {
  className?: string;
  /** Cubes on a large screen (fewer are used on small screens). */
  count?: number;
  /** Forward travel in world units per second. 0 = still. */
  speed?: number;
  /** 0 to 1: darkens the whole scene so hero text stays readable. */
  dim?: number;
  /** Glow strength (0 to 2). */
  glow?: number;
};

type Box = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  glass: boolean;
  heat: number; // how strongly the faces glow (0 = dark cube)
  phase: number;
};

type Pt = [number, number];

const NEAR = 140;
const FAR = 3200;
const BG = "#100505";

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Put a cube at depth z, spread so it fills the screen at that depth. */
function placeBox(b: Box, z: number, vw: number, vh: number, f: number) {
  const hx = ((vw / 2) * z * 1.35) / f;
  const hy = ((vh / 2) * z * 1.35) / f;
  b.z = z;
  b.x = rand(-hx, hx);
  b.y = rand(-hy, hy);
  b.w = rand(260, 900);
  b.h = rand(260, 900);
  b.d = rand(280, 900);
  b.glass = Math.random() < 0.16;
  b.heat = Math.random() < 0.42 ? rand(0.55, 1) : rand(0, 0.3);
  b.phase = rand(0, Math.PI * 2);
}

function makeBoxes(n: number, vw: number, vh: number, f: number): Box[] {
  return Array.from({ length: n }, () => {
    const b: Box = {
      x: 0,
      y: 0,
      z: 0,
      w: 0,
      h: 0,
      d: 0,
      glass: false,
      heat: 0,
      phase: 0,
    };
    placeBox(b, rand(NEAR * 2, FAR), vw, vh, f);
    return b;
  });
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath();
  let first = true;
  for (const [px, py] of pts) {
    if (first) {
      ctx.moveTo(px, py);
      first = false;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

/**
 * A face is a dark base plus an emissive red surface painted on top with
 * additive blending, so the whole face glows (brightest near the camera-facing
 * edge, fading toward the back). Outlines are kept almost invisible.
 */
function drawFace(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  nearMid: Pt,
  farMid: Pt,
  lit: number,
  alpha: number,
) {
  tracePoly(ctx, pts);
  ctx.fillStyle = `rgba(16, 2, 2, ${0.97 * alpha})`;
  ctx.fill();

  if (lit > 0.05) {
    const dx = farMid[0] - nearMid[0];
    const dy = farMid[1] - nearMid[1];
    let paint: string | CanvasGradient;
    if (dx * dx + dy * dy > 4) {
      const g = ctx.createLinearGradient(
        nearMid[0],
        nearMid[1],
        farMid[0],
        farMid[1],
      );
      g.addColorStop(0, `rgba(255, 92, 82, ${1 * lit * alpha})`);
      g.addColorStop(0.6, `rgba(232, 24, 24, ${0.92 * lit * alpha})`);
      g.addColorStop(1, `rgba(176, 8, 8, ${0.8 * lit * alpha})`);
      paint = g;
    } else {
      paint = `rgba(235, 30, 30, ${0.8 * lit * alpha})`;
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = paint;
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  // Crisp, thin boundary (no blur) so each cube silhouette stays sharp
  ctx.lineJoin = "miter";
  ctx.strokeStyle =
    lit > 0.05
      ? `rgba(255, 170, 160, ${0.55 * lit * alpha})`
      : `rgba(255, 70, 70, ${0.18 * alpha})`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export default function FloatingGeometry({
  className = "",
  count = 70,
  speed = 38,
  dim = 0.13,
  glow = 1,
}: FloatingGeometryProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Two small canvases used to fake a bloom by scaling the scene down and back up.
    const glowSmall = document.createElement("canvas");
    const glowWide = document.createElement("canvas");
    const gs = glowSmall.getContext("2d");
    const gw = glowWide.getContext("2d");
    if (!gs || !gw) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;

    let w = 0;
    let h = 0;
    let f = 1;
    let boxes: Box[] = [];
    const cam = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 }; // raw pointer, -0.5 to 0.5
    const mouseSmooth = { x: 0, y: 0 }; // eased pointer
    let visible = true;
    let raf = 0;
    let last = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const cx = w / 2;
      const cy = h / 2;

      // Ease the pointer first, then ease the camera toward it. Time-based
      // easing (not per-frame) so it stays smooth at any frame rate.
      const ease = (k: number) => 1 - Math.exp(-dt * k);
      mouseSmooth.x += (mouse.x - mouseSmooth.x) * ease(8);
      mouseSmooth.y += (mouse.y - mouseSmooth.y) * ease(8);

      const targetX = reduced
        ? 0
        : Math.sin(now * 0.00021) * 140 + mouseSmooth.x * 220;
      const targetY = reduced
        ? 0
        : Math.cos(now * 0.00017) * 95 + mouseSmooth.y * 150;
      cam.x += (targetX - cam.x) * ease(3.2);
      cam.y += (targetY - cam.y) * ease(3.2);

      const project = (x: number, y: number, z: number): Pt => {
        const s = f / z;
        return [cx + (x - cam.x) * s, cy + (y - cam.y) * s];
      };

      // Move forward, recycle cubes that pass the camera
      const travel = reduced ? 0 : speed * dt;
      for (const b of boxes) {
        b.z -= travel;
        if (b.z - b.d / 2 < NEAR) placeBox(b, FAR + rand(0, 500), w, h, f);
      }

      // Background + faint red haze
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
      const haze = ctx.createRadialGradient(
        cx,
        cy,
        0,
        cx,
        cy,
        Math.max(w, h) * 0.7,
      );
      haze.addColorStop(0, "rgba(168, 24, 24, 0.38)");
      haze.addColorStop(1, "rgba(140, 0, 0, 0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);

      // Far to near
      const sorted = [...boxes].sort((a, b) => b.z - a.z);

      for (const b of sorted) {
        const x0 = b.x - b.w / 2;
        const x1 = b.x + b.w / 2;
        const y0 = b.y - b.h / 2;
        const y1 = b.y + b.h / 2;
        const z0 = b.z - b.d / 2;
        const z1 = b.z + b.d / 2;
        if (z0 < NEAR) continue;

        const fogFade = Math.pow(
          1 - clamp01((b.z - NEAR * 3) / (FAR - NEAR * 3)),
          1.3,
        );
        const nearFade = clamp01((z0 - NEAR) / (NEAR * 2));
        const alpha = fogFade * nearFade;
        if (alpha < 0.02) continue;

        const lit = b.heat * (0.82 + 0.18 * Math.sin(now * 0.0011 + b.phase));

        const ntl = project(x0, y0, z0);
        const ntr = project(x1, y0, z0);
        const nbr = project(x1, y1, z0);
        const nbl = project(x0, y1, z0);

        if (b.glass) {
          const ftl = project(x0, y0, z1);
          const ftr = project(x1, y0, z1);
          const fbr = project(x1, y1, z1);
          const fbl = project(x0, y1, z1);
          const edges: [Pt, Pt][] = [
            [ntl, ntr],
            [ntr, nbr],
            [nbr, nbl],
            [nbl, ntl],
            [ftl, ftr],
            [ftr, fbr],
            [fbr, fbl],
            [fbl, ftl],
            [ntl, ftl],
            [ntr, ftr],
            [nbr, fbr],
            [nbl, fbl],
          ];
          tracePoly(ctx, [ntl, ntr, nbr, nbl]);
          ctx.fillStyle = `rgba(255, 80, 80, ${0.04 * alpha})`;
          ctx.fill();
          ctx.beginPath();
          for (const [p, q] of edges) {
            ctx.moveTo(p[0], p[1]);
            ctx.lineTo(q[0], q[1]);
          }
          ctx.strokeStyle = `rgba(255, 210, 210, ${0.16 * alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          continue;
        }

        // Side faces (only the ones facing the camera), then the front face
        if (cam.y < y0) {
          drawFace(
            ctx,
            [ntl, ntr, project(x1, y0, z1), project(x0, y0, z1)],
            project(b.x, y0, z0),
            project(b.x, y0, z1),
            lit,
            alpha,
          );
        }
        if (cam.y > y1) {
          drawFace(
            ctx,
            [nbl, nbr, project(x1, y1, z1), project(x0, y1, z1)],
            project(b.x, y1, z0),
            project(b.x, y1, z1),
            lit * 0.35,
            alpha,
          );
        }
        if (cam.x < x0) {
          drawFace(
            ctx,
            [ntl, nbl, project(x0, y1, z1), project(x0, y0, z1)],
            project(x0, b.y, z0),
            project(x0, b.y, z1),
            lit * 0.85,
            alpha,
          );
        }
        if (cam.x > x1) {
          drawFace(
            ctx,
            [ntr, nbr, project(x1, y1, z1), project(x1, y0, z1)],
            project(x1, b.y, z0),
            project(x1, b.y, z1),
            lit * 0.85,
            alpha,
          );
        }
        drawFace(
          ctx,
          [ntl, ntr, nbr, nbl],
          project(b.x, y0, z0),
          project(b.x, y1, z0),
          lit * 0.3,
          alpha,
        );
      }

      // Bloom: shrink the scene twice, then add it back stretched and blurry
      gs.clearRect(0, 0, glowSmall.width, glowSmall.height);
      gs.drawImage(canvas, 0, 0, glowSmall.width, glowSmall.height);
      gw.clearRect(0, 0, glowWide.width, glowWide.height);
      gw.drawImage(glowSmall, 0, 0, glowWide.width, glowWide.height);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = 0.4 * glow;
      ctx.drawImage(glowSmall, 0, 0, w, h);
      ctx.globalAlpha = 0.5 * glow;
      ctx.drawImage(glowWide, 0, 0, w, h);
      ctx.restore();

      // Vignette + overall dimming
      const vig = ctx.createRadialGradient(
        cx,
        cy,
        h * 0.25,
        cx,
        cy,
        Math.max(w, h) * 0.75,
      );
      vig.addColorStop(0, `rgba(0, 0, 0, ${dim})`);
      vig.addColorStop(1, `rgba(0, 0, 0, ${Math.min(0.85, dim + 0.5)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    };

    const tick = (now: number) => {
      if (visible) render(now);
      raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = parent.clientWidth;
      h = parent.clientHeight;
      if (w === 0 || h === 0) return;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      glowSmall.width = Math.max(1, Math.ceil(w / 5));
      glowSmall.height = Math.max(1, Math.ceil(h / 5));
      glowWide.width = Math.max(1, Math.ceil(w / 16));
      glowWide.height = Math.max(1, Math.ceil(h / 16));

      f = h * 0.95;
      const n =
        w < 640
          ? Math.round(count * 0.5)
          : w < 1024
            ? Math.round(count * 0.75)
            : count;
      boxes = makeBoxes(n, w, h, f);
      if (reduced) render(performance.now());
    };

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      mouse.x = (e.clientX - rect.left) / rect.width - 0.5;
      mouse.y = (e.clientY - rect.top) / rect.height - 0.5;
    };
    const onLeave = () => {
      mouse.x = 0;
      mouse.y = 0;
    };
    const onMotionChange = () => {
      reduced = mq.matches;
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry ? entry.isIntersecting : true;
    });
    io.observe(canvas);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    mq.addEventListener("change", onMotionChange);
    resize();
    if (!reduced) raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      mq.removeEventListener("change", onMotionChange);
    };
  }, [count, speed, dim, glow]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 z-0 h-full w-full ${className}`}
      aria-hidden
    />
  );
}
