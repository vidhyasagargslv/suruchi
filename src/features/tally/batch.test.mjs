import test from "node:test";
import assert from "node:assert/strict";
import { collect, rest } from "./batch.ts";

test("exports include the final partial page and never fetch page one twice", () => {
  assert.deepEqual(rest(0, 20), []);
  assert.deepEqual(rest(20, 20), []);
  assert.deepEqual(rest(41, 20), [2, 3]);
  assert.throws(() => rest(100, 0));
});

test("batch reads preserve the server order and limit work in flight", async () => {
  const pages = rest(181, 20);
  let active = 0,
    peak = 0;
  const rows = await collect(pages, new AbortController().signal, async (page) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, 12 - page));
    active--;
    return page;
  });
  assert.equal(peak, 4);
  assert.deepEqual(rows, pages);
});

test("leaving a report stops queued reads", async () => {
  const controller = new AbortController();
  const calls = [];
  await assert.rejects(
    collect(rest(201, 20), controller.signal, async (page) => {
      calls.push(page);
      controller.abort();
    }),
    { name: "AbortError" },
  );
  assert.deepEqual(calls, [2]);
});

test("exports reject oversize and invalid page ranges before collecting", () => {
  assert.throws(() => rest(200001, 20), /Narrow/);
  assert.throws(() => rest(12, -1), /Narrow/);
  assert.throws(() => rest(-1, 20), /Narrow/);
});
