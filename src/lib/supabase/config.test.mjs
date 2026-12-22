import assert from "node:assert/strict";
import test from "node:test";
import { readSupabaseConfig } from "./config.ts";

const example = {
  SUPABASE_URL: "https://example.supabase.co/",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example-only",
};

test("loads a hosted project origin with a publishable key", () => {
  assert.deepEqual(readSupabaseConfig(example), {
    url: "https://example.supabase.co", publishableKey: example.SUPABASE_PUBLISHABLE_KEY,
  });
});

test("accepts local HTTP for development but rejects non-origin inputs", () => {
  assert.equal(readSupabaseConfig({ ...example, SUPABASE_URL: "http://127.0.0.1:54321" }).url, "http://127.0.0.1:54321");
  for (const url of ["https://example.supabase.co/rest/v1", "http://example.supabase.co", "https://user@example.supabase.co"]) {
    assert.throws(() => readSupabaseConfig({ ...example, SUPABASE_URL: url }), /must be a project origin/);
  }
});

test("fails closed when missing configuration or given a privileged key", () => {
  assert.throws(() => readSupabaseConfig({}), /Set SUPABASE_URL/);
  assert.throws(() => readSupabaseConfig({ ...example, SUPABASE_PUBLISHABLE_KEY: "sb_secret_example-only" }), /must be a modern/);
});
