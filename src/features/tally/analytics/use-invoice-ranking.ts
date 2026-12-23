import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { blocksCachedData, reportIssue } from "../report-issue";
import { nextBatch, uniqueRows } from "../scroll-pages";
import { readReport, useWorkspaceScope } from "../query-provider";
import type { RankingRow } from "../contracts";
import { rankingQuantities } from "./ranking";
import type { InvoiceViewProps } from "./invoice-view-props";

export function useInvoiceRanking(
  { report, filters, pending }: InvoiceViewProps,
  dialog: RankingRow | "all" | null,
  units: boolean,
) {
  const buying = report.entity === "purchase_invoice";
  const items = filters.rankBy === "item";
  const kind = buying ? "purchases" : "sales";
  // Only migrated RPCs return the explicit null marker on unfiltered pages.
  const paged = report.rankingKey === null;
  const selected = dialog && dialog !== "all" ? dialog : null;
  const needsLines = !paged && items && (units || !!selected);
  const key = [
    "suruchi-tally",
    useWorkspaceScope(),
    kind,
    filters.rankBy,
    filters.period,
    filters.bucket,
    report.through,
    report.totalInvoices,
    report.summary.latestReceivedAt,
  ];

  const pages = useInfiniteQuery({
    queryKey: [...key, "ranking", selected?.key, selected?.count],
    enabled: paged && !pending && !!selected,
    initialPageParam: 1,
    refetchInterval: false,
    queryFn: async ({ pageParam, signal }) => {
      if (!selected) throw new Error("Select a ranking first.");
      const page = await readReport(kind, { ...filters, page: pageParam, rankingKey: selected.key }, signal);
      if (page.rankingKey !== selected.key || !Array.isArray(page.invoices) ||
          page.totalInvoices !== selected.count || page.pageSize < 1) {
        throw new Error("Invoice ranking changed. Refresh the report.");
      }
      return page;
    },
    getNextPageParam: (last, _pages, page) =>
      nextBatch(page, last.pageSize, last.totalInvoices, last.invoices.length),
  });

  const all = useQuery({
    queryKey: [...key, "invoice-list"],
    enabled: !paged && !pending && (needsLines || !!selected),
    refetchInterval: false,
    retry: false,
    queryFn: async ({ signal }) => {
      const { invoiceRows } = await import("../collection-rows");
      return invoiceRows(kind, filters, report, signal);
    },
  });
  const details = useQuery({
    queryKey: [...key, "invoice-lines"],
    enabled: !pending && needsLines && all.isSuccess,
    refetchInterval: false,
    retry: false,
    queryFn: async ({ signal }) => {
      const { collect } = await import("../batch");
      return collect(all.data ?? [], signal, (row) =>
        readReport("invoice", { entity: report.entity, id: row.id }, signal),
      );
    },
  });
  const qty = units ? rankingQuantities(report.ranking, paged, details.data?.flatMap((d) => d.lines) ?? []) : undefined;
  function volume(row: RankingRow) {
    const value = qty?.get(row.key);
    return value?.comparable ? value.quantity : 0;
  }
  const ranks = units ? [...report.ranking].sort((a, b) => volume(b) - volume(a)) : report.ranking;
  if (paged) {
    const issue = reportIssue(pages.error, pages.isPaused);
    return {
      issue,
      qty, volume, ranks,
      failed: !!selected && !!issue && (!pages.isFetchNextPageError || blocksCachedData(issue)),
      waiting: !!selected && pages.isPending,
      matches: uniqueRows(pages.data?.pages.flatMap((page) => page.invoices) ?? [], (row) => row.id),
      retry: () => pages.refetch(),
      continuation: pages,
    };
  }
  const issue = reportIssue(all.error, all.isPaused) ?? (needsLines ? reportIssue(details.error, details.isPaused) : null);
  const failed = !!issue;
  const waiting = all.isPending || (needsLines && details.isPending);
  const matches =
    !dialog || dialog === "all"
      ? (all.data ?? [])
      : items
        ? (details.data
            ?.filter((d) =>
              d.lines.some((line) => line.item === dialog.name && line.direction === (buying ? "in" : "out")),
            )
            .map((d) => d.invoice) ?? [])
        : (all.data?.filter((x) => x.party === dialog.name) ?? []);
  const retry = () => (all.isError ? all.refetch() : details.refetch());
  return { qty, volume, ranks, failed, waiting, matches, retry, issue, continuation: null };
}
