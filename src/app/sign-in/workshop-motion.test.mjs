import assert from "node:assert/strict";
import test from "node:test";
import { supportsWorkshopMotion } from "./workshop-motion.ts";

test("workshop stays still when either hardware hint indicates limited resources", () => {
  assert.equal(supportsWorkshopMotion(2), false);
  assert.equal(supportsWorkshopMotion(4, 8), false);
  assert.equal(supportsWorkshopMotion(8, 4), false);
  assert.equal(supportsWorkshopMotion(8, 0.5), false);
});

test("workshop can animate without a memory estimate", () => {
  assert.equal(supportsWorkshopMotion(8), true);
  assert.equal(supportsWorkshopMotion(8, 8), true);
});
