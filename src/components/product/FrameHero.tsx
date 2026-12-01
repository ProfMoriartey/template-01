"use client";

import { useEffect, useRef, useState } from "react";
import { frameScene, site, type Frame, type FrameFinish } from "@/content/site";
import { Slot } from "@/components/media/Slot";
import { gsap, prefersReducedMotion, SplitText } from "@/lib/gsap";
import { FINISH_VAR } from "@/lib/scenes";
import { Loupe } from "./Loupe";
import styles from "./Product.module.css";

const page = site.framePage;
export const sizeCode = (f: Frame) => `${f.size.lens}□${f.size.bridge}-${f.size.temple}`;

/**
 * Frame page hero: name, intro, key facts and finish swatches beside a large picture with the loupe.
 * Picking a finish redraws the picture (or swaps to that finish's photo) with a 0.5 s fade.
 * On load the name rises letter by letter through masks (0.03 s apart).
 */
export function FrameHero({ frame }: { frame: Frame }) {
  const [finish, setFinish] = useState<FrameFinish>(frame.finishes[0]);
  const name = useRef<HTMLHeadingElement>(null);
  const media = frame.photos?.[finish] ?? frameScene(frame, finish);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const split = new SplitText(name.current!, { type: "words, chars", mask: "chars" });
    const tween = gsap.from(split.chars, { yPercent: 110, duration: 0.8, ease: "power3.out", stagger: 0.03, delay: 0.1 });
    return () => {
      tween.kill();
      split.revert();
    };
  }, []);

  return (
    <section className={styles.hero} data-section="frame" data-label={site.frames.label} data-tone="night">
      <div className={styles.heroText}>
        <p className="label">
          <a href="/#frames" className={styles.back}>
            ← {site.frames.label}
          </a>{" "}
          / {frame.maker}
        </p>
        <h1 ref={name} className={`${styles.name} display`}>
          {frame.name}
        </h1>
        <p className={styles.intro}>{frame.intro}</p>
        <dl className={styles.meta}>
          <div>
            <dt className="label">Price</dt>
            <dd className="tnum">{frame.price}</dd>
          </div>
          <div>
            <dt className="label">Material</dt>
            <dd>{frame.material}</dd>
          </div>
          <div>
            <dt className="label">Size</dt>
            <dd className="tnum">{sizeCode(frame)}</dd>
          </div>
          <div>
            <dt className="label">Fit</dt>
            <dd>{page.fit[frame.fit]}</dd>
          </div>
        </dl>
        <div className={styles.swatches} role="group" aria-label={page.finish}>
          <span className="label">
            {page.finish}: {finish}
          </span>
          <div className={styles.swatchRow}>
            {frame.finishes.map((f) => (
              <button
                key={f}
                type="button"
                className={styles.swatch}
                data-finish={f}
                style={{ "--swatch": `var(${FINISH_VAR[f]})` } as React.CSSProperties}
                aria-pressed={f === finish}
                aria-label={f}
                onClick={() => setFinish(f)}
              />
            ))}
          </div>
        </div>
        <a href={page.book.href} className={styles.cta}>
          [{page.book.label}]
        </a>
      </div>
      <div className={styles.stage}>
        <Loupe hint={page.loupeHint}>
          <Slot key={finish} media={media} ratio="16 / 10" sizes="(max-width: 767px) 100vw, 60vw" className={styles.fadeIn} />
        </Loupe>
      </div>
    </section>
  );
}
