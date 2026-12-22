import assert from "node:assert/strict";
import test from "node:test";
import { clampFraction, formatFraction, formatMoney, formatQuantity, internalHref } from "./format.ts";

test("formats INR with Indian grouping and no unneeded decimal zeros", () => {
  assert.equal(formatMoney(123456.5), "₹1,23,456.5");
  assert.equal(formatMoney(250), "₹250");
  assert.equal(formatQuantity(1250.375), "1,250.375");
  assert.equal(formatMoney(Number.NaN), "—");
});

test("keeps ranking share finite and within its visual range", () => {
  assert.equal(formatFraction(0.453), "45.3%");
  assert.equal(clampFraction(-0.2), 0);
  assert.equal(clampFraction(1.2), 1);
  assert.equal(clampFraction(Infinity), 0);
});

test("only allows local paths and fragment detail links", () => {
  assert.equal(internalHref("/receivables/abc"), "/receivables/abc");
  assert.equal(internalHref("#bill-details"), "#bill-details");
  for (const href of ["//example.com", "/\\example.com", "javascript:void(0)", " /balances", "https://example.com"]) {
    assert.equal(internalHref(href), undefined);
  }
});
