// Synthetic RPC responses shared by the Node tests.
export const summary = {
  gross: "100", priorGross: "80", invoices: 1, priorInvoices: 1, parties: 1,
  latestVoucherDate: "2026-12-02", latestReceivedAt: "2026-12-07T00:00:00.000000Z",
};
export const period = { currency: "INR", from: "2026-12-01", through: "2026-12-07" };
export const invoice = {
  id: "1", number: "INV-1", party: 'Farm, "A"', date: "2026-12-02", gross: "1200.50",
  reference: null, type: null,
};
export function invoices(kind = "sales") {
  return {
    ...period, entity: kind === "sales" ? "sales_invoice" : "purchase_invoice",
    summary: { ...summary, gross: "2401", invoices: 2 }, rankingKey: null, ranking: [], rankTotal: "0",
    invoices: [invoice], pageSize: 1, totalInvoices: 2, bucket: "2026-12-01",
    trend: [{ start: "2026-12-01", end: "2026-12-05", label: "1–5 Dec", amount: "2401.00" }],
  };
}
export function balances(kind = "receivables") {
  const party = { key: "key", name: "Farm", pending: "18014398509481986.02", overdue: "0", billCount: 2 };
  const totals = {
    amount: party.pending, overdue: "0", dueSoon: "0", dueLater: "0", unknownDue: party.pending,
    billCount: 2, partyCount: 1,
  };
  return {
    currency: "INR", side: kind === "receivables" ? "receivable" : "payable",
    status: { hasSnapshot: true, asOfDate: period.through, capturedAt: summary.latestReceivedAt,
      activatedAt: "2026-12-07T00:01:00Z" },
    totals, filtered: { ...totals }, parties: [party], buckets: [], totalParties: 1, pageSize: 20, selected: null,
  };
}
export function billPage(report, page) {
  return {
    ...report,
    selected: {
      party: report.parties[0], totalBills: 2, billPageSize: 1,
      bills: [{ key: "B" + page, reference: "B" + page, date: null, dueDate: null,
        pending: "9007199254740993.01", daysPastDue: null }],
    },
  };
}
