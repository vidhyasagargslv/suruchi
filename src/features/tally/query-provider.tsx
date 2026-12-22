"use client";

import { QueryClient, QueryClientProvider, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import { nextBatch } from "./scroll-pages";
import type { ReportData, ReportKind, OutstandingFilter, InvoiceReport, PeriodFilter } from "./contracts";

import { readReport, ReportRequestError } from "./read-report";
export { readReport, ReportRequestError };

const WorkspaceContext = createContext<string | null>(null);

export function TallyQueryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 0,
            gcTime: 5 * 60 * 1000,
            refetchOnMount: true,
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
            refetchInterval: 60_000,
            refetchIntervalInBackground: false,
            retry: (attempt, error) =>
              attempt < 1 && (!(error instanceof ReportRequestError) || error.status >= 500),
          },
        },
      }),
  );
  return (
    <WorkspaceContext.Provider value={scope}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </WorkspaceContext.Provider>
  );
}

export function useTallyReport<K extends ReportKind>(report: K, parameters: object, enabled = true) {
  const scope = useContext(WorkspaceContext);
  return useQuery<ReportData[K]>({
    queryKey: ["suruchi-tally", scope, report, parameters],
    enabled: enabled && scope !== null,
    // Individual invoice details refresh on focus/reconnect, not on a timer.
    ...(report === "invoice" ? { refetchInterval: false } : {}),
    placeholderData:
      report === "invoice"
        ? undefined
        : (previous, query) =>
            query?.queryKey[1] === scope && query.queryKey[2] === report ? previous : undefined,
    queryFn: ({ signal }) => readReport(report, parameters, signal),
  });
}

export function useBalances(kind: "receivables" | "payables", filters: OutstandingFilter, enabled = true) {
  const scope = useContext(WorkspaceContext);
  const bills = filters.party !== null;
  return useInfiniteQuery({
    queryKey: ["suruchi-tally", scope, kind, "scroll", filters],
    enabled: enabled && scope !== null,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      readReport(
        kind,
        {
          ...filters,
          [bills ? "billPage" : "page"]: pageParam,
        },
        signal,
      ),
    placeholderData: bills
      ? undefined
      : (previous, query) =>
          query?.queryKey[1] === scope && query.queryKey[2] === kind ? previous : undefined,
    getNextPageParam: (last, _pages, page) => {
      if (!bills) return nextBatch(page, last.pageSize, last.totalParties, last.parties.length);
      const selection = last.selected;
      return selection && selection.party.key === filters.party
        ? nextBatch(page, selection.billPageSize, selection.totalBills, selection.bills.length)
        : undefined;
    },
  });
}

export function useInvoiceList(kind: "sales" | "purchases", filters: PeriodFilter, first: InvoiceReport) {
  const scope = useContext(WorkspaceContext);
  return useInfiniteQuery({
    queryKey: [
      "suruchi-tally",
      scope,
      kind,
      "scroll",
      filters,
      first.through,
      first.summary.latestReceivedAt,
      first.totalInvoices,
    ],
    enabled: scope !== null,
    initialPageParam: 1,
    initialData: { pages: [first], pageParams: [1] },
    staleTime: 60000,
    queryFn: ({ pageParam, signal }) => readReport(kind, { ...filters, page: pageParam }, signal),
    getNextPageParam: (last, _pages, page) =>
      nextBatch(page, last.pageSize, last.totalInvoices, last.invoices.length),
  });
}
