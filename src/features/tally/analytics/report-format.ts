import type { InvoiceSummary, Period } from "../contracts";

const decimal = /^-?\d+(?:\.\d+)?$/u;

/** Number is passed only to chart geometry, never used as the displayed financial amount. */
export function chartAmount(value: string): number {
  return decimal.test(value) ? Number(value) : Number.NaN;
}

export function shareOf(amount: string, base: string): number | null {
  const numerator = chartAmount(amount);
  const denominator = chartAmount(base);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0 || numerator < 0) return null;
  const fraction = numerator / denominator;
  return fraction <= 1 ? fraction : null;
}

export function priorNote(summary: Pick<InvoiceSummary, "priorInvoices" | "invoices">): string {
  if (!summary.priorInvoices && summary.invoices) return "Prior invoices unverified";
  return "Comparison unavailable";
}

/** Receipt and activation timestamps are separate; age is measured from source capture. */
export function olderThanDay(capturedAt: string | null, checkedAt: number): boolean {
  if (!capturedAt || !Number.isFinite(checkedAt) || checkedAt <= 0) return false;
  const captured = Date.parse(capturedAt);
  return Number.isFinite(captured) && checkedAt - captured > 24 * 60 * 60 * 1000;
}

export function comparison(summary: InvoiceSummary, period: Period) {
  const prior = Number(summary.priorGross);
  if (!prior) return priorNote(summary);
  const percent = (Number(summary.gross) / prior - 1) * 100;
  return (percent > 0 ? "+" : "") + percent.toFixed(1) + "% vs prior " + period + "d";
}
