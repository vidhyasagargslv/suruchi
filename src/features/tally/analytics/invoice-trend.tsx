import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { money, shortDate } from "../format";
import type { InvoiceReport, PeriodFilter } from "../contracts";

export function InvoiceTrend({
  report,
  onFiltersChange: change,
}: {
  report: Pick<InvoiceReport, "entity" | "trend" | "currency" | "bucket" | "from" | "through">;
  onFiltersChange: (filters: Pick<PeriodFilter, "bucket">) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const points = report.trend;
  const max = Math.max(0, ...points.map((p) => Number(p.amount)));
  const current = report.bucket
    ? points.find((p) => p.start === report.bucket)
    : points.find((p) => Number(p.amount) === max);
  const label = (p: (typeof points)[number]) => (
    <span>
      {p.label} · <span className="money">{money(p.amount, report.currency)}</span>
    </span>
  );
  const height = (v: string) => Math.max(0, (Number(v) * 100) / (max || 1)) + "%";
  const hint = hover !== null ? points[hover] : undefined;
  const x = (((hover ?? 0) + 0.5) * 100) / Math.max(1, points.length);
  return (
    <>
      <div className="line" style={{ marginTop: 26, flexWrap: "wrap" }}>
        <h2>{report.entity === "sales_invoice" ? "Sales" : "Purchases"} trend</h2>
        {current && (
          <Button variant="plain" onClick={() => change({ bucket: null })}>
            {report.bucket ? "Reset × · " : "Peak · "}
            {label(current)}
          </Button>
        )}
      </div>
      <div
        className="chart"
        data-hint={hint ? true : undefined}
        data-edge={hint ? (x < 10 ? "start" : x > 90 ? "end" : undefined) : undefined}
        style={{ "--tip-x": x + "%", "--tip-height": height(hint?.amount ?? "0") } as CSSProperties}
      >
        {points.map((p, i) => (
          <button
            key={p.start}
            className={p === current ? "on" : ""}
            aria-label={p.label + " · " + money(p.amount, report.currency)}
            aria-pressed={report.bucket === p.start}
            style={{ height: height(p.amount) }}
            data-empty={!Number(p.amount) || undefined}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => change({ bucket: report.bucket === p.start ? null : p.start })}
          />
        ))}
        {hint && (
          <span className="chart-tip" aria-hidden="true">
            {label(hint)}
          </span>
        )}
      </div>
      <div className="line axis">
        <span>{shortDate(report.from)}</span>
        <span>Tap a bar to filter by {points[0]?.start === points[0]?.end ? "day" : "5 days"}</span>
        <span>{shortDate(report.through)}</span>
      </div>
    </>
  );
}
