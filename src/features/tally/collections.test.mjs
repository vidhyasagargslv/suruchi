import assert from "node:assert/strict";
import test from "node:test";
import { exportInvoices, exportOutstanding, invoiceRows } from "./collections.ts";

const filters = { period: 90, rankBy: "item", page: 1, bucket: "2026-12-01" };
const invoice = { id: "1", number: "INV-1", party: 'Farm, "A"', date: "2026-12-02", gross: "1200.50" };
const report = { invoices: [invoice], totalInvoices: 2, pageSize: 1, currency: "INR" };

for (const kind of ["sales", "purchases"]) {
  test(kind + " CSV preserves filters, escaping and decimal values across pages", async (t) => {
    t.mock.method(globalThis, "fetch", async (url, { body }) => {
      assert.equal(url, "/api/dashboard/" + kind);
      assert.deepEqual(JSON.parse(body), { ...filters, page: 2 });
      return Response.json({ invoices: [{ ...invoice, id: "2", number: "INV-2", party: "=1+2" }] });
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
    const party = { name: "Farm", key: "key" };
    const input = { age: "week", search: "Farm", page: 1 };
    t.mock.method(globalThis, "fetch", async (url, { body }) => {
      const params = JSON.parse(body);
      assert.equal(url, "/api/dashboard/" + kind);
      assert.deepEqual(params, { ...input, party: "key", billPage: params.billPage });
      return Response.json({
        selected: {
          party,
          totalBills: 2,
          billPageSize: 1,
          bills: [
            {
              reference: "B" + params.billPage,
              date: null,
              dueDate: null,
              pending: "9007199254740993.01",
              daysPastDue: null,
            },
          ],
        },
      });
    });
    const file = await exportOutstanding(
      kind,
      input,
      { currency: "INR", parties: [party], filtered: { billCount: 2 }, totalParties: 1, pageSize: 20 },
      new AbortController().signal,
    );
    const csv = await file.blob.text();
    assert.match(csv, /"B1".*9007199254740993\.01,\r\n"B2"/);
    assert.match(csv, kind === "receivables" ? /Customer/ : /Supplier/);
  });
}

test("no partial download after authorization failure, stale pages or cancellation", async (t) => {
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
