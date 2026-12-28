import {resolveSlug} from "@/features/tally/ledger-mode";
import { NextResponse, type NextRequest } from "next/server";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { fetchReportingRpc } from "@/lib/auth/reporting-rpc";
import { collect } from "@/features/tally/batch";
import { parseExportPages } from "@/features/tally/export-pages";
import { ReportRequestError } from "@/features/tally/read-report";
import { isReportPayload } from "@/features/tally/report-payload";
import { allowsReportOrigin, exceedsPageLimit, isReportKind, parseInvoice, parseInvoicePage, parseOutstanding, parsePeriod, toRecord } from "@/features/tally/filters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });

export async function POST(request: NextRequest, context: { params: Promise<{ report: string }> }) {
  const report = resolveSlug((await context.params).report);
  if (!isReportKind(report)) return reply({ error: "Report not found." }, 404);
  if (!allowsReportOrigin(request.headers.get("origin"), request.headers.get("sec-fetch-site"),
    request.headers.get("host"), request.nextUrl.host)) {
    return reply({ error: "Origin not allowed." }, 403);
  }
  try {
    const session = await getReportingSession();
    if (session.status === "unauthorized") return reply({ error: "Sign in to access reporting." }, 401);
    if (session.status !== "ok") return reply({ error: "Reporting access is not available." }, 503);

    if (!request.headers.get("content-type")?.includes("application/json")) {
      return reply({ error: "Expected JSON filters." }, 415);
    }
    // Limit request work without reading any unbounded body into memory.
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Missing report filters." }, 400);
    const decoder = new TextDecoder();
    let bytes = 0;
    let text = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 4096) {
          await reader.cancel();
          return reply({ error: "Report filters are too large." }, 413);
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    let values: unknown;
    try { values = JSON.parse(text); }
    catch { return reply({ error: "Invalid report filters." }, 400); }
    if (typeof values !== "object" || values === null || Array.isArray(values)) {
      return reply({ error: "Invalid report filters." }, 400);
    }
    const filters = toRecord(values);
    if (report !== "invoice" && (exceedsPageLimit(filters.page) ||
      ((report === "receivables" || report === "payables") && exceedsPageLimit(filters.billPage)))) {
      return reply({ error: "Narrow the report to load more records." }, 400);
    }
    const parsed = report === "invoice" ? parseInvoice(filters)
      : report === "receivables" || report === "payables" ? parseOutstanding(filters)
      : report === "overview" ? parsePeriod(filters) : parseInvoicePage(filters);
    if (!parsed) return reply({ error: "Invalid invoice filter." }, 400);
    const client = session.client;
    const stop = new AbortController();
    const signal = AbortSignal.any([request.signal, stop.signal]);
    const load = async (params: object) => {
      const result = await fetchReportingRpc(client, report, params, signal);
      if (result.status === 401) throw new ReportRequestError(401, "Sign in to access reporting.");
      if (result.status === 403) throw new ReportRequestError(403, "Reporting access is not available for this workspace.");
      if (result.status === 400) throw new ReportRequestError(400, "Invalid report filters.");
      if (result.status !== 200) throw new Error("Reporting API unavailable.");
      if (result.data === null && report === "invoice") throw new ReportRequestError(404, "Invoice not found.");
      if (!isReportPayload(report, result.data)) throw new ReportRequestError(502, "Invalid report response.");
      return result.data;
    };
    if (!("exportPages" in filters)) return reply(await load(parsed));
    const pages = parseExportPages(report, filters);
    if (!pages) return reply({ error: "Invalid export pages." }, 400);
    try {
      return reply(await collect(pages, signal, load));
    } finally {
      stop.abort();
    }
  } catch (error) {
    if (error instanceof ReportRequestError) return reply({ error: error.message }, error.status);
    // Never log financial records, search terms, credentials or database errors.
    console.error("[dashboard] report request failed", { report });
    return reply({ error: "Could not refresh this report." }, 503);
  }
}
