import assert from "node:assert/strict";
import test from "node:test";
import { hydrate, QueryClient } from "@tanstack/react-query";
import { initialQuery, initialState } from "./initial-query.ts";
import {
  analyticsFilters, balanceFilters, balanceKey, reportFreshMs, reportKey, watchScreenFocus,
} from "./report-cache.ts";

const summary = { gross: "100", priorGross: "80", invoices: 1, priorInvoices: 1 };
const period = { currency: "INR", from: "2026-12-01", through: "2026-12-07" };
const balance = { status: { hasSnapshot: true }, totals: { amount: "100", partyCount: 1 }, largest: [] };
const overview = { ...period, sales: summary, purchases: summary, trends: [], receivables: balance, payables: balance };

test("hydration reuses a fresh overview only for its account and period", async () => {
  const query = initialQuery("a", "overview", { period: ["90", "7"], page: "2" });
  const client = new QueryClient();
  hydrate(client, initialState(query, overview));
  const key = reportKey("a", "overview", { period: 7 });
  const data = await client.fetchQuery({
    queryKey: key, staleTime: reportFreshMs, queryFn: () => assert.fail("duplicate request"),
  });
  assert.deepEqual(data, overview);
  assert.equal(client.getQueryData(reportKey("b", "overview", { period: 7 })), undefined);
  assert.equal(client.getQueryData(reportKey("a", "overview", { period: 90 })), undefined);
  assert.equal(client.getQueryState(key).isInvalidated, false);
  await client.invalidateQueries({ queryKey: ["suruchi-tally"] });
  assert.equal(client.getQueryState(key).isInvalidated, true);
  client.clear();
});

for (const kind of ["sales", "purchases"]) {
  test(kind + " matches interactive filters and rejects a mismatched RPC result", () => {
    const params = { period: "7", bucket: "2026-12-04", page: "3" };
    const query = initialQuery("a", kind, params);
    const data = {
      ...period, summary, ranking: [], rankTotal: "100", invoices: [], trend: [],
      entity: kind === "sales" ? "sales_invoice" : "purchase_invoice",
    };
    assert.deepEqual(query.key, reportKey("a", kind, analyticsFilters(params)));
    assert.deepEqual(query.filters, { period: 7, page: 1, bucket: params.bucket, rankBy: "item" });
    assert.equal(initialState(query, { ...data, entity: "wrong" }), null);
    assert.equal(initialState(query, null), null);
    const client = new QueryClient();
    hydrate(client, initialState(query, data));
    assert.deepEqual(client.getQueryData(query.key), data);
  });
}

for (const kind of ["receivables", "payables"]) {
  test(kind + " hydrates page one separately from search and party drilldowns", () => {
    const params = { age: "week", party: "A", search: "private", page: "5", billPage: "3" };
    const query = initialQuery("a", kind, params);
    const data = {
      ...balance, currency: "INR", side: kind === "receivables" ? "receivable" : "payable",
      filtered: balance.totals, parties: [], buckets: [], pageSize: 20,
    };
    const filters = balanceFilters(params);
    const key = balanceKey("a", kind, { ...filters, party: null });
    assert.equal(query.filters.search, "");
    assert.equal(query.filters.page, 1);
    assert.equal(query.filters.billPage, 1);
    assert.equal(query.filters.party, null);
    const client = new QueryClient();
    hydrate(client, initialState(query, data));
    assert.deepEqual(client.getQueryData(key), { pages: [data], pageParams: [1] });
    assert.equal(client.getQueryData(balanceKey("a", kind, filters)), undefined);
    assert.equal(initialState(query, { ...data, parties: null }), null);
  });
}

test("refresh requires both a visible document and a focused window and removes listeners", (t) => {
  const win = new EventTarget();
  const doc = new EventTarget();
  let focused = true;
  doc.hasFocus = () => focused;
  doc.visibilityState = "visible";
  globalThis.window = win;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const states = [];
  const dispose = watchScreenFocus((active) => states.push(active));
  focused = false;
  win.dispatchEvent(new Event("blur"));
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  focused = true;
  win.dispatchEvent(new Event("focus"));
  doc.visibilityState = "visible";
  doc.dispatchEvent(new Event("visibilitychange"));
  dispose();
  focused = false;
  win.dispatchEvent(new Event("blur"));
  assert.deepEqual(states, [true, false, false, false, true]);
});
