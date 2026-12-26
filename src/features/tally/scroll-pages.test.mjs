import assert from "node:assert/strict";
import test from "node:test";
import { nextBatch, uniqueRows } from "./scroll-pages.ts";

test("continues only for a full batch with remaining server results", () => {
  assert.equal(nextBatch(1, 20, 27, 20), 2);
  assert.equal(nextBatch(2, 20, 27, 7), undefined);
  assert.equal(nextBatch(2, 20, 40, 20), undefined);
  assert.equal(nextBatch(1, 20, 0, 0), undefined);
  assert.equal(nextBatch(2, 20, 75, 0), undefined);
});
test("keeps server ordering and stable identities across batch boundaries", () => {
  assert.deepEqual(
    uniqueRows(["Z", "D", "D", "A"], (x) => x),
    ["Z", "D", "A"],
  );
});

test("infinite scroll stops at the last supported page even if more rows exist", () => {
  assert.equal(nextBatch(9999, 20, 200001, 20), 10000);
  assert.equal(nextBatch(10000, 20, 200001, 20), undefined);
});
