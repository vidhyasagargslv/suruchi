import test from "node:test";
import assert from "node:assert/strict";
import { exportPages, parseExportPages } from "./export-pages.ts";
import { balances, billPage, invoices, invoice } from "./report-fixtures.mjs";
import { exportOutstanding, invoiceRows } from "./collections.ts";

const signal = new AbortController().signal;

test("export cursor validation keeps one report, shared filters and bounded work", () => {
  const selection = { party: "abc", billPage: 3 };
  const params = { search: " Farm ", age: "week", exportPages: [selection, 2] };
  const pages = parseExportPages("payables", params);
  assert.equal(pages[0].party, "abc");
  assert.equal(pages[0].billPage, 3);
  assert.equal(pages[1].party, null);
  assert.equal(pages[1].page, 2);
  assert.ok(pages.every((p) => p.age === "week" && p.search === "Farm"));
  for (const exportPages of [[], [1, 1], [selection, selection], [0], [10001], [1.5], ["1"], [null],
    [{ party: "invalid!", billPage: 1 }], [{ ...selection, billPage: 10001 }], Array.from({ length: 13 }, (_, i) => i + 1)]) {
    assert.equal(parseExportPages("payables", { exportPages }), null);
  }
  assert.equal(parseExportPages("sales", params), null);
  for (const kind of ["invoice", "overview"]) assert.equal(parseExportPages(kind, { exportPages: [1] }), null);
  assert.equal(parseExportPages("sales", { rankingKey: "a".repeat(64), exportPages: [2] }), null);
});

test("invoice exports use cached pages, request only gaps and retain source order", async (t) => {
  const report = { ...invoices(), bucket: null, totalInvoices: 16, summary: { ...invoices().summary, gross: "19208" } };
  const page = (n) => ({ ...report, invoices: [{ ...invoice, id: String(n) }] });
  const batches = [];
  t.mock.method(globalThis, "fetch", async (_, { body }) => {
    const { exportPages } = JSON.parse(body);
    batches.push(exportPages);
    return Response.json(exportPages.map(page));
  });
  const rows = await invoiceRows("sales", { page: 1 }, report, signal, [page(1), page(2)]);
  assert.deepEqual(batches.map((batch) => batch.length), [12, 2]);
  assert.deepEqual(rows.map((row) => row.id), Array.from({ length: 16 }, (_, i) => String(i + 1)));
});

test("cached bills must reconcile even when the export needs no network", async (t) => {
  t.mock.method(globalThis, "fetch", () => assert.fail("unexpected read"));
  const report = balances();
  const pages = [billPage(report, 1), billPage(report, 2)];
  const run = () => exportOutstanding("receivables", { page: 1 }, report, signal, [], () => pages);
  assert.match(await (await run()).blob.text(), /B2/);
  pages[1].selected.bills[0].pending = "0";
  await assert.rejects(run(), /Balances changed/);
});

test("a missing, malformed or forbidden page rejects the entire batch", async (t) => {
  const run = () => exportPages("sales", {}, [2, 3], signal);
  const request = t.mock.method(globalThis, "fetch", async () => Response.json([invoices()]));
  await assert.rejects(run(), { status: 502 });
  request.mock.mockImplementation(async () => Response.json([invoices(), {}]));
  await assert.rejects(run(), { status: 502 });
  request.mock.mockImplementation(async () => Response.json({}, { status: 403 }));
  await assert.rejects(run(), { status: 403 });
});
