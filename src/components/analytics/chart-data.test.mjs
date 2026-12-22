import assert from "node:assert/strict";
import test from "node:test";
import { barGeometry, finiteValue, formatPercentage, getBarValues, getDonutFill } from "./chart-data.ts";

test("bars use a shared scale for positive and negative values", () => {
  assert.equal(barGeometry(25, 0, 100), 25);
  assert.equal(barGeometry(-30, -50, 50), 30);
  assert.equal(barGeometry(-50, -50, 0), 100);
  assert.equal(barGeometry(0, 0, 0), 0);
});

test("bar geometry stays finite when the signed range overflows directly", () => {
  const bound = Number.MAX_VALUE;
  assert.equal(barGeometry(bound, -bound, bound), 50);
});

test("missing and non-finite values stay distinct from zero", () => {
  assert.equal(finiteValue(undefined), null);
  assert.equal(finiteValue(NaN), null);
  assert.equal(finiteValue(Infinity), null);
  assert.equal(finiteValue(0), 0);
});

test("share formatting accepts proportion values, not percentages", () => {
  assert.equal(formatPercentage(0.325), "32.5%");
});

test("a shared chart scale includes signed values and keeps missing values absent", () => {
  const series = [{ id: "sales", label: "Sales" }, { id: "purchases", label: "Purchases" }];
  const points = [
    { id: "one", label: "One", values: { sales: 60 } },
    { id: "two", label: "Two", values: { sales: -20, purchases: 0 } },
  ];
  assert.deepEqual(getBarValues(points, series), { low: -20, high: 60, hasData: true, values: [[60, null], [-20, 0]] });
});

test("the donut fills the entire circle without leaving a rounding gap", () => {
  assert.equal(getDonutFill([{ share: 0.25, color: "gold" }, { share: 0.74, color: "green" }]), "gold 0% 25%, green 25% 100%");
  assert.equal(getDonutFill([]), "");
});
