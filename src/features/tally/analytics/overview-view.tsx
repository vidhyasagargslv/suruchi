"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, ShoppingCart, TrendingUp } from "lucide-react";
import { AnalyticsSection, BarChart, MetricCard, MetricGrid, type ChartPoint, type CommonSeries } from "@/components/analytics";
import { EmptyState } from "@/components/ui/empty-state";
import type { BalanceParty, OverviewReport, SnapshotStatus } from "../contracts";
import { businessDate, outstandingAmount, reportTimestamp } from "../outstanding/format";
import { chartAmount, olderThanDay } from "./report-format";
import styles from "./reports.module.css";

const series: CommonSeries[] = [
  { id: "sales", label: "Sales invoices", tone: "gold" },
  { id: "purchases", label: "Purchase invoices", tone: "slate" },
];

function LargestBalances({ heading, side, currency, status, parties, checkedAt }: {
  heading: string; side: "receivables" | "payables"; currency: string; status: SnapshotStatus;
  parties: readonly BalanceParty[]; checkedAt: number;
}) {
  return (
    <section className={styles.panel} aria-label={heading}>
      <div className={styles.panelHeading}>
        <div><h3>{heading}</h3>{status.hasSnapshot && <p>As of {businessDate(status.asOfDate)}</p>}</div>
        <Link href={`/dashboard/${side}`}>View report</Link>
      </div>
      {status.hasSnapshot && <p className={styles.muted}>Tally capture: {reportTimestamp(status.capturedAt)}<br />
        Snapshot activation: {reportTimestamp(status.activatedAt)}</p>}
      {status.hasSnapshot && olderThanDay(status.capturedAt, checkedAt) &&
        <p className={styles.warning}>This Tally snapshot is more than 24 hours old.</p>}
      {!status.hasSnapshot ? (
        <EmptyState title="No confirmed snapshot" description="Tally has not activated a complete outstanding report for this side." />
      ) : parties.length ? (
        <ul className={styles.balanceList} role="list">
          {parties.map((party) => (
            <li key={party.key}>
              <div><Link href={`/dashboard/${side}?party=${encodeURIComponent(party.key)}`}>{party.name}</Link><small>{party.billCount} open {party.billCount === 1 ? "bill" : "bills"}</small></div>
              <div><strong>{outstandingAmount(party.pending, currency)}</strong>{chartAmount(party.overdue) > 0 && <small className={styles.overdue}>{outstandingAmount(party.overdue, currency)} overdue</small>}</div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No open rows" description="A zero balance has not been verified by Tally." />}
    </section>
  );
}

export function OverviewReportView({ report, checkedAt = 0 }: { report: OverviewReport; checkedAt?: number }) {
  const { currency, sales, purchases, receivables, payables } = report;
  const receivablesHaveRows = receivables.status.hasSnapshot && receivables.totals.billCount > 0;
  const payablesHaveRows = payables.status.hasSnapshot && payables.totals.billCount > 0;
  const points: ChartPoint[] = report.trends.map((p) => ({
    id: p.start,
    label: p.label,
    values: {
      sales: sales.invoices ? chartAmount(p.sales) : Number.NaN,
      purchases: purchases.invoices ? chartAmount(p.purchases) : Number.NaN,
    },
    displayValues: {
      sales: sales.invoices ? outstandingAmount(p.sales, currency) : "No invoices received",
      purchases: purchases.invoices ? outstandingAmount(p.purchases, currency) : "No invoices received",
    },
  }));

  return (
    <div className={styles.stack}>
      <MetricGrid>
        <MetricCard label="Receivables" icon={<ArrowDownLeft />} href="/dashboard/receivables" emphasis animate
          value={receivablesHaveRows ? outstandingAmount(receivables.totals.amount, currency) : "Unavailable"}
          detail={receivablesHaveRows ? `${outstandingAmount(receivables.totals.overdue, currency)} overdue` : receivables.status.hasSnapshot ? "No open rows; zero not verified" : "No confirmed snapshot"}
          tone={receivablesHaveRows && chartAmount(receivables.totals.overdue) > 0 ? "negative" : "neutral"}
          period={receivables.status.hasSnapshot ? `As of ${businessDate(receivables.status.asOfDate)}` : undefined} />
        <MetricCard label="Payables" icon={<ArrowUpRight />} href="/dashboard/payables" animate
          value={payablesHaveRows ? outstandingAmount(payables.totals.amount, currency) : "Unavailable"}
          detail={payablesHaveRows ? `${outstandingAmount(payables.totals.overdue, currency)} overdue` : payables.status.hasSnapshot ? "No open rows; zero not verified" : "No confirmed snapshot"}
          tone={payablesHaveRows && chartAmount(payables.totals.overdue) > 0 ? "negative" : "neutral"}
          period={payables.status.hasSnapshot ? `As of ${businessDate(payables.status.asOfDate)}` : undefined} />
        <MetricCard label="Sales invoices" icon={<TrendingUp />} href="/dashboard/sales" animate
          value={sales.invoices ? outstandingAmount(sales.gross, currency) : "Unavailable"}
          detail={sales.invoices ? `${sales.invoices} imported invoices` : "No invoices received"} period="Selected period" />
        <MetricCard label="Purchase invoices" icon={<ShoppingCart />} href="/dashboard/purchases" animate
          value={purchases.invoices ? outstandingAmount(purchases.gross, currency) : "Unavailable"}
          detail={purchases.invoices ? `${purchases.invoices} imported invoices` : "No invoices received"} period="Selected period" />
      </MetricGrid>
      <div className={styles.overviewGrid}>
        <AnalyticsSection title="Invoice trends"
          description={`${businessDate(report.from)} to ${businessDate(report.through)} · Imported Tally data only; coverage is unverified.`}>
          <BarChart label="Gross sales and purchase invoices" series={series} points={points} interactive animate
            emptyMessage="No invoices have been received for this period." />
          <p className={styles.muted}>Last received sales voucher: {reportTimestamp(sales.latestReceivedAt)}<br />
            Last received purchase voucher: {reportTimestamp(purchases.latestReceivedAt)}</p>
        </AnalyticsSection>
        <div className={styles.stack}>
          <LargestBalances heading="Largest customer balances" side="receivables" currency={currency} status={receivables.status} parties={receivables.largest} checkedAt={checkedAt} />
          <LargestBalances heading="Largest supplier balances" side="payables" currency={currency} status={payables.status} parties={payables.largest} checkedAt={checkedAt} />
        </div>
      </div>
    </div>
  );
}
