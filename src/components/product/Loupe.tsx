"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./Loupe.module.css";

/*
 * A magnifying loupe over a picture (Canvas 2D).
 *
 * - The picture under the pointer is redrawn 2.2× larger inside a circle of 96 px.
 * - The loupe follows the pointer with a 0.12 s lag and grows in or shrinks away over about 0.3 s.
 * - Its rim darkens toward the edge like thick glass, with a lit edge and a highlight at the upper left
 *   (the same key light as the drawn pictures) and four measuring ticks with a centre cross.
 * - On touch it appears while a finger is down, lifted 120 px above the finger so it is not hidden.
 */
export const LOUPE = { radius: 96, zoom: 2.2, lag: 0.12, grow: 0.3, touchLift: 120 };

export function Loupe({ children, hint }: { children: ReactNode; hint?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const target = { x: 0, y: 0, on: false };
    const pos = { x: 0, y: 0, s: 0 };
    let raf = 0;
    let last = 0;
    let running = false;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const resize = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    /** The picture to magnify: the drawn canvas, or the photo (cropped to cover like the slot) */
    const source = () => el.querySelector<HTMLCanvasElement>("canvas[role=img]") ?? el.querySelector<HTMLImageElement>("img");
    const drawSource = (src: HTMLCanvasElement | HTMLImageElement) => {
      if (src instanceof HTMLCanvasElement) {
        ctx.drawImage(src, 0, 0, W, H);
        return;
      }
      const s = Math.max(W / src.naturalWidth, H / src.naturalHeight);
      const iw = src.naturalWidth * s;
      const ih = src.naturalHeight * s;
      ctx.drawImage(src, (W - iw) / 2, (H - ih) / 2, iw, ih);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
      last = now;
      const k = 1 - Math.exp(-dt / LOUPE.lag);
      if (pos.s < 0.01) {
        pos.x = target.x;
        pos.y = target.y;
      }
      pos.x += (target.x - pos.x) * k;
      pos.y += (target.y - pos.y) * k;
      pos.s += ((target.on ? 1 : 0) - pos.s) * (1 - Math.exp(-dt / (LOUPE.grow / 3)));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const src = source();
      const r = LOUPE.radius * pos.s;
      if (src && r > 1) {
        const { x, y } = pos;
        // Drop shadow under the glass
        ctx.save();
        ctx.shadowColor = "rgba(8,12,28,0.45)";
        ctx.shadowBlur = 24;
        ctx.shadowOffsetX = 6;
        ctx.shadowOffsetY = 10;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.restore();
        // Magnified picture
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.translate(x, y);
        ctx.scale(LOUPE.zoom, LOUPE.zoom);
        ctx.translate(-x, -y);
        drawSource(src);
        ctx.restore();
        // Glass: darker toward the rim, a lit edge at the upper left
        const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
        g.addColorStop(0, "rgba(10,16,40,0)");
        g.addColorStop(1, "rgba(10,16,40,0.38)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
        rim.addColorStop(0, "rgba(255,255,255,0.95)");
        rim.addColorStop(0.5, "rgba(190,215,235,0.45)");
        rim.addColorStop(1, "rgba(20,26,51,0.9)");
        ctx.lineWidth = 3;
        ctx.strokeStyle = rim;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.beginPath();
        ctx.ellipse(x - r * 0.45, y - r * 0.5, r * 0.22, r * 0.08, -0.7, 0, Math.PI * 2);
        ctx.fill();
        // Measuring ticks and centre cross
        ctx.strokeStyle = "rgba(20,26,51,0.55)";
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
          ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x + 6, y);
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 6);
        ctx.stroke();
      }
      if (!target.on && pos.s < 0.005) {
        running = false;
        ctx.clearRect(0, 0, W, H);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const lift = e.pointerType === "touch" ? LOUPE.touchLift : 0;
      target.x = e.clientX - r.left;
      target.y = e.clientY - r.top - lift;
      if (e.pointerType !== "touch" || e.buttons) target.on = true;
      wake();
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        el.setPointerCapture(e.pointerId);
        move(e);
        target.on = true;
      }
    };
    const off = () => {
      target.on = false;
      wake();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    const up = (e: PointerEvent) => {
      if (e.pointerType === "touch") off();
    };
    el.addEventListener("pointerleave", off);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", off);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerleave", off);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", off);
    };
  }, []);

  return (
    <div ref={box} className={styles.loupe}>
      {children}
      <canvas ref={canvas} className={styles.glass} aria-hidden="true" />
      {hint && <span className={`${styles.hint} label`}>{hint}</span>}
    </div>
  );
}
