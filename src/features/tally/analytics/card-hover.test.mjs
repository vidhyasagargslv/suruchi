import assert from "node:assert/strict";
import test from "node:test";
import { nearestEdgeOffset } from "./card-hover.ts";

test("KPI highlight follows the nearest edge on entry and exit", () => {
  const card = { left: 100, right: 400, top: 80, bottom: 240 };
  assert.equal(nearestEdgeOffset(card, 101, 120), "-100% 0");
  assert.equal(nearestEdgeOffset(card, 404, 120), "100% 0");
  assert.equal(nearestEdgeOffset(card, 220, 81), "0 -100%");
  assert.equal(nearestEdgeOffset(card, 220, 242), "0 100%");
});
