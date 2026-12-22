import assert from "node:assert/strict";
import test from "node:test";
import { modalFrames, settleMs } from "./modal-motion.ts";

const box = { left: 0, top: 0, width: 400, height: 400 };
const trigger = { left: 300, top: 480, width: 100, height: 50 };

test("modal springs from the center of the trigger, overshoots and settles", () => {
  const frames = modalFrames(box, trigger);
  assert.equal(settleMs, 480);
  assert.equal(frames[0].transform, "translate(150px, 305px) scale(0.25, 0.125)");
  assert.equal(frames.at(-1).transform, "translate(0px, 0px) scale(1, 1)");
  assert.ok(frames.some(({ transform }) => transform.includes("scale(1.03")));
});

test("interrupted entrance closes from the visible bounds to a thin trigger without flipping", () => {
  const thin = { ...trigger, height: 4 };
  const current = { left: 150, top: 200, width: 200, height: 200 };
  const frames = modalFrames(box, thin, current);
  assert.deepEqual(frames[0], modalFrames(box, current)[0]);
  assert.deepEqual(frames.at(-1), modalFrames(box, thin)[0]);
  for (const { transform } of frames) {
    const scales = transform.split("scale(")[1].slice(0, -1).split(",").map(Number);
    assert.ok(scales.every((value) => value > 0));
  }
});

test("deep links and hidden triggers use the same centered fallback", () => {
  assert.deepEqual(modalFrames(box, null), modalFrames(box, { ...trigger, width: 0 }));
});

function assertVisible(box, source, viewport, gap) {
  for (const current of [undefined, box]) {
    for (const frame of modalFrames(box, source, current, viewport)) {
      const [dx, dy, sx, sy] = frame.transform.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number);
      const x = box.left + box.width / 2 + dx;
      const y = box.top + box.height / 2 + dy;
      assert.ok(x - box.width * sx / 2 >= gap - 1e-6);
      assert.ok(y - box.height * sy / 2 >= gap - 1e-6);
      assert.ok(x + box.width * sx / 2 <= viewport.width - gap + 1e-6);
      assert.ok(y + box.height * sy / 2 <= viewport.height - gap + 1e-6);
    }
  }
}

test("long invoice dialogs stay on screen through the spring and return to clipped rows", () => {
  const viewport = { width: 390, height: 844 };
  const invoice = { left: 12, top: 42, width: 366, height: 760 };
  assertVisible(invoice, { left: -10, top: 816, width: 410, height: 78 }, viewport, 8);
  assertVisible(invoice, { left: 350, top: -24, width: 100, height: 54 }, viewport, 8);
});

test("full-width mobile sheets and short landscape dialogs stay within the viewport", () => {
  assertVisible({ left: 0, top: 90, width: 320, height: 478 }, trigger, { width: 320, height: 568 }, 0);
  assertVisible({ left: 14, top: 16, width: 540, height: 288 }, trigger, { width: 568, height: 320 }, 8);
});
