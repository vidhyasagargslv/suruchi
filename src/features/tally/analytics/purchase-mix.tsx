import { useState } from "react";
import { EmptyState } from "@/components/ui/feedback";
import type { InvoiceReport, RankingRow } from "../contracts";
import { money } from "../format";
import { ringDash, slices } from "./ranking";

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
  if (!rows.length || (items && Number(report.rankTotal) === 0)) {
    return (
      <EmptyState icon="chart" title={items ? "No material breakdown" : "No supplier breakdown"}>
        {items ? "There is no material spend to chart for these invoices." : "These invoices have no supplier names to rank."}
      </EmptyState>
    );
  }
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
            <b className="money">{money(row.amount, report.currency)}</b>
          </button>
        ))}
      </>
    );
  const selected = hover === null ? undefined : rows[hover];
  const covered = rows[rows.length - 1].end;
  return (
    <div className="mix">
      <div
        className={selected ? "ring tracking" : "ring"}
        onMouseMove={(e) => {
          // Keep the expanded stroke interactive beyond the original radius.
          if (e.target instanceof SVGCircleElement) return;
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
        <svg viewBox="0 0 224 224" fill="none" strokeWidth="28" aria-hidden="true">
          <g transform="rotate(-90 112 112)">
            {rows.map((row, i) => (
              <circle
                key={row.key}
                className={selected === row ? "ring-active" : undefined}
                cx="112"
                cy="112"
                r="98"
                pathLength="100"
                stroke={colors[i % colors.length]}
                strokeDasharray={ringDash(row.start, row.end)}
                strokeDashoffset={-row.start}
                opacity={selected && selected !== row ? 0.32 : 1}
              />
            ))}
            <circle
              cx="112"
              cy="112"
              r="98"
              pathLength="100"
              stroke="var(--chart-track)"
              strokeDasharray={ringDash(covered, 100)}
              strokeDashoffset={-covered}
            />
            <circle
              className="ring-sweep"
              cx="112"
              cy="112"
              r="98"
              pathLength="100"
              stroke="var(--chart-track)"
              strokeDasharray="100 100"
              strokeDashoffset="-100"
            />
          </g>
        </svg>
        <div className="ring-label" key={selected ? "material:" + selected.key : "total"}>
          <small>{selected?.name ?? "Total spend"}</small>
          <b className="money">{money(selected?.amount ?? report.rankTotal, report.currency)}</b>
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
              <small className="money">{money(row.amount, report.currency)}</small>
            </span>
            <b>{row.percent.toFixed(1)}%</b>
          </button>
        ))}
      </div>
    </div>
  );
}
