"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { Slot } from "@/components/media/Slot";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { clamp, cssVar, damp } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { mediaToCanvas } from "@/lib/scenes";
import { HELIX, Helix } from "./helix";
import styles from "./FrameWall.module.css";

const collections = site.frames.items;
const pad = (n: number) => String(n).padStart(2, "0");

/** One marquee line per collection, e.g. "ASTER / ACETATE / €190–240 / " */
function marqueeCanvas(text: string, lineH: number, dpr: number) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const font = `400 ${Math.round(lineH * 0.62 * dpr)}px ${getComputedStyle(document.body).fontFamily}`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + lineH * dpr);
  c.width = w;
  c.height = Math.ceil(lineH * dpr);
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.fillStyle = cssVar("--glow", "#9fdcff");
  ctx.fillText(text, 0, c.height / 2 + dpr);
  return c;
}

export function FrameWall() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const cells = useRef<HTMLSpanElement[]>([]);
  const name = useRef<HTMLSpanElement>(null);
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const st = stage.current!;
    // Reduced motion or no WebGL2: the real list below becomes a visible scroll-snap row
    const showList = () => (sec.dataset.fallback = "");
    if (prefersReducedMotion()) {
      showList();
      return;
    }
    let helix: Helix;
    try {
      helix = new Helix(canvas.current!, collections.length);
    } catch (err) {
      console.warn("Frame wall shown as a list:", err);
      showList();
      return;
    }
    let progress = 0;
    let active = -1;
    let lastPointer = "";
    let disposed = false;

    const layout = () => {
      const m = helix.layout(st.clientWidth, st.clientHeight, innerWidth < 768);
      helix.setMarquees(collections.map((c) => marqueeCanvas(`${c.name} / ${c.maker} / ${c.material} / ${c.price} / `.toUpperCase(), m.line, m.dpr)));
    };
    layout();
    sec.style.setProperty("--frames-screens", String(1 + (collections.length - 1) * HELIX.step + HELIX.hold));

    const setActive = (i: number, dir: number) => {
      if (i === active) return;
      const prev = Math.max(active, 0);
      active = i;
      const c = collections[i];
      if (counter.current) counter.current.textContent = `${pad(i + 1)}/${pad(collections.length)}`;
      if (name.current) name.current.textContent = `${c.name}, ${c.material}`;
      if (link.current) link.current.href = c.href;
      gsap.killTweensOf(helix.swap);
      Object.assign(helix.swap, { from: prev, to: i, f: 0, dir });
      gsap.to(helix.swap, { f: 1, duration: 0.7, ease: "power3.inOut" });
    };

    const setFocus = (i: number) => {
      if (i === helix.focus) return;
      const old = helix.cards[helix.focus];
      if (old) gsap.to(old, { hover: 0, duration: 0.6, ease: "power2.out", overwrite: true });
      helix.focus = i;
      st.dataset.focus = i >= 0 ? "true" : "false";
      const card = helix.cards[i];
      if (card) gsap.to(card, { hover: 1, duration: 0.6, ease: "power3.out", overwrite: true });
      gsap.to(helix, { dim: card ? HELIX.hoverDim : 1, duration: 0.6, ease: "power1.inOut", overwrite: true });
      if (card) setActive(i, i < active ? -1 : 1);
    };

    // Textures load one per frame once the section is near, so scrolling never stutters
    const load = async () => {
      const W = 1024;
      const H = Math.round(W / HELIX.ratio);
      for (let i = 0; i < collections.length && !disposed; i++) {
        const c = await mediaToCanvas(collections[i].media, W, H).catch(() => null);
        if (c && !disposed) helix.setCardImage(i, c);
        await new Promise((r) => requestAnimationFrame(r));
      }
    };
    const loadTrigger = ScrollTrigger.create({ trigger: sec, start: "top bottom+=100%", once: true, onEnter: () => void load() });

    const pin = ScrollTrigger.create({
      trigger: sec,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => (progress = s.progress),
      onRefresh: (s) => (progress = s.progress),
    });

    let last = 0;
    const tick = (time: number) => {
      const dt = Math.min(0.1, time - last || 0.016);
      last = time;
      const n = collections.length - 1;
      const run = n * HELIX.step;
      const free = run > 0 ? Math.min((progress * (run + HELIX.hold)) / run, 1) * n : 0;
      const target = Math.round(free);
      if (target !== active && helix.focus < 0) setActive(target, target > active ? 1 : -1);
      const prev = helix.position;
      helix.position += (free - helix.position) * damp(HELIX.follow, dt);
      const raw = (helix.position - prev) / dt;
      helix.velocity += (raw - helix.velocity) * 0.12;
      helix.time += dt;
      helix.marqueeShift += HELIX.marqueeSpeed * dt;

      // Hover: pick the card under the pointer (GPU id pass), only while the wall is nearly still
      const r = st.getBoundingClientRect();
      const inside = pointer.active && pointer.fine && pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      if (!inside || Math.abs(helix.velocity) > HELIX.hoverMaxSpeed) setFocus(-1);
      else {
        const key = `${pointer.x}|${pointer.y}|${helix.position.toFixed(3)}`;
        if (key !== lastPointer && Math.abs(helix.velocity) < HELIX.hoverMaxSpeed * 0.6) {
          lastPointer = key;
          setFocus(helix.pick(pointer.x - r.left, pointer.y - r.top));
        }
        if (helix.focus >= 0 && Math.abs(helix.focusBox(helix.focus).slot) > helix.metrics.W / 2 + helix.focusBox(helix.focus).halfW) setFocus(-1);
      }

      // Progress: one cell per collection, each filling in 11 steps
      collections.forEach((_, i) => {
        const fill = helix.focus >= 0 && i === active ? 1 : Math.round(11 * clamp(helix.position - i + 1)) / 11;
        const el = cells.current[i];
        if (el) el.style.transform = `scaleY(${Math.max(fill, 1 / 11)})`;
      });
      helix.render();
    };
    const view = ScrollTrigger.create({
      trigger: sec,
      start: "top bottom",
      end: "bottom top",
      onToggle: (s) => (s.isActive ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)),
    });

    const click = () => {
      if (helix.focus >= 0) location.assign(collections[helix.focus].href);
    };
    st.addEventListener("click", click);
    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        setFocus(-1);
        layout();
      }, 150);
    });
    ro.observe(st);

    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
      [pin, view, loadTrigger].forEach((t) => t.kill());
      st.removeEventListener("click", click);
      ro.disconnect();
      gsap.killTweensOf([helix, helix.swap, ...helix.cards]);
      helix.dispose();
    };
  }, []);

  return (
    <section ref={section} id="frames" className={styles.frames} data-section="frames" data-label={site.nav.sections.frames} data-tone="night">
      <div ref={stage} className={styles.stage} data-focus="false">
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        <div className={styles.ui}>
          <span ref={name} className={styles.name}>
            {collections[0].name}, {collections[0].material}
          </span>
          <span className={styles.progress} aria-hidden="true">
            <span ref={counter} className="tnum">
              01/{pad(collections.length)}
            </span>
            <span className={styles.cells}>
              {collections.map((c, i) => (
                <span key={c.slug} ref={(el) => void (el && (cells.current[i] = el))} />
              ))}
            </span>
          </span>
          <a ref={link} href={collections[0].href} className={styles.link}>
            [{site.frames.cta}]
          </a>
        </div>
      </div>

      {/* The collections as real HTML: read by screen readers, and the visible fallback without WebGL2 or with reduced motion */}
      <div className={styles.list}>
        <p className="label">{site.frames.label}</p>
        <h2 className="display">{site.frames.title}</h2>
        <ol>
          {collections.map((c) => (
            <li key={c.slug}>
              <a href={c.href}>
                <Slot media={c.media} ratio="8 / 5" sizes="(max-width: 767px) 80vw, 30vw" />
                <span className={styles.itemName}>{c.name}</span>
                <span className={styles.itemMeta}>
                  {c.material} · {c.price}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
