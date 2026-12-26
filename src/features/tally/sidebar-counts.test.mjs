import assert from "node:assert/strict";
import test from "node:test";
import { readSidebarCounts, sidebarCounts } from "./sidebar-counts.ts";

test("sidebar accepts numeric counts and rejects legacy overview responses", () => {
  const counts = { receivables: 0, payables: 27 };
  assert.deepEqual(sidebarCounts(counts), counts);
  assert.deepEqual(sidebarCounts({
    receivables: { totals: { partyCount: 0 }, largest: [{ name: "Private" }] },
    payables: { totals: { partyCount: 27 } },
    sales: { gross: "20" },
  }), null);
  for (const bad of [-1, 0.5, "1", null, {}, undefined]) {
    assert.equal(sidebarCounts({ receivables: bad, payables: 1 }), null);
  }
});

test("sidebar uses an abortable request and preserves permission failures", async (t) => {
  const signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/dashboard/sidebar");
    assert.equal(options.signal, signal);
    assert.equal(options.cache, "no-store");
    assert.equal(options.method, "POST");
    return new Response(null, { status: 403 });
  });
  await assert.rejects(readSidebarCounts(signal), { status: 403 });
});
