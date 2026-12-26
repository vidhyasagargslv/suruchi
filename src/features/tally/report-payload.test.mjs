import assert from "node:assert/strict";
import test from "node:test";
import { isReportPayload } from "./report-payload.ts";
import { initialQuery, initialState } from "./initial-query.ts";
import { readReport } from "./read-report.ts";
import { balances, billPage, invoice, invoices } from "./report-fixtures.mjs";

test("malformed trend money cannot seed hydration or enter a browser read", async (t) => {
  const report = invoices();
  report.trend[0].amount = 100;
  assert.equal(initialState(initialQuery("user", "sales", {}), report), null);
  t.mock.method(globalThis, "fetch", async () => Response.json(report));
  await assert.rejects(readReport("sales", {}, new AbortController().signal), { status: 502 });
});

test("validate nested rankings, timestamps, party totals, dates and bill pages", () => {
  const report = invoices("purchases");
  report.ranking.push({ key: "group", name: "Product", count: 1, amount: "1e3", quantity: null, unit: null });
  assert.equal(isReportPayload("purchases", report), false);
  const data = billPage(balances(), 1);
  assert.ok(isReportPayload("receivables", data));
  for (const mutate of [
    (v) => { v.selected.bills[0].dueDate = "2026-02-30"; },
    (v) => { v.selected.billPageSize = 0; },
    (v) => { v.status.capturedAt = "yesterday"; },
    (v) => { v.filtered.amount = 1; },
    (v) => { v.totalParties = -1; },
  ]) {
    const copy = structuredClone(data);
    mutate(copy);
    assert.equal(isReportPayload("receivables", copy), false);
  }
});

test("invoice detail preserves signed decimals and rejects malformed lines", () => {
  const line = { number: 1, item: "Product", quantity: "-2", amount: "-1.30", unit: null, direction: "out" };
  const data = { currency: "INR", invoice, lines: [line] };
  assert.ok(isReportPayload("invoice", data));
  line.amount = "NaN";
  assert.equal(isReportPayload("invoice", data), false);
});

test("an absent snapshot is explicit and an active snapshot requires all source dates", () => {
  const data = balances();
  data.status.capturedAt = null;
  assert.equal(isReportPayload("receivables", data), false);
  data.status = { hasSnapshot: false, capturedAt: null, activatedAt: null, asOfDate: null };
  data.parties = [];
  data.totalParties = 0;
  for (const totals of [data.filtered, data.totals]) {
    Object.assign(totals, { billCount: 0, partyCount: 0, amount: "0", unknownDue: "0" });
  }
  assert.ok(isReportPayload("receivables", data));
});

test("legacy invoice responses cannot hydrate without the ranked paging contract", () => {
  const report = invoices();
  assert.equal(isReportPayload("sales", { ...report, rankingKey: undefined }), false);
  const row = { key: "a".repeat(64), name: "Product", amount: "10", count: 1 };
  assert.equal(isReportPayload("sales", { ...report, ranking: [row] }), false);
  assert.ok(isReportPayload("sales", { ...report, ranking: [{ ...row, unit: null, quantity: null }] }));
});
