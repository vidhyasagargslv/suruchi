import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { EmptyState } from "@/components/ui/feedback";
import type { InvoiceReport, RankingRow } from "../contracts";
import { money } from "../format";
import { slices } from "./ranking";

const colors = [
  "#eaa52e",
  "#367e69",
  "#7995ba",
  "#c77856",
  "#a49ac6",
  "#a9b59a",
  "#b48f51",
  "#61aabc",
  "#a86f79",
  "#515e59",
];

function ringBackground(bounds: number[]) {
  const stops = bounds
    .map((end, i) => {
      const start = bounds[i - 1] ?? 0;
      const edge = end - Math.min(0.28, (end - start) * 0.2);
      return (
        colors[i % colors.length] + " " + start + "% " + edge + "%, var(--surface) " + edge + "% " + end + "%"
      );
    })
    .join(",");
  return (
    "conic-gradient(transparent var(--purchase-sweep,360deg),var(--chart-track) 0),conic-gradient(" +
    stops +
    ",var(--chart-track) 0)"
  );
}
function useRingMotion(edges: string) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<number[]>([]);
  useLayoutEffect(() => {
    const ring = ref.current;
    const from = previous.current;
    const to = edges ? edges.split(",").map(Number) : [];
    previous.current = to;
    if (!ring || !from.length || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const start = performance.now();
    let id = 0;
    function paint(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 360));
      const p = t * t * (3 - 2 * t);
      const bounds = Array.from(
        { length: Math.max(from.length, to.length) },
        (_, i) => (from[i] ?? 100) * (1 - p) + (to[i] ?? 100) * p,
      );
      if (!ring) return;
      ring.style.background = ringBackground(t === 1 ? to : bounds);
      if (t < 1) id = requestAnimationFrame(paint);
    }
    paint(start);
    return () => cancelAnimationFrame(id);
  }, [edges]);
  return ref;
}
export function PurchaseMix({
  report,
  items,
  choose,
}: {
  report: Pick<InvoiceReport, "ranking" | "rankTotal" | "currency">;
  items: boolean;
  choose: (row: RankingRow, trigger: HTMLButtonElement) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = slices(report.ranking, report.rankTotal);
  const ring = useRingMotion(items ? rows.map((row) => row.end).join(",") : "");
  if (!rows.length) return <EmptyState>No purchases in this range.</EmptyState>;
  if (!items)
    return (
      <>
        <div className="columns">
          <span>Supplier</span>
          <span>Share</span>
          <span>Spend</span>
        </div>
        {rows.map((row) => (
          <button
            key={row.key}
            className="mat"
            aria-haspopup="dialog"
            onClick={(e) => choose(row, e.currentTarget)}
          >
            <span>
              <b>{row.name}</b>
              <small>{row.count} invoices</small>
            </span>
            <span className="share">
              <i>
                <em style={{ width: row.percent + "%" }} />
              </i>
              {row.percent.toFixed(1)}%
            </span>
            <b>{money(row.amount, report.currency)}</b>
          </button>
        ))}
      </>
    );
  const selected = hover === null ? undefined : rows[hover];
  const boundaries = rows.map((row) => row.end);
  const background = ringBackground(boundaries);
  return (
    <div className="mix">
      <div
        ref={ring}
        className={selected ? "ring tracking" : "ring"}
        style={
          {
            background,
            "--from": (selected?.start ?? 0) + "%",
            "--to": (selected?.end ?? 100) + "%",
          } as CSSProperties
        }
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect(),
            dx = e.clientX - box.left - box.width / 2,
            dy = e.clientY - box.top - box.height / 2,
            r = Math.hypot(dx, dy) / box.width;
          const angle = ((Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1) * 100;
          setHover(
            r > 0.375 && r <= 0.5 ? rows.findIndex((row) => angle >= row.start && angle < row.end) : null,
          );
        }}
        onMouseLeave={() => setHover(null)}
      >
        <div>
          <small>{selected?.name ?? "Total spend"}</small>
          <b>{money(selected?.amount ?? report.rankTotal, report.currency)}</b>
        </div>
      </div>
      <div>
        {rows.map((row, i) => (
          <button
            key={row.key}
            className={hover === i ? "mat linked" : "mat"}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            aria-haspopup="dialog"
            onClick={(e) => choose(row, e.currentTarget)}
          >
            <i className="swatch" style={{ background: colors[i % colors.length] }} />
            <span>
              <b>{row.name}</b>
              <small>{money(row.amount, report.currency)}</small>
            </span>
            <b>{row.percent.toFixed(1)}%</b>
          </button>
        ))}
      </div>
    </div>
  );
}
