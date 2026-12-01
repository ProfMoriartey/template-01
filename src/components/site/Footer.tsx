import { site } from "@/content/site";
import { Eyes } from "./Eyes";
import styles from "./Footer.module.css";

const c = site.contact;

export function Footer() {
  return (
    <footer id="contact" className={styles.footer} data-section="contact" data-label={site.nav.sections.contact} data-tone="cobalt">
      <div className={styles.top}>
        <h2 className={styles.call}>
          {c.lines.map((l, i) => (
            <span key={l} className={i === 1 ? styles.tab : undefined}>
              {l}
            </span>
          ))}
        </h2>
        <dl className={styles.hours}>
          {c.hours.map((h) => (
            <div key={h.days}>
              <dt>{h.days}</dt>
              <dd className="tnum">{h.time}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Eyes label={c.eyesLabel} className={styles.eyes} />

      <div className={styles.bottom}>
        <address className={styles.col}>
          <span className="label">{c.label}</span>
          {c.address.map((a) => (
            <span key={a}>{a}</span>
          ))}
        </address>
        <div className={styles.col}>
          <span className="label">Contact</span>
          <a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>
          <a href={`mailto:${c.email}`}>{c.email}</a>
        </div>
        <div className={styles.col}>
          <span className="label">Follow</span>
          {c.social.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </div>
        <div className={styles.col}>
          <span className="label">Legal</span>
          {c.legal.map((s) => (
            <a key={s.label} href={s.href}>
              {s.label}
            </a>
          ))}
          <span>© {site.name}</span>
        </div>
      </div>
    </footer>
  );
}
