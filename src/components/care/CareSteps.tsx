"use client";

import { useEffect, useRef } from "react";
import { site, type Care } from "@/content/site";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import styles from "./Care.module.css";

/**
 * The steps of an exam or surgery, in order. A line down the left fills with scroll
 * (from when the list's top reaches 70% of the screen to when its bottom reaches 40%),
 * and each step's number turns cobalt as the line passes it.
 */
export function CareSteps({ item }: { item: Care }) {
  const list = useRef<HTMLOListElement>(null);
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      fill.current!.style.transform = "scaleY(1)";
      return;
    }
    const el = list.current!;
    const rows = [...el.querySelectorAll<HTMLElement>("li")];
    const t = ScrollTrigger.create({
      trigger: el,
      start: "top 70%",
      end: "bottom 40%",
      scrub: true,
      onUpdate: (s) => {
        gsap.set(fill.current, { scaleY: s.progress });
        const y = s.progress * el.offsetHeight;
        rows.forEach((r) => (r.dataset.on = r.offsetTop <= y ? "true" : "false"));
      },
    });
    return () => t.kill();
  }, []);

  return (
    <section className={styles.steps} data-section="steps" data-label={site.care.labels.steps} data-tone="paper">
      <h2 className={`${styles.blockTitle} display`}>{site.care.labels.steps}</h2>
      <div className={styles.stepWrap}>
        <span className={styles.track} aria-hidden="true">
          <span ref={fill} className={styles.fill} />
        </span>
        <ol ref={list} className={styles.stepList}>
        {item.steps.map((s, i) => (
          <li key={s.title} data-on="false">
            <span className={`${styles.num} tnum`} aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className={styles.stepBody}>
              <h3>{s.title}</h3>
              <p className={`${styles.time} label`}>{s.time}</p>
              <p>{s.text}</p>
            </div>
          </li>
        ))}
        </ol>
      </div>
    </section>
  );
}
