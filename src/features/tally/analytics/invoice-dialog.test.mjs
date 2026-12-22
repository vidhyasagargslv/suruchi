import assert from "node:assert/strict";
import test from "node:test";
import { invoiceSelection, invoiceUrl } from "./invoice-dialog.ts";

test("invoice links preserve report filters and fragments when opened and dismissed", () => {
  const path = "/dashboard/sales?rankBy=party&period=90";
  const href = "https://example.test" + path;
  assert.equal(invoiceUrl(href + "#trend", "abc"), path + "&invoices=abc#trend");
  assert.equal(invoiceUrl(href + "&invoices=abc#trend", null), path + "#trend");
  assert.equal(invoiceUrl("https://example.test/dashboard/purchases?invoices=all", null), "/dashboard/purchases");
});

test("selection follows the current ranking by key and ignores stale keys and party names", () => {
  const row = { key: "abc", name: "Customer" };
  assert.equal(invoiceSelection("abc", [row]), row);
  assert.equal(invoiceSelection("abc", []), null);
  assert.equal(invoiceSelection(row.name, [row]), null);
  assert.equal(invoiceSelection("all", []), "all");
});
