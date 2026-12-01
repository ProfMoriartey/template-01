import { findFrame, frameScene, site, type Frame, type Backdrop } from "@/content/site";
import { Slot } from "@/components/media/Slot";
import styles from "./Product.module.css";

const page = site.framePage;
const ALT_BACKDROPS: Backdrop[] = ["mist", "sand", "slate", "sage", "blush", "paper"];

/** The frame's story: a few short paragraphs under the hero */
export function FrameStory({ frame }: { frame: Frame }) {
  return (
    <section className={styles.story} data-section="about" data-label={site.frames.label} data-tone="paper">
      <p className="label">{frame.maker}</p>
      <div>
        {frame.story.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </section>
  );
}

/** Lens options with prices, the same on every frame page (edit in site.framePage.lenses) */
export function LensOptions() {
  return (
    <section className={styles.lensBlock} data-section="lenses" data-label={page.lensesTitle} data-tone="paper">
      <h2 className={`${styles.blockTitle} display`}>{page.lensesTitle}</h2>
      <ul className={styles.lensList}>
        {page.lenses.map((l) => (
          <li key={l.name}>
            <span className={styles.lensName}>{l.name}</span>
            <span className={styles.lensText}>{l.text}</span>
            <span className={`${styles.lensPrice} tnum`}>{l.price}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Three closer pictures: a crop of the main finish, then the other finishes on other backdrops */
export function FrameGallery({ frame }: { frame: Frame }) {
  const shots = [
    frame.photos?.[frame.finishes[0]] ?? frameScene(frame, frame.finishes[0], frame.backdrop, 1.9),
    ...frame.finishes.slice(1).map((f, i) => frame.photos?.[f] ?? frameScene(frame, f, ALT_BACKDROPS[(ALT_BACKDROPS.indexOf(frame.backdrop) + 2 + i) % ALT_BACKDROPS.length])),
  ].slice(0, 3);
  return (
    <section className={styles.gallery} data-section="gallery" data-label={page.galleryTitle} data-tone="paper">
      <h2 className="sr-only">{page.galleryTitle}</h2>
      {shots.map((m, i) => (
        <Slot key={i} media={m} ratio={i === 0 ? "4 / 5" : "1 / 1"} sizes="(max-width: 767px) 100vw, 33vw" />
      ))}
    </section>
  );
}

/** Other frames from the wall, linked */
export function RelatedFrames({ frame }: { frame: Frame }) {
  const items = frame.related.map(findFrame).filter((f) => f !== undefined);
  return (
    <section className={styles.related} data-section="related" data-label={page.relatedTitle} data-tone="paper">
      <h2 className={`${styles.blockTitle} display`}>{page.relatedTitle}</h2>
      <ul>
        {items.map((f) => (
          <li key={f.slug}>
            <a href={f.href} className={styles.relatedCard}>
              <Slot media={f.media} ratio="16 / 10" sizes="(max-width: 767px) 100vw, 33vw" />
              <span className={styles.relatedName}>{f.name}</span>
              <span className={`${styles.relatedMeta} tnum`}>
                {f.maker} · {f.price}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
