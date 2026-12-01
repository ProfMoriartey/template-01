"use client";

import Lenis from "lenis";
import { useEffect, type ReactNode } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { trackPointer } from "@/lib/pointer";

let current: Lenis | null = null;

/** The active smooth-scroll instance, or null (reduced motion, or not mounted yet). */
export const getLenis = () => current;

/** Scrolls to a y position or an element, smoothly when Lenis runs. */
export function scrollToTarget(target: number | HTMLElement, offset = 0) {
  if (current) {
    current.scrollTo(target, { offset });
    return;
  }
  const y = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: y + offset, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/**
 * Lenis smooth scrolling on GSAP's ticker, plus smooth in-page #links.
 * lerp 0.05 with a mouse (each frame closes 5% of the gap, a long glide that suits the pinned scenes),
 * 0.09 on touch screens where the finger already gives momentum.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.ready = "";
    trackPointer();
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const id = decodeURIComponent(url.hash.slice(1));
      const el = id && id !== "top" ? document.getElementById(id) : null;
      if (!el && id !== "top") return;
      e.preventDefault();
      scrollToTarget(el ?? 0);
      history.replaceState(null, "", id === "top" ? location.pathname : `#${id}`);
    };
    document.addEventListener("click", onClick);

    if (prefersReducedMotion()) return () => document.removeEventListener("click", onClick);

    const touch = matchMedia("(pointer: coarse)").matches;
    const instance = new Lenis({ lerp: touch ? 0.09 : 0.05, wheelMultiplier: 1, anchors: false, allowNestedScroll: true, autoRaf: false });
    instance.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    current = instance;

    return () => {
      document.removeEventListener("click", onClick);
      gsap.ticker.remove(tick);
      instance.destroy();
      if (current === instance) current = null;
    };
  }, []);

  return <>{children}</>;
}
