import { Amount } from "@/components/ui/amount";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown } from "@/components/ui/dropdown";
import { RotateCcw } from "lucide-react";
import { ReportEmpty } from "../components/report-empty";
import { balanceHint, balanceState } from "../empty-reports";
import { Icon } from "@/components/ui/icon";
import { MoreRows, type Continuation } from "@/components/ui/infinite-list";
import { Modal } from "@/components/ui/modal";
import { Search } from "@/components/ui/search";
import { BalanceRowsSkeleton } from "../components/report-skeleton";
import { Stat } from "@/components/ui/stat";
import { money } from "@/features/tally/format";
import { olderThanDay } from "../analytics/report-format";
import { OverdueStatus } from "../components/overdue-status";
import { ReportHero } from "../components/report-hero";
import { ages as ageKeys } from "../contracts";
import type { BalanceSort, OutstandingFilter, OutstandingReport } from "../contracts";
import { AgingBreakdown, ages } from "./aging-breakdown";
import { PartyDrilldown } from "./party-drilldown";

type Props = {
  continuation: Continuation;
  report: OutstandingReport;
  filters: OutstandingFilter;
  onFiltersChange: (changes: Partial<OutstandingFilter>) => void;
  pending: boolean;
  checkedAt: number;
};
export function OutstandingReportView({
  continuation,
  report,
  filters,
  onFiltersChange: change,
  pending,
  checkedAt,
}: Props) {
  const { totals, status, parties, filtered } = report;
  const amount = (v: string) => money(v, report.currency);
  const pay = report.side === "payable";
  const label = pay ? "Supplier" : "Customer";
  const [mobile, setMobile] = useState(false);
  const [reset, setReset] = useState(0);
  useEffect(() => {
    const media = matchMedia("(max-width:850px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const heading = useRef<HTMLHeadingElement>(null);
  const state = balanceState(report);
  const empty = state === "filtered" && !pending;
  const party = !empty && parties.length ? filters.party ?? parties[0].key : null;
  const selected = parties.find((p) => p.key === party);
  const stale = olderThanDay(status.capturedAt, checkedAt) && (
    <small className="red snapshot-warning">This Tally snapshot is more than 24 hours old.</small>
  );
  useEffect(() => {
    if (location.hash === "#balances" && !matchMedia("(max-width:850px)").matches) {
      document.getElementById("balances")?.scrollIntoView({ block: "start" });
    }
  }, []);
  function sort(key: BalanceSort, title: string) {
    const active = filters.sort === key,
      asc = filters.order === "asc";
    return (
      <button
        onClick={() =>
          change({ sort: key, order: active ? (asc ? "desc" : "asc") : key === "party" ? "asc" : "desc" })
        }
      >
        {title}
        {active ? (asc ? " ↑" : " ↓") : ""}
      </button>
    );
  }
  const detail = party ? (
    <PartyDrilldown
      key={party}
      report={report}
      filters={filters}
      party={party}
      pending={pending}
      change={change}
    />
  ) : null;
  if (state === "missing") {
    return (
      <ReportEmpty title={pay ? "Payables not synced yet" : "Receivables not synced yet"}>
        Balances will appear after the first outstanding report arrives from Tally.
      </ReportEmpty>
    );
  }
  if (state === "clear") {
    return (
      <ReportEmpty title={pay ? "No open supplier bills" : "No open customer bills"}>
        The latest Tally snapshot shows no outstanding bills.
        {stale}
      </ReportEmpty>
    );
  }
  return (
    <section>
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
      <AgingBreakdown report={report} age={filters.age} onChange={(age) => change({ age })} />
      <div className={empty ? "lower no-results" : "lower"} id="balances">
        <div>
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
          {empty ? (
            <>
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
              {stale}
            </>
          ) : (
            <>
              <div className="list">
                <div className="head row">
                  <span>{sort("party", label)}</span>
                  <span>Bills</span>
                  {sort("outstanding", "Outstanding")}
                  {sort("overdue", "Overdue")}
                  <span />
                </div>
                {pending ? (
                  <BalanceRowsSkeleton />
                ) : (
                  parties.map((p, i) => (
                    <button
                      key={p.key}
                      className={"row" + (party === p.key ? " selected" : "")}
                      aria-pressed={party === p.key}
                      onClick={() => change({ party: p.key })}
                    >
                      <span className="who">
                        <Avatar name={p.name} index={i} />
                        <span className="name">
                          <b>{p.name}</b>
                        </span>
                      </span>
                      <span>{p.billCount}</span>
                      <Amount as="b">{amount(p.pending)}</Amount>
                      <OverdueStatus value={p.overdue} currency={report.currency} variant="badge" />
                      <Icon name="next" />
                    </button>
                  ))
                )}
              </div>
              {!pending && <MoreRows query={continuation} />}
              {!pending && (
                <div className="foot">
                  {filtered.billCount} open bills · <Amount>{amount(filtered.amount)}</Amount> total
                  {stale}
                </div>
              )}
            </>
          )}
        </div>
        {!detail ? null : mobile ? (
          filters.party && (
            <Modal sheet title="Bill details" onClose={() => change({ party: null })}>
              {detail}
            </Modal>
          )
        ) : (
          <div className="panel">
            <div className="line">
              <div className="flex">
                <Icon name="file" />
                <h3>Bill details</h3>
              </div>
              {selected && <span className="mut">{selected.billCount} open</span>}
            </div>
            {detail}
          </div>
        )}
      </div>
    </section>
  );
}
