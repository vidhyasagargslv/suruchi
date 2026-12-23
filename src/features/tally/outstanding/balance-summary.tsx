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
  return (
    <>
      <ReportHero
        summary={
          <>
            <div className="mut">{pay ? "Total to pay" : "Total to collect"}</div>
            <Amount fit as="div" className="big">{amount(totals.amount)}</Amount>
            <div className="mut">
              {totals.partyCount} {label.toLowerCase()}s · {totals.billCount} open bills
            </div>
          </>
        }
      >
        <Stat format="money" label="Overdue" value={amount(totals.overdue)} note="Past due" tone="red" />
        <Stat format="money" label="Due within 7d" value={amount(totals.dueSoon)} note="Including today" />
        <Stat format="money" label="Due later" value={amount(totals.dueLater)} note="After 7 days" tone="green" />
      </ReportHero>
      <AgingBreakdown report={report} age={age} onChange={onAgeChange} />
    </>
  );
}
