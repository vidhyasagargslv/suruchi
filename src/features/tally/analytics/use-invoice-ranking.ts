import { invoiceRankingKey } from "../report-cache";
import { useInfiniteQuery } from "@tanstack/react-query";
import { blocksCachedData, reportIssue } from "../report-issue";
import { nextBatch, uniqueRows } from "../scroll-pages";
import { readReport } from "../read-report";
import { useWorkspaceScope } from "../query-provider";
import type { RankingRow } from "../contracts";
import { rankingQuantities } from "./ranking";
import type { InvoiceViewProps } from "./invoice-view-props";

export function useInvoiceRanking(
  { report, filters, pending }: InvoiceViewProps,
  dialog: RankingRow | "all" | null,
  units: boolean,
) {
  const buying = report.entity === "purchase_invoice";
  const kind = buying ? "purchases" : "sales";
  const selected = dialog && dialog !== "all" ? dialog : null;
  const key = invoiceRankingKey(useWorkspaceScope(), kind, filters, report);

  const pages = useInfiniteQuery({
    queryKey: [...key, "ranking", selected?.key, selected?.count],
    enabled: !pending && !!selected,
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

  const qty = units ? rankingQuantities(report.ranking) : undefined;
  function volume(row: RankingRow) {
    const value = qty?.get(row.key);
    return value?.quantity ?? 0;
  }
  const ranks = units ? [...report.ranking].sort((a, b) => volume(b) - volume(a)) : report.ranking;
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
