import {reportSlug} from "./ledger-mode.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { exportInvoices, exportOutstanding, invoiceRows } from "./collections.ts";
import { balances, billPage, invoice, invoices } from "./report-fixtures.mjs";

const filters = { period: 90, rankBy: "item", page: 1, bucket: "2026-12-01" };

for (const kind of ["sales", "purchases"]) {
  test(kind + " CSV preserves filters, escaping and decimal values across pages", async (t) => {
    const report = invoices(kind);
    t.mock.method(globalThis, "fetch", async (url, { body }) => {
      assert.equal(url, "/api/dashboard/" + reportSlug(kind));
      assert.deepEqual(JSON.parse(body), { ...filters, page: 2 });
      return Response.json({ ...report, invoices: [{ ...invoice, id: "2", number: "INV-2", party: "=1+2" }] });
    });
    const rows = await invoiceRows(kind, filters, report, new AbortController().signal);
    const file = exportInvoices(kind, report, rows);
    assert.equal(file.filename, "Suruchi-" + kind + ".csv");
    assert.equal(file.blob.type, "text/csv;charset=utf-8");
    const csv = await file.blob.text();
    assert.match(csv, /"Farm, ""A"""/);
    assert.match(csv, /"'=1\+2"/);
    assert.equal(csv.match(/1200\.50/g).length, 2);
  });
}

for (const kind of ["receivables", "payables"]) {
  test(kind + " CSV handles multiple bills per party with filters", async (t) => {
    const report = balances(kind);
    const input = { age: "week", search: "Farm", page: 1 };
    t.mock.method(globalThis, "fetch", async (url, { body }) => {
      const params = JSON.parse(body);
      assert.equal(url, "/api/dashboard/" + reportSlug(kind));
      assert.deepEqual(params, { ...input, party: "key", billPage: params.billPage });
      return Response.json(billPage(report, params.billPage));
    });
    const file = await exportOutstanding(
      kind,
      input,
      report,
      new AbortController().signal,
    );
    const csv = await file.blob.text();
    assert.match(csv, /"B1".*9007199254740993\.01,\r\n"B2"/);
    assert.match(csv, kind === "receivables" ? /Customer/ : /Supplier/);
  });
}

test("no partial download after authorization failure, stale pages or cancellation", async (t) => {
  const report = invoices();
  const abort = new AbortController();
  const run = () => invoiceRows("sales", filters, report, abort.signal);
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Sign in again" }, { status: 401 }),
  );
  await assert.rejects(run(), /Sign in again/);
  request.mock.mockImplementation(async () => Response.json(report));
  await assert.rejects(run(), /Invoices changed/);
  abort.abort();
  await assert.rejects(run(), { name: "AbortError" });
  assert.throws(() => exportInvoices("sales", report, []), /No matching records/);
});

test("reject duplicate bills, changed snapshots and a single paise discrepancy", async (t) => {
  const report = balances();
  const request = t.mock.method(globalThis, "fetch");
  for (const change of [
    (v) => { v.selected.bills[0].key = "B1"; },
    (v) => { v.status.activatedAt = "2026-12-07T00:02:00Z"; },
    (v) => { v.selected.bills[0].pending = "9007199254740993.02"; },
    (v) => { v.selected.bills[0].daysPastDue = 1; },
  ]) {
    request.mock.mockImplementation(async (_, { body }) => {
      const n = JSON.parse(body).billPage;
      const data = billPage(structuredClone(report), n);
      if (n === 2) change(data);
      return Response.json(data);
    });
    await assert.rejects(exportOutstanding("receivables", { page: 1 }, report, new AbortController().signal),
      /Balances changed/);
  }
});

test("invoice exports check the selected bucket, full period and receipt watermark", async (t) => {
  const report = invoices();
  const next = { ...report, invoices: [{ ...invoice, id: "2" }] };
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(next));
  const run = () => invoiceRows("sales", filters, report, new AbortController().signal);
  report.summary.gross = "2500";
  assert.equal((await run()).length, 2);
  report.bucket = next.bucket = null;
  await assert.rejects(run(), /Invoices changed/);
  report.summary.gross = "2401";
  request.mock.mockImplementation(async () => Response.json({
    ...next, summary: { ...report.summary, latestReceivedAt: "2026-12-08T00:00:00Z" },
  }));
  await assert.rejects(run(), /Invoices changed/);
});
