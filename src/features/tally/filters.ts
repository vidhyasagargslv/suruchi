import { ages, maxReportPage, periods, reportKinds } from "./contracts.ts";
import type { Age, BalanceSort, InvoiceRequest, OutstandingFilter, Period, PeriodFilter, ReportKind } from "./contracts.ts";

export function isReportKind(value: string): value is ReportKind {
  return reportKinds.some((kind) => kind === value);
}

function choice<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return typeof value === "string" ? choices.find((entry) => entry === value) ?? fallback : fallback;
}
export function exceedsPageLimit(value: unknown) {
  return (typeof value === "number" || typeof value === "string") && Number(value) > maxReportPage;
}
function page(value: unknown) {
  const n = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= maxReportPage ? n : 1;
}
export function day(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

export function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

export function parsePeriod(value: Record<string, unknown>): PeriodFilter {
  const period = typeof value.period === "number" || typeof value.period === "string" ? Number(value.period) : NaN;
  return {
    period: periods.find((entry): entry is Period => entry === period) ?? 30,
    bucket: day(value.bucket),
    page: page(value.page),
    rankBy: choice(value.rankBy, ["party", "item"], "party"),
  };
}

export function parseOutstanding(value: Record<string, unknown>): OutstandingFilter {
  return {
    search: typeof value.search === "string" ? value.search.trim().slice(0, 120) : "",
    age: choice<Age>(value.age, ages, "all"),
    sort: choice<BalanceSort>(value.sort, ["outstanding", "overdue", "party"], "outstanding"),
    order: choice(value.order, ["asc", "desc"], "desc"),
    page: page(value.page),
    party: typeof value.party === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value.party) ? value.party : null,
    billPage: page(value.billPage),
  };
}

export function parseInvoice(value: Record<string, unknown>): InvoiceRequest | null {
  if (value.entity !== "sales_invoice" && value.entity !== "purchase_invoice") return null;
  if (typeof value.id !== "string" || !value.id || value.id.length > 160 || /[\u0000-\u001f\u007f]/.test(value.id)) return null;
  return { entity: value.entity, id: value.id };
}

export function allowsReportOrigin(origin: string | null, fetchSite: string | null, host: string | null, urlHost: string) {
  if (fetchSite === "cross-site") return false;
  if (!origin) return true;
  try {
    const value = new URL(origin);
    // Next may canonicalize loopback and internal proxy origins. The incoming
    // Host still identifies the public host; do not accept forwarded headers.
    return ["http:", "https:"].includes(value.protocol) &&
      (value.host === host?.toLowerCase() || value.host === urlHost.toLowerCase());
  } catch {
    return false;
  }
}

export function parseInvoicePage(filters: Record<string, unknown>) {
  const period = parsePeriod(filters);
  const key = filters.rankingKey;
  if (key === undefined) return period;
  return typeof key === "string" && /^[0-9a-f]{64}$/.test(key) ? { ...period, rankingKey: key } : null;
}
