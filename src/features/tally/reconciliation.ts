import type { OutstandingReport } from "./contracts.ts";

// Convert validated decimal strings to a shared scale without rounding to paise.
export function matchesTotal(values: readonly string[], expected: string): boolean {
  const precision = (value: string) => value.split(".")[1]?.length ?? 0;
  const scale = values.reduce((n, value) => Math.max(n, precision(value)), precision(expected));
  function units(value: string) {
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole + fraction.padEnd(scale, "0"));
  }
  return values.reduce((sum, value) => sum + units(value), BigInt(0)) === units(expected);
}

export function requireBalance(condition: boolean): asserts condition {
  if (!condition) throw new Error("Balances changed. Refresh and try again.");
}

export function checkSnapshot(first: OutstandingReport, page: OutstandingReport) {
  const a = first.status, b = page.status;
  requireBalance(a.hasSnapshot && b.hasSnapshot && !!a.capturedAt && !!a.asOfDate && !!a.activatedAt &&
    a.invoiceVersion === b.invoiceVersion && a.asOfDate === b.asOfDate && a.capturedAt === b.capturedAt && a.activatedAt === b.activatedAt &&
    first.side === page.side && first.currency === page.currency && first.pageSize === page.pageSize &&
    first.totalParties === page.totalParties && first.filtered.billCount === page.filtered.billCount &&
    first.filtered.amount === page.filtered.amount && first.filtered.overdue === page.filtered.overdue);
}
