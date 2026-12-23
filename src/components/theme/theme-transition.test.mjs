import assert from "node:assert/strict";
import test from "node:test";
import { gheeWave } from "./ghee-wave.ts";
import { switchColorScheme } from "./theme-transition.ts";

for (const reason of ["reduced motion", "no view transitions", "no path clipping"]) {
  test(`theme changes immediately with ${reason}`, (t) => {
    const root = { dataset: {} };
    const stored = new Map();
    globalThis.document = {
      documentElement: root,
      startViewTransition: reason === "no view transitions" ? undefined : () => assert.fail("motion disabled"),
    };
    globalThis.window = Object.assign(new EventTarget(), {
      matchMedia: () => ({ matches: reason === "reduced motion" }),
      CSS: { supports: () => reason !== "no path clipping" },
      localStorage: { setItem: (key, value) => stored.set(key, value) },
    });
    t.after(() => {
      delete globalThis.document;
      delete globalThis.window;
    });
    for (const theme of ["dark", "light"]) {
      switchColorScheme(theme, {});
      assert.equal(root.dataset.theme, theme);
      assert.equal(stored.get("suruchi-theme"), theme);
    }
  });
}

for (const [width, height, origin] of [[320, 700, 100], [844, 390, 840], [1440, 900, 1240]]) {
  test(`the ghee edges stay paired and clear the viewport at ${width}px`, () => {
    const { incoming, outgoing } = gheeWave(width, height, origin, "dark");
    const light = gheeWave(width, height, origin, "light");
    assert.deepEqual(light.incoming, outgoing.toReversed());
    assert.deepEqual(light.outgoing, incoming.toReversed());
    assert.equal(incoming.length, outgoing.length);
    // Compare the moving curve, excluding the fixed corners that close each mask.
    const curve = (path) => path.split(" L ")[0].match(/-?[\d.]+/g).map(Number);
    for (const [index, frame] of incoming.entries()) {
      const top = curve(frame);
      const bottom = curve(outgoing[index]);
      const previous = index > 0 && curve(incoming[index - 1]);
      assert.equal(top.length, curve(incoming[0]).length);
      assert.equal(top.length, bottom.length);
      for (let i = 0; i < top.length; i += 2) {
        assert.equal(top[i], bottom[i]);
        if (previous) assert.ok(top[i + 1] > previous[i + 1], "the pour should keep moving down");
        if (index === 0) assert.ok(bottom[i + 1] <= 0);
        else if (index === incoming.length - 1) assert.ok(top[i + 1] >= height);
        else assert.ok(top[i + 1] < bottom[i + 1]);
      }
    }
  });
}
