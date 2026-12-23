import { dehydrate, QueryClient } from "@tanstack/react-query";
import type { Screen } from "./reports.ts";
import { analyticsFilters, balanceFilters, balanceKey, reportKey } from "./report-cache.ts";
import { isReportPayload } from "./report-payload.ts";

export type ReportParams = Record<string, string | string[] | undefined>;

export function initialQuery(scope: string, kind: Screen, raw: ReportParams) {
  // Match Object.fromEntries(useSearchParams().entries()) for repeated URL keys.
  const params = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value.at(-1) : value]),
  );
  if (kind === "receivables" || kind === "payables") {
    const filters = { ...balanceFilters(params), party: null };
    return { kind, filters, key: balanceKey(scope, kind, filters), infinite: true };
  }
  const period = analyticsFilters(params);
  const filters = kind === "overview" ? { period: period.period } : period;
  return { kind, filters, key: reportKey(scope, kind, filters), infinite: false };
}

export function initialState(query: ReturnType<typeof initialQuery>, data: unknown) {
  if (!isReportPayload(query.kind, data)) return null;
  // Never share a server QueryClient across requests or accounts.
  const client = new QueryClient();
  client.setQueryData(query.key, query.infinite ? { pages: [data], pageParams: [1] } : data);
  return dehydrate(client);
}
