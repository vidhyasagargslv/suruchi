import type { Age, InvoiceReport, OutstandingReport, Period } from "./contracts.ts";

export function balanceState(report: Pick<OutstandingReport, "status" | "totals" | "totalParties">) {
  if (!report.status.hasSnapshot) return "missing";
  if (!report.totals.billCount) return "clear";
  return report.totalParties ? "available" : "filtered";
}

export function balanceHint(age: Age, search: string, side: OutstandingReport["side"]) {
  const party = side === "payable" ? "supplier" : "customer";
  if (search) {
    return age === "all"
      ? `Try a different ${party} name or bill reference.`
      : "Try another search or change the due status.";
  }
  switch (age) {
    case "current": return `No ${party} bills are current.`;
    case "overdue": return `No ${party} bills are overdue.`;
    case "week": return `No ${party} bills are due in the next 7 days.`;
    case "later": return `No ${party} bills are due more than 7 days from now.`;
    case "unknown": return `All ${party} bills have a due date.`;
    case "all": return "Try clearing your filters.";
    default: return `No ${party} bills are ${age.replace("-", "–")} days overdue.`;
  }
}

export function invoiceEmptyState(
  report: Pick<InvoiceReport, "summary" | "totalInvoices" | "bucket">,
  period: Period,
) {
  if (report.totalInvoices > 0) return null;
  if (report.bucket && report.summary.invoices > 0) return "bucket";
  return period < 90 ? "extend" : "period";
}
