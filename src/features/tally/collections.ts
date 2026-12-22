import type {
  BillRow,
  InvoiceReport,
  InvoiceRow,
  OutstandingFilter,
  OutstandingReport,
  PeriodFilter,
} from "./contracts.ts";
import { csvText, type CsvCell } from "./outstanding/format.ts";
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
const text = (value: string | null) => ({ text: value ?? "" });
const decimal = (value: string | null) => ({ decimal: value ?? "" });
function csvFile(name: string, headers: string[], rows: CsvCell[][]) {
  if (!rows.length) throw new Error("No matching records. Change your filters and try again.");
  return {
    filename: "Suruchi-" + name + ".csv",
    blob: new Blob([csvText([headers.map(text), ...rows])], { type: "text/csv;charset=utf-8" }),
  };
}
export async function exportOutstanding(
  kind: "receivables" | "payables",
  filters: OutstandingFilter,
  report: OutstandingReport,
  signal: AbortSignal,
) {
  const load = async (page: number) =>
    (page === filters.page ? report : await readReport(kind, { ...filters, page, party: null }, signal))
      .parties;
  const pages = await collect([1, ...rest(report.totalParties, report.pageSize)], signal, load);
  const parties = pages.flat();
  if (new Set(parties.map((p) => p.key)).size !== report.totalParties)
    throw new Error("Balances changed. Refresh and try again.");
  const rows = await collect(parties, signal, async (party) => {
    const bills = await allBills(kind, filters, party.key, signal);
    return bills.map((bill: BillRow) => [
      text(bill.reference),
      text(party.name),
      text(bill.date),
      text(bill.dueDate),
      decimal(bill.pending),
      decimal(bill.daysPastDue == null ? null : bill.daysPastDue > 0 ? bill.pending : "0"),
    ]);
  });
  signal.throwIfAborted();
  const records = rows.flat();
  if (records.length !== report.filtered.billCount) throw new Error("Balances changed. Refresh and try again.");
  return csvFile(
    kind,
    [
      "Reference",
      kind === "receivables" ? "Customer" : "Supplier",
      "Invoice date",
      "Due date",
      "Balance " + report.currency,
      "Overdue " + report.currency,
    ],
    records,
  );
}
export function exportInvoices(kind: string, report: InvoiceReport, rows: InvoiceRow[]) {
  return csvFile(
    kind,
    ["Invoice", "Party", "Date", "Reference", "Type", "Gross " + report.currency],
    rows.map((x) => [
      text(x.number),
      text(x.party),
      text(x.date),
      text(x.reference),
      text(x.type),
      decimal(x.gross),
    ]),
  );
}
