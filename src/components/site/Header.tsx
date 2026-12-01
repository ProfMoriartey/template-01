"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import styles from "./Header.module.css";

/** Local time in the shop's city, for the bottom bar */
function useClock() {
  const [now, setNow] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: site.timeZone });
    const update = () => setNow(fmt.format(new Date()));
    update();
    const id = setInterval(update, 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Fixed top and bottom bars. The colour follows the section under the top edge (data-tone on each
 * section), and the centre label types the current section name (data-label), 28 ms per letter.
 */
export function Header() {
  const label = useRef<HTMLSpanElement>(null);
  const [tone, setTone] = useState("night");
  const clock = useClock();

  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>("[data-section]")];
    let current = "";
    let timer = 0;
    const type = (text: string) => {
      clearInterval(timer);
      const el = label.current;
      if (!el) return;
      let i = 0;
      el.textContent = "";
      timer = window.setInterval(() => {
        i++;
        el.textContent = text.slice(0, i);
        if (i >= text.length) clearInterval(timer);
      }, 28);
    };
    const pick = () => {
      const probe = 24;
      const hit = sections.find((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= probe && r.bottom > probe;
      });
      if (!hit) return;
      setTone(hit.dataset.tone ?? "night");
      const text = hit.dataset.label ?? "";
      if (text !== current) {
        current = text;
        type(text);
      }
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
      clearInterval(timer);
    };
  }, []);

  return (
    <>
      <header className={styles.top} data-tone={tone}>
        <a href="/#top" className={styles.logo} aria-label={`${site.name}, back to top`}>
          <span aria-hidden="true">(o)(o)</span> {site.short}
          <span className={styles.logoSub}>Optics</span>
        </a>
        <span className={styles.section} aria-live="polite">
          <span ref={label} />
          <span className={styles.caret} aria-hidden="true" />
        </span>
        <a href={site.nav.book.href} className={styles.book}>
          [{site.nav.book.label}]
        </a>
      </header>
      <div className={styles.bottom} data-tone={tone} aria-hidden="true">
        <span>
          {site.contact.hours[0].days} {site.contact.hours[0].time}
        </span>
        <span className="tnum">
          {site.city} {clock}
        </span>
      </div>
    </>
  );
}
