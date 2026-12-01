"use client";

import { useEffect, useRef } from "react";
import { cssVar, seeded } from "@/lib/math";

/*
 * Trails of chart letters crawling around the open panel (Canvas 2D).
 * Each snake's head moves `speed` px per 1/60 s and turns by a random walk of ±`turn` rad;
 * letters sit `spacing` px apart along the path the head has drawn, each rotated to its heading.
 * Snakes wrap around the edges.
 */
const SNAKES = [
  { letters: "EEEEEEEEE", speed: 2, turn: 0.15, spacing: 30 },
  { letters: "CDHKNORSVZ", speed: 1.8, turn: 0.2, spacing: 26 },
  { letters: "----------", speed: 2.5, turn: 0.1, spacing: 18 },
  { letters: "+++++++", speed: 3, turn: 0.25, spacing: 34, accent: true },
];

export function Snakes({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !active || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d")!;
    const rand = seeded(3);
    const dpr = Math.min(2, devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    const resize = () => {
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
    };
    resize();
    const snakes = SNAKES.map((s) => ({ ...s, x: rand() * W, y: rand() * H, a: rand() * Math.PI * 2, trail: [] as { x: number; y: number; a: number }[] }));
    const ink = cssVar("--ink", "#141a33");
    const cobalt = cssVar("--cobalt", "#2d4bff");
    const mono = getComputedStyle(document.body).fontFamily;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const k = Math.min(3, (now - last) / (1000 / 60));
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `500 15px ${mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const s of snakes) {
        s.a += (rand() - 0.5) * 2 * s.turn * k;
        s.x = (s.x + Math.cos(s.a) * s.speed * k + W) % W;
        s.y = (s.y + Math.sin(s.a) * s.speed * k + H) % H;
        s.trail.unshift({ x: s.x, y: s.y, a: s.a });
        const need = Math.ceil((s.letters.length * s.spacing) / Math.max(0.5, s.speed)) + 2;
        if (s.trail.length > need) s.trail.length = need;
        ctx.fillStyle = s.accent ? cobalt : ink;
        let dist = 0;
        let li = 0;
        for (let i = 1; i < s.trail.length && li < s.letters.length; i++) {
          const p = s.trail[i];
          const q = s.trail[i - 1];
          const step = Math.hypot(p.x - q.x, p.y - q.y);
          if (step > 50) continue; // wrapped across an edge
          dist += step;
          if (dist >= li * s.spacing) {
            ctx.save();
            ctx.globalAlpha = 0.75 * (1 - li / s.letters.length) + 0.15;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.a);
            ctx.fillText(s.letters[li], 0, 0);
            ctx.restore();
            li++;
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [active]);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}
