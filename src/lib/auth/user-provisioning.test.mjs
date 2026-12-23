import assert from "node:assert/strict";
import test from "node:test";
import { provisionUser } from "./user-provisioning.ts";

function form(email = " test@example.invalid ", password = " test password ") {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  data.set("role", "admin");
  return data;
}

test("passes credentials alone and preserves significant password whitespace", async () => {
  let received;
  const result = await provisionUser(form(), async (input) => {
    received = input;
    return { data: { user: { id: "fixture" } }, error: null };
  });
  assert.deepEqual(received, { email: "test@example.invalid", password: " test password " });
  assert.deepEqual(result, { status: "created" });
});

test("invalid input never calls the provider", async () => {
  let calls = 0;
  for (const data of [null, form("bad"), form(undefined, "short"), form(undefined, "        ")]) {
    assert.equal((await provisionUser(data, async () => { calls++; })).status, "error");
  }
  assert.equal(calls, 0);
});

test("provider validation targets the correct field without exposing provider details", async () => {
  for (const [code, field] of [["email_exists", "email"], ["weak_password", "password"]]) {
    const result = await provisionUser(form(), async () => ({ error: { code, message: "private" } }));
    assert.equal(result.field, field);
    assert.doesNotMatch(result.message, /private/);
  }
});

test("ambiguous writes are never retried", async () => {
  let calls = 0;
  const result = await provisionUser(form(), async () => { calls++; throw new Error("timeout"); });
  assert.equal(result.status, "unknown");
  assert.equal(calls, 1);
});
