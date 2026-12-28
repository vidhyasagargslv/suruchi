import { businessDate } from "./format";
import { Amount } from "@/components/ui/amount";
import { Stat } from "@/components/ui/stat";
import { money } from "@/features/tally/format";
import { ReportHero } from "../components/report-hero";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { AgingBreakdown } from "./aging-breakdown";

type Props = {
  label: string;
  report: OutstandingReport;
  age: OutstandingFilter["age"];
  onAgeChange: (age: OutstandingFilter["age"]) => void;
};

export function BalanceSummary({ label, report, age, onAgeChange }: Props) {
  const { totals } = report;
  const pay = report.side === "payable";
  const amount = (v: string) => money(v, report.currency);
  const { capturedAt, asOfDate } = report.status;
  const captureDay = capturedAt && new Date(Date.parse(capturedAt) + 330 * 60_000).toISOString().slice(0, 10);
  if (report.ledger)
    return (
      <>
        {asOfDate && captureDay && asOfDate < captureDay && (
          <p className="red snapshot-warning">
            Tally confirmed balances only through {businessDate(asOfDate)}. Later invoices are excluded.
          </p>
        )}
        <ReportHero
          summary={
            <>
              <div className="mut">{pay ? "Total to pay" : "Total to collect"}</div>
              <Amount fit as="div" className="big">
                {amount(totals.amount)}
              </Amount>
              <div className="mut">
                {totals.partyCount} {label.toLowerCase()}
                {totals.partyCount === 1 ? "" : "s"} with balances due
              </div>
            </>
          }
        >
          <Stat
            format="money"
            label="Est. overdue"
            value={amount(totals.overdue)}
            note="Over 30 days"
            tone="red"
          />
          <Stat
            format="money"
            label="Est. within 30d"
            value={amount(totals.dueSoon)}
            note="By invoice date"
          />
          <Stat
            format="money"
            label="Unclassified"
            value={amount(totals.unknownDue)}
            note="Insufficient history"
          />
        </ReportHero>
        <AgingBreakdown report={report} age={age} onChange={onAgeChange} />
        <p className="mut">
          FIFO estimate assumes older invoices are paid first. {pay ? "Supplier debits" : "Customer credits"}{" "}
          of {amount(totals.opposite ?? "0")} are excluded.
        </p>
      </>
    );
  return (
    <>
      <ReportHero
        summary={
          <>
            <div className="mut">{pay ? "Total to pay" : "Total to collect"}</div>
            <Amount fit as="div" className="big">
              {amount(totals.amount)}
            </Amount>
            <div className="mut">
              {totals.partyCount} {label.toLowerCase()}s · {totals.billCount} open bills
            </div>
          </>
        }
      >
        <Stat format="money" label="Overdue" value={amount(totals.overdue)} note="Past due" tone="red" />
        <Stat format="money" label="Due within 7d" value={amount(totals.dueSoon)} note="Including today" />
        <Stat
          format="money"
          label="Due later"
          value={amount(totals.dueLater)}
          note="After 7 days"
          tone="green"
        />
      </ReportHero>
      <AgingBreakdown report={report} age={age} onChange={onAgeChange} />
    </>
  );
}
