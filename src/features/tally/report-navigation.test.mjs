import { ledgerMode, reportSlug } from "./ledger-mode.ts";
import { invoices } from "./report-fixtures.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { reportScreen } from "./report-navigation.ts";
import { readReport } from "./read-report.ts";
import { reportFreshMs, reportKey } from "./report-cache.ts";

test("history selects only supported report routes", () => {
  assert.equal(reportScreen(ledgerMode ? "/dashboard/receivables" : "/dashboard/customer-ledger"), null);
  assert.equal(reportScreen("/dashboard"), "overview");
  for (const kind of ["receivables", "payables", "sales", "purchases"]) {
    assert.equal(reportScreen("/dashboard/" + reportSlug(kind)), kind);
  }
  for (const path of ["/sales", "/dashboard/invoice", "/dashboard/sales/extra"]) {
    assert.equal(reportScreen(path), null);
  }
});

test("same-turn replay sends one request and a fresh revisit immediately reuses it", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ ...invoices(), totalInvoices: 12 }));
  const client = new QueryClient();
  const filters = { period: 90 };
  const options = {
    queryKey: reportKey("scope", "sales", filters),
    staleTime: reportFreshMs,
    queryFn: ({ signal }) => readReport("sales", filters, signal),
  };
  const observer = new QueryObserver(client, options);
  const stop = observer.subscribe(() => {});
  stop();
  const unsubscribe = observer.subscribe(() => {});
  await client.fetchQuery(options);
  unsubscribe();
  const revisit = new QueryObserver(client, options);
  const leave = revisit.subscribe(() => {});
  assert.equal(revisit.getCurrentResult().data.totalInvoices, 12);
  assert.equal(revisit.getCurrentResult().isFetching, false);
  assert.equal(fetch.mock.callCount(), 1);
  leave();
  client.clear();
});
