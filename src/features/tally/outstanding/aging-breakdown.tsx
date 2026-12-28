import { ledgerMode } from "../ledger-mode.ts";
import type { Age, OutstandingReport } from "../contracts";
import { money } from "../format";

export const ages: Record<Age, string> = {
  "all-ledgers": "All ledgers", zero:"Zero balances", opposite:"Opposite balances",
  all: ledgerMode ? "Balances due" : "All dues",
  overdue: ledgerMode ? "Est. overdue (>30d)" : "Overdue",
  week: "Due within 7d",
  later: "Due later",
  current: ledgerMode ? "0–30 days" : "Current",
  "1-30": "1–30 days",
  "31-60": "31–60 days",
  "61-90": "61–90 days",
  "91+": "91+ days",
  unknown: ledgerMode ? "Unclassified" : "Unknown due date",
};
const colors = ["#d1d4cd", "#f4bd49", "#ee9224", "#e56835", "var(--for-light, #b9472f) var(--for-dark, #ff846f)", "#888b91"];

export function AgingBreakdown({
  report,
  age,
  onChange,
}: {
  report: Pick<OutstandingReport, "buckets" | "currency"> & { totals: { amount: string } };
  age: Age;
  onChange: (age: Age) => void;
}) {
  const { totals } = report;
  const amount = (value: string) => money(value, report.currency);
  const buckets = report.buckets.filter((x) => x.key !== "unknown" || Number(x.amount));
  function pick(next: Age) {
    onChange(age === next ? "all" : next);
  }
  return (
    <>
      <div className="meter">
        {buckets.map((b, i) =>
          Number(b.amount) > 0 ? (
            <button
              key={b.key}
              aria-label={ages[b.key]}
              aria-pressed={age === b.key}
              title={ages[b.key] + " · " + amount(b.amount)}
              style={{ flex: Number(b.amount), "--c": colors[i] } as React.CSSProperties}
              onClick={() => pick(b.key)}
            />
          ) : null,
        )}
      </div>
      <div className="legend">
        {buckets.map((b, i) => (
          <button
            key={b.key}
            className={age === b.key ? "chosen" : ""}
            aria-pressed={age === b.key}
            style={{ "--c": colors[i] } as React.CSSProperties}
            title={amount(b.amount)}
            onClick={() => pick(b.key)}
          >
            <i className="dot" style={{ background: colors[i] }} />
            {ages[b.key]}
            <strong>
              {(Number(totals.amount) ? (Number(b.amount) * 100) / Number(totals.amount) : 0).toFixed(1)}%
            </strong>
          </button>
        ))}
      </div>
    </>
  );
}
