import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { OverviewReport } from "../contracts";
import { useComparisonCounters } from "../amount-counters";
import { money, shortDate } from "../format";

type ComparisonProps = {
  report: Pick<OverviewReport, "trends" | "currency" | "from" | "through"> & {
    sales: { gross: string };
    purchases: { gross: string };
  };
};

export function Comparison({ report }: ComparisonProps) {
  const counters = useComparisonCounters(report.from);
  return (
    <section ref={counters} className="homeBox">
      <ComparisonContent key={report.from} report={report} />
    </section>
  );
}

// Reset the hover and pin state for a new period while retaining the previous totals.
function ComparisonContent({ report }: ComparisonProps) {
  const [pin, setPin] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const points = report.trends;
  const focus = points.find((p) => p.start === (preview ?? pin));
  const max = Math.max(1, ...points.flatMap((p) => [Number(p.sales), Number(p.purchases)]));
  const amount = (value: string) => money(value, report.currency);
  return (
    <>
      <div className="line">
        <h2>Sales &amp; purchases</h2>
        <Button
          variant="plain"
          disabled={!focus}
          onClick={() => {
            setPin(null);
            setPreview(null);
          }}
        >
          {focus
            ? focus.label + (focus.start === pin ? " ×" : "")
            : shortDate(report.from) + " – " + shortDate(report.through)}
        </Button>
      </div>
      <div className="compare">
        {(["sales", "purchases"] as const).map((k) => (
          <div key={k}>
            <small>
              <i className="dot" style={{ background: k === "sales" ? "var(--accent)" : "var(--chart-2)" }} />
              {k === "sales" ? "Sales" : "Purchases"}
            </small>
            <b className="money">{amount(focus ? focus[k] : report[k].gross)}</b>
          </div>
        ))}
      </div>
      <div className="plot">
        {points.map((p) => (
          <button
            key={p.start}
            className={"pair" + (focus === p ? " active" : "")}
            aria-label={p.label + ", sales " + amount(p.sales) + ", purchases " + amount(p.purchases)}
            aria-pressed={pin === p.start}
            onMouseEnter={() => setPreview(p.start)}
            onMouseLeave={() => setPreview(null)}
            onFocus={() => setPreview(p.start)}
            onBlur={() => setPreview(null)}
            onClick={() => {
              setPin(pin === p.start ? null : p.start);
              setPreview(null);
            }}
          >
            <i style={{ height: (92 * Number(p.sales)) / max + "%" }} />
            <i style={{ height: (92 * Number(p.purchases)) / max + "%" }} />
          </button>
        ))}
      </div>
      <div className="ticks">
        {points.map((p) => (
          <span key={p.start}>{shortDate(p.start)}</span>
        ))}
      </div>
    </>
  );
}
