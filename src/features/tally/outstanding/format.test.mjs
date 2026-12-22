import assert from "node:assert/strict";
import test from "node:test";
import { businessDate, csvText, dueLabel, outstandingAmount } from "./format.ts";

test("shows exact pending amounts rather than IEEE-754-rounded figures", () => {
  assert.equal(outstandingAmount("9007199254740993.001", "INR"), "₹9,00,71,99,25,47,40,993.001");
  assert.equal(outstandingAmount("-123456.03", "USD"), "USD -1,23,456.03");
  assert.equal(outstandingAmount("not a decimal", "INR"), "—");
});

test("uses the accounting snapshot date and distinguishes unknown due dates", () => {
  assert.equal(businessDate("2026-12-22"), "22 Dec 2026");
  assert.equal(businessDate("2026-02-31"), "Not available");
  assert.equal(dueLabel(null, "2026-12-22", null), "Due date unknown");
  assert.equal(dueLabel("2026-12-22", "2026-12-22", 0), "Due today");
  assert.equal(dueLabel("2026-12-21", "2026-12-22", 1), "1 day overdue");
  assert.equal(dueLabel("2026-12-23", "2026-12-22", 0), "Not yet due");
});

test("escapes CSV cells, protects formula-like text, and keeps decimal values exact", () => {
  const csv = csvText([[{text: 'A, "B"'}, {text: " \t=1+1"}, {decimal: "1234567890123456.001"}]]);
  assert.equal(csv, '\ufeff"A, ""B""","\' \t=1+1",1234567890123456.001\r\n');
  assert.equal(csvText([[{ decimal: "=1+1" }]]), "\ufeff\r\n");
});
