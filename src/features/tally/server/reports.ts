import "server-only";
import type postgres from "postgres";
import type {
  InvoiceEntity, InvoiceRequest, OutstandingFilter, OverviewReport, PeriodFilter, Scope, Side,
} from "../contracts";
import { getReportingSql } from "./db";
import { queryInvoice, queryInvoiceReport, queryInvoiceSummary, queryTrends, readWindow } from "./invoices";
import { queryOutstanding, readBalanceOverview } from "./outstanding";

async function readConsistently<T>(query: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return getReportingSql().begin("isolation level repeatable read read only", async (tx) => {
    await tx`set local statement_timeout = '8s'`;
    return query(tx);
  });
}

export function readOverview(scope: Scope, filter: PeriodFilter): Promise<OverviewReport> {
  return readConsistently(async (tx) => {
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

export function readInvoices(scope: Scope, entity: InvoiceEntity, filter: PeriodFilter) {
  return readConsistently((tx) => queryInvoiceReport(tx, scope, entity, filter));
}

export function readOutstanding(scope: Scope, side: Side, filter: OutstandingFilter) {
  return readConsistently((tx) => queryOutstanding(tx, scope, side, filter));
}

export function readInvoice(scope: Scope, request: InvoiceRequest) {
  return readConsistently((tx) => queryInvoice(tx, scope, request));
}
