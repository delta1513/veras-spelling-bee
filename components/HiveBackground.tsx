"use client";

import { useEffect, useRef } from "react";

const R = 32; // hexagon radius (centre to corner)
const W = Math.sqrt(3) * R; // column spacing
const H = 1.5 * R; // row spacing
const SPEED = 12; // pixels per second
const FILL_CHANCE = 0.2;

/** Same cell always gives the same answer, so the hive is endless and stable. */
function filled(col: number, row: number) {
  let h = (col * 374761393 + row * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296 < FILL_CHANCE;
}

/** An endless honeycomb that drifts as if we fly toward the top-right. */
export default function HiveBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;

    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Camera moves up and right, so the hive slides down and left.
      const d = still ? 0 : (t / 1000) * SPEED;
      const camX = d;
      const camY = -d;

      const row0 = Math.floor(camY / H) - 1;
      const row1 = Math.ceil((camY + h) / H) + 1;
      const col0 = Math.floor(camX / W) - 1;
      const col1 = Math.ceil((camX + w) / W) + 1;

      for (let row = row0; row <= row1; row++) {
        const shift = row & 1 ? W / 2 : 0;
        for (let col = col0; col <= col1; col++) {
          const cx = col * W + shift - camX;
          const cy = row * H - camY;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i + Math.PI / 6;
            ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
          }
          ctx.closePath();
          if (filled(col, row)) {
            ctx.globalAlpha = 0.5;
            // Glossy honey, like the cells of the progress trail.
            const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
            g.addColorStop(0, "#ffd966");
            g.addColorStop(1, "#f2a20c");
            ctx.fillStyle = g;
            ctx.fill();
            ctx.strokeStyle = "#d9a11e";
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.save();
            ctx.translate(cx - R * 0.27, cy - R * 0.38);
            ctx.rotate(-Math.PI / 6);
            ctx.beginPath();
            ctx.ellipse(0, 0, R * 0.28, R * 0.16, 0, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
            ctx.fill();
            ctx.restore();
            ctx.globalAlpha = 1;
          } else {
            ctx.strokeStyle = "rgba(255, 200, 61, 0.3)";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full bg-[color:var(--color-hive)]"
    />
  );
}
