import { maxReportPage, type ReportData, type ReportKind } from "./contracts.ts";
import { rest } from "./batch.ts";
import { parseOutstanding, parsePeriod, toRecord } from "./filters.ts";
import { postReport, readReport, ReportRequestError } from "./read-report.ts";
import { isReportPayload } from "./report-payload.ts";

type ExportKind = Exclude<ReportKind, "overview" | "invoice">;
type Cursor = number | { party: string; billPage: number };
const batchSize = 12;

function validPage(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= maxReportPage;
}

// A batch can vary only the page or selected party within one filtered report.
export function parseExportPages(kind: ReportKind, filters: Record<string, unknown>) {
  const cursors = filters.exportPages;
  if (kind === "overview" || kind === "invoice" || filters.rankingKey !== undefined ||
      !Array.isArray(cursors) || !cursors.length || cursors.length > batchSize) return null;
  const balances = kind === "receivables" || kind === "payables";
  const pages = [];
  const seen = new Set<string>();
  for (const cursor of cursors) {
    if (validPage(cursor)) {
      if (seen.has(String(cursor))) return null;
      seen.add(String(cursor));
      pages.push(balances ? parseOutstanding({ ...filters, page: cursor, party: null, billPage: 1 })
        : parsePeriod({ ...filters, page: cursor }));
    } else {
      const { party, billPage } = toRecord(cursor);
      if (!balances || !validPage(billPage)) return null;
      const parsed = parseOutstanding({ ...filters, party, billPage, page: 1 });
      const id = parsed.party + ":" + billPage;
      if (!parsed.party || seen.has(id)) return null;
      seen.add(id);
      pages.push(parsed);
    }
  }
  return pages;
}

export async function exportPages<K extends ExportKind>(
  kind: K, filters: object, cursors: Cursor[], signal: AbortSignal,
): Promise<ReportData[K][]> {
  signal.throwIfAborted();
  const results: ReportData[K][] = [];
  for (let i = 0; i < cursors.length; i += batchSize) {
    signal.throwIfAborted();
    const batch = cursors.slice(i, i + batchSize);
    if (batch.length === 1) {
      const cursor = batch[0];
      const params = typeof cursor === "number" ? { page: cursor } : cursor;
      results.push(await readReport(kind, { ...filters, ...params }, signal));
      continue;
    }
    const body = await postReport(kind, { ...filters, exportPages: batch }, signal);
    if (!Array.isArray(body) || body.length !== batch.length)
      throw new ReportRequestError(502, "Incomplete export response.");
    for (const page of body) {
      if (!isReportPayload(kind, page)) throw new ReportRequestError(502, "Invalid report response.");
      results.push(page);
    }
  }
  signal.throwIfAborted();
  return results;
}

// Infinite lists start at page one and append in order. The visible page wins
// over a cached copy, and callers reconcile every page before creating a file.
export async function listPages<K extends ExportKind>(
  kind: K, filters: { page: number }, report: ReportData[K], total: number,
  cached: ReportData[K][], signal: AbortSignal,
) {
  const pages = [1, ...rest(total, report.pageSize)];
  const available = pages.map((page) => page === filters.page ? report : cached[page - 1]);
  const missing = pages.filter((page) => !available[page - 1]);
  const params = kind === "receivables" || kind === "payables" ? { ...filters, party: null } : filters;
  const fetched = await exportPages(kind, params, missing, signal);
  missing.forEach((page, i) => { available[page - 1] = fetched[i]; });
  return available;
}
