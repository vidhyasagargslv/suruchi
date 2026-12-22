import assert from "node:assert/strict";
import test from "node:test";
import { quantities, ringDash, slices } from "./ranking.ts";

test("material slices leave room for spend outside the top results", () => {
  const rows = [{ amount: "20" }, { amount: "55" }];
  assert.deepEqual(
    slices(rows, "100").map(({ start, end }) => [start, end]),
    [
      [0, 20],
      [20, 75],
    ],
  );
  assert.equal(slices(rows, "0")[0].percent, 0);
});

test("unit ranking ignores inward lines and marks missing or mixed quantities", () => {
  const line = { item: "Ghee", unit: "kg", quantity: "-1.5", direction: "out" };
  const rows = quantities([
    line,
    line,
    { ...line, direction: "in" },
    { ...line, item: "Oil", quantity: null },
    { ...line, item: "Milk" },
    { ...line, item: "Milk", unit: "L" },
  ]);
  assert.deepEqual(rows.get("Ghee"), { quantity: 3, unit: "kg", comparable: true });
  assert.equal(rows.get("Milk").comparable, false);
  assert.equal(rows.get("Oil").comparable, false);
});

test("ring gaps preserve small slices and leave a full circle seamless", () => {
  assert.equal(ringDash(0, 100), "100 100");
  assert.equal(ringDash(20, 20), "0 100");
  assert.equal(ringDash(0, 0.125), "0.1 100");
  const arc = parseFloat(ringDash(25, 50));
  assert.ok(Math.abs((25 - arc) * 2 * Math.PI * 98 / 100 - 2) < 1e-10);
});
