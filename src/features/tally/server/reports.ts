import "server-only";
import type postgres from "postgres";
import type {
  InvoiceEntity, InvoiceRequest, OutstandingFilter, OverviewReport, PeriodFilter, Scope, Side,
} from "../contracts";
import { getReportingSql } from "./db";
import { queryInvoice, queryInvoiceReport, queryInvoiceSummary, queryTrends, readWindow } from "./invoices";
import { queryOutstanding, readBalanceOverview } from "./outstanding";

export class ReportingWorkspaceError extends Error {}

async function readConsistently<T>(
  companyId: string, query: (tx: postgres.TransactionSql, scope: Scope) => Promise<T>,
): Promise<T> {
  return getReportingSql().begin("isolation level repeatable read read only", async (tx) => {
    await tx`set local statement_timeout = '8s'`;
    // Resolve the configured company in the very same snapshot as the report.
    // The status view includes companies with no snapshots, one row per side.
    // Deduplicate the sides, but reject a company ID shared by multiple tenants.
    const companies = await tx<{ tenantId: string }[]>`
      select distinct tenant_id::text as "tenantId"
      from tally_bridge.report_outstanding_status
      where company_id = ${companyId}::uuid
      limit 2
    `;
    if (companies.length !== 1) throw new ReportingWorkspaceError();
    return query(tx, { tenantId: companies[0].tenantId, companyId });
  });
}

export function readOverview(companyId: string, filter: PeriodFilter): Promise<OverviewReport> {
  return readConsistently(companyId, async (tx, scope) => {
    const window = await readWindow(tx, filter.period, true);
    const { currency, ...receivables } = await readBalanceOverview(tx, scope, "receivable");
    const { currency: payableCurrency, ...payables } = await readBalanceOverview(tx, scope, "payable");
    if (currency !== payableCurrency) throw new Error("The reporting company has inconsistent currency settings.");
    const sales = await queryInvoiceSummary(tx, scope, "sales_invoice", window);
    const purchases = await queryInvoiceSummary(tx, scope, "purchase_invoice", window);
    const trends = await queryTrends(tx, scope, window);
    return { currency, from: window.from, through: window.through, sales, purchases, trends, receivables, payables };
  });
}

export function readInvoices(companyId: string, entity: InvoiceEntity, filter: PeriodFilter) {
  return readConsistently(companyId, (tx, scope) => queryInvoiceReport(tx, scope, entity, filter));
}

export function readOutstanding(companyId: string, side: Side, filter: OutstandingFilter) {
  return readConsistently(companyId, (tx, scope) => queryOutstanding(tx, scope, side, filter));
}

export function readInvoice(companyId: string, request: InvoiceRequest) {
  return readConsistently(companyId, (tx, scope) => queryInvoice(tx, scope, request));
}
