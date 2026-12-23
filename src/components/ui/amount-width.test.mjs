import assert from "node:assert/strict";
import test from "node:test";
import { amountGroups, amountWidth } from "./amount-width.ts";

test("fitting allows for grouping, signs and currency prefixes without parsing amounts", () => {
  assert.equal(amountWidth("₹11,111"), amountWidth("₹88,888"));
  assert.ok(amountWidth("-₹1,00,000.50") > amountWidth("₹1,00,000.50"));
  assert.ok(amountWidth("USD 120") > amountWidth("₹120"));
  assert.ok(amountWidth("₹1,00,000.50") > amountWidth("₹99,999.50"));
  assert.ok(amountWidth("—") > 0);
});

test("soft breaks keep the sign and decimals attached and preserve all digits", () => {
  assert.deepEqual(amountGroups("-₹1,28,70,814.16"), ["-₹1,", "28,", "70,", "814.16"]);
  for (const text of ["₹0", "—", "USD -1,234.50", "₹12,34,56,78,90,12,34,56,789.092"]) {
    assert.equal(amountGroups(text).join(""), text);
  }
});
