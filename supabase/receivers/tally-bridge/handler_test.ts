import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createHandler } from "./handler.ts";
import fixtures from "./fixtures.json" with { type: "json" };

const origin = "http://localhost:54321";
const secret = "unit_test_system_token_32_chars_xyz";
const legacy = "fake.legacy.jwt";
const vars = {
  TALLY_SYSTEM_TOKEN: secret,
  SUPABASE_URL: origin,
  SUPABASE_SERVICE_ROLE_KEY: legacy,
};

function req(
  slug: string,
  body?: BodyInit,
  token = secret,
  options?: RequestInit,
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (token) headers.set("SYSTEM_TOKEN", token);
  new Headers(options?.headers).forEach((v, k) => headers.set(k, v));
  return new Request(origin + slug, {
    method: "POST",
    ...options,
    headers,
    body,
  });
}

function createRig(
  overrides: Record<string, string | undefined> = {},
  rpcResult: () => Response = () => new Response(null, { status: 204 }),
) {
  const calls: Array<{ url: string; params: RequestInit }> = [];
  const settings: Record<string, string | undefined> = {
    ...vars,
    ...overrides,
  };
  const handler = createHandler({
    env: (key) => settings[key],
    fetch: (input, options) => {
      calls.push({ url: input.toString(), params: options ?? {} });
      return Promise.resolve(rpcResult());
    },
  });
  return { handler, calls };
}

Deno.test("invalid auth, paths, methods and gateway probes never call RPC", async () => {
  const { handler, calls } = createRig();
  const path = "/functions/v1/tally-bridge/sales-invoices";
  const checks: [Request, number][] = [
    [req(path, "{}", ""), 401],
    [req(path, "{}", "wrong_token_even_though_length_is_valid_xyz"), 401],
    [req(path, "{}", secret + "," + secret), 401],
    [req(path, "{}"), 400],
    [req("/tally-bridge/unknown", "{}"), 404],
    [req(path, undefined, secret, { method: "GET" }), 405],
    [
      req(path, "{}", secret, { headers: { "Content-Type": "text/plain" } }),
      415,
    ],
  ];
  for (const [request, status] of checks) {
    const result = await handler(request);
    assert.equal(result.status, status);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal(await result.text(), "");
    if (status === 405) assert.equal(result.headers.get("allow"), "POST");
  }
  assert.equal(calls.length, 0);
  const missing = createRig({ TALLY_SYSTEM_TOKEN: undefined });
  assert.equal((await missing.handler(req(path, "{}"))).status, 503);
  assert.equal(missing.calls.length, 0);
});

Deno.test("current wire examples for all four streams use the correct scoped RPC", async () => {
  const { handler, calls } = createRig();
  const cases = [
    ["sales-invoices", fixtures.sales_invoice, "tally_receive_invoice_batch"],
    [
      "purchase-invoices",
      fixtures.purchase_invoice,
      "tally_receive_invoice_batch",
    ],
    ["outstandings", fixtures.receivable, "tally_receive_outstanding_part"],
    ["outstandings", fixtures.payable, "tally_receive_outstanding_part"],
  ] as const;
  for (const [route, payload, rpc] of cases) {
    const body = JSON.stringify(payload, null, 1);
    const result = await handler(req("/tally-bridge/" + route, body));
    assert.equal(result.status, 204);
    assert.equal(await result.text(), "");
    const call = calls.at(-1)!;
    assert.equal(call.url, origin + "/rest/v1/rpc/" + rpc);
    assert.equal(call.params.method, "POST");
    assert.equal(call.params.redirect, "error");
    const headers = new Headers(call.params.headers);
    assert.equal(headers.get("apikey"), legacy);
    assert.equal(headers.get("Authorization"), "Bearer " + legacy);
    assert.equal(headers.has("SYSTEM_TOKEN"), false);
    const sent = JSON.parse(call.params.body as string);
    assert.deepEqual(sent.p_payload, payload);
    assert.equal(sent.p_tenant_id, "00000000-0000-4000-8000-000000000001");
    assert.equal(sent.p_company_id, "00000000-0000-4000-8000-000000000002");
    if (route === "outstandings") {
      assert.equal(
        sent.p_body_sha256,
        createHash("sha256").update(body).digest("hex"),
      );
    } else {
      assert.equal("p_body_sha256" in sent, false);
    }
  }
  assert.equal(calls.length, 4);
});

Deno.test("original amount lexeme survives JS validation and incoming tenant fields are not trusted", async () => {
  const { handler, calls } = createRig({
    SUPABASE_SECRET_KEYS: '{"default":"sb_secret_fake"}',
  });
  const payload = {
    ...fixtures.sales_invoice,
    p_tenant_id: "incoming-tenant",
    p_company_id: "incoming-company",
    records: [{
      ...fixtures.sales_invoice.records[0],
      total_amount: "EXACT_AMOUNT",
      date: "source date was not parseable",
    }],
  };
  const data = JSON.stringify(payload).replace(
    '"EXACT_AMOUNT"',
    "9007199254740993.123456789001",
  );
  const response = await handler(req("/tally-bridge/sales-invoices", data));
  assert.equal(response.status, 204);
  const { headers, body } = calls[0].params;
  assert.equal(new Headers(headers).get("apikey"), "sb_secret_fake");
  assert.equal(new Headers(headers).has("Authorization"), false);
  assert.ok(
    (body as string).includes('"total_amount":9007199254740993.123456789001'),
  );
  assert.ok((body as string).endsWith(data + "}"));
  const top = JSON.parse(body as string);
  assert.equal(top.p_tenant_id, "00000000-0000-4000-8000-000000000001");
  assert.equal(top.p_company_id, "00000000-0000-4000-8000-000000000002");
});

Deno.test("reject malformed, cross-stream, empty or inconsistent bodies and body limits", async () => {
  const { handler, calls } = createRig();
  const invoice = "/tally-bridge/sales-invoices";
  const outstanding = "/tally-bridge/outstandings";
  const row = fixtures.receivable.records[0];
  const checks: [Request, number][] = [
    [req(invoice, "{"), 400],
    [req(invoice, new Uint8Array([0xff, 0xfe])), 400],
    [req(invoice, JSON.stringify(fixtures.purchase_invoice)), 400],
    [
      req(invoice, JSON.stringify({ ...fixtures.sales_invoice, records: [] })),
      400,
    ],
    [
      req(
        invoice,
        JSON.stringify({
          ...fixtures.sales_invoice,
          records: [
            fixtures.sales_invoice.records[0],
            fixtures.sales_invoice.records[0],
          ],
        }),
      ),
      400,
    ],
    [
      req(invoice, "{}", secret, { headers: { "Content-Length": "1000001" } }),
      413,
    ],
    [
      req(
        invoice,
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(500_001));
            controller.enqueue(new Uint8Array(500_000));
            controller.close();
          },
        }),
      ),
      413,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          part_index: 2,
          part_count: 1,
        }),
      ),
      400,
    ],
    [
      req(outstanding, JSON.stringify({ ...fixtures.receivable, records: [] })),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({ ...fixtures.receivable, records: [row, row] }),
      ),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          records: [{ ...row, bill_date: "2026-02-31" }],
        }),
      ),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          records: [{ ...row, bill_date: "2030-01-01" }],
        }),
      ),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          records: [{ ...row, pending_amount: "1.0\n" }],
        }),
      ),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          records: [{ ...row, pending_amount: "0.00" }],
        }),
      ),
      400,
    ],
    [
      req(
        outstanding,
        JSON.stringify({
          ...fixtures.receivable,
          records: [{ ...row, pending_amount: 0.1 }],
        }),
      ),
      400,
    ],
  ];
  for (const [request, status] of checks) {
    assert.equal((await handler(request)).status, status, request.url);
  }
  assert.equal(calls.length, 0);
});

Deno.test("map RPC refusal without exposing details; failures are never acknowledged", async () => {
  const path = "/tally-bridge/outstandings";
  const payload = JSON.stringify(fixtures.receivable);
  for (
    const [code, want] of [["22023", 422], ["23505", 409], ["42501", 403], [
      "XX000",
      503,
    ]] as const
  ) {
    const { handler } = createRig({}, () =>
      Response.json(
        { code, message: "private source field or secret data" },
        { status: 400 },
      ));
    const result = await handler(req(path, payload));
    assert.equal(result.status, want, code);
    assert.equal(await result.text(), "");
  }
  const noDB = createRig({ SUPABASE_SERVICE_ROLE_KEY: undefined });
  assert.equal((await noDB.handler(req(path, payload))).status, 503);
  assert.equal(noDB.calls.length, 0);
  const lost = createRig({}, () => {
    throw new Error("private network failure");
  });
  assert.equal((await lost.handler(req(path, payload))).status, 503);
});

Deno.test("optional stock items and party ledgers are routed by kind to the authenticated master RPC", async () => {
  const { handler, calls } = createRig();
  const stock = masterBody("stock_item", [{
    guid: "stable-stock-guid",
    name: "  Ghee  ",
    group: " Retail / Dairy ",
    base_uom: "JAR",
    hsn_code: "040590",
  }]);
  const party = masterBody("party_ledger", [{
    guid: "stable-party-guid",
    name: "Retail Buyer",
    group: "Subgroup of Sundry Debtors",
    gstin: "fixture-gstin",
  }]);
  for (const payload of [stock, party]) {
    const response = await handler(
      req("/functions/v1/tally-bridge/masters", JSON.stringify(payload)),
    );
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    const call = calls.at(-1)!;
    assert.equal(call.url, origin + "/rest/v1/rpc/tally_receive_master_batch");
    assert.deepEqual(JSON.parse(call.params.body as string), {
      p_tenant_id: "00000000-0000-4000-8000-000000000001",
      p_company_id: "00000000-0000-4000-8000-000000000002",
      p_payload: payload,
    });
  }
});

Deno.test("masters rejects malformed kinds, identifiers, extras, captures, and duplicate rows before RPC", async () => {
  const { handler, calls } = createRig();
  const row = { guid: "stable-guid", name: "A", group: "B" };
  const valid = masterBody("stock_item", [row]);
  const path = "/tally-bridge/masters";
  for (
    const body of [
      { ...valid, kind: "voucher" },
      { ...valid, records: [] },
      { ...valid, records: [row, row] },
      { ...valid, records: [{ ...row, guid: " " }] },
      { ...valid, records: [{ ...row, guid: " stable-guid" }] },
      { ...valid, records: [{ ...row, guid: undefined }] },
      { ...valid, records: [{ ...row, name: "" }] },
      { ...valid, records: [{ ...row, group: null }] },
      { ...valid, records: [{ ...row, group: "a".repeat(513) }] },
      { ...valid, records: [{ ...row, price: 100 }] },
      { ...valid, records: [{ ...row, gstin: "not-stock" }] },
      {
        ...valid,
        kind: "party_ledger",
        records: [{ ...row, base_uom: "JAR" }],
      },
      { ...valid, company_guid: "" },
      { ...valid, process_scope: "not-in-wire-format" },
      { ...valid, captured_at: "2026-12-20T08:00:00.000000001+00:00" },
      { ...valid, captured_at: "2026-02-30T08:00:00Z" },
      { ...valid, captured_at: "2026-12-20T24:00:00Z" },
      {
        ...valid,
        records: Array.from({ length: 251 }, (_, i) => ({
          ...row,
          guid: "id-" + i,
        })),
      },
    ]
  ) {
    assert.equal((await handler(req(path, JSON.stringify(body)))).status, 400);
  }
  assert.equal(
    (await handler(req(path, JSON.stringify(valid), ""))).status,
    401,
  );
  assert.equal(calls.length, 0);
});

function masterBody(kind: string, records: Array<Record<string, string>>) {
  return {
    entity: "masters",
    version: 1,
    company: "Fixture Company",
    company_guid: "fixture-guid",
    kind,
    captured_at: "2026-12-20T08:00:00.000000001Z",
    records,
  };
}

Deno.test("outstanding parts use the database byte limits and wire format", async () => {
  const { handler, calls } = createRig();
  const path = "/tally-bridge/outstandings";
  const part = fixtures.receivable;
  const row = part.records[0];
  const send = (fields: Record<string, unknown>) =>
    handler(req(path, JSON.stringify({ ...part, ...fields })));
  const party = "क".repeat(341) + "a";
  const bill = "b".repeat(1024);
  assert.equal(
    (await send({ records: [{ ...row, party, bill }] })).status,
    204,
  );
  for (
    const fields of [
      { records: [{ ...row, party: party + "x" }] },
      { records: [{ ...row, bill: bill + "x" }] },
      { records: [{ ...row, pending_amount: "1.0001" }] },
      { records: [{ ...row, pending_amount: "01" }] },
      { captured_at: "2026-03-01T12:00:00+00:00" },
      { snapshot_id: "invalid" },
      { part_count: 401 },
    ]
  ) {
    assert.equal((await send(fields)).status, 400);
  }
  assert.equal(calls.length, 1);
});
