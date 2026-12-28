import { createHash, timingSafeEqual } from "node:crypto";

const TENANT_ID = "00000000-0000-4000-8000-000000000001";
const COMPANY_ID = "00000000-0000-4000-8000-000000000002";
const MAX_WIRE_BYTES = 1_000_000;
const MAX_INVOICE_ROWS = 5000;
const MAX_MASTER_ROWS = 250;
const MAX_OUTSTANDING_ROWS_PER_PART = 250;
const MAX_OUTSTANDING_PARTS = 400;
const encoder = new TextEncoder();

type RecordObject = Record<string, unknown>;
type EnvReader = (key: string) => string | undefined;
type Dependencies = { env: EnvReader; fetch?: typeof fetch };
type Entity = "sales_invoice" | "purchase_invoice" | "outstandings" | "masters";
type Route = { entity: Entity; rpc: string };

const routes: Record<string, Route> = {
  "sales-invoices": {
    entity: "sales_invoice",
    rpc: "tally_receive_invoice_batch",
  },
  "purchase-invoices": {
    entity: "purchase_invoice",
    rpc: "tally_receive_invoice_batch",
  },
  outstandings: {
    entity: "outstandings",
    rpc: "tally_receive_outstanding_part",
  },
  masters: {
    entity: "masters",
    rpc: "tally_receive_master_batch",
  },
};

function routeFor(path: string): Route | undefined {
  // Supabase routes by function slug; local and gateway-facing paths retain
  // either the function prefix or the complete public URL path.
  const slug =
    /^\/(?:functions\/v1\/)?tally-bridge\/(sales-invoices|purchase-invoices|outstandings|masters)$/
      .exec(path)?.[1];
  return slug ? routes[slug] : undefined;
}

function statusResponse(status: number): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (status === 405) headers.set("Allow", "POST");
  return new Response(null, { status, headers });
}

function object(value: unknown): value is RecordObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nonblank(value: unknown, maxBytes = 512): value is string {
  return typeof value === "string" && value.trim() !== "" &&
    encoder.encode(value).byteLength <= maxBytes;
}
function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
function positiveInt(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) &&
    value >= 1 && value <= max;
}
function fieldTypes(
  v: RecordObject,
  names: readonly string[],
  type: "string" | "boolean",
): boolean {
  return names.every((name) =>
    type === "string"
      ? typeof v[name] === "string"
      : typeof v[name] === "boolean"
  );
}
function records(
  rows: unknown,
  valid: (v: RecordObject) => boolean,
): boolean {
  return Array.isArray(rows) && rows.every((v) => object(v) && valid(v));
}
function isoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const time = Date.parse(value + "T00:00:00Z");
  return value.slice(0, 4) !== "0000" && Number.isFinite(time) &&
    new Date(time).toISOString().startsWith(value + "T");
}
function captureInstant(value: unknown): value is string {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|\+00:00)$/
      .test(value) &&
    isoDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

function invoiceRow(v: RecordObject): boolean {
  if (
    !nonblank(v.guid, 256) ||
    !finite(v.master_id) || !Number.isInteger(v.master_id) ||
    ("alter_id" in v &&
      (!finite(v.alter_id) || !Number.isInteger(v.alter_id) ||
        v.alter_id <= 0)) ||
    !fieldTypes(v, [
      "voucher_number",
      "voucher_type",
      "date",
      "effective_date",
      "reference",
      "party",
      "party_gstin",
      "place_of_supply",
      "narration",
    ], "string") ||
    !fieldTypes(
      v,
      ["is_invoice", "is_cancelled", "is_optional", "is_deleted"],
      "boolean",
    ) ||
    !finite(v.total_amount) || v.total_amount < 0 ||
    !Array.isArray(v.order_numbers) ||
    !v.order_numbers.every((x) => typeof x === "string")
  ) return false;

  // date/effective_date are documented strings, possibly empty or malformed.
  // PostgreSQL stores a validated date (or NULL) and preserves the raw record.
  return records(v.inventory_entries, (line) =>
    fieldTypes(line, [
      "item",
      "unit",
      "godown",
      "batch",
      "order_no",
      "hsn_code",
    ], "string") &&
    ["qty", "rate", "discount", "amount"].every((k) => finite(line[k])) &&
    (line.direction === "in" || line.direction === "out" ||
      line.direction === "") &&
    records(line.batch_allocations, (b) =>
      fieldTypes(
        b,
        ["godown", "batch", "destination_godown", "order_no"],
        "string",
      ) &&
      finite(b.qty) && finite(b.amount)) &&
    records(line.ledger_allocations, (a) =>
      typeof a.ledger === "string" && finite(a.amount))) &&
    records(
      v.ledger_entries,
      (line) =>
        fieldTypes(line, ["ledger", "gst_duty_head"], "string") &&
        fieldTypes(line, ["is_debit", "is_party", "is_tax"], "boolean") &&
        finite(line.amount) &&
        records(
          line.bill_allocations,
          (a) =>
            fieldTypes(a, ["name", "bill_type"], "string") && finite(a.amount),
        ),
    ) &&
    records(
      v.taxes,
      (line) =>
        typeof line.ledger === "string" && finite(line.amount) &&
        line.amount >= 0,
    );
}

function masterBatch(body: RecordObject, rows: unknown[]): boolean {
  const allowed = new Set([
    "entity",
    "version",
    "company",
    "company_guid",
    "kind",
    "captured_at",
    "records",
  ]);
  if (
    body.version !== 1 || !nonblank(body.company_guid, 256) ||
    !captureInstant(body.captured_at) || !body.captured_at.endsWith("Z") ||
    (body.kind !== "stock_item" && body.kind !== "party_ledger") ||
    rows.length > MAX_MASTER_ROWS ||
    Object.keys(body).some((key) => !allowed.has(key))
  ) return false;
  const optional = body.kind === "stock_item"
    ? { group: 512, base_uom: 64, hsn_code: 64 }
    : { group: 512, gstin: 64 };
  const rowKeys = new Set(["guid", "name", ...Object.keys(optional)]);
  const seen = new Set<string>();
  return rows.every((v) => {
    if (
      !object(v) || !nonblank(v.guid, 256) || v.guid.trim() !== v.guid ||
      [...v.guid].some((c) =>
        c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127
      ) ||
      !nonblank(v.name) || seen.has(v.guid) ||
      Object.keys(v).some((key) => !rowKeys.has(key)) ||
      !Object.entries(optional).every(([key, limit]) =>
        !(key in v) ||
        (typeof v[key] === "string" &&
          encoder.encode(v[key] as string).byteLength <= limit)
      )
    ) return false;
    seen.add(v.guid);
    return true;
  });
}

function validPayload(body: unknown, route: Route): boolean {
  if (
    !object(body) || body.entity !== route.entity || !nonblank(body.company) ||
    !Array.isArray(body.records) || body.records.length === 0
  ) return false;

  const seen = new Set<string>();
  if (route.entity === "masters") return masterBatch(body, body.records);
  if (route.entity !== "outstandings") {
    return body.records.length <= MAX_INVOICE_ROWS &&
      body.records.every((v) => {
        if (!object(v) || !invoiceRow(v)) return false;
        const key = v.guid as string;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  if (
    body.version !== 1 || !nonblank(body.company_guid, 256) ||
    (body.side !== "receivable" && body.side !== "payable") ||
    typeof body.snapshot_id !== "string" ||
    !/^[0-9a-f]{32}$/.test(body.snapshot_id) ||
    !isoDate(body.as_on_date) || !captureInstant(body.captured_at) ||
    !body.captured_at.endsWith("Z") ||
    !positiveInt(body.part_count, MAX_OUTSTANDING_PARTS) ||
    !positiveInt(body.part_index, body.part_count) ||
    body.records.length > MAX_OUTSTANDING_ROWS_PER_PART
  ) return false;
  const asOnDate = body.as_on_date;
  return body.records.every((v) => {
    if (
      !object(v) || !nonblank(v.party, 1024) || !nonblank(v.bill, 1024) ||
      !isoDate(v.bill_date) || v.bill_date > asOnDate ||
      ("due_date" in v && !isoDate(v.due_date)) ||
      typeof v.pending_amount !== "string" || v.pending_amount.length > 20 ||
      v.pending_amount.trim() !== v.pending_amount ||
      !/^(0|[1-9][0-9]{0,15})(\.[0-9]{1,3})?$/.test(v.pending_amount) ||
      !/[1-9]/.test(v.pending_amount)
    ) return false;
    const key = JSON.stringify([v.party, v.bill, v.bill_date]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

class BodyTooLarge extends Error {}

async function readBody(req: Request): Promise<Uint8Array> {
  const declaredLength = req.headers.get("content-length");
  if (declaredLength !== null && !/^\d+$/.test(declaredLength)) {
    throw new Error("invalid length");
  }
  if (declaredLength !== null && Number(declaredLength) > MAX_WIRE_BYTES) {
    throw new BodyTooLarge();
  }
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_WIRE_BYTES) {
        // Do not wait for a remote producer to acknowledge cancellation.
        void reader.cancel().catch(() => {});
        throw new BodyTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

function validToken(token: string | null | undefined): token is string {
  return typeof token === "string" && token.length >= 32 &&
    token.length <= 200 && !/[^!-~]/.test(token) && !token.includes(",");
}
function digest(bytes: Uint8Array | string): Uint8Array {
  return createHash("sha256").update(bytes).digest();
}
function tokenMatches(given: string | null, expected: string): boolean {
  // A fixed-size digest allows the vetted constant-time comparator to run
  // even when the two printable tokens have different lengths.
  return validToken(given) && timingSafeEqual(digest(given), digest(expected));
}

function databaseHeaders(env: EnvReader): Headers | undefined {
  const headers = new Headers({ "Content-Type": "application/json" });
  // Current Supabase-hosted secret keys are injected as a dictionary. Try
  // only the default server key; do not accept any caller-supplied credential.
  const secretKeys = env("SUPABASE_SECRET_KEYS");
  if (secretKeys) {
    try {
      const value: unknown = JSON.parse(secretKeys);
      if (
        object(value) && typeof value.default === "string" &&
        value.default.startsWith("sb_secret_")
      ) {
        headers.set("apikey", value.default);
        return headers;
      }
    } catch { /* Fall back to the platform-injected legacy key. */ }
  }
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) return undefined;
  headers.set("apikey", key);
  headers.set("Authorization", "Bearer " + key);
  return headers;
}

function databaseURL(env: EnvReader, name: string): URL | undefined {
  const url = env("SUPABASE_URL");
  if (!url) return undefined;
  try {
    const base = new URL(url);
    if (
      (base.protocol !== "https:" && base.protocol !== "http:") ||
      base.username || base.password || base.search || base.hash ||
      base.pathname !== "/"
    ) return undefined;
    return new URL("/rest/v1/rpc/" + name, base);
  } catch {
    return undefined;
  }
}

async function rpcStatus(response: Response): Promise<number> {
  if (response.ok) {
    await response.body?.cancel().catch(() => {});
    return 204;
  }
  // Extract only the SQLSTATE. Never echo database error strings or payloads.
  let reason: unknown;
  try {
    reason = await response.json();
  } catch { /* Treat unstructured upstream failures as unavailable. */ }
  const code = object(reason) && typeof reason.code === "string"
    ? reason.code
    : "";
  if (code === "23505") return 409;
  if (code === "42501") return 403;
  if (code.startsWith("22") || code === "23502" || code === "23514") return 422;
  return 503;
}

export function createHandler({ env, fetch: rpcFetch = fetch }: Dependencies) {
  return async (req: Request): Promise<Response> => {
    const route = routeFor(new URL(req.url).pathname);
    if (!route) return statusResponse(404);
    if (req.method !== "POST") return statusResponse(405);

    const expected = env("TALLY_SYSTEM_TOKEN");
    if (!validToken(expected)) return statusResponse(503);
    if (!tokenMatches(req.headers.get("SYSTEM_TOKEN"), expected)) {
      return statusResponse(401);
    }

    const mediaType = req.headers.get("content-type")?.split(";", 1)[0].trim()
      .toLowerCase();
    if (mediaType !== "application/json") return statusResponse(415);

    let bytes: Uint8Array;
    let originalJSON: string;
    try {
      bytes = await readBody(req);
      originalJSON = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
        .decode(bytes);
      const value: unknown = JSON.parse(originalJSON);
      if (!validPayload(value, route)) return statusResponse(400);
    } catch (error) {
      return statusResponse(error instanceof BodyTooLarge ? 413 : 400);
    }

    try {
      const headers = databaseHeaders(env);
      const url = databaseURL(env, route.rpc);
      if (!headers || !url) return statusResponse(503);

      const params: Record<string, string> = {
        p_tenant_id: TENANT_ID,
        p_company_id: COMPANY_ID,
      };
      if (route.entity === "outstandings") {
        params.p_body_sha256 = createHash("sha256").update(bytes).digest("hex");
      }
      // The body was validated to be one JSON object. Embed the original text
      // as the value, not JSON.stringify(parsedObject): JSON.parse uses
      // IEEE-754 numbers, but Postgres jsonb reads the original numeric tokens.
      const rpcBody = JSON.stringify(params).slice(0, -1) +
        ',"p_payload":' + originalJSON + "}";
      const response = await rpcFetch(url, {
        method: "POST",
        headers,
        body: rpcBody,
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      return statusResponse(await rpcStatus(response));
    } catch {
      // On uncertainty the bridge retries the exact submitted part/batch.
      return statusResponse(503);
    }
  };
}
