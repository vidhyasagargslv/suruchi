import { useLayoutEffect, useRef } from "react";

const visited = new Set<string>();
const format = new Intl.NumberFormat("en-IN");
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
      node: HTMLElement,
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
      [
        ".title",
        ".cards,.hero",
        ".homeGrid,.meter,.legend,section>.line,.chart",
        ".lower,#purchasePair",
      ].forEach((selector, i) =>
        select(selector).forEach((node) =>
          animate(node, [{ opacity: 0 }, { opacity: 1 }], 320, 50 * i, "ease-out"),
        ),
      );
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
      const ring = select(".ring")[0];
      if (ring) {
        const sweep = animate(
          ring,
          [{ "--purchase-sweep": "0deg" }, { "--purchase-sweep": "360deg" }],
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
    const nodes = select(".card strong,.card small.red,.hero .big,.stat b,.compare b,.amt b");
    const before = values.current;
    const start = performance.now() + (enter ? 45 : 0);
    let frame = 0;
    const figures = nodes.map((node, i) => {
      const text = node.textContent || "";
      const match = /^(₹?)([\d,]+(?:\.\d+)?)( overdue)?$/.exec(text);
      const target = Number(match?.[2].replaceAll(",", ""));
      return {
        node,
        text,
        target,
        from: before[i] ?? (enter ? 0 : target),
        prefix: match?.[1] ?? "",
        suffix: match?.[3] ?? "",
      };
    });
    function tick(now: number) {
      visited.add(kind);
      const t = Math.min(1, Math.max(0, (now - start) / (enter ? 440 : 360)));
      const progress = enter ? 1 - (1 - t) ** 2 : t * t * (3 - 2 * t);
      values.current = figures.map(({ node, text, target, from, prefix, suffix }) => {
        const value = Number.isFinite(from) ? from + (target - from) * progress : target;
        if (t === 1 || node.textContent !== text || !Number.isFinite(value) || target === from)
          delete node.dataset.counting;
        else node.dataset.counting = prefix + format.format(Math.round(value)) + suffix;
        return value;
      });
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      animations.forEach((a) => a.cancel());
      nodes.forEach((node) => delete node.dataset.counting);
    };
  }, [kind, ready, period]);
  return root;
}
