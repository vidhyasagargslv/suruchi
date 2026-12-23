import type { OutstandingFilter, ReportKind } from "./contracts.ts";
import { parseOutstanding, parsePeriod } from "./filters.ts";

export const reportFreshMs = 30_000;
export const reportRetentionMs = 10 * 60_000;
export const reportRefreshMs = 60_000;

export function reportKey(scope: string | null, kind: ReportKind, filters: object) {
  return ["suruchi-tally", scope, kind, filters] as const;
}

export function balanceKey(scope: string | null, kind: "receivables" | "payables", filters: OutstandingFilter) {
  return ["suruchi-tally", scope, kind, "scroll", filters] as const;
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
