"use client";

import { useEffect, useRef } from "react";
import { site, type Care } from "@/content/site";
import { GlyphField } from "@/components/sections/story/glyphField";
import { gsap, prefersReducedMotion, ScrollTrigger, SplitText } from "@/lib/gsap";
import styles from "./Care.module.css";

const care = site.care;

/**
 * Care page hero: the home page's letter field, with this treatment's own chart symbols,
 * behind the name, intro and key facts. The field shrinks away as the hero scrolls off
 * and only draws while the hero is on screen.
 */
export function CareHero({ item }: { item: Care }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    let field: GlyphField | null = null;
    let trigger: ScrollTrigger | null = null;
    let split: SplitText | null = null;
    let ro: ResizeObserver | null = null;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      try {
        field = new GlyphField(canvas.current!, item.symbols, site.hero.interval);
      } catch (err) {
        console.warn("Character field disabled:", err);
        return;
      }
      field.still = reduced;
      if (reduced) {
        field.draw();
      } else {
        trigger = ScrollTrigger.create({
          trigger: section.current!,
          start: "top top",
          end: "bottom top",
          onUpdate: (s) => field && (field.exit = s.progress),
          onToggle: (s) => field?.setRunning(s.isActive),
        });
        field.setRunning(true);
        split = new SplitText(title.current!, { type: "words, chars", mask: "chars" });
        gsap.from(split.chars, { yPercent: 110, duration: 0.8, ease: "power3.out", stagger: 0.025, delay: 0.1 });
      }
      let timer = 0;
      ro = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          field?.resize();
          if (reduced) field?.draw();
        }, 150);
      });
      ro.observe(section.current!);
    });
    return () => {
      cancelled = true;
      trigger?.kill();
      split?.revert();
      ro?.disconnect();
      field?.dispose();
    };
  }, [item.symbols]);

  return (
    <section ref={section} className={styles.hero} data-section="care" data-label={item.kind === "surgery" ? "Surgery" : "Eye care"} data-tone="night">
      <canvas ref={canvas} className={styles.field} aria-hidden="true" />
      <div className={styles.heroText}>
        <p className="label">
          <a href="/#services" className={styles.back}>
            ← {care.label}
          </a>{" "}
          / {item.kind === "surgery" ? "Surgery" : "Exam"}
        </p>
        <h1 ref={title} className={`${styles.title} display`}>
          {item.name}
        </h1>
        <p className={styles.intro}>{item.intro}</p>
        <dl className={styles.meta}>
          {item.meta.map((m) => (
            <div key={m.label}>
              <dt className="label">{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>
        <a href={care.book.href} className={styles.cta}>
          [{care.book.label}]
        </a>
      </div>
    </section>
  );
}
