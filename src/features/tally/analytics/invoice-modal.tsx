import { blocksCachedData, reportIssue } from "../report-issue";
import { ReportError } from "../components/report-error";
import { EmptyState } from "@/components/ui/feedback";
import { LocalRows, MoreRows } from "@/components/ui/infinite-list";
import { RowSkeleton } from "@/components/ui/skeleton";
import type { InvoiceRow, RankingRow } from "../contracts";
import { useInvoiceList } from "../query-provider";
import { uniqueRows } from "../scroll-pages";
import type { InvoiceViewProps } from "./invoice-view-props";
import type { useInvoiceRanking } from "./use-invoice-ranking";

function InvoiceList({
  report,
  filters,
  render,
}: Pick<InvoiceViewProps, "report" | "filters"> & {
  render: (row: InvoiceRow, index: number) => React.ReactNode;
}) {
  const query = useInvoiceList(report.entity === "purchase_invoice" ? "purchases" : "sales", filters, report);
  const issue = reportIssue(query.error, query.isPaused);
  const warning = issue && (!query.isFetchNextPageError || blocksCachedData(issue)) && (
    <ReportError issue={issue} detail="invoices" retry={() => query.refetch()} busy={query.isFetching} cached />
  );
  if (blocksCachedData(issue)) return warning;
  const rows = uniqueRows(
    query.data.pages.flatMap((page) => page.invoices),
    (row) => row.id,
  );
  return (
    <>
      {warning}
      {rows.map((row, i) => render(row, i))}
      <MoreRows query={query} />
    </>
  );
}

export default function InvoiceModalBody({
  report,
  filters,
  dialog,
  ranking,
  render,
}: Pick<InvoiceViewProps, "report" | "filters"> & {
  dialog: RankingRow | "all";
  ranking: ReturnType<typeof useInvoiceRanking>;
  render: (row: InvoiceRow, index: number, compact?: boolean, hideParty?: boolean) => React.ReactNode;
}) {
  const items = filters.rankBy === "item";
  const { matches, continuation, failed, waiting, retry } = ranking;
  const cached = matches.length > 0 && !blocksCachedData(ranking.issue);
  return (
    <>
      {failed && cached && (
        <ReportError issue={ranking.issue ?? "failed"} detail="invoices" retry={retry} cached />
      )}
      {dialog === "all" ? (
        report.totalInvoices ? (
          <InvoiceList report={report} filters={filters} render={render} />
        ) : (
          <EmptyState>No invoices in this range</EmptyState>
        )
      ) : failed && !cached ? (
        <ReportError issue={ranking.issue ?? "failed"} detail="invoices" retry={retry} />
      ) : waiting ? (
        <RowSkeleton label="Loading invoices" avatar />
      ) : matches.length && !continuation ? (
        <LocalRows key={dialog.key} rows={matches} render={(row, i) => render(row, i, false, !items)} />
      ) : matches.length && continuation ? (
        <>
          {matches.map((row, i) => render(row, i, false, !items))}
          <MoreRows query={continuation} />
        </>
      ) : (
        <EmptyState>No matching invoices</EmptyState>
      )}
    </>
  );
}
