import { Amount } from "@/components/ui/amount";
import { useEffect, useState } from "react";
import { ReportEmpty } from "../components/report-empty";
import { balanceState } from "../empty-reports";
import { Icon } from "@/components/ui/icon";
import { MoreRows, type Continuation } from "@/components/ui/infinite-list";
import { Modal } from "@/components/ui/modal";
import { money } from "@/features/tally/format";
import { olderThanDay } from "../analytics/report-format";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { PartyDrilldown } from "./party-drilldown";
import { BalanceFilters } from "./balance-filters";
import { BalanceSummary } from "./balance-summary";
import { BalanceTable } from "./balance-table";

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
  const { status, parties, filtered } = report;
  const amount = (v: string) => money(v, report.currency);
  const pay = report.side === "payable";
  const label = pay ? "Supplier" : "Customer";
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = matchMedia("(max-width:850px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const state =
    report.ledger && status.hasSnapshot
      ? report.totalParties
        ? "available"
        : "filtered"
      : balanceState(report);
  const empty = state === "filtered" && !pending;
  const party = !empty && parties.length ? (filters.party ?? parties[0].key) : null;
  const selected = parties.find((p) => p.key === party);
  const stale = olderThanDay(status.capturedAt, checkedAt) && (
    <small className="red snapshot-warning">This Tally snapshot is more than 24 hours old.</small>
  );
  useEffect(() => {
    if (location.hash === "#balances" && !matchMedia("(max-width:850px)").matches) {
      document.getElementById("balances")?.scrollIntoView({ block: "start" });
    }
  }, []);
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
      <ReportEmpty
        title={
          report.ledger
            ? "Awaiting ledger sync"
            : pay
              ? "Payables not synced yet"
              : "Receivables not synced yet"
        }
      >
        Balances will appear after the first complete snapshot arrives from Tally.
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
      <BalanceSummary
        label={label}
        report={report}
        age={filters.age}
        onAgeChange={(age) => change({ age })}
      />
      <div className={empty ? "lower no-results" : "lower"} id="balances">
        <div>
          <BalanceFilters label={label} report={report} filters={filters} change={change} empty={empty} />
          {empty ? (
            stale
          ) : (
            <>
              <BalanceTable
                label={label}
                report={report}
                filters={filters}
                change={change}
                party={party}
                pending={pending}
              />
              {!pending && <MoreRows query={continuation} />}
              {!pending && (
                <div className="foot">
                  {filtered.billCount} {report.ledger ? "invoices" : "open bills"} ·{" "}
                  <Amount>{amount(filtered.amount)}</Amount> {report.ledger ? "due" : "total"}
                  {stale}
                </div>
              )}
            </>
          )}
        </div>
        {!detail ? null : mobile ? (
          filters.party && (
            <Modal
              sheet
              title={report.ledger ? "Invoice history" : "Bill details"}
              onClose={() => change({ party: null })}
            >
              {detail}
            </Modal>
          )
        ) : (
          <div className="panel">
            <div className="line">
              <div className="flex">
                <Icon name="file" />
                <h3>{report.ledger ? "Invoice history" : "Bill details"}</h3>
              </div>
              {selected && (
                <span className="mut">
                  {selected.billCount}{" "}
                  {report.ledger ? (selected.billCount === 1 ? "invoice" : "invoices") : "open"}
                </span>
              )}
            </div>
            {detail}
          </div>
        )}
      </div>
    </section>
  );
}
