import test from "node:test";
import assert from "node:assert/strict";
import { receiveLedger } from "../../../supabase/functions/ledger-balances/handler.ts";
const env = {
  SUPABASE_URL: "http://localhost:54321",
  SUPABASE_SERVICE_ROLE_KEY: "test",
  TALLY_SYSTEM_TOKEN: "a".repeat(64),
};
const balance = {
  guid: "g",
  name: "Demo",
  parent_group: "Local",
  root_group: "Sundry Debtors",
  closing_balance: "9007199254740993.01",
  balance_type: "Dr",
};
const body = {
  entity: "ledger_balances",
  version: 1,
  company: "Test",
  company_guid: "guid",
  snapshot_id: "a".repeat(32),
  as_of_date: "2026-01-01",
  captured_at: "2026-01-01T01:00:00Z",
  part_number: 1,
  part_count: 1,
  records: [balance, { guid: "g", voucher_guid: "v", voucher_date: "2026-01-01", entity: "sales_invoice" }],
};
function request(value, token = env.TALLY_SYSTEM_TOKEN) {
  return new Request("http://localhost/", {
    method: "POST",
    headers: { SYSTEM_TOKEN: token, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}
test("ledger receiver validates token and bounds before calling RPC", async () => {
  for (const [r, status] of [
    [request(body, "bad"), 401],
    [request({ ...body, tenant_id: "caller" }), 400],
    [request({ ...body, records: [] }), 400],
    [request({ ...body, records: [{ ...balance, closing_balance: 42 }] }), 400],
    [request("x".repeat(1000001)), 413],
  ]) {
    assert.equal((await receiveLedger(r, env, assert.fail)).status, status);
  }
});
test("ledger RPC preserves decimals, uses server credentials and only acknowledges acceptance", async () => {
  const res = await receiveLedger(request(body), env, async (url, init) => {
    assert.equal(url.pathname, "/rest/v1/rpc/tally_receive_ledger_part");
    assert.equal(init.headers.get("apikey"), "test");
    assert.deepEqual(JSON.parse(init.body).p_payload, body);
    return new Response(null, { status: 204 });
  });
  assert.equal(res.status, 204);
  for (const [code, status] of [
    ["23505", 409],
    ["42501", 403],
    ["22023", 422],
    ["other", 503],
  ]) {
    const r = await receiveLedger(request(body), env, async () => Response.json({ code }, { status: 400 }));
    assert.equal(r.status, status);
  }
});

test("unchanged confirmation accepts earlier verified cutoff without carrying records", async () => {
  const { part_count, part_number, records, ...rest } = body;
  assert.equal(part_count, part_number);
  assert.ok(records.length);
  const value = { ...rest, unchanged: true, as_of_date: "2025-12-02" };
  assert.equal(
    (await receiveLedger(request(value), env, async () => new Response(null, { status: 204 }))).status,
    204,
  );
  assert.equal((await receiveLedger(request({ ...value, records }), env, assert.fail)).status, 400);
});

test("Edge receiver requires POST and project token, keeps credentials separate", async () => {
  assert.equal((await receiveLedger(new Request("https://example.org"), env, assert.fail)).status, 405);
  assert.equal((await receiveLedger(request(body), {}, assert.fail)).status, 503);
  assert.equal((await receiveLedger(request(body, "b".repeat(64)), env, assert.fail)).status, 401);
  const hosted = { ...env, SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_test" }) };
  const res = await receiveLedger(request(body), hosted, async (_, init) => {
    assert.equal(init.headers.get("apikey"), "sb_secret_test");
    assert.equal(init.headers.has("Authorization"), false);
    assert.equal(init.headers.has("SYSTEM_TOKEN"), false);
    return new Response(null, { status: 204 });
  });
  assert.equal(res.status, 204);
});
