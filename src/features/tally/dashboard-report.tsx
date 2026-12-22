"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { OverviewReportView } from "./analytics/overview-view";
import { InvoiceReportView } from "./analytics/invoice-view";
import { olderThanDay } from "./analytics/report-format";
import type { OutstandingFilter, PeriodFilter } from "./contracts";
import { parseOutstanding, parsePeriod } from "./filters";
import { OutstandingReportView } from "./outstanding/outstanding-view";
import { ReportRequestError, useTallyReport } from "./query-provider";
import styles from "./dashboard.module.css";

type Screen = "overview" | "sales" | "purchases" | "receivables" | "payables";
const titles: Record<Screen, string> = {
  overview: "Dashboard", sales: "Sales invoices", purchases: "Purchase invoices",
  receivables: "Receivables", payables: "Payables",
};

function updateUrl(values: object) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

function ReportFrame({ title, children, controls, refreshing, lastChecked, error, onRefresh }: {
  title: string; children?: ReactNode; controls?: ReactNode;
  refreshing: boolean; lastChecked: number; error: Error | null; onRefresh: () => void;
}) {
  const denied = error instanceof ReportRequestError && (error.status === 401 || error.status === 403);
  const loading = !error && !children;
  return (
    <>
      <header className={styles.toolbar}>
        <div>
          <h1>{title}</h1>
          {lastChecked > 0 && !denied && <p className={styles.refreshTime}>Last checked {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(lastChecked)} IST</p>}
        </div>
        <div className={styles.actions}>
          {!denied && controls}
          <Button onClick={onRefresh} disabled={refreshing || denied}>{refreshing ? "Refreshing…" : "Refresh"}</Button>
        </div>
      </header>
      {loading ? <p className={styles.message} role="status">Loading report…</p> : null}
      {error ? (
        <p className={styles.message} data-warning role="alert">
          {error.message}{!denied && children ? " Showing the last successful report." : ""}
          {error instanceof ReportRequestError && error.status === 401 && <> <Link href="/sign-in">Sign in again</Link>.</>}
        </p>
      ) : null}
      {!denied && children}
    </>
  );
}

function PeriodControl({ value, onChange }: { value: PeriodFilter["period"]; onChange: (period: PeriodFilter["period"]) => void }) {
  return (
    <label>Period
      <select value={value} onChange={(event) => onChange(parsePeriod({ period: event.currentTarget.value }).period)}>
        <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option>
      </select>
    </label>
  );
}

function Overview() {
  const search = useSearchParams();
  const filters = parsePeriod(Object.fromEntries(search.entries()));
  const query = useTallyReport("overview", { period: filters.period });
  return (
    <ReportFrame title={titles.overview} controls={<PeriodControl value={filters.period} onChange={(period) => updateUrl({ period })} />}
      refreshing={query.isFetching} lastChecked={query.dataUpdatedAt} error={query.error} onRefresh={() => void query.refetch()}>
      {query.data ? <OverviewReportView report={query.data} checkedAt={query.dataUpdatedAt} /> : null}
    </ReportFrame>
  );
}

function Invoices({ kind }: { kind: "sales" | "purchases" }) {
  const search = useSearchParams();
  const filters = parsePeriod(Object.fromEntries(search.entries()));
  const query = useTallyReport(kind, filters);
  function change(changes: Partial<PeriodFilter>) {
    updateUrl({ ...(changes.period !== undefined || changes.bucket !== undefined ? { page: 1 } : {}),
      ...(changes.period !== undefined ? { bucket: null } : {}), ...changes });
  }
  return (
    <ReportFrame title={titles[kind]} refreshing={query.isFetching}
      lastChecked={query.dataUpdatedAt} error={query.error} onRefresh={() => void query.refetch()}>
      {query.data ? <InvoiceReportView report={query.data} filters={filters} onFiltersChange={change} /> : <PeriodControl value={filters.period} onChange={(period) => change({ period })} />}
    </ReportFrame>
  );
}

function Outstanding({ kind }: { kind: "receivables" | "payables" }) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const filters = parseOutstanding({ ...Object.fromEntries(params.entries()), search });
  const query = useTallyReport(kind, filters);
  function change(changes: Partial<OutstandingFilter>) {
    const { search: nextSearch, ...urlFilters } = changes;
    const resets = nextSearch !== undefined || changes.age !== undefined || changes.sort !== undefined || changes.order !== undefined;
    if (nextSearch !== undefined) setSearch(nextSearch);
    updateUrl({ ...(resets ? { page: 1, billPage: 1, party: null } : {}),
      ...(changes.party !== undefined ? { billPage: 1 } : {}), ...urlFilters });
  }
  return (
    <ReportFrame title={titles[kind]} refreshing={query.isFetching}
      lastChecked={query.dataUpdatedAt} error={query.error} onRefresh={() => void query.refetch()}>
      {query.data ? <>
        {olderThanDay(query.data.status.capturedAt, query.dataUpdatedAt) &&
          <p className={styles.message} data-warning role="status">This Tally snapshot is more than 24 hours old.</p>}
        <OutstandingReportView report={query.data} filters={filters} onFiltersChange={change} />
      </> : null}
    </ReportFrame>
  );
}

export function DashboardReport({ kind }: { kind: Screen }) {
  if (kind === "overview") return <Overview />;
  if (kind === "sales" || kind === "purchases") return <Invoices key={kind} kind={kind} />;
  return <Outstanding key={kind} kind={kind} />;
}
