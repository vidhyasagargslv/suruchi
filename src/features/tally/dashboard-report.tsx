"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Notice } from "@/components/ui/feedback";
import { AsOfBadge } from "@/features/tally/components/as-of-badge";
import { PeriodControl } from "@/features/tally/components/period-control";
import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import { InvoiceReportView } from "./analytics/invoice-view";
import { OverviewReportView } from "./analytics/overview-view";
import { exportInvoices, exportOutstanding, invoiceRows } from "./collections";
import { ExportButton } from "./components/export-button";
import type { PeriodFilter, OutstandingFilter } from "./contracts";
import { parseOutstanding, parsePeriod } from "./filters";
import { useReportMotion } from "./motion";
import { OutstandingReportView } from "./outstanding/outstanding-view";
import { ReportRequestError, useBalances, useTallyReport } from "./query-provider";
import { reports, type Screen } from "./reports";
import { uniqueRows } from "./scroll-pages";

function updateUrl(values: object) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
function Frame({
  kind,
  children,
  controls,
  query,
  period,
}: {
  kind: Screen;
  children: ReactNode;
  controls: ReactNode;
  query: { isFetching: boolean; isPlaceholderData: boolean; error: Error | null; refetch: () => unknown };
  period?: number;
}) {
  const error = query.error;
  const denied = error instanceof ReportRequestError && [401, 403].includes(error.status);
  const ref = useReportMotion(kind, !!children && !denied, query.isPlaceholderData ? undefined : period);
  return (
    <div ref={ref} aria-busy={query.isFetching}>
      <div className="line title">
        <h1>{reports[kind].title}</h1>
        {!denied && controls}
      </div>
      {error && (
        <Notice tone="error">
          {error.message}
          {error instanceof ReportRequestError && error.status === 401 ? (
            <Link href="/sign-in">Sign in again</Link>
          ) : (
            <button onClick={() => query.refetch()}>Try again</button>
          )}
        </Notice>
      )}
      {!children && !error && <ReportSkeleton kind={kind} />}
      {!denied && children}
    </div>
  );
}
function Analytics({ kind }: { kind: "overview" | "sales" | "purchases" }) {
  const params = useSearchParams();
  const filters = parsePeriod({ rankBy: "item", ...Object.fromEntries(params.entries()), page: 1 });
  const query = useTallyReport(kind, kind === "overview" ? { period: filters.period } : filters);
  const data = query.data;
  function change(changes: Partial<PeriodFilter>) {
    updateUrl({ invoices: null, page: null, ...(changes.period ? { bucket: null } : {}), ...changes });
  }
  const tabs = <PeriodControl value={filters.period} onChange={(period) => change({ period })} />;
  return (
    <Frame
      kind={kind}
      query={query}
      period={filters.period}
      controls={
        kind === "overview" ? (
          <div className="flex overview-tools">
            <AsOfBadge date={data?.through} />
            {tabs}
          </div>
        ) : (
          <div className="tools">
            {tabs}
            <ExportButton
              key={JSON.stringify(filters)}
              run={
                data && "invoices" in data && !query.isPlaceholderData
                  ? async (signal) =>
                      exportInvoices(kind, data, await invoiceRows(kind, filters, data, signal))
                  : undefined
              }
            />
          </div>
        )
      }
    >
      {data ? (
        "trends" in data ? (
          <OverviewReportView period={filters.period} report={data} checkedAt={query.dataUpdatedAt} />
        ) : (
          <InvoiceReportView
            report={data}
            filters={filters}
            onFiltersChange={change}
            pending={query.isPlaceholderData}
          />
        )
      ) : null}
    </Frame>
  );
}
function Outstanding({ kind }: { kind: "receivables" | "payables" }) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const filters = parseOutstanding({ ...Object.fromEntries(params.entries()), search, page: 1, billPage: 1 });
  const query = useBalances(kind, { ...filters, party: null });
  const data = query.data?.pages[0];
  function change(changes: Partial<OutstandingFilter>) {
    const { search: nextSearch, ...urlFilters } = changes;
    const resets =
      nextSearch !== undefined ||
      changes.age !== undefined ||
      changes.sort !== undefined ||
      changes.order !== undefined;
    if (nextSearch !== undefined) setSearch(nextSearch);
    updateUrl({
      page: null,
      billPage: null,
      ...(resets ? { party: null } : {}),
      ...urlFilters,
    });
  }
  return (
    <Frame
      kind={kind}
      query={query}
      controls={
        <div className="tools">
          <AsOfBadge date={data?.status.asOfDate} />
          <ExportButton
            key={JSON.stringify(filters)}
            run={
              data && !query.isPlaceholderData
                ? (signal) => exportOutstanding(kind, filters, data, signal)
                : undefined
            }
          />
        </div>
      }
    >
      {data && query.data ? (
        <OutstandingReportView
          continuation={query}
          report={{
            ...data,
            parties: uniqueRows(
              query.data.pages.flatMap((page) => page.parties),
              (p) => p.key,
            ),
          }}
          filters={filters}
          onFiltersChange={change}
          pending={query.isPlaceholderData}
          checkedAt={query.dataUpdatedAt}
        />
      ) : null}
    </Frame>
  );
}
export function DashboardReport({ kind }: { kind: Screen }) {
  return kind === "receivables" || kind === "payables" ? (
    <Outstanding key={kind} kind={kind} />
  ) : (
    <Analytics key={kind} kind={kind} />
  );
}
