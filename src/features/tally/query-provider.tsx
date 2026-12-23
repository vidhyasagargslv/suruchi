"use client";

import { focusManager, QueryClient, QueryClientProvider, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import {
  balanceKey, reportKey, reportFreshMs, reportRefreshMs, reportRetentionMs, screenActive, watchScreenFocus,
} from "./report-cache";
import { isReportPayload } from "./report-payload";
import { readSidebarCounts, sidebarCounts } from "./sidebar-counts";
import { nextBatch } from "./scroll-pages";
import type { OverviewReport, ReportData, ReportKind, OutstandingFilter, InvoiceReport, PeriodFilter } from "./contracts";

import { readReport, ReportRequestError } from "./read-report";
export { readReport, ReportRequestError };

// React Query normally checks visibility only. Also pause in an unfocused window.
if (typeof window !== "undefined") focusManager.setEventListener(watchScreenFocus);

const WorkspaceContext = createContext<string | null>(null);

export function TallyQueryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: reportFreshMs,
            gcTime: typeof window === "undefined" ? Infinity : reportRetentionMs,
            refetchOnMount: true,
            refetchOnWindowFocus: true,
            refetchOnReconnect: screenActive,
            refetchInterval: reportRefreshMs,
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

export function useWorkspaceScope() {
  return useContext(WorkspaceContext);
}

export function useTallyReport<K extends ReportKind>(report: K, parameters: object, enabled = true) {
  const scope = useContext(WorkspaceContext);
  return useQuery<ReportData[K]>({
    queryKey: reportKey(scope, report, parameters),
    enabled: enabled && scope !== null,
    // Individual invoice details refresh on focus/reconnect, not on a timer.
    ...(report === "invoice" ? { refetchInterval: false } : {}),
    // A bucket/group change leaves the trend and totals intact. Never
    // present values for a previous period under a new date selection.
    placeholderData: (previous, query) => {
      if (report !== "sales" && report !== "purchases") return undefined;
      if (query?.queryKey[1] !== scope || query.queryKey[2] !== report) return undefined;
      const prior = query.queryKey[3];
      return prior && typeof prior === "object" && "period" in prior &&
        "period" in parameters && prior.period === parameters.period ? previous : undefined;
    },
    queryFn: async ({ signal }) => {
      const data = await readReport(report, parameters, signal);
      if (report === "invoice" ? !("lines" in data && Array.isArray(data.lines)) : !isReportPayload(report, data))
        throw new ReportRequestError(502, "Invalid report response.");
      return data;
    },
  });
}

export function useBalances(kind: "receivables" | "payables", filters: OutstandingFilter, enabled = true) {
  const scope = useContext(WorkspaceContext);
  const bills = filters.party !== null;
  return useInfiniteQuery({
    queryKey: balanceKey(scope, kind, filters),
    enabled: enabled && scope !== null,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const data = await readReport(
        kind,
        {
          ...filters,
          [bills ? "billPage" : "page"]: pageParam,
        },
        signal,
      );
      if (!isReportPayload(kind, data)) throw new ReportRequestError(502, "Invalid balances response.");
      return data;
    },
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

function sidebarKey(scope: string | null) {
  return ["suruchi-tally", scope, "sidebar-counts"] as const;
}

// Publish just the counts after hydration. Mounting an overview observer in
// the layout would race the streamed page's hydration and duplicate its RPC.
export function usePublishSidebarCounts(report: OverviewReport, checkedAt: number) {
  const client = useQueryClient();
  const scope = useContext(WorkspaceContext);
  useEffect(() => {
    const key = sidebarKey(scope);
    const counts = sidebarCounts(report);
    if (counts && checkedAt > (client.getQueryState(key)?.dataUpdatedAt ?? 0)) {
      client.setQueryData(key, counts, { updatedAt: checkedAt });
    }
  }, [client, scope, report, checkedAt]);
}

export function useSidebarCounts(onOverview: boolean) {
  const scope = useContext(WorkspaceContext);
  const query = useQuery({
    queryKey: sidebarKey(scope),
    enabled: !onOverview && !!scope,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => readSidebarCounts(signal),
  });
  return query.isError ? undefined : query.data;
}
