import { Buffer } from "node:buffer";
import { createHash, timingSafeEqual } from "node:crypto";

type Env = Record<string, string | undefined>;
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function text(v: unknown, max = 256): v is string {
  return typeof v === "string" && !!v.trim() && !v.includes("\0") && Buffer.byteLength(v) <= max;
}
function date(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
function positive(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 400;
}
function payload(v: unknown) {
  if (
    !object(v) ||
    v.entity !== "ledger_balances" ||
    v.version !== 1 ||
    !text(v.company, 512) ||
    !text(v.company_guid) ||
    !text(v.snapshot_id) ||
    !/^[a-f0-9]{32}$/.test(v.snapshot_id) ||
    !date(v.as_of_date) ||
    !text(v.captured_at) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,9})?Z$/.test(v.captured_at) ||
    !Number.isFinite(Date.parse(v.captured_at))
  )
    return false;
  if (v.unchanged === true) return Object.keys(v).length === 8;
  if (
    Object.keys(v).length !== 10 ||
    !positive(v.part_number) ||
    !positive(v.part_count) ||
    v.part_number > v.part_count ||
    !Array.isArray(v.records) ||
    !v.records.length ||
    v.records.length > 250
  )
    return false;
  return v.records.every((r: unknown) => {
    if (!object(r) || !text(r.guid)) return false;
    if ("voucher_guid" in r)
      return (
        Object.keys(r).length === 4 &&
        text(r.voucher_guid, 160) &&
        (r.entity === "sales_invoice" || r.entity === "purchase_invoice") &&
        date(r.voucher_date)
      );
    if (
      Object.keys(r).length !== 6 ||
      !text(r.name, 512) ||
      !text(r.parent_group, 512) ||
      (r.root_group !== "Sundry Debtors" && r.root_group !== "Sundry Creditors") ||
      !text(r.closing_balance) ||
      !/^\d{1,18}(\.\d{1,6})?$/.test(r.closing_balance)
    )
      return false;
    return /[1-9]/.test(r.closing_balance)
      ? r.balance_type === "Dr" || r.balance_type === "Cr"
      : r.balance_type === "Zero";
  });
}
const validToken = (s: string | undefined | null): s is string =>
  !!s && /^[!-~]{32,200}$/.test(s) && !s.includes(",");
const digest = (s: string) => createHash("sha256").update(s).digest();
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function receiveLedger(req: Request, env: Env, send = fetch) {
  if (req.method !== "POST") return reply(405);
  const token = req.headers.get("SYSTEM_TOKEN"),
    expected = env.TALLY_SYSTEM_TOKEN;
  if (!validToken(expected)) return reply(503);
  if (!validToken(token) || !timingSafeEqual(digest(token), digest(expected))) return reply(401);
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return reply(415);
  if (Number(req.headers.get("content-length")) > 1_000_000) return reply(413);
  const reader = req.body?.getReader();
  if (!reader) return reply(400);
  let value: unknown;
  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      if ((size += chunk.length) > 1_000_000) {
        void reader.cancel().catch(() => {});
        return reply(413);
      }
      chunks.push(chunk);
    }
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    if (!payload(value)) return reply(400);
  } catch {
    return reply(400);
  } finally {
    reader.releaseLock();
  }
  try {
    let key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (env.SUPABASE_SECRET_KEYS) {
      try {
        const keys: unknown = JSON.parse(env.SUPABASE_SECRET_KEYS);
        if (object(keys) && typeof keys.default === "string" && keys.default.startsWith("sb_secret_"))
          key = keys.default;
      } catch {
        // Older deployments can still use the platform's service role key.
      }
    }
    if (!key || !env.SUPABASE_URL) return reply(503);
    const url = new URL(env.SUPABASE_URL);
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    )
      return reply(503);
    const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
    if (!key.startsWith("sb_secret_")) headers.set("Authorization", "Bearer " + key);
    const res = await send(new URL("/rest/v1/rpc/tally_receive_ledger_part", url), {
      method: "POST",
      headers,
      body: JSON.stringify({ p_payload: value }),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      await res.body?.cancel().catch(() => {});
      return reply(204);
    }
    const err: unknown = await res.json();
    if (object(err) && typeof err.code === "string") {
      if (err.code === "23505") return reply(409);
      if (err.code === "42501") return reply(403);
      if (/^(22|23)/.test(err.code)) return reply(422);
    }
  } catch {
    /* Uncertain writes are retried with the same snapshot ID. */
  }
  return reply(503);
}
