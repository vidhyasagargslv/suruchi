import { useLayoutEffect, useRef } from "react";

const visited = new Set<string>();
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

function startCounters(nodes: HTMLElement[], kind: string, values: { current: number[] }) {
  const enter = !visited.has(kind);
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

export function useReportMotion(kind: string, ready: boolean, period?: number) {
  const root = useRef<HTMLDivElement>(null);
  const values = useRef<number[]>([]);
  const previous = useRef<{ period: number; columns: DOMRect[][] } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !ready || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const enter = !visited.has(kind);
    const animations: Animation[] = [];
    const select = (selector: string) => Array.from(el.querySelectorAll<HTMLElement>(selector));
    const animate = (
      node: Element,
      frames: Keyframe[],
      duration: number,
      delay: number,
      easing = "cubic-bezier(.22,.75,.26,1)",
    ) => {
      const a = node.animate(frames, { duration, delay, easing, fill: "backwards" });
      animations.push(a);
      return a;
    };
    let observer: IntersectionObserver | undefined;
    const columns = select(".pair,.chart button");
    const groups = columns.map((col) =>
      col.matches(".pair") ? Array.from(col.querySelectorAll<HTMLElement>("i")) : [col],
    );
    if (period !== undefined && groups.length) {
      const before = previous.current;
      const boxes = groups.map((group) => group.map((bar) => bar.getBoundingClientRect()));
      // Keep each pair together and map the new buckets to their closest old positions.
      if (!enter && before && before.period !== period) {
        const used = new Set<number>();
        groups.forEach((group, i) => {
          const index = Math.floor(((i + 0.5) * before.columns.length) / groups.length);
          group.forEach((bar, j) => {
            const old = before.columns[index]?.[j],
              box = boxes[i][j];
            if (!old || !box.width || !box.height) return;
            const dx = (old.left + old.right - box.left - box.right) / 2;
            animate(
              bar,
              [
                {
                  transform: `translateX(${dx}px) scale(${old.width / box.width},${old.height / box.height})`,
                  opacity: used.has(index) ? 0 : 1,
                },
                { transform: "none", opacity: 1 },
              ],
              360,
              0,
              "cubic-bezier(.33,0,.67,1)",
            );
          });
          used.add(index);
        });
      }
      previous.current = { period, columns: boxes };
    }
    if (enter) {
      groups.forEach((group, i) => {
        for (const bar of group)
          animate(
            bar,
            [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }],
            740,
            100 + (170 * i) / Math.max(1, columns.length - 1),
          );
      });
      select(".bar i,.share em").forEach((bar, i) =>
        animate(bar, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], 740, 150 + i * 24),
      );
      select(".meter").forEach((bar) =>
        animate(bar, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], 740, 100),
      );
      const ring = el.querySelector(".ring-sweep");
      if (ring) {
        const sweep = animate(
          ring,
          [{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }],
          960,
          150,
          "cubic-bezier(.32,.08,.22,1)",
        );
        sweep.pause();
        observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.intersectionRatio >= 0.3)) {
              sweep.play();
              observer?.disconnect();
            }
          },
          { threshold: 0.3 },
        );
        observer.observe(ring);
      }
    }
    // The streamed comparison panel owns its counters. Its HTML can exist
    // here before React has attached the panel's effects.
    const nodes = select(".card strong,.card small.red .money,.hero .big,.stat b,.amt b");
    const stopCounting = startCounters(nodes, kind, values);
    return () => {
      stopCounting();
      observer?.disconnect();
      animations.forEach((a) => a.cancel());
    };
  }, [kind, ready, period]);
  return root;
}
