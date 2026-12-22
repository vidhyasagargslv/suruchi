import type { Metadata } from "next";
import Link from "next/link";
import {
  AnalyticsSection, BarChart, MetricCard, MetricGrid, PeriodSelector, ShareBreakdown, SummaryPanel,
} from "@/components/analytics";
import { BalanceTable } from "@/components/finance/balance-table";
import { InvoiceList } from "@/components/finance/invoice-list";
import { PartyBalanceList } from "@/components/finance/party-balance-list";
import { BillDetails } from "@/components/finance/bill-details";
import { PartyDetails } from "@/components/finance/party-details";
import { RankingList } from "@/components/finance/ranking-list";
import { GheePour, Sidebar, SyncStatus, WorkspaceHeader } from "@/components/shell";
import type { NavigationGroup } from "@/components/shell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusBadge } from "@/components/ui/status-badge";
import { balanceRows, formatMoney, invoice, materialShares, periods, points, ranking, series } from "./examples";
import styles from "./page.module.css";
import { MotionExamples } from "./motion-examples";

export const metadata: Metadata = { title: "Component library" };

const groups: readonly NavigationGroup[] = [
  { items: [{ label: "Overview", href: "/", icon: "overview" }] },
  {
    label: "Examples",
    items: [
      { label: "Receivables", href: "#financial-components", icon: "receivables" },
      { label: "Payables", href: "#financial-components", icon: "payables" },
      { label: "Sales", href: "#analytics-components", icon: "sales" },
      { label: "Purchases", href: "#analytics-components", icon: "purchases" },
    ],
  },
];

const swatches = [
  { label: "Page", token: "--background" },
  { label: "Surface", token: "--surface" },
  { label: "Ink", token: "--text" },
  { label: "Muted", token: "--muted" },
  { label: "Accent", token: "--accent" },
  { label: "Success", token: "--positive" },
  { label: "Warning", token: "--warning" },
  { label: "Danger", token: "--negative" },
] as const;

export default function ComponentGallery() {
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <Link href="/" className={styles.back}>Suruchi</Link>
          <ThemeToggle />
        </div>
        <h1>Component library</h1>
        <p>Reusable UI from the owner dashboard prototype. All records here are fictional examples, not live business data.</p>
      </header>
      <div className={styles.gallery}>
        <section className={styles.section} aria-labelledby="design-system">
          <h2 id="design-system">Design system</h2>
          <p className={styles.description}>
            Components share the same color roles, type, spacing, and focus styles in light and dark.
          </p>
          <ul className={styles.swatches}>
            {swatches.map(({ label, token }) => (
              <li key={token}>
                <span className={styles.swatch} aria-hidden="true" style={{ background: `var(${token})` }} />
                <span>{label} <code>{token}</code></span>
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.section} aria-labelledby="shell-components">
          <h2 id="shell-components">Navigation and illustration</h2>
          <div className={styles.stack}>
            <WorkspaceHeader breadcrumbs={[{ label: "Suruchi", href: "/" }, { label: "Components" }]} workspaceName="Suruchi" workspaceLabel="Component preview" />
            <div className={styles.grid}>
              <div className={styles.preview}>
                <h3>Sidebar</h3>
                <Sidebar groups={groups} footer={<SyncStatus />} />
              </div>
              <div className={styles.preview}>
                <h3>Replayable ghee illustration</h3>
                <GheePour />
              </div>
            </div>
          </div>
        </section>
        <section className={styles.section} aria-labelledby="ui-components">
          <h2 id="ui-components">Controls and states</h2>
          <div className={styles.stack}>
            <div className={styles.row}>
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="primary" disabled>Disabled</Button>
            </div>
            <div className={styles.row}>
              <Avatar name="Example Retailer" tone="gold" />
              <Avatar name="Sample Foods" tone="green" />
              <StatusBadge tone="neutral">Current</StatusBadge>
              <StatusBadge tone="positive">Settled</StatusBadge>
              <StatusBadge tone="warning">Due soon</StatusBadge>
              <StatusBadge tone="negative">Overdue</StatusBadge>
            </div>
            <div className={styles.row}>
              <SegmentedControl label="Balance status" options={[{ value: "all", label: "All" }, { value: "due", label: "Due" }]} defaultValue="all" />
              <Dialog title="Bill preview" trigger="Open modal"><p>This is a standalone dialog example.</p></Dialog>
              <Dialog title="Balance details" trigger="Open drawer" variant="drawer"><p>This is a standalone drawer example.</p></Dialog>
            </div>
            <EmptyState title="No matching balances" description="The empty variant works for filtered lists and tables." />
          </div>
        </section>
        <section className={styles.section} aria-labelledby="analytics-components">
          <h2 id="analytics-components">Metrics and charts</h2>
          <AnalyticsSection title="Examples" description="Series and values are supplied as props." actions={<PeriodSelector options={periods} defaultValue="month" />}>
            <div className={styles.stack}>
              <MetricGrid>
                <MetricCard label="Receivables" value={63500} format="inr" animate detail="Across 2 customers" emphasis />
                <MetricCard label="Settled" value={12000} format="inr" animate detail="In this example" tone="positive" />
                <MetricCard label="Overdue" value={12000} format="inr" animate detail="1 invoice" tone="negative" />
              </MetricGrid>
              <SummaryPanel animate primary={{ label: "Outstanding", value: 63500, format: "inr" }} metrics={[
                { label: "Current", value: 51500, format: "inr" },
                { label: "Overdue", value: 12000, format: "inr", tone: "negative" },
              ]} />
              <BarChart label="Sales and purchases" series={series} points={points} formatValue={formatMoney} interactive animate />
              <MotionExamples />
              <BarChart animate label="Sales trend" series={series.slice(0, 1)} points={points} formatValue={formatMoney} />
              <div className={styles.grid}>
                <ShareBreakdown label="Purchase mix" items={materialShares} format="inr" variant="donut" animate />
                <ShareBreakdown label="Purchase share" items={materialShares} format="inr" variant="bars" animate />
              </div>
              <ShareBreakdown label="Purchase share (stacked)" items={materialShares} format="inr" variant="stacked" animate />
            </div>
          </AnalyticsSection>
        </section>
        <section className={styles.section} aria-labelledby="financial-components">
          <h2 id="financial-components">Balances and invoices</h2>
          <div className={styles.stack}>
            <BalanceTable rows={balanceRows} partyLabel="Customer" />
            <div className={styles.grid}>
              <div className={styles.preview}>
                <h3>Party details</h3>
                <PartyDetails party={{ name: "Example Retailer", city: "Hyderabad", outstanding: 36000, overdue: 12000, bills: [invoice] }} direction="receivable" />
              </div>
              <div className={styles.preview}>
                <h3>Invoice detail</h3>
                <BillDetails bill={invoice} direction="payable" variant="invoice" />
              </div>
            </div>
            <div className={styles.grid}>
              <PartyBalanceList parties={balanceRows} title="Top balances" />
              <InvoiceList bills={[invoice]} title="Latest invoices" variant="latest" />
            </div>
            <div className={styles.grid}>
              <RankingList label="Material ranking" items={ranking} variant="bar" />
              <RankingList label="Material ranking (compact)" items={ranking} variant="compact" />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
