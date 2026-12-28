export const maxReportPage = 10_000;
export const reportKinds = ["overview", "sales", "purchases", "receivables", "payables", "invoice"] as const;
export type ReportKind = (typeof reportKinds)[number];
export const periods = [7, 30, 90] as const;
export type Period = (typeof periods)[number];
export type InvoiceEntity = "sales_invoice" | "purchase_invoice";
export type Side = "receivable" | "payable";
export const ages = ["all", "overdue", "week", "later", "current", "1-30", "31-60", "61-90", "91+", "unknown", "zero", "opposite", "all-ledgers"] as const;
export type Age = (typeof ages)[number];
export type BalanceSort = "outstanding" | "overdue" | "party";
export type RankBy = "party" | "item";
export type Decimal = string;

export interface PeriodFilter { period: Period; page: number; bucket: string | null; rankBy: RankBy }
export interface OutstandingFilter {
  search: string; age: Age; sort: BalanceSort; order: "asc" | "desc";
  page: number; party: string | null; billPage: number;
}
export interface InvoiceRequest { entity: InvoiceEntity; id: string }

export interface SnapshotStatus {
  invoiceVersion?: string | null;
  hasSnapshot: boolean; asOfDate: string | null;
  capturedAt: string | null; activatedAt: string | null;
}
export interface BalanceTotals {
  opposite?: Decimal;
  amount: Decimal; overdue: Decimal; dueSoon: Decimal; dueLater: Decimal; unknownDue: Decimal;
  billCount: number; partyCount: number;
}
export interface BalanceParty { closing?: Decimal; direction?: "Dr" | "Cr" | "Zero"; unclassified?: Decimal; key: string; name: string; pending: Decimal; overdue: Decimal; billCount: number }
export interface BillRow {
  id?: string; gross?: Decimal; age?: number; entity?: InvoiceEntity;
  key: string; reference: string; date: string | null; dueDate: string | null;
  pending: Decimal; daysPastDue: number | null;
}
export interface OutstandingReport {
  ledger?: boolean;
  side: Side; currency: string; status: SnapshotStatus; totals: BalanceTotals;
  buckets: { key: Exclude<Age, "all" | "overdue" | "week" | "later">; amount: Decimal }[];
  parties: BalanceParty[]; totalParties: number; pageSize: number; filtered: BalanceTotals;
  selected: { party: BalanceParty; bills: BillRow[]; totalBills: number; billPageSize: number } | null;
}
export interface TrendPoint { start: string; end: string; label: string; amount: Decimal }
export interface InvoiceSummary {
  gross: Decimal; priorGross: Decimal; invoices: number; priorInvoices: number; parties: number;
  latestVoucherDate: string | null; latestReceivedAt: string | null;
}
export interface InvoiceRow {
  id: string; number: string | null; date: string; reference: string | null;
  party: string | null; type: string | null; gross: Decimal | null;
}
export interface InvoiceLine {
  number: number; item: string | null; quantity: Decimal | null; unit: string | null;
  amount: Decimal | null; direction: string | null;
}
export interface InvoiceDetail { invoice: InvoiceRow; lines: InvoiceLine[]; currency: string }
export interface RankingRow {
  key: string; name: string; amount: Decimal; count: number;
  quantity: Decimal | null; unit: string | null;
}
export interface InvoiceReport {
  rankingKey: string | null;
  entity: InvoiceEntity; currency: string; from: string; through: string;
  summary: InvoiceSummary; trend: TrendPoint[]; invoices: InvoiceRow[];
  totalInvoices: number; pageSize: number; ranking: RankingRow[]; rankTotal: Decimal; bucket: string | null;
}
export interface OverviewReport {
  currency: string; from: string; through: string;
  sales: InvoiceSummary; purchases: InvoiceSummary;
  trends: { start: string; end: string; label: string; sales: Decimal; purchases: Decimal }[];
  receivables: { status: SnapshotStatus; totals: BalanceTotals; largest: BalanceParty[] };
  payables: { status: SnapshotStatus; totals: BalanceTotals; largest: BalanceParty[] };
}
export interface ReportData {
  overview: OverviewReport; sales: InvoiceReport; purchases: InvoiceReport;
  receivables: OutstandingReport; payables: OutstandingReport; invoice: InvoiceDetail;
}
