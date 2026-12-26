import type { BalanceParty, InvoiceReport, PeriodFilter, OutstandingFilter, OutstandingReport } from "./contracts.ts";
import { exportPages, listPages } from "./export-pages.ts";
import { rest } from "./batch.ts";
import { checkSnapshot, matchesTotal, requireBalance } from "./reconciliation.ts";

export async function invoiceRows(
  kind: "sales" | "purchases",
  filters: PeriodFilter,
  report: InvoiceReport,
  signal: AbortSignal,
  cached: InvoiceReport[] = [],
) {
  function changed(): never {
    throw new Error("Invoices changed. Refresh and try again.");
  }
  const pages = await listPages(kind, filters, report, report.totalInvoices, cached, signal);
  const rows = pages.flatMap((data) => {
    if (data.currency !== report.currency || data.from !== report.from || data.through !== report.through ||
        data.summary.latestReceivedAt !== report.summary.latestReceivedAt || data.bucket !== report.bucket ||
        data.totalInvoices !== report.totalInvoices || data.pageSize !== report.pageSize ||
        data.rankingKey !== report.rankingKey) changed();
    return data.invoices;
  });
  const expected = report.bucket === null ? report.summary.gross :
    report.trend.find((point) => point.start === report.bucket)?.amount;
  if (rows.length !== report.totalInvoices || new Set(rows.map((x) => x.id)).size !== rows.length ||
      expected === undefined || !matchesTotal(rows.map((row) => row.gross ?? changed()), expected)) changed();
  return rows;
}

export async function billGroups(
  kind: "receivables" | "payables",
  filters: OutstandingFilter,
  report: OutstandingReport,
  parties: BalanceParty[],
  signal: AbortSignal,
  cached: (party: string) => OutstandingReport[] = () => [],
) {
  function selection(data: OutstandingReport, party: BalanceParty) {
    checkSnapshot(report, data);
    const selected = data.selected;
    requireBalance(!!selected && selected.party.key === party.key && selected.party.name === party.name &&
      selected.party.pending === party.pending && selected.party.overdue === party.overdue &&
      selected.totalBills === party.billCount && selected.party.billCount === party.billCount);
    return selected;
  }
  // Discover each bill page size first, then batch continuations across parties.
  const groups = parties.map((party) => ({ party, pages: [...cached(party.key)] }));
  async function fill(requests: { index: number; billPage: number }[]) {
    const cursors = requests.map(({ index, billPage }) => ({ party: parties[index].key, billPage }));
    const results = await exportPages(kind, filters, cursors, signal);
    signal.throwIfAborted();
    requests.forEach(({ index, billPage }, i) => { groups[index].pages[billPage - 1] = results[i]; });
  }
  await fill(groups.flatMap(({ pages }, index) => pages[0] ? [] : [{ index, billPage: 1 }]));
  await fill(groups.flatMap(({ party, pages }, index) => {
    const first = selection(pages[0], party);
    return rest(first.totalBills, first.billPageSize)
      .filter((page) => !pages[page - 1])
      .map((billPage) => ({ index, billPage }));
  }));
  return groups.map(({ party, pages }) => {
    const bills = pages.flatMap((page) => {
      const selected = selection(page, party);
      requireBalance(selected.billPageSize === pages[0].selected?.billPageSize);
      return selected.bills;
    });
    requireBalance(bills.length === party.billCount && new Set(bills.map((b) => b.key)).size === bills.length &&
      matchesTotal(bills.map((b) => b.pending), party.pending) &&
      matchesTotal(bills.filter((b) => (b.daysPastDue ?? 0) > 0).map((b) => b.pending), party.overdue));
    return bills;
  });
}
