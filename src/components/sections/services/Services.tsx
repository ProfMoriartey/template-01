"use client";

import { useEffect, useRef, useState } from "react";
import { site, type Service } from "@/content/site";
import { Slot } from "@/components/media/Slot";
import { Magnetic } from "@/components/motion/Magnetic";
import { gsap, prefersReducedMotion, SplitText } from "@/lib/gsap";
import { getLenis } from "@/components/motion/SmoothScroll";
import { Snakes } from "./Snakes";
import styles from "./Services.module.css";

const { items } = site.services;

/** Slots around the panel edge where the drifting words appear (percent of the panel) */
const WORD_SLOTS = [
  [22, 7], [48, 5], [74, 8], [86, 46], [70, 90], [16, 88],
];

/**
 * Three service cards. At rest each picture is blurred (14 px) and dimmed; hover or focus clears it,
 * tints it cobalt and types its label. A card opens a panel that wipes open from the middle (0.7 s),
 * with the title rising letter by letter, two side pictures, drifting words and crawling letter trails.
 */
export function Services() {
  const [open, setOpen] = useState<Service | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const el = panel.current!;
    const reduced = prefersReducedMotion();
    getLenis()?.stop();
    closeBtn.current?.focus({ preventScroll: true });
    const title = el.querySelector<HTMLElement>("[data-title]")!;
    const split = new SplitText(title, { type: "chars", mask: "chars" });
    if (!reduced) {
      gsap.fromTo(el, { clipPath: "inset(50% 0% 50% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power3.inOut" });
      gsap.from(split.chars, { yPercent: 110, duration: 0.6, ease: "power3.out", stagger: 0.03, delay: 0.35 });
      gsap.from(el.querySelectorAll("[data-rise]"), { y: 18, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.06, delay: 0.5 });
    }
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      split.revert();
      getLenis()?.start();
      opener.current?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <section id="services" className={styles.services} data-section="services" data-label={site.nav.sections.services} data-tone="paper">
      <div className={styles.head}>
        <p className="label">{site.services.label}</p>
        <h2 className={`${styles.title} display`}>{site.services.title}</h2>
      </div>

      <ul className={styles.cards}>
        {items.map((s) => (
          <li key={s.id}>
            <Magnetic className={styles.magnet}>
              <button
                type="button"
                className={styles.card}
                aria-haspopup="dialog"
                aria-label={`${s.title}: ${s.intro}`}
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setOpen(s);
                }}
              >
                <span className={styles.picture}>
                  <Slot media={s.media} ratio="1 / 1" sizes="(max-width: 767px) 60vw, 22vw" />
                  <span className={styles.tint} aria-hidden="true" />
                </span>
                <span className={styles.cardLabel} aria-hidden="true">
                  {[...s.label].map((ch, i) => (
                    <span key={i} style={{ transitionDelay: `${i * 25}ms` }}>
                      {ch}
                    </span>
                  ))}
                </span>
              </button>
            </Magnetic>
          </li>
        ))}
      </ul>
      <p className={`${styles.hint} label`}>{site.services.hint}</p>

      {open && (
        <div ref={panel} className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="service-title" data-lenis-prevent>
          <Snakes active />
          <div className={styles.side} data-side="left" aria-hidden="true">
            <Slot media={open.side[0]} ratio="3 / 4" sizes="22vw" />
          </div>
          <div className={styles.side} data-side="right" aria-hidden="true">
            <Slot media={open.side[1]} ratio="3 / 4" sizes="22vw" />
          </div>
          <div className={styles.words} aria-hidden="true">
            {open.words.map((w, i) => (
              <span key={w} className={styles.word} style={{ left: `${WORD_SLOTS[i % WORD_SLOTS.length][0]}%`, top: `${WORD_SLOTS[i % WORD_SLOTS.length][1]}%`, animationDelay: `${i * 1.4}s`, animationDuration: `${open.words.length * 1.4}s` }}>
                {w}
              </span>
            ))}
          </div>

          <div className={styles.body}>
            <h3 id="service-title" className={styles.panelTitle} data-title>
              {open.title}
            </h3>
            <p className={styles.intro} data-rise>
              {open.intro}
            </p>
            {open.body.map((p) => (
              <p key={p} className={styles.text} data-rise>
                {p}
              </p>
            ))}
            <dl className={styles.facts} data-rise>
              {open.facts.map((f) => (
                <div key={f.label}>
                  <dt className="label">{f.label}</dt>
                  <dd className="tnum">{f.value}</dd>
                </div>
              ))}
            </dl>
            {open.href && (
              <a href={open.href} className={styles.more} data-rise>
                [{site.care.cta}]
              </a>
            )}
            {open.duochrome && (
              <figure className={styles.duo} data-rise>
                <div className={styles.duoStrip} aria-hidden="true">
                  <span>E C O</span>
                  <span>E C O</span>
                </div>
                <figcaption className="label">Duochrome test: which side looks sharper?</figcaption>
              </figure>
            )}
          </div>

          <Magnetic className={styles.closeWrap}>
            <button ref={closeBtn} type="button" className={styles.close} onClick={() => setOpen(null)} aria-label="Close">
              [X]
            </button>
          </Magnetic>
        </div>
      )}
    </section>
  );
}
