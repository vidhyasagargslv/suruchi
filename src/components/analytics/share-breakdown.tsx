import type { CSSProperties } from "react";
import { Reveal } from "@/components/motion/reveal";
import { CountUp } from "./count-up";
import { formatMetricNumber, type MetricNumberFormat } from "./metric-format";
import { chartColor, finiteValue, formatPercentage, getDonutFill, type ChartTone } from "./chart-data";
import styles from "./analytics.module.css";

export interface ShareItem {
  id: string;
  label: string;
  value: number;
  detail?: string;
  tone?: ChartTone;
}

export interface ShareBreakdownProps {
  label: string;
  items: readonly ShareItem[];
  variant?: "donut" | "bars" | "stacked";
  totalLabel?: string;
  format?: MetricNumberFormat;
  formatValue?: (value: number) => string;
  animate?: boolean;
  emptyMessage?: string;
}

/** Renders a composition of non-negative values; zero-sized categories remain in its list. */
export function ShareBreakdown({
  label, items, variant = "donut", totalLabel = "Total", format = "decimal", formatValue,
  animate = false, emptyMessage = "No breakdown data yet.",
}: ShareBreakdownProps) {
  const visibleItems = items.filter(({ value }) => finiteValue(value) !== null && value >= 0);
  const total = visibleItems.reduce((sum, { value }) => sum + value, 0);
  if (!visibleItems.length || !Number.isFinite(total)) {
    return <figure className={styles.chart}><figcaption>{label}</figcaption><p className={styles.empty}>{emptyMessage}</p></figure>;
  }

  const segments = visibleItems.map((item, index) => ({
    ...item,
    share: total > 0 ? item.value / total : 0,
    color: chartColor(index, item.tone),
  }));
  const filledSegments = segments.filter(({ share }) => share > 0);
  const fill = getDonutFill(filledSegments);
  const formatAmount = formatValue ?? ((value: number) => formatMetricNumber(value, format));
  const displayTotal = animate && !formatValue ? <CountUp value={total} format={format} /> : formatAmount(total);
  const content = (
    <>
      <figcaption>{label}</figcaption>
      <div className={styles.breakdown} data-variant={variant}>
        {variant === "donut" ? (
          <div className={styles.donut}>
            <span
              className={styles.donutFill}
              aria-hidden="true"
              style={fill ? { background: `conic-gradient(${fill})` } : undefined}
            />
            <div className={styles.donutCenter}><span>{totalLabel}</span><strong>{displayTotal}</strong></div>
          </div>
        ) : (
          <p className={styles.breakdownTotal}><span>{totalLabel}</span><strong>{displayTotal}</strong></p>
        )}
        {variant === "stacked" && (
          <div className={styles.stack} aria-hidden="true">
            {filledSegments.map(({ id, share, color }) => (
              <span key={id} style={{ background: color, flexBasis: `${share * 100}%` }} />
            ))}
          </div>
        )}
        <ul className={styles.shareRows}>
          {segments.map(({ id, label, value, detail, share, color }) => (
            <li key={id} className={styles.shareRow}>
              <span className={styles.swatch} style={{ background: color }} aria-hidden="true" />
              <div className={styles.shareName}><strong>{label}</strong>{detail && <small>{detail}</small>}</div>
              <div className={styles.shareAmount}><strong>{formatAmount(value)}</strong><small>{formatPercentage(share)}</small></div>
              {variant === "bars" && (
                <div className={styles.shareTrack} aria-hidden="true">
                  <span style={{ "--share-width": `${share * 100}%`, background: color } as CSSProperties} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
  return animate ? (
    <Reveal as="figure" className={styles.chart}>{content}</Reveal>
  ) : <figure className={styles.chart}>{content}</figure>;
}
