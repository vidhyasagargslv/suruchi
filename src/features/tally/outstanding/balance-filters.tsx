import { useRef, useState } from "react";
import { Dropdown } from "@/components/ui/dropdown";
import { RotateCcw } from "lucide-react";
import { ReportEmpty } from "../components/report-empty";
import { balanceHint } from "../empty-reports";
import { Search } from "@/components/ui/search";
import { ages as ageKeys } from "../contracts";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { ages } from "./aging-breakdown";

type Props = {
  label: string;
  report: OutstandingReport;
  filters: OutstandingFilter;
  change: (changes: Partial<OutstandingFilter>) => void;
  empty: boolean;
};

export function BalanceFilters({ label, report, filters, change, empty }: Props) {
  const { totals } = report;
  const [reset, setReset] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <div className="line toolbar">
        <h2 ref={heading} tabIndex={-1}>
          {label} balances {!empty && <span className="count">{report.totalParties}</span>}
        </h2>
        <div className="tools">
          <Search
            key={reset}
            label="Search party or bill reference"
            placeholder={"Search " + label.toLowerCase() + "s"}
            value={filters.search}
            onChange={(search) => change({ search })}
          />
          <Dropdown
            label="Due status"
            value={filters.age}
            onChange={(age) => change({ age })}
            options={ageKeys
              .filter(
                (key) => key !== "unknown" || Number(totals.unknownDue) || filters.age === "unknown",
              )
              .map((value) => ({ value, label: ages[value] }))}
          />
        </div>
      </div>
      {empty && (
        <ReportEmpty
          icon="search"
          title="No matching bills"
          action={
            <button
              type="button"
              onClick={() => {
                heading.current?.focus({ preventScroll: true });
                setReset((x) => x + 1);
                change({ search: "", age: "all" });
              }}
            >
              <RotateCcw aria-hidden /> Reset filters
            </button>
          }
        >
          {balanceHint(filters.age, filters.search, report.side)}
        </ReportEmpty>
      )}
    </>
  );
}
