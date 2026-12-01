"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Media } from "@/content/site";
import { drawScene } from "@/lib/scenes";
import styles from "./Slot.module.css";

/**
 * An image slot. A photo ({ type: "image" }) is shown as is; a scene ({ type: "scene" }) is drawn
 * in code when it comes near the screen and redrawn after a resize.
 */
export function Slot({ media, ratio = "4 / 3", sizes = "33vw", className = "" }: { media: Media; ratio?: string; sizes?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || media.type !== "scene") return;
    let last = "";
    let visible = false;
    let timer = 0;
    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      const key = `${w}x${h}`;
      if (!w || !h || key === last) return;
      last = key;
      drawScene(el, media, w, h);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) draw();
      },
      { rootMargin: "50% 0px" },
    );
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => visible && draw(), 150);
    });
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [media]);

  return (
    <div className={`${styles.slot} ${className}`} style={{ aspectRatio: ratio }}>
      {media.type === "image" ? (
        <Image src={media.src} alt={media.alt} fill sizes={sizes} className={styles.img} />
      ) : (
        <canvas ref={canvas} className={styles.canvas} role="img" aria-label={media.alt} />
      )}
    </div>
  );
}
