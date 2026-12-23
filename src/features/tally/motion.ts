import { useLayoutEffect, useRef } from "react";
import { isFirstVisit, startCounters } from "./amount-counters";

export function useReportMotion(kind: string, ready: boolean, period?: number) {
  const root = useRef<HTMLDivElement>(null);
  const values = useRef<number[]>([]);
  const previous = useRef<{ period: number; columns: DOMRect[][] } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !ready || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const enter = isFirstVisit(kind);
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
