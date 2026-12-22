import { NextResponse, type NextRequest } from "next/server";
import { getReportingAccess } from "@/lib/auth/reporting-access";
import { allowsReportOrigin, isReportKind, parseInvoice, parseOutstanding, parsePeriod, toRecord } from "@/features/tally/filters";
import { ReportingConfigurationError } from "@/features/tally/server/db";
import { readInvoice, readInvoices, readOutstanding, readOverview, ReportingWorkspaceError } from "@/features/tally/server/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });

export async function POST(request: NextRequest, context: { params: Promise<{ report: string }> }) {
  const { report } = await context.params;
  if (!isReportKind(report)) return reply({ error: "Report not found." }, 404);
  if (!allowsReportOrigin(request.headers.get("origin"), request.headers.get("sec-fetch-site"),
    request.headers.get("host"), request.nextUrl.host)) {
    return reply({ error: "Origin not allowed." }, 403);
  }
  try {
    const access = await getReportingAccess();
    if (access.status === "unauthorized") return reply({ error: "Sign in to access reporting." }, 401);
    if (access.status === "forbidden") return reply({ error: "Your account does not have reporting access." }, 403);
    if (access.status !== "ok") return reply({ error: "Reporting access is not available." }, 503);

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
    switch (report) {
      case "overview": return reply(await readOverview(access.scope.companyId, parsePeriod(filters)));
      case "sales": return reply(await readInvoices(access.scope.companyId, "sales_invoice", parsePeriod(filters)));
      case "purchases": return reply(await readInvoices(access.scope.companyId, "purchase_invoice", parsePeriod(filters)));
      case "receivables": return reply(await readOutstanding(access.scope.companyId, "receivable", parseOutstanding(filters)));
      case "payables": return reply(await readOutstanding(access.scope.companyId, "payable", parseOutstanding(filters)));
      case "invoice": {
        const selected = parseInvoice(filters);
        if (!selected) return reply({ error: "Invalid invoice filter." }, 400);
        const invoice = await readInvoice(access.scope.companyId, selected);
        return invoice ? reply(invoice) : reply({ error: "Invoice not found." }, 404);
      }
    }
  } catch (error) {
    if (error instanceof ReportingWorkspaceError) return reply({ error: "The reporting workspace could not be resolved." }, 403);
    if (error instanceof ReportingConfigurationError) return reply({ error: "The read-only database connection is not configured." }, 503);
    // Never log financial records, search terms, credentials or database errors.
    console.error("[dashboard] report request failed", { report });
    return reply({ error: "Could not refresh this report." }, 503);
  }
}
