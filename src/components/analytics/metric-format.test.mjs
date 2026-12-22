import assert from "node:assert/strict";
import test from "node:test";
import { formatMetricNumber, getCountSnapshot } from "./metric-format.ts";

test("counts, rupees, decimals and percentages keep their formats throughout a count", () => {
  assert.equal(formatMetricNumber(123456, "count"), "1,23,456");
  assert.equal(formatMetricNumber(123456.25, "inr"), "₹1,23,456.25");
  assert.equal(formatMetricNumber(12.56, "decimal"), "12.56");
  assert.equal(formatMetricNumber(0.125, "percent"), "12.5%");
  assert.equal(formatMetricNumber(-0.01, "count"), "0");
  assert.equal(formatMetricNumber(Infinity, "decimal"), "—");
});

test("new counts begin at zero, then use the previous target when settled", () => {
  const first = getCountSnapshot(null, 100, "count", false);
  assert.equal(first.start, 0);
  assert.equal(getCountSnapshot(first, 150, "count", false).start, 100);
  assert.equal(getCountSnapshot(first, 100, "count", false).start, 0);
  assert.equal(getCountSnapshot(null, 100, "count", false, 100).start, 0);
});

test("format and reduced-motion changes do not restart counting an unchanged value", () => {
  const first = getCountSnapshot(null, 100, "count", false);
  const formatted = getCountSnapshot(first, 100, "inr", false);
  assert.equal(formatted.start, 100);
  const reduced = getCountSnapshot(first, 100, "count", true);
  assert.equal(reduced.start, 100);
  assert.equal(getCountSnapshot(reduced, 100, "count", false).start, 100);
});


test("rapid updates continue from the displayed value rather than jumping to the interrupted target", () => {
  const first = getCountSnapshot(null, 100, "count", false);
  const next = getCountSnapshot(first, 160, "count", false, 75.25);
  assert.equal(next.start, 75.25);
  assert.equal(next.value, 160);
  const settled = getCountSnapshot(next, 200, "count", false, next.value);
  assert.equal(settled.start, 160);
});
