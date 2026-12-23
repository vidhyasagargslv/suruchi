import type { Screen } from "./reports.ts";

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function summary(value: unknown) {
  return record(value) && typeof value.gross === "string" && typeof value.priorGross === "string"
    && typeof value.invoices === "number" && typeof value.priorInvoices === "number";
}

function balance(value: unknown) {
  return record(value) && record(value.status) && typeof value.status.hasSnapshot === "boolean"
    && record(value.totals) && typeof value.totals.amount === "string" && typeof value.totals.partyCount === "number";
}

// Check the expected RPC envelope before handing a page to the server renderer.
export function isReportPayload(kind: Screen, data: unknown) {
  if (!record(data) || typeof data.currency !== "string") return false;
  if (kind === "receivables" || kind === "payables") {
    return data.side === (kind === "receivables" ? "receivable" : "payable")
      && balance(data) && record(data.filtered) && Array.isArray(data.buckets) && Array.isArray(data.parties)
      && data.parties.every(record) && data.buckets.every(record) && typeof data.pageSize === "number";
  }
  if (typeof data.from !== "string" || typeof data.through !== "string") return false;
  if (kind === "overview") {
    return summary(data.sales) && summary(data.purchases) && Array.isArray(data.trends) && data.trends.every(record)
      && [data.receivables, data.payables].every((side) => record(side) && balance(side)
        && Array.isArray(side.largest) && side.largest.every(record));
  }
  return data.entity === (kind === "sales" ? "sales_invoice" : "purchase_invoice")
    && summary(data.summary) && Array.isArray(data.trend) && data.trend.every(record)
    && Array.isArray(data.invoices) && data.invoices.every(record) && Array.isArray(data.ranking)
    && data.ranking.every(record) && typeof data.rankTotal === "string";
}
