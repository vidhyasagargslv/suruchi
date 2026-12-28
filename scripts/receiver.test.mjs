// Run the unchanged Deno test registrations under Node with mocked RPC calls.
import { test } from "node:test";
// Node requires explicit half duplex for streamed request bodies.
globalThis.Request = class extends Request {
  constructor(input, init) { super(input, { duplex: "half", ...init }); }
};
globalThis.Deno = { test };
await import("../supabase/receivers/tally-bridge/handler_test.ts");
