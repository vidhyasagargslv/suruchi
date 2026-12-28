import { ledgerMode } from "./ledger-mode.ts";
import type { ReportKind } from "./contracts";

export type Screen = Exclude<ReportKind, "invoice">;

export const reports = {
  overview: { title: "Dashboard", icon: "grid" },
  receivables: { title: ledgerMode ? "Customer Balances" : "Receivables", icon: "in" },
  payables: { title: ledgerMode ? "Supplier Balances" : "Payables", icon: "out" },
  sales: { title: "Sales", icon: "sales" },
  purchases: { title: "Purchases", icon: "buy" },
} as const satisfies Record<Screen, { title: string; icon: string }>;

export const detailReports = ["receivables", "payables", "sales", "purchases"] as const;

export function isDetailReport(value: string): value is (typeof detailReports)[number] {
  return detailReports.some((key) => key === value);
}
