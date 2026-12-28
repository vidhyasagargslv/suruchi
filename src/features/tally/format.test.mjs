import {ledgerMode} from "./ledger-mode.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { money, shortDate } from "./format.ts";
import { comparison } from "./analytics/report-format.ts";
import { detailReports, isDetailReport, reports } from "./reports.ts";

test("display amounts preserve significant digits and Indian grouping", () => {
  assert.equal(money("1234567890123456789.092000", "INR"), "₹12,34,56,78,90,12,34,56,789.092");
  assert.equal(money("-4500.00", "INR"), "-₹4,500");
  assert.equal(money("0.10", "USD"), "USD 0.1");
  assert.equal(money(null, "INR"), "—");
});

test("compact labels omit the year and preserve the invalid date fallback", () => {
  assert.equal(shortDate("2026-12-22"), "22 Dec");
  assert.equal(shortDate("2026-02-29"), "Not available");
});

test("overview and invoice headers compare the same accounting period", () => {
  const summary = { invoices: 3, priorInvoices: 2, gross: "125", priorGross: "100" };
  assert.equal(comparison(summary, 30), "+25.0% vs prior 30d");
  assert.equal(comparison({ ...summary, gross: "80" }, 7), "-20.0% vs prior 7d");
  assert.equal(
    comparison({ ...summary, priorGross: "0", priorInvoices: 0 }, 90),
    "Prior invoices unverified",
  );
});

test("only named detail reports resolve under the dynamic dashboard route", () => {
  assert.deepEqual(
    detailReports.map((key) => reports[key].title),
    ledgerMode ? ["Customer Ledger", "Supplier Ledger", "Sales", "Purchases"] : ["Receivables", "Payables", "Sales", "Purchases"],
  );
  for (const key of detailReports) assert.equal(isDetailReport(key), true);
  for (const key of ["overview", "invoice", "toString", "", "Sales"])
    assert.equal(isDetailReport(key), false);
});
