import { findCare, site, type Care } from "@/content/site";
import styles from "./Care.module.css";

const labels = site.care.labels;

/** Who it suits and who it does not, set like a chart: + and − */
export function CareFit({ item }: { item: Care }) {
  return (
    <section className={styles.fit} data-section="fit" data-label={labels.goodFor} data-tone="paper">
      <div>
        <h2 className="label">{labels.goodFor}</h2>
        <ul data-mark="+">
          {item.goodFor.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="label">{labels.notFor}</h2>
        <ul data-mark="−">
          {item.notFor.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="label">{labels.aftercare}</h2>
        <ul data-mark="→">
          {item.aftercare.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </div>
      <p className={styles.disclaimer}>{site.care.disclaimer}</p>
    </section>
  );
}

/** Questions as native disclosure widgets: keyboard and screen reader friendly with no script */
export function CareFaq({ item }: { item: Care }) {
  return (
    <section className={styles.faq} data-section="faq" data-label={labels.faq} data-tone="paper">
      <h2 className={`${styles.blockTitle} display`}>{labels.faq}</h2>
      <div>
        {item.faq.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Other exams and surgeries, as large text links */
export function CareRelated({ item }: { item: Care }) {
  const items = item.related.map(findCare).filter((c) => c !== undefined);
  return (
    <section className={styles.relatedCare} data-section="related" data-label={labels.related} data-tone="night">
      <h2 className="label">{labels.related}</h2>
      <ul>
        {items.map((c) => (
          <li key={c.slug}>
            <a href={`/care/${c.slug}`}>
              <span className="display">{c.name}</span>
              <span className="label">{c.kind === "surgery" ? "Surgery" : "Exam"} · {c.meta.find((m) => m.label === "Price" || m.label === "Consultation" || m.label === "Referral")?.value}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
