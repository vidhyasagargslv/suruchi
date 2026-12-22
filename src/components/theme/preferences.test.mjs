import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTheme, themeOptions } from "./preferences.ts";

test("theme preference accepts every offered choice and treats unknown values as system", () => {
  for (const { value } of themeOptions) assert.equal(parseTheme(value), value);
  for (const value of [undefined, null, "", "Dark", "sepia", 1]) {
    assert.equal(parseTheme(value), "system");
  }
});
