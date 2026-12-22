import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./analytics.module.css";

export type MetricTone = "neutral" | "positive" | "negative" | "warning";

export interface MetricDatum {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  period?: ReactNode;
  tone?: MetricTone;
}

export interface MetricCardProps extends MetricDatum {
  emphasis?: boolean;
  icon?: ReactNode;
  href?: string;
}

function MetricContent({ label, value, detail, period, tone, icon, href }: MetricCardProps) {
  return (
    <>
      <span className={styles.metricLabel}>
        {icon && <span aria-hidden="true" className={styles.metricIcon}>{icon}</span>}
        {label}
        {href && <ChevronRight aria-hidden="true" className={styles.metricArrow} />}
      </span>
      <strong className={styles.metricValue} data-tone={detail == null ? tone : undefined}>{value}</strong>
      {detail != null && <span className={styles.metricDetail} data-tone={tone}>{detail}</span>}
      {period != null && <span className={styles.metricPeriod}>{period}</span>}
    </>
  );
}

/** Use href only when the entire metric navigates to a related view. */
export function MetricCard({ href, emphasis, ...metric }: MetricCardProps) {
  const inner = <MetricContent {...metric} href={href} />;
  return href ? (
    <Link className={styles.metricCard} data-emphasis={emphasis || undefined} href={href}>{inner}</Link>
  ) : (
    <div className={styles.metricCard} data-emphasis={emphasis || undefined}>{inner}</div>
  );
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className={styles.metricGrid}>{children}</div>;
}

export function SummaryPanel({ primary, metrics }: { primary: MetricDatum; metrics: readonly MetricDatum[] }) {
  return (
    <dl className={styles.summaryPanel}>
      {[primary, ...metrics].map(({ label, value, detail, period, tone }, index) => (
        <div key={label} className={styles.summaryMetric} data-primary={index === 0 || undefined}>
          <dt>{label}</dt>
          <dd className={styles.metricValue} data-tone={detail == null ? tone : undefined}>{value}</dd>
          {detail != null && <dd className={styles.metricDetail} data-tone={tone}>{detail}</dd>}
          {period != null && <dd className={styles.metricPeriod}>{period}</dd>}
        </div>
      ))}
    </dl>
  );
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
