import { invoiceListKey } from "../report-cache";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { InvoiceReport, PeriodFilter } from "../contracts";
import { nextBatch } from "../scroll-pages";
import { readReport } from "../read-report";
import { useWorkspaceScope } from "../query-provider";

export function useInvoiceList(kind: "sales" | "purchases", filters: PeriodFilter, first: InvoiceReport) {
  const scope = useWorkspaceScope();
  return useInfiniteQuery({
    queryKey: invoiceListKey(scope, kind, filters, first),
    enabled: scope !== null,
    initialPageParam: 1,
    initialData: { pages: [first], pageParams: [1] },
    staleTime: Infinity,
    refetchInterval: false,
    queryFn: ({ pageParam, signal }) => pageParam === 1 ? first : readReport(kind, { ...filters, page: pageParam }, signal),
    getNextPageParam: (last, _pages, page) =>
      nextBatch(page, last.pageSize, last.totalInvoices, last.invoices.length),
  });
}
