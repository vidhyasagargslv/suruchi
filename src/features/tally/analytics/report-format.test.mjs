import assert from "node:assert/strict";
import test from "node:test";
import { chartAmount, olderThanDay, priorNote, shareOf } from "./report-format.ts";

test("plot geometry accepts signed and zero values but rejects non-decimals", () => {
  assert.equal(chartAmount("-123.25"), -123.25);
  assert.equal(chartAmount("0"), 0);
  assert.ok(Number.isNaN(chartAmount("")));
  assert.ok(Number.isNaN(chartAmount("0x1")));
});

test("rank shares reject invalid or unavailable denominators", () => {
  assert.equal(shareOf("25.00", "100"), 0.25);
  assert.equal(shareOf("5", "0"), null);
  assert.equal(shareOf("-5", "100"), null);
  assert.equal(shareOf("110", "100"), null);
});

test("prior comparison does not invent growth without coverage", () => {
  assert.equal(priorNote({ priorInvoices: 0, invoices: 0 }), "Comparison unavailable");
  assert.equal(priorNote({ priorInvoices: 0, invoices: 2 }), "Prior invoices unverified");
  assert.match(priorNote({ priorInvoices: 1, invoices: 2 }), /unavailable/u);
});

test("snapshot age uses source capture and only warns after 24 hours", () => {
  const capture = "2026-12-20T09:00:00Z";
  assert.equal(olderThanDay(capture, Date.parse("2026-12-21T09:00:00Z")), false);
  assert.equal(olderThanDay(capture, Date.parse("2026-12-21T09:00:01Z")), true);
  assert.equal(olderThanDay("invalid", Date.now()), false);
  assert.equal(olderThanDay(null, Date.now()), false);
});
