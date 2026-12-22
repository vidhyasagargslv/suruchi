import assert from "node:assert/strict";
import test from "node:test";
import { reportRpcStatus } from "./reporting-rpc-status.ts";

test("the gateway preserves authorization denials but does not leak upstream errors", () => {
  assert.equal(reportRpcStatus("PGRST301", 401), 401);
  assert.equal(reportRpcStatus("42501", 403), 403);
  assert.equal(reportRpcStatus("PT403", 403), 403);
  assert.equal(reportRpcStatus("22023", 400), 400);
  assert.equal(reportRpcStatus("PGRST202", 404), 503);
  assert.equal(reportRpcStatus("57014", 500), 503);
  assert.equal(reportRpcStatus("", 0), 503);
});
