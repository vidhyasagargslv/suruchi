import type { ReportData, ReportKind } from "./contracts.ts";
import { day } from "./filters.ts";

type Check = (value: unknown) => boolean;

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function shape(fields: Record<string, Check>): Check {
  const entries = Object.entries(fields);
  return (value) => record(value) && entries.every(([key, check]) => check(value[key]));
}

const nullable =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const list =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const text = (v: unknown): v is string => typeof v === "string";
const key: Check = (v) => text(v) && v.trim().length > 0;
const count: Check = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const positive: Check = (v) => count(v) && v !== 0;
const date: Check = (v) => day(v) !== null;
const timestamp: Check = (v) =>
  text(v) && date(v.slice(0, 10)) && v[10] === "T" && Number.isFinite(Date.parse(v));
const currency: Check = (v) => text(v) && /^[A-Z]{3}$/.test(v);
const decimal: Check = (v) => text(v) && /^-?\d+(?:\.\d+)?$/.test(v);
const amount: Check = (v) => text(v) && !v.startsWith("-") && decimal(v);
const summary = shape({
  gross: amount,
  priorGross: amount,
  invoices: count,
  priorInvoices: count,
  parties: count,
  latestVoucherDate: nullable(date),
  latestReceivedAt: nullable(timestamp),
});
const period = { currency, from: date, through: date };
const span = { start: date, end: date, label: text };
const status: Check = (v) =>
  record(v) &&
  (v.hasSnapshot === true
    ? date(v.asOfDate) && timestamp(v.capturedAt) && timestamp(v.activatedAt)
    : v.hasSnapshot === false && v.asOfDate === null && v.capturedAt === null && v.activatedAt === null);
const totals = shape({
  amount,
  overdue: amount,
  dueSoon: amount,
  dueLater: amount,
  unknownDue: amount,
  billCount: count,
  partyCount: count,
});
const party = shape({ key, name: key, pending: amount, overdue: amount, billCount: count });
const balance = shape({ status, totals, largest: list(party) });
const bill = shape({
  key,
  reference: key,
  date: nullable(date),
  dueDate: nullable(date),
  pending: amount,
  daysPastDue: nullable(count),
});
const bucketKeys = new Set(["current", "1-30", "31-60", "61-90", "91+", "unknown"]);
const outstanding = (side: string) =>
  shape({
    currency,
    side: (v) => v === side,
    status,
    totals,
    filtered: totals,
    buckets: list(shape({ key: (v) => text(v) && bucketKeys.has(v), amount })),
    parties: list(party),
    totalParties: count,
    pageSize: positive,
    selected: nullable(shape({ party, bills: list(bill), totalBills: count, billPageSize: positive })),
  });

const invoice = shape({
  id: key,
  number: nullable(text),
  date,
  reference: nullable(text),
  party: nullable(text),
  type: nullable(text),
  gross: nullable(amount),
});
const ranking = shape({
  key,
  name: key,
  amount,
  count,
  quantity: nullable(decimal),
  unit: nullable(text),
});
const invoices = (entity: string) =>
  shape({
    ...period,
    entity: (v) => v === entity,
    summary,
    trend: list(shape({ ...span, amount })),
    invoices: list(invoice),
    totalInvoices: count,
    pageSize: positive,
    ranking: list(ranking),
    rankTotal: amount,
    bucket: nullable(date),
    rankingKey: nullable((v) => text(v) && /^[0-9a-f]{64}$/.test(v)),
  });

const ledgerParty = shape({
  closing: amount,
  direction: (v) => v === "Dr" || v === "Cr" || v === "Zero",
  unclassified: amount,
});
const ledgerInvoice = shape({
  id: key,
  gross: amount,
  date,
  age: count,
  entity: (v) => v === "sales_invoice" || v === "purchase_invoice",
});
const ledgerSnapshot = shape({
  status: shape({ invoiceVersion: nullable(timestamp) }),
  totals: shape({ opposite: amount }),
});
function validLedger(data: unknown) {
  if (!record(data)) return false;
  if (data.ledger === true)
    return (
      ledgerSnapshot(data) &&
      list(ledgerParty)(data.parties) &&
      nullable(shape({ party: ledgerParty, bills: list(ledgerInvoice) }))(data.selected)
    );
  return [data.receivables, data.payables].every(
    (side) =>
      !record(side) || side.ledger !== true || (ledgerSnapshot(side) && list(ledgerParty)(side.largest)),
  );
}

const checks: Record<ReportKind, Check> = {
  overview: shape({
    ...period,
    sales: summary,
    purchases: summary,
    receivables: balance,
    payables: balance,
    trends: list(shape({ ...span, sales: amount, purchases: amount })),
  }),
  receivables: outstanding("receivable"),
  payables: outstanding("payable"),
  sales: invoices("sales_invoice"),
  purchases: invoices("purchase_invoice"),
  invoice: shape({
    currency,
    invoice,
    lines: list(
      shape({
        number: positive,
        item: nullable(text),
        quantity: nullable(decimal),
        unit: nullable(text),
        amount: nullable(decimal),
        direction: nullable(text),
      }),
    ),
  }),
};

export function isReportPayload<K extends ReportKind>(kind: K, data: unknown): data is ReportData[K] {
  return checks[kind](data) && validLedger(data);
}
