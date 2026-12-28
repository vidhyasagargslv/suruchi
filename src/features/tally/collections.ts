import type { BillRow, InvoiceReport, InvoiceRow, OutstandingFilter, OutstandingReport } from "./contracts.ts";
import { csvText, type CsvCell } from "./outstanding/format.ts";
import { listPages } from "./export-pages.ts";
import { checkSnapshot, matchesTotal, requireBalance } from "./reconciliation.ts";
import { billGroups } from "./collection-rows.ts";

export { invoiceRows } from "./collection-rows.ts";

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
  loaded: OutstandingReport[] = [],
  cachedBills?: (party: string) => OutstandingReport[],
) {
  const pages = await listPages(kind, filters, report, report.totalParties, loaded, signal);
  const parties = pages.flatMap((data) => {
    checkSnapshot(report, data);
    return data.parties;
  });
  requireBalance(parties.length === report.totalParties && report.filtered.partyCount === parties.length &&
    new Set(parties.map((p) => p.key)).size === parties.length &&
    matchesTotal(parties.map((p) => p.pending), report.filtered.amount) &&
    matchesTotal(parties.map((p) => p.overdue), report.filtered.overdue));
  if(report.ledger) return csvFile(kind==="receivables"?"customer-ledger":"supplier-ledger",
    ["Party","As of","Closing balance "+report.currency,"Direction","Estimated overdue","Unclassified","Invoices"],
    parties.map(p=>[text(p.name),text(report.status.asOfDate),decimal(p.closing??null),text(p.direction??null),decimal(p.overdue),decimal(p.unclassified??null),decimal(String(p.billCount))]));
  const groups = await billGroups(kind, filters, report, parties, signal, cachedBills);
  const records = parties.flatMap((party, i) => {
    const bills = groups[i];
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
