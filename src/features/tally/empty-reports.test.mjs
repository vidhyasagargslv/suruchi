import assert from "node:assert/strict";
import test from "node:test";
import { balanceHint, balanceState, invoiceEmptyState } from "./empty-reports.ts";

test("missing snapshots, clear snapshots and empty filtered lists are distinct", () => {
  const report = { status: { hasSnapshot: false }, totals: { billCount: 0 }, totalParties: 0 };
  assert.equal(balanceState(report), "missing");
  report.status.hasSnapshot = true;
  assert.equal(balanceState(report), "clear");
  report.totals.billCount = 99;
  assert.equal(balanceState(report), "filtered");
  report.totalParties = 27;
  assert.equal(balanceState(report), "available");
});

test("empty balance hints use the age and party type without exposing the search", () => {
  assert.equal(balanceHint("61-90", "", "payable"), "No supplier bills are 61–90 days overdue.");
  assert.match(balanceHint("91+", "", "receivable"), /customer bills are 91\+ days/);
  assert.match(balanceHint("all", "example", "receivable"), /customer name or bill reference/);
  assert.match(balanceHint("week", "example", "payable"), /another search/);
});

test("clear a selected bucket before suggesting a wider period, even for zero-value invoices", () => {
  const report = { totalInvoices: 0, bucket: "2026-12-22", summary: { invoices: 2, gross: "0" } };
  assert.equal(invoiceEmptyState(report, 90), "bucket");
  report.summary.invoices = 0;
  assert.equal(invoiceEmptyState(report, 7), "extend");
  assert.equal(invoiceEmptyState(report, 90), "period");
  report.totalInvoices = 1;
  assert.equal(invoiceEmptyState(report, 7), null);
});
