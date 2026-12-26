import type { InvoiceReport, OutstandingFilter, PeriodFilter, ReportKind, SnapshotStatus } from "./contracts.ts";
import { parseOutstanding, parsePeriod } from "./filters.ts";

export const reportRoot = ["suruchi-tally"] as const;
export const reportFreshMs = 30_000;
export const reportRetentionMs = 10 * 60_000;
export const reportRefreshMs = 60_000;

export function reportKey(scope: string | null, kind: ReportKind, filters: object) {
  return [...reportRoot, scope, kind, filters] as const;
}

export function balanceKey(scope: string | null, kind: "receivables" | "payables", filters: OutstandingFilter, snapshot?: SnapshotStatus) {
  const key = [...reportRoot, scope, kind, "scroll", filters] as const;
  return snapshot ? [...key, snapshot] as const : key;
}

export function sidebarKey(scope: string | null) {
  return [...reportRoot, scope, "sidebar-counts"] as const;
}

type InvoiceScope = Pick<InvoiceReport, "through" | "summary" | "totalInvoices">;

export function invoiceListKey(
  scope: string | null, kind: "sales" | "purchases", filters: PeriodFilter, first: InvoiceScope,
) {
  return [
    ...reportRoot, scope, kind, "scroll", filters, first.through, first.summary.latestReceivedAt, first.totalInvoices,
  ] as const;
}

export function invoiceRankingKey(
  scope: string | null, kind: "sales" | "purchases", filters: PeriodFilter, report: InvoiceScope,
) {
  return [
    ...reportRoot, scope, kind, filters.rankBy, filters.period, filters.bucket,
    report.through, report.totalInvoices, report.summary.latestReceivedAt,
  ] as const;
}

export function analyticsFilters(params: Record<string, unknown>) {
  return parsePeriod({ rankBy: "item", ...params, page: 1 });
}

export function balanceFilters(params: Record<string, unknown>, search = "") {
  // Search is local input. The selected party has its own paginated query.
  return parseOutstanding({ ...params, search, page: 1, billPage: 1 });
}

export function screenActive() {
  return typeof document !== "undefined" && document.visibilityState === "visible" && document.hasFocus();
}

export function watchScreenFocus(setFocused: (active: boolean) => void) {
  const update = () => setFocused(screenActive());
  document.addEventListener("visibilitychange", update);
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  update();
  return () => {
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("focus", update);
    window.removeEventListener("blur", update);
  };
}
