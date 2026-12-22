import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { CountUp } from "./count-up";
import { formatMetricNumber, type MetricNumberFormat } from "./metric-format";
import styles from "./analytics.module.css";

export type MetricTone = "neutral" | "positive" | "negative" | "warning";

export interface MetricDatum {
  label: string;
  value: ReactNode;
  /** Applies to numeric values only. Pass a ratio for the percent format. */
  format?: MetricNumberFormat;
  detail?: ReactNode;
  period?: ReactNode;
  tone?: MetricTone;
}

export interface MetricCardProps extends MetricDatum {
  emphasis?: boolean;
  animate?: boolean;
  icon?: ReactNode;
  href?: string;
}

function MetricValue({ value, format = "count", animate }: { value: ReactNode; format?: MetricNumberFormat; animate?: boolean }) {
  if (typeof value !== "number") return value;
  return animate && Number.isFinite(value)
    ? <CountUp value={value} format={format} />
    : formatMetricNumber(value, format);
}

function MetricContent({ label, value, format, detail, period, tone, icon, href, animate }: MetricCardProps) {
  return (
    <>
      <span className={styles.metricLabel}>
        {icon && <span aria-hidden="true" className={styles.metricIcon}>{icon}</span>}
        {label}
        {href && <ChevronRight aria-hidden="true" className={styles.metricArrow} />}
      </span>
      <strong className={styles.metricValue} data-tone={detail == null ? tone : undefined}>
        <MetricValue value={value} format={format} animate={animate} />
      </strong>
      {detail != null && <span className={styles.metricDetail} data-tone={tone}>{detail}</span>}
      {period != null && <span className={styles.metricPeriod}>{period}</span>}
    </>
  );
}

/** Use href only when the entire metric navigates to a related view. */
export function MetricCard({ href, emphasis, animate = false, ...metric }: MetricCardProps) {
  const inner = <MetricContent {...metric} href={href} animate={animate} />;
  const card = href ? (
    <Link className={styles.metricCard} data-emphasis={emphasis || undefined} href={href}>{inner}</Link>
  ) : (
    <div className={styles.metricCard} data-emphasis={emphasis || undefined}>{inner}</div>
  );
  return animate ? <Reveal className={styles.metricReveal}>{card}</Reveal> : card;
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className={styles.metricGrid}>{children}</div>;
}

export function SummaryPanel({ primary, metrics, animate = false }: { primary: MetricDatum; metrics: readonly MetricDatum[]; animate?: boolean }) {
  const panel = (
    <dl className={styles.summaryPanel}>
      {[primary, ...metrics].map(({ label, value, format, detail, period, tone }, index) => (
        <div key={label} className={styles.summaryMetric} data-primary={index === 0 || undefined}>
          <dt>{label}</dt>
          <dd className={styles.metricValue} data-tone={detail == null ? tone : undefined}>
            <MetricValue value={value} format={format} animate={animate} />
          </dd>
          {detail != null && <dd className={styles.metricDetail} data-tone={tone}>{detail}</dd>}
          {period != null && <dd className={styles.metricPeriod}>{period}</dd>}
        </div>
      ))}
    </dl>
  );
  return animate ? <Reveal>{panel}</Reveal> : panel;
}

export function AnalyticsSection({
  title, description, actions, children,
}: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <header className={styles.sectionHeading}>
        <div>
          <h2>{title}</h2>
          {description != null && <div className={styles.sectionDescription}>{description}</div>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}
