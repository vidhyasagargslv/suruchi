import assert from "node:assert/strict";
import { test } from "node:test";
import { nextColorScheme, setTheme, subscribeToColorScheme } from "./theme-store.ts";

test("profile offers the opposite mode and respects saved overrides and cleanup", (t) => {
  const system = Object.assign(new EventTarget(), { matches: true });
  const storage = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    matchMedia: () => system,
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  globalThis.document = { documentElement: { dataset: {} } };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });

  const updates = [];
  const unsubscribe = subscribeToColorScheme(() => updates.push(nextColorScheme()));
  assert.equal(nextColorScheme(), "light");
  system.matches = false;
  system.dispatchEvent(new Event("change"));
  assert.equal(nextColorScheme(), "dark");
  setTheme(nextColorScheme());
  assert.equal(document.documentElement.dataset.theme, "dark");
  assert.equal(nextColorScheme(), "light");
  setTheme(nextColorScheme());
  assert.equal(document.documentElement.dataset.theme, "light");
  unsubscribe();
  system.dispatchEvent(new Event("change"));
  setTheme("system");
  assert.deepEqual(updates, ["dark", "light", "dark"]);
});
