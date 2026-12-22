import { EmptyState } from "../ui/empty-state";
import { formatFraction, internalHref, clampFraction } from "./format";
import styles from "./finance.module.css";

export interface RankingItem {
  id: string;
  label: string;
  description?: string;
  value: string;
  /** Share of the relevant total or comparison base, in the range 0–1. */
  fraction: number;
  valueDescription?: string;
  href?: string;
}

export interface RankingListProps {
  items: readonly RankingItem[];
  label: string;
  valueLabel?: string;
  variant?: "bar" | "compact";
}

export function RankingList({ items, label, valueLabel, variant = "bar" }: RankingListProps) {
  return (
    <section className={styles.ranking} data-variant={variant} aria-label={label}>
      <div className={styles.panelHeading}><h3>{label}</h3>{valueLabel && <span>{valueLabel}</span>}</div>
      {!items.length ? <EmptyState title="No ranked items" /> : (
        <ol className={styles.rankingList}>
          {items.map((item) => {
            const href = internalHref(item.href);
            const row = (
              <>
                <span className={styles.rankingName}>
                  <strong>{item.label}</strong>
                  {item.description && <small>{item.description}</small>}
                  <span className={styles.rankTrack} aria-hidden="true">
                    <span style={{ width: `${clampFraction(item.fraction) * 100}%` }} />
                  </span>
                </span>
                <span className={styles.rankValue}>
                  <strong>{item.value}</strong>
                  <small>{item.valueDescription ?? formatFraction(item.fraction)}</small>
                </span>
              </>
            );
            return <li key={item.id}>{href ? <a className={styles.rankRow} href={href}>{row}</a> : <div className={styles.rankRow}>{row}</div>}</li>;
          })}
        </ol>
      )}
    </section>
  );
}
