import test from "node:test";
import assert from "node:assert/strict";
import { installBridge } from "./install-bridge.mjs";

const ref = "abcdefghijklmnopqrst";
const env = { PROJECT_REF: ref, SUPABASE_URL: `https://${ref}.supabase.co`, SUPABASE_ACCESS_TOKEN: "test" };
const project = { ref, status: "ACTIVE_HEALTHY" };
const fn = { slug: "tally-bridge", version: 1, id: "fixture", status: "ACTIVE", verify_jwt: false };
function mock(...responses) {
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, ...options });
    const next = responses.shift();
    return typeof next === "number" ? new Response(null, { status: next }) : Response.json(next, { status: options.body ? 201 : 200 });
  };
  return { calls, request };
}

test("existing receiver is skipped even on apply", async () => {
  const { calls, request } = mock(project, fn);
  assert.match(await installBridge(env, true, request), /Skipped/);
  assert.deepEqual(calls.map(c => c.method), ["GET", "GET"]);
});
test("invalid target, denied access, conflicting and malformed metadata stop before deployment", async () => {
  for (const responses of [[{}], [project, 403], [project, {}], [project, 404, [fn]], [project, 404, {}]]) {
    const { calls, request } = mock(...responses);
    await assert.rejects(installBridge(env, true, request));
    assert.ok(calls.every(c => c.method === "GET"));
  }
  await assert.rejects(installBridge({ ...env, PROJECT_REF: "wrong" }, true, assert.fail), /PROJECT_REF/);
});
test("preview is read only and apply sends only the two runtime files", async () => {
  const preview = mock(project, 404, []);
  assert.match(await installBridge(env, false, preview.request), /Preview/);
  assert.ok(preview.calls.every(c => c.method === "GET"));
  const { calls, request } = mock(project, 404, [], fn, fn);
  assert.match(await installBridge(env, true, request), /Installed/);
  assert.deepEqual(calls.map(c => c.method), ["GET", "GET", "GET", "POST", "GET"]);
  assert.deepEqual(calls[3].body.getAll("file").map(f => f.name), ["index.ts", "handler.ts"]);
  assert.equal(JSON.parse(calls[3].body.get("metadata")).verify_jwt, false);
});
test("unexpected deployed version fails without retry", async () => {
  const { calls, request } = mock(project, 404, [], fn, { ...fn, version: 2 });
  await assert.rejects(installBridge(env, true, request), /version/);
  assert.equal(calls.filter(c => c.method === "POST").length, 1);
});
