"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { gsap, prefersReducedMotion, ScrollTrigger, SplitText } from "@/lib/gsap";
import { clamp, damp, easeInOut, ramp } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { GlyphField } from "./glyphField";
import styles from "./Story.module.css";

/*
 * Hero and story share one pinned stage. Scroll progress is measured in screens (b):
 *
 *   exit      0 → 0.65   the rest of the subtitle slides apart and fades; the field and glass words fade
 *   swap   0.65 → 1.65   each mono letter of the phrase rolls into the display face (slot machine)
 *   scale  1.65 → 3.4    the phrase grows until it fills 96% of the width
 *   main    3.4 → 6.9    strip (0–15%): other words wipe out · grow (15–52%): the key word scales up
 *                        · wander (52–100%): its letters drift on a random curve with 40 ghost copies
 *   hold    6.9 → 7.4
 */
const DESKTOP = {
  exit: 0.65, exitShift: 0.5, swap: 1, swapOverlap: 0.95, swapSize: 0.9, scale: 1.75, fit: 0.96,
  screens: 4.5, hold: 0.5, stripEnd: 0.15, overlap: 0.5, growEnd: 0.52, wordWidth: 0.8,
  ghosts: 40, trailTime: 0.15, letterDelay: 0.05, tilt: 43, maxTilt: 7, ampX: 0.09, ampY: 0.32, points: 5,
};
const PHONE = { ...DESKTOP, exit: 0.5, swap: 0.8, scale: 1.2, screens: 3.5, hold: 0.3, wordWidth: 0.86, ghosts: 24, ampY: 0.22 };
type Config = typeof DESKTOP;

/** Glass words: tilt at rest, idle sway, pointer tilt, per-letter twist, scroll drift */
const GLASS = { rest: 8, sway: 15, tilt: 16, twist: 45, ease: 0.06, drift: 400, layers: 10 };
const TILT_WINDOW = 0.12;

const words = site.hero.words;
const [line1, line2] = site.hero.lines;
const phrase = site.story.phrase;
const phraseWords = phrase.split(" ");
const keyIndex = Math.max(0, phraseWords.findIndex((w) => w.toLowerCase() === site.story.word.toLowerCase()));
const keyWord = phraseWords[keyIndex].toUpperCase();
const rest = line1.slice(phrase.length);

/** Cells of the travelling line, grouped: words left of the key word, the key word, words right of it */
type Cell = { ch: string; space: boolean; side: -1 | 0 | 1 };
const cells: Cell[] = [];
phraseWords.forEach((w, wi) => {
  const side = wi < keyIndex ? -1 : wi > keyIndex ? 1 : 0;
  if (wi > 0) cells.push({ ch: " ", space: true, side: wi <= keyIndex ? -1 : 1 });
  for (const ch of w.toUpperCase()) cells.push({ ch, space: false, side });
});
const groups = ([-1, 0, 1] as const).map((side) => cells.map((c, i) => ({ ...c, i })).filter((c) => c.side === side));

export function Story() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sub1 = useRef<HTMLParagraphElement>(null);
  const sub2 = useRef<HTMLParagraphElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = section.current!;
    const st = stage.current!;
    const lineEl = line.current!;
    const wordEl = word.current!;
    const trailEl = trail.current!;
    const reduced = prefersReducedMotion();
    let disposed = false;
    let field: GlyphField | null = null;
    let cfg: Config = DESKTOP;
    let progress = 0;
    let visible = true;

    const subChars = [...sub1.current!.querySelectorAll<HTMLElement>("[data-c]")];
    const restEl = sub1.current!.querySelector<HTMLElement>("[data-rest]")!;
    const cellEls = [...lineEl.querySelectorAll<HTMLElement>("[data-cell]")];
    const olds = cellEls.map((c) => c.querySelector<HTMLElement>("[data-old]")!);
    const freshes = cellEls.map((c) => c.querySelector<HTMLElement>("[data-fresh]")!);
    const keyGroup = lineEl.querySelector<HTMLElement>("[data-key]")!;
    const wordLetters = [...wordEl.querySelectorAll<HTMLElement>("[data-l]")];
    const glassWords = [...glass.current!.querySelectorAll<HTMLElement>("[data-word]")];
    const glassLetters = glassWords.map((w) => [...w.querySelectorAll<HTMLElement>("[data-letter]")]);
    const glassRot = glassWords.map(() => ({ x: 0, y: 0 }));
    const glassTwist = glassLetters.map((ls) => ls.map(() => 0));

    // Ghost copies of the key word, outlined, trailing behind its letters
    let ghosts: HTMLElement[][] = [];
    const buildGhosts = () => {
      trailEl.innerHTML = "";
      ghosts = Array.from({ length: cfg.ghosts }, (_, n) => {
        const g = document.createElement("div");
        g.className = styles.ghost;
        g.style.opacity = String(0.25 + 0.75 * (1 - n / cfg.ghosts));
        g.innerHTML = wordEl.innerHTML;
        trailEl.appendChild(g);
        return [...g.querySelectorAll<HTMLElement>("[data-l]")];
      });
    };

    /* ---------- measuring ---------- */
    let M = {
      W: 0, H: 0, fs: 100, to: [] as number[], from: [] as number[], startSize: 10, natural: 0,
      startLeft: 0, startCy: 0, drop: 10, monoSize: 12, keyX: 0, keyY: 0, scale: 1, sideW: [] as number[],
    };
    const measure = () => {
      cfg = innerWidth < 768 ? PHONE : DESKTOP;
      const W = st.clientWidth;
      const H = st.clientHeight;
      const sr = st.getBoundingClientRect();
      // Final layout: display face only, natural widths, centred
      lineEl.dataset.mode = "final";
      lineEl.style.transform = "translate(-50%, -50%)";
      cellEls.forEach((c) => (c.style.width = ""));
      freshes.forEach((f) => (f.style.transform = ""));
      lineEl.style.fontSize = "100px";
      const fs = (W * cfg.fit * 100) / lineEl.getBoundingClientRect().width;
      lineEl.style.fontSize = `${fs}px`;
      const to = cellEls.map((c) => c.getBoundingClientRect().width);
      const kr = keyGroup.getBoundingClientRect();
      // Where each mono letter of the phrase sits in the subtitle
      const rects = subChars.map((c) => c.getBoundingClientRect());
      const from: number[] = [];
      let ci = 0;
      cells.forEach((c, i) => {
        if (c.space) {
          const prev = rects[ci - 1];
          const next = rects[ci];
          from[i] = prev && next ? next.left - prev.right : 8;
        } else from[i] = rects[ci++].width;
      });
      const u = from.reduce((a, b) => a + b, 0);
      const cSum = to.reduce((a, b) => a + b, 0);
      const startSize = fs * (u / cSum) * cfg.swapSize;
      const monoSize = parseFloat(getComputedStyle(subChars[0]).fontSize);
      M = {
        W, H, fs, to, from, startSize, natural: (cSum * startSize) / fs,
        startLeft: rects[0].left - sr.left, startCy: rects[0].top - sr.top + rects[0].height / 2,
        drop: 1.3 * startSize, monoSize,
        keyX: kr.left - sr.left + kr.width / 2, keyY: kr.top - sr.top + kr.height / 2,
        scale: Math.max(1, Math.min((W * cfg.wordWidth) / kr.width, (0.85 * H) / fs)),
        sideW: to,
      };
      olds.forEach((o) => (o.style.fontSize = `${monoSize}px`));
      wordEl.style.fontSize = `${fs}px`;
      sec.style.setProperty("--story-screens", String(totalScreens()));
      buildGhosts();
      lastKey = "";
    };
    const introScreens = () => cfg.exit + cfg.swap + cfg.scale;
    const totalScreens = () => introScreens() + cfg.screens - 1 + cfg.hold;

    /* ---------- wander path (Catmull-Rom through random points) ---------- */
    let path: { x: number; y: number }[] = [];
    const newPath = () => {
      let a = Math.random() * Math.PI * 2;
      path = [{ x: 0, y: 0 }];
      for (let i = 0; i < cfg.points; i++) {
        const r = 0.5 + Math.random() * 0.5;
        a += Math.PI * (0.5 + Math.random());
        path.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      path.push({ x: 0, y: 0 });
    };
    newPath();
    const point = (t: number) => {
      const l = clamp(t) * (path.length - 1);
      const i = Math.min(Math.floor(l), path.length - 2);
      const c = l - i;
      const p0 = path[Math.max(i - 1, 0)], p1 = path[i], p2 = path[i + 1], p3 = path[Math.min(i + 2, path.length - 1)];
      const cr = (k: "x" | "y") =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * c + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * c * c + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * c * c * c);
      return { x: M.W * cfg.ampX * clamp(cr("x"), -1, 1), y: M.H * cfg.ampY * clamp(cr("y"), -1, 1) };
    };
    // History of the wander value over time, so each letter can follow where the word was a moment ago
    const history: { t: number; v: number }[] = [];
    const past = (t: number) => {
      let i = history.length - 1;
      while (i > 0 && history[i].t > t) i--;
      const a = history[i], b = history[i + 1];
      if (!b || a.t > t) return a.v;
      return a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t);
    };
    const pose = (t: number) => {
      const s = point(past(t));
      const o = point(past(t - TILT_WINDOW));
      const vel = (s.x - o.x) / TILT_WINDOW / M.W;
      return { x: s.x, y: s.y, r: cfg.maxTilt * Math.tanh((vel * cfg.tilt) / cfg.maxTilt) };
    };
    const setPose = (el: HTMLElement, p: { x: number; y: number; r: number }) => {
      el.style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.r.toFixed(3)}deg)`;
    };

    /* ---------- render ---------- */
    let lastKey = "";
    let lastMove = -1;
    let lastMoveAt = 0;
    let pathUsed = false;
    let lastTime = 0;
    const render = (time: number) => {
      const dt = Math.min(0.1, time - lastTime || 0.016);
      lastTime = time;
      const b = progress * (totalScreens());
      const f = ramp(b, 0, cfg.exit);
      const m = ramp(b, cfg.exit, cfg.exit + cfg.swap);
      const v = easeInOut(ramp(b, cfg.exit + cfg.swap, introScreens()));
      const D = ramp(b - introScreens(), 0, cfg.screens - 1);
      const strip = clamp((D / cfg.stripEnd - 0.05) / 0.9);
      const grow = ramp(D, cfg.stripEnd, cfg.growEnd);
      const wander = ramp(D, cfg.growEnd, 1);

      // Hero layers
      if (field) field.exit = f;
      canvas.current!.style.opacity = String(1 - ramp(f, 0.4, 1));
      const shift = M.W * cfg.exitShift;
      restEl.style.transform = `translateX(${shift * f}px)`;
      restEl.style.opacity = String(1 - f);
      sub2.current!.style.transform = `translateX(${-shift * f}px)`;
      sub2.current!.style.opacity = String(1 - f);
      glass.current!.style.opacity = String(1 - f);
      updateGlass(dt, b);

      // Phrase leaves the subtitle and becomes the travelling line
      const resting = b < 0.002;
      sub1.current!.dataset.taken = resting ? "false" : "true";
      const isLine = grow === 0 && wander === 0;
      lineEl.style.visibility = resting || !isLine ? "hidden" : "visible";
      wordEl.style.visibility = !resting && !isLine ? "visible" : "hidden";

      if (!resting && isLine) {
        const swapping = m < 1;
        let width = M.natural;
        let size = M.startSize;
        let A = 0;
        if (swapping) {
          lineEl.dataset.mode = "swap";
          const l = M.startSize / M.fs;
          const r = cfg.swapOverlap;
          const uu = 1 / (1 + (cells.length - 1) * (1 - r));
          width = 0;
          cellEls.forEach((el, i) => {
            const s = easeInOut(clamp((m - i * uu * (1 - r)) / uu));
            const target = M.to[i] * l;
            const w = M.from[i] + (target - M.from[i]) * s;
            width += w;
            el.style.width = `${w}px`;
            olds[i].style.transform = `translateY(${M.drop * s}px)`;
            freshes[i].style.transform = `translateY(${-M.drop * (1 - s)}px)`;
          });
        } else {
          if (lineEl.dataset.mode !== "final") {
            lineEl.dataset.mode = "final";
            cellEls.forEach((el) => (el.style.width = ""));
          }
          size = M.startSize * Math.pow(M.fs / M.startSize, v);
          A = M.fs !== M.startSize ? (size - M.startSize) / (M.fs - M.startSize) : v;
          // Strip: every letter outside the key word wipes out of its own cell, outer letters first
          for (const side of [-1, 1] as const) {
            const list = groups[side === -1 ? 0 : 2].filter((c) => !c.space);
            const ordered = side === -1 ? list : [...list].reverse();
            const n = 1 / (1 + (ordered.length - 1) * (1 - cfg.overlap));
            ordered.forEach((c, k) => {
              const r = clamp((strip - k * n * (1 - cfg.overlap)) / n);
              freshes[c.i].style.transform = r ? `translateX(${side * 102 * r}%)` : "";
            });
          }
        }
        const key = `${size.toFixed(2)}|${width.toFixed(1)}|${A.toFixed(4)}`;
        if (key !== lastKey) {
          lastKey = key;
          lineEl.style.fontSize = `${size}px`;
          const dx = swapping ? M.startLeft + width / 2 - M.W / 2 : (M.startLeft + M.natural / 2 - M.W / 2) * (1 - A);
          const dy = (M.startCy - M.H / 2) * (1 - (swapping ? 0 : A));
          lineEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        }
      }

      // Key word: grows to fill the screen, then wanders
      history.push({ t: time, v: wander });
      const span = cfg.trailTime + cfg.letterDelay * (wordLetters.length - 1) + TILT_WINDOW;
      while (history.length > 2 && history[1].t < time - span) history.shift();
      if (wander !== lastMove) {
        lastMove = wander;
        lastMoveAt = time;
      }
      const settled = time - lastMoveAt > span + 0.1;
      if (wander > 0 && wander < 1) pathUsed = true;
      else if (pathUsed && settled) {
        pathUsed = false;
        newPath();
      }
      if (!isLine) {
        const k = Math.pow(M.scale, grow);
        const A2 = M.scale > 1 ? (k - 1) / (M.scale - 1) : grow;
        const x = M.keyX + (M.W / 2 - M.keyX) * A2;
        const y = M.keyY + (M.H / 2 - M.keyY) * A2;
        const tf = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        wordEl.style.fontSize = `${M.fs * k}px`;
        wordEl.style.transform = tf;
        wordLetters.forEach((el, i) => setPose(el, pose(time - i * cfg.letterDelay)));
        const trailing = grow === 1;
        trailEl.style.visibility = trailing ? "visible" : "hidden";
        if (trailing) {
          trailEl.style.fontSize = `${M.fs * k}px`;
          trailEl.style.transform = tf;
          ghosts.forEach((letters, n) => {
            const lag = ((n + 1) / ghosts.length) * cfg.trailTime;
            letters.forEach((el, i) => setPose(el, pose(time - lag - i * cfg.letterDelay)));
          });
        }
      } else trailEl.style.visibility = "hidden";
    };

    /* ---------- glass words ---------- */
    const updateGlass = (dt: number, b: number) => {
      const t = performance.now() / 1000;
      const nx = pointer.active ? clamp((pointer.x / innerWidth - 0.5) * 2, -1, 1) : 0;
      const ny = pointer.active ? clamp(-(pointer.y / innerHeight - 0.5) * 2, -1, 1) : 0;
      const k = reduced ? 1 : damp(GLASS.ease, dt);
      glassWords.forEach((el, i) => {
        const dir = i === 0 ? 1 : -1;
        const sway = reduced ? 0 : GLASS.sway;
        const ty = dir * GLASS.rest + nx * GLASS.tilt + Math.sin(0.5 * t + 2 * i) * sway;
        const tx = -dir * GLASS.rest * 0.5 - ny * GLASS.tilt + Math.cos(0.4 * t + 2 * i) * sway;
        glassRot[i].y += (ty - glassRot[i].y) * k;
        glassRot[i].x += (tx - glassRot[i].x) * k;
        const drift = dir * GLASS.drift * Math.min(b, 1.5);
        el.style.transform = `translateX(${drift}px) rotateX(${glassRot[i].x.toFixed(2)}deg) rotateY(${glassRot[i].y.toFixed(2)}deg)`;
        const letters = glassLetters[i];
        letters.forEach((le, j) => {
          const target = (letters.length > 1 ? 2 * (j / (letters.length - 1) - 0.5) : 0) * GLASS.twist * ny * dir;
          glassTwist[i][j] += (target - glassTwist[i][j]) * k;
          le.style.transform = `rotateX(${glassTwist[i][j].toFixed(2)}deg)`;
        });
      });
    };

    /* ---------- lifecycle ---------- */
    const tick = () => {
      if (visible) render(gsap.ticker.time);
    };
    let trigger: ScrollTrigger | null = null;
    let viewTrigger: ScrollTrigger | null = null;
    let split: SplitText | null = null;
    let ro: ResizeObserver | null = null;

    const start = () => {
      if (disposed) return;
      try {
        field = new GlyphField(canvas.current!, site.hero.symbols, site.hero.interval);
        field.still = reduced;
      } catch (err) {
        // No WebGL2 (or a driver refused the shader): the hero keeps its glass words and subtitle
        st.dataset.nofield = "";
        console.warn("Character field disabled:", err);
      }
      measure();
      if (reduced) {
        field?.draw();
        updateGlass(1, 0);
        return;
      }
      field?.setRunning(true);
      trigger = ScrollTrigger.create({
        trigger: sec,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => (progress = s.progress),
        onRefresh: (s) => (progress = s.progress),
      });
      viewTrigger = ScrollTrigger.create({
        trigger: sec,
        start: "top bottom",
        end: "bottom top",
        onToggle: (s) => {
          visible = s.isActive;
          field?.setRunning(s.isActive && progress * totalScreens() < cfg.exit + 0.2);
        },
        onUpdate: () => field?.setRunning(progress * totalScreens() < cfg.exit + 0.2),
      });
      gsap.ticker.add(tick);

      // Intro: glass words clear from a 50 px blur, then the subtitle rises through masks
      gsap.fromTo(glassWords, { filter: "blur(50px)", opacity: 0.4 }, { filter: "blur(0px)", opacity: 1, duration: 0.52, ease: "power1.inOut", stagger: 0.12, clearProps: "filter" });
      split = new SplitText(sub2.current!, { type: "lines", mask: "lines" });
      gsap.from([sub1.current!, ...split.lines], { yPercent: 110, duration: 0.9, ease: "power3.out", stagger: 0.08, delay: 0.3 });

      let timer = 0;
      ro = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          field?.resize();
          measure();
          ScrollTrigger.refresh();
        }, 150);
      });
      ro.observe(st);
    };
    document.fonts.ready.then(start);

    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
      trigger?.kill();
      viewTrigger?.kill();
      split?.revert();
      ro?.disconnect();
      field?.dispose();
      gsap.killTweensOf(glassWords);
    };
  }, []);

  return (
    <section ref={section} id="top" className={styles.story} data-section="story" data-label={site.nav.sections.hero} data-tone="night">
      <div ref={stage} className={styles.stage}>
        <canvas ref={canvas} className={styles.field} aria-hidden="true" />

        <div ref={glass} className={styles.glass} aria-hidden="true">
          {words.map((w, i) => (
            <div key={w} className={`${styles.glassWord} display`} data-word={i}>
              {[...w].map((ch, j) => (
                <span key={j} className={styles.glassLetter} data-letter>
                  {Array.from({ length: GLASS.layers }, (_, k) => (
                    <span key={k} className={styles.layer} style={{ "--k": k } as React.CSSProperties}>
                      {ch}
                    </span>
                  ))}
                </span>
              ))}
            </div>
          ))}
        </div>

        <h1 className="sr-only">
          {site.name}. {line1} {line2}
        </h1>
        <div className={styles.sub} aria-hidden="true">
          <div className={styles.mask}>
            <p ref={sub1} className={styles.sub1} data-taken="false">
              {[...phrase].map((ch, i) =>
                ch === " " ? (
                  <span key={i}> </span>
                ) : (
                  <span key={i} data-c className={styles.subChar}>
                    {ch}
                  </span>
                ),
              )}
              <span data-rest className={styles.rest}>
                {rest}
              </span>
            </p>
          </div>
          <p ref={sub2} className={styles.sub2}>
            {line2}
          </p>
        </div>

        <div ref={line} className={`${styles.line} display`} aria-hidden="true" data-mode="final">
          {groups.map((g, gi) => (
            <span key={gi} className={styles.group} data-key={gi === 1 ? "" : undefined}>
              {g.map((c) => (
                <span key={c.i} className={c.space ? `${styles.cell} ${styles.space}` : styles.cell} data-cell>
                  <span className={styles.old} data-old>
                    {c.space ? " " : c.ch}
                  </span>
                  <span className={styles.fresh} data-fresh>
                    {c.space ? " " : c.ch}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </div>

        <div ref={trail} className={`${styles.word} ${styles.trail} display`} aria-hidden="true" />
        <div ref={word} className={`${styles.word} display`} aria-hidden="true">
          {[...keyWord].map((ch, i) => (
            <span key={i} className={styles.wordLetter} data-l>
              {ch}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
