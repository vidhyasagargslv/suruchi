"use client";

import { Download } from "lucide-react";
import { AnalyticsSection, BarChart, PeriodSelector, SummaryPanel, type ChartPoint, type CommonSeries } from "@/components/analytics";
import { RankingList } from "@/components/finance/ranking-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { periods, type InvoiceReport, type PeriodFilter } from "../contracts";
import { businessDate, csvText, outstandingAmount, reportTimestamp, type CsvCell } from "../outstanding/format";
import { InvoiceDetails } from "./invoice-details";
import { chartAmount, priorNote, shareOf } from "./report-format";
import styles from "./reports.module.css";

const periodOptions = periods.map((period) => ({ value: String(period), label: `${period}D` }));
const series: CommonSeries[] = [{ id: "gross", label: "Gross invoice amount", tone: "gold" }];

function downloadInvoices(report: InvoiceReport) {
  const rows: CsvCell[][] = [
    ["Invoice number", "Voucher date", "Reference", "Party", "Voucher type", "Gross amount", "Currency"].map((text) => ({ text })),
    ...report.invoices.map((row): CsvCell[] => [
      { text: row.number ?? "" }, { text: row.date }, { text: row.reference ?? "" }, { text: row.party ?? "" },
      { text: row.type ?? "" }, { decimal: row.gross ?? "" }, { text: report.currency },
    ]),
  ];
  const href = URL.createObjectURL(new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = `suruchi-${report.entity === "sales_invoice" ? "sales" : "purchase"}-invoices-page.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function InvoiceReportView({ report, filters, onFiltersChange }: {
  report: InvoiceReport; filters: PeriodFilter; onFiltersChange: (changes: Partial<PeriodFilter>) => void;
}) {
  const purchase = report.entity === "purchase_invoice";
  const { summary, currency, ranking, rankTotal } = report;
  const bucket = report.trend.find((point) => point.start === report.bucket);
  const scopedLabel = bucket ? bucket.label : "Entire selected period";
  const fullPeriod = `${businessDate(report.from)} to ${businessDate(report.through)}`;
  const chart: ChartPoint[] = summary.invoices ? report.trend.map((point) => ({
    id: point.start,
    label: point.label,
    values: { gross: chartAmount(point.amount) },
    displayValues: { gross: outstandingAmount(point.amount, currency) },
  })) : [];
  const chooseBucket = (id: string | null) => onFiltersChange({ bucket: id, page: 1 });
  const rankItems = ranking.map((item) => {
    const share = shareOf(item.amount, rankTotal);
    return {
      id: item.key,
      label: item.name,
      description: `${item.count} ${item.count === 1 ? "invoice" : "invoices"}`,
      value: outstandingAmount(item.amount, currency),
      fraction: share ?? 0,
      valueDescription: share == null ? "Share unavailable" : undefined,
    };
  });
  const pageCount = report.pageSize > 0 ? Math.max(1, Math.ceil(report.totalInvoices / report.pageSize)) : 1;
  const page = filters.page;

  return (
    <div className={styles.stack}>
      <SummaryPanel animate
        primary={{
          label: purchase ? "Imported purchase invoice value" : "Imported sales invoice value",
          value: summary.invoices ? outstandingAmount(summary.gross, currency) : "Unavailable",
          detail: summary.invoices ? "Gross amount; import coverage unverified" : "No invoices received for this period",
          period: fullPeriod,
        }}
        metrics={[
          { label: "Imported invoices", value: summary.invoices ? summary.invoices : "None received" },
          { label: purchase ? "Reported suppliers" : "Reported customers", value: summary.invoices ? summary.parties : "Unavailable" },
          { label: "Imported prior period", value: summary.priorInvoices ? outstandingAmount(summary.priorGross, currency) : "Unavailable", detail: priorNote(summary) },
        ]} />
      <AnalyticsSection title={purchase ? "Purchase invoice trend" : "Sales invoice trend"}
        actions={<PeriodSelector label="Report period" options={periodOptions} value={String(filters.period)}
          onValueChange={(value) => {
            const period = periods.find((entry) => String(entry) === value);
            if (period) onFiltersChange({ period, bucket: null, page: 1 });
          }} />}
        description={purchase ? "Tally supplies purchase invoices here, not purchase orders." : "Gross invoice values, not net sales or cash receipts."}>
        <BarChart label="Imported invoices by date" series={series} points={chart} interactive animate
          selectedPointId={report.bucket} onPointSelect={chooseBucket} emptyMessage="No imported invoices to chart." />
        <p className={styles.muted}>Last received voucher: {reportTimestamp(summary.latestReceivedAt)}. The receipt time is not a coverage guarantee.</p>
      </AnalyticsSection>
      <section className={styles.filters} aria-label="Invoice detail filters">
        <label>
          <span>Invoice detail scope</span>
          <select value={report.bucket ?? ""} onChange={(event) => chooseBucket(event.currentTarget.value || null)}>
            <option value="">Entire selected period</option>
            {report.trend.map((point) => <option value={point.start} key={point.start}>{point.label}</option>)}
          </select>
        </label>
        <p className={styles.muted} aria-live="polite">Rankings, invoices and CSV: {scopedLabel}. Summary remains for the full period.</p>
      </section>
      <div className={styles.detailsGrid}>
        <div className={styles.stack}>
          <SegmentedControl label="Rank by" options={[
            { label: purchase ? "Suppliers" : "Customers", value: "party" },
            { label: purchase ? "Materials" : "Products", value: "item" },
          ]} value={filters.rankBy} onValueChange={(value) => onFiltersChange({ rankBy: value === "item" ? "item" : "party" })} />
          <RankingList label={filters.rankBy === "party" ? (purchase ? "Top suppliers" : "Top customers") : (purchase ? "Top materials" : "Top products")}
            valueLabel={filters.rankBy === "party" ? "Gross invoice value" : "Eligible item line value"} items={rankItems} />
          <p className={styles.muted}>{filters.rankBy === "party"
            ? "Exact party names are grouped when stable identities aren’t supplied."
            : "Shares use the eligible item line total, not the gross invoice total. Unavailable lines aren’t estimated."}</p>
        </div>
        <section className={styles.panel} aria-label="Latest invoices">
          <div className={styles.panelHeading}>
            <div><h3>Latest invoices</h3><p>{report.totalInvoices} imported in scope</p></div>
            <Button size="small" disabled={!report.invoices.length} onClick={() => downloadInvoices(report)}>
              <Download size={15} aria-hidden="true" /> Export shown CSV
            </Button>
          </div>
          {report.invoices.length ? report.invoices.map((invoice) => (
            <InvoiceDetails key={invoice.id} invoice={invoice} currency={currency} entity={report.entity} />
          )) : page > pageCount ? (
            <EmptyState title="This invoice page isn’t available" action={<Button size="small" onClick={() => onFiltersChange({ page: pageCount })}>Back to page {pageCount}</Button>} />
          ) : <EmptyState title="No invoices received in this scope" description="Import coverage for the selected dates hasn’t been verified." />}
          {pageCount > 1 && page <= pageCount && <div className={styles.pagination} aria-label="Invoice pagination">
            <Button size="small" disabled={page <= 1} onClick={() => onFiltersChange({ page: page - 1 })}>Previous</Button>
            <span>Page {page} of {pageCount}</span>
            <Button size="small" disabled={page >= pageCount} onClick={() => onFiltersChange({ page: page + 1 })}>Next</Button>
          </div>}
        </section>
      </div>
    </div>
  );
}
