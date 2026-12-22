import assert from "node:assert/strict";
import test from "node:test";
import { collapsedDrawer, collapsedModal, dialogCloseTransition, dialogOpenTransition } from "./dialog-motion.ts";

const panel = { x: 0, y: 0, width: 200, height: 100 };

test("modal scales toward its trigger with at most 20 pixels of travel", () => {
  const near = collapsedModal({ x: 0, y: 35, width: 40, height: 30 }, panel);
  assert.equal(near.x, -8);
  assert.equal(near.y, 0);
  assert.equal(near.scale, 0.93);
  const far = collapsedModal({ x: 3000, y: 1000, width: 30, height: 30 }, panel);
  assert.ok(far.x > 0 && far.y > 0);
  assert.ok(Math.abs(Math.hypot(far.x, far.y) - 20) < 0.001);
});

test("drawers shrink toward the proper edge on desktop and mobile", () => {
  assert.deepEqual(collapsedDrawer("right"), { opacity: 0, scale: 0.98, x: 28, y: 0 });
  assert.deepEqual(collapsedDrawer("left"), { opacity: 0, scale: 0.98, x: -28, y: 0 });
  assert.deepEqual(collapsedDrawer("bottom"), { opacity: 0, scale: 0.98, x: 0, y: 28 });
});

test("the dialog springs stay near critical damping with a snappier exit", () => {
  const entry = dialogOpenTransition.scale;
  const exit = dialogCloseTransition.scale;
  assert.ok(exit.stiffness > entry.stiffness);
  for (const { damping, mass, stiffness } of [entry, exit]) {
    const ratio = damping / (2 * Math.sqrt(mass * stiffness));
    assert.ok(ratio > 0.95 && ratio < 1.1, `Unexpected damping ratio: ${ratio}`);
  }
});
