import type { InvoiceReport, OutstandingFilter, PeriodFilter } from "./contracts.ts";
import { readReport } from "./read-report.ts";
import { collect, rest } from "./batch.ts";

export async function invoiceRows(
  kind: "sales" | "purchases",
  filters: PeriodFilter,
  report: InvoiceReport,
  signal: AbortSignal,
) {
  const first = filters.page === 1 ? report : await readReport(kind, { ...filters, page: 1 }, signal);
  const pages = await collect(
    rest(first.totalInvoices, first.pageSize),
    signal,
    async (page) => (await readReport(kind, { ...filters, page }, signal)).invoices,
  );
  signal.throwIfAborted();
  const rows = [...first.invoices, ...pages.flat()];
  if (rows.length !== first.totalInvoices || new Set(rows.map((x) => x.id)).size !== rows.length)
    throw new Error("Invoices changed. Refresh and try again.");
  return rows;
}
export async function allBills(
  kind: "receivables" | "payables",
  filters: OutstandingFilter,
  party: string,
  signal: AbortSignal,
) {
  const load = async (billPage: number) => {
    const data = await readReport(kind, { ...filters, party, billPage }, signal);
    if (!data.selected || data.selected.party.key !== party)
      throw new Error("Balances changed. Refresh and try again.");
    return data.selected;
  };
  const first = await load(1);
  const pages = await collect(
    rest(first.totalBills, first.billPageSize),
    signal,
    async (page) => (await load(page)).bills,
  );
  const bills = [...first.bills, ...pages.flat()];
  if (bills.length !== first.totalBills) throw new Error("Balances changed. Refresh and try again.");
  return bills;
}
