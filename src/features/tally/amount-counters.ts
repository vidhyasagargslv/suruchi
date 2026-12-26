import { useLayoutEffect, useRef } from "react";

const visited = new Set<string>();

export function isFirstVisit(kind: string) {
  return !visited.has(kind);
}
const format = new Intl.NumberFormat("en-IN");

export function useComparisonCounters(from: string) {
  const root = useRef<HTMLElement>(null);
  const values = useRef<number[]>([]);
  useLayoutEffect(() => {
    if (!root.current || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const nodes = Array.from(root.current.querySelectorAll<HTMLElement>(".compare b.money"));
    return startCounters(nodes, "overview-comparison", values);
  }, [from]);
  return root;
}

export function startCounters(nodes: HTMLElement[], kind: string, values: { current: number[] }) {
  const enter = isFirstVisit(kind);
  const before = values.current;
  const start = performance.now() + (enter ? 45 : 0);
  let frame = 0;
  const figures = nodes.map((node, i) => {
    const text = node.textContent || "";
    const match = /^(₹?)([\d,]+(?:\.\d+)?)$/.exec(text);
    const target = Number(match?.[2].replaceAll(",", ""));
    const prior = before[i] ?? (enter ? 0 : target);
    // A falling counter must never paint a longer figure over the smaller
    // destination. Keep very large amounts out of floating-point animation.
    const fits = Number.isSafeInteger(Math.round(target)) && Number.isFinite(prior)
      && format.format(Math.round(prior)).length <= (match?.[2].length ?? 0);
    return {
      node,
      text,
      target,
      from: fits ? prior : target,
      prefix: match?.[1] ?? "",
    };
  });
  function tick(now: number) {
    if (now > start) visited.add(kind);
    const t = Math.min(1, Math.max(0, (now - start) / (enter ? 440 : 360)));
    const progress = enter ? 1 - (1 - t) ** 2 : t * t * (3 - 2 * t);
    values.current = figures.map(({ node, text, target, from, prefix }) => {
      const value = Number.isFinite(from) ? from + (target - from) * progress : target;
      if (t === 1 || node.textContent !== text || !Number.isFinite(value) || target === from)
        delete node.dataset.counting;
      else node.dataset.counting = prefix + format.format(Math.round(value));
      return value;
    });
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  if (figures.some(({ from, target }) => Number.isFinite(target) && target !== from)) {
    // Seed the visual counter before paint, keeping the real SSR value in the DOM.
    tick(start);
  } else {
    visited.add(kind);
    values.current = figures.map(({ target }) => target);
  }
  return () => {
    cancelAnimationFrame(frame);
    nodes.forEach((node) => delete node.dataset.counting);
  };
}
