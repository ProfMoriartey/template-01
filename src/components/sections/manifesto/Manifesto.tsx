"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { clamp, seeded } from "@/lib/math";
import styles from "./Manifesto.module.css";

/*
 * Rows of two repeating phrases that type themselves in behind a blinking block cursor as you
 * scroll, hold, then fold away letter by letter. Everything is real text (one span per letter).
 *
 * Time is counted in "units" scrubbed by scroll. Each run of letters starts at
 * row × 8.5 + random × 10 units, blinks its cursor for 6 units, then shows one letter per unit.
 * The fold starts at row × 3 + random × 12 units; each letter slides left into the one before it
 * over 5 units. Random numbers are seeded (7), so the pattern is the same on every visit.
 * The pinned stage spends 3 screens typing, 0.4 full, 4 folding and 0.1 empty.
 */
const LINES = {
  rows: 12, rowsPhone: 28,
  margin: 80, marginPhone: 50,
  leading: 3, leadingPhone: 1.48,
  gap: 1.15, // em between phrases
  edge: 0.8, // a letter cut by the screen edge is kept only if 80% of it shows
  seed: 7,
  lineDelay: 8.5, jitter: 10, split: 0.7,
  blink: 6, blinkTime: 0.1, tail: 1,
  blockW: 0.5, blockH: 0.72, // em
  exitDelay: 3, exitJitter: 12, foldOverlap: 5,
  typeScreens: 3, fullScreens: 0.4, exitScreens: 4, holdScreens: 0.1,
};
const SCREENS = LINES.typeScreens + LINES.fullScreens + LINES.exitScreens + LINES.holdScreens;

type Char = { el: HTMLElement; inner: HTMLElement; x: number; w: number; shown: boolean; fold: number };
type Run = { start: number; exit: number; chars: Char[]; block: HTMLElement; count: number; pos: number; on: boolean };

const phrases = site.manifesto.phrases;

export function Manifesto() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const rowsBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const st = stage.current!;
    const box = rowsBox.current!;
    const reduced = prefersReducedMotion();
    let runs: Run[] = [];
    let typeUnits = 1;
    let exitUnits = 1;
    let blockY = 0;
    let blockShift = 0;
    let lastFold = -1;
    let progress = 0;

    const phraseEl = (text: string, chars: Char[] | null) => {
      const p = document.createElement("span");
      p.className = styles.phrase;
      for (const ch of text) {
        if (ch === " ") {
          p.append(" ");
          continue;
        }
        const c = document.createElement("span");
        c.className = styles.char;
        const inner = document.createElement("span");
        inner.className = styles.inner;
        inner.textContent = ch;
        c.appendChild(inner);
        p.appendChild(c);
        chars?.push({ el: c, inner, x: 0, w: 0, shown: false, fold: 0 });
      }
      return p;
    };

    const build = () => {
      const phone = innerWidth < 768;
      const rows = phone ? LINES.rowsPhone : LINES.rows;
      const margin = phone ? LINES.marginPhone : LINES.margin;
      const leading = phone ? LINES.leadingPhone : LINES.leading;
      const W = st.clientWidth;
      const H = st.clientHeight;
      // Line height so the rows exactly fill the screen between the margins
      const lineH = (H - 2 * margin) / (rows - 1 + 0.75 / leading);
      const size = lineH / leading;
      box.innerHTML = "";
      box.style.setProperty("--size", `${size}px`);
      box.style.setProperty("--line", `${lineH}px`);
      box.style.setProperty("--gap", `${LINES.gap * size}px`);
      box.style.setProperty("--block-w", `${LINES.blockW * size}px`);
      box.style.setProperty("--block-h", `${LINES.blockH * size}px`);
      blockY = (lineH - LINES.blockH * size) / 2;
      blockShift = LINES.blockW * size;

      // Width of each phrase (plus its gap) and its letter positions
      const widths: number[] = [];
      const letterX: number[][] = [];
      phrases.forEach((ph) => {
        const tmp: Char[] = [];
        const el = phraseEl(ph, tmp);
        box.appendChild(el);
        const r = el.getBoundingClientRect();
        widths.push(r.width + LINES.gap * size);
        letterX.push(tmp.map((c) => c.el.getBoundingClientRect().left - r.left));
        el.remove();
      });
      const rand = seeded(LINES.seed);
      const used: number[] = phrases.map(() => 0);
      runs = [];

      for (let i = 0; i < rows; i++) {
        // Desktop: the phrases follow each other along one endless line, each row starting W further on.
        // Phone: one phrase per row, each row starting one letter later than the last row with that phrase.
        const order = phone ? [i % phrases.length] : phrases.map((_, k) => k);
        const loop = order.reduce((a, k) => a + widths[k], 0);
        let s = i * W;
        if (phone) {
          const k = order[0];
          const xs = letterX[k];
          s = xs[used[k]++ % xs.length];
        }
        const row = document.createElement("div");
        row.className = styles.row;
        row.style.top = `${margin - lineH / 2 + i * lineH}px`;
        const inner = document.createElement("div");
        inner.className = styles.rowInner;
        let p = Math.floor(s / loop) * loop - s;
        let first: number | null = null;
        const rowPhrases: Char[][] = [];
        for (let f = 0; p < W; f++) {
          const k = order[f % order.length];
          if (p + widths[k] > 0) {
            const chars: Char[] = [];
            inner.appendChild(phraseEl(phrases[k], chars));
            rowPhrases.push(chars);
            if (first === null) first = p;
          }
          p += widths[k];
        }
        inner.style.transform = `translateX(${first ?? 0}px)`;
        row.appendChild(inner);
        box.appendChild(row);

        const left = row.getBoundingClientRect().left;
        let run: Run | null = null;
        rowPhrases.forEach((chars) => {
          chars.forEach((c) => {
            const r = c.el.getBoundingClientRect();
            c.x = r.left - left;
            c.w = r.width;
          });
          const visible = chars.filter((c) => {
            const keep = (Math.min(c.x + c.w, W) - Math.max(c.x, 0)) / c.w >= LINES.edge;
            if (!keep) c.el.classList.add(styles.cut);
            return keep;
          });
          if (!visible.length) return;
          if (!run || (visible[0] === chars[0] && chars[0].x >= 0 && rand() < LINES.split)) {
            const block = document.createElement("span");
            block.className = styles.block;
            row.appendChild(block);
            run = { start: i * LINES.lineDelay + rand() * LINES.jitter, exit: i * LINES.exitDelay + rand() * LINES.exitJitter, chars: [], block, count: 0, pos: -1, on: false };
            runs.push(run);
          }
          run.chars.push(...visible);
        });
      }
      runs.forEach((r) => r.chars.forEach((c) => c.el.classList.add(styles.off)));
      typeUnits = Math.max(1, ...runs.map((r) => r.start + LINES.blink + r.chars.length + LINES.tail));
      exitUnits = Math.max(1, ...runs.map((r) => r.exit + r.chars.length - 1 + LINES.foldOverlap));
      lastFold = -1;
      render(0);
    };

    const render = (time: number) => {
      const scroll = progress * SCREENS;
      const type = clamp(scroll / LINES.typeScreens);
      const exit = clamp((scroll - LINES.typeScreens - LINES.fullScreens) / LINES.exitScreens);
      const typed = reduced || exit > 0 ? typeUnits : type > 0 ? type * typeUnits : -1;
      const blinkOn = Math.floor(time / LINES.blinkTime) % 2 === 0;

      for (const r of runs) {
        const n = r.chars.length;
        const step = typed - r.start - LINES.blink;
        const blinking = typed >= r.start && step < 0;
        const index = step < 0 ? -1 : Math.min(Math.floor(step), n);
        const on = !reduced && (blinking ? blinkOn : step >= 0 && step < n + LINES.tail);
        const count = Math.min(index + 1, n);
        if (count !== r.count) {
          for (let k = Math.min(count, r.count); k < Math.max(count, r.count); k++) r.chars[k].el.classList.toggle(styles.off, k >= count);
          r.count = count;
        }
        if (on && count !== r.pos) {
          const c = r.chars[Math.min(count, n - 1)];
          r.pos = count;
          r.block.style.transform = `translate(${c.x + (c.w - blockShift) / 2 + (count === n ? c.w : 0)}px, ${blockY}px)`;
        }
        if (on !== r.on) {
          r.on = on;
          r.block.classList.toggle(styles.on, on);
        }
      }

      if (exit !== lastFold) {
        lastFold = exit;
        const at = exit * exitUnits;
        for (const r of runs)
          r.chars.forEach((c, k) => {
            const f = exit > 0 ? clamp((at - r.exit - k) / LINES.foldOverlap) : 0;
            if (f === c.fold) return;
            c.fold = f;
            c.inner.style.transform = f > 0 && f < 1 ? `translateX(${-f * c.w}px)` : "";
            c.inner.style.visibility = f >= 1 ? "hidden" : "";
          });
      }
    };

    let ready = false;
    const tick = () => {
      if (ready) render(gsap.ticker.time);
    };
    let pin: ScrollTrigger | null = null;
    let view: ScrollTrigger | null = null;
    let ro: ResizeObserver | null = null;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      build();
      ready = true;
      if (reduced) return;
      sec.style.setProperty("--lines-screens", String(SCREENS));
      pin = ScrollTrigger.create({ trigger: sec, start: "top top", end: "bottom bottom", onUpdate: (s) => (progress = s.progress), onRefresh: (s) => (progress = s.progress) });
      view = ScrollTrigger.create({ trigger: sec, start: "top bottom", end: "bottom top", onToggle: (s) => (s.isActive ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)) });
      let timer = 0;
      let lastW = innerWidth;
      ro = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (innerWidth === lastW && innerWidth < 768) return; // phone toolbars change height only
          lastW = innerWidth;
          build();
        }, 200);
      });
      ro.observe(st);
    });

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      pin?.kill();
      view?.kill();
      ro?.disconnect();
      box.innerHTML = "";
    };
  }, []);

  return (
    <section ref={section} id="manifesto" className={styles.manifesto} data-section="manifesto" data-label={site.nav.sections.manifesto} data-tone="paper">
      <h2 className="sr-only">{site.manifesto.label}</h2>
      <p className="sr-only">{site.manifesto.summary}</p>
      <div ref={stage} className={styles.stage}>
        <div ref={rowsBox} className={`${styles.rows} display`} aria-hidden="true" />
      </div>
    </section>
  );
}
