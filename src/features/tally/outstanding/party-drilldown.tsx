import { Amount } from "@/components/ui/amount";
import { EmptyState } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { OverdueStatus } from "../components/overdue-status";
import { ReportError } from "../components/report-error";
import { BillSkeleton } from "../components/report-skeleton";
import { blocksCachedData, reportIssue } from "../report-issue";
import { useState } from "react";
import { Draft } from "./bill-draft";
import { MoreRows } from "@/components/ui/infinite-list";
import { uniqueRows } from "../scroll-pages";
import { useBalances } from "./use-balances";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { Avatar } from "@/components/ui/avatar";
import { money } from "@/features/tally/format";
import { Icon } from "@/components/ui/icon";
import { businessDate, dueLabel } from "./format";

type Props = {
  party: string;
  report: OutstandingReport;
  filters: OutstandingFilter;
  pending: boolean;
  change: (changes: Partial<OutstandingFilter>) => void;
};

export function PartyDrilldown({ party, report, filters, pending, change }: Props) {
  const pay = report.side === "payable";
  const [draft, setDraft] = useState(false);
  const query = useBalances(pay ? "payables" : "receivables", { ...filters, party }, report.status, !pending);
  const data = query.data?.pages[0];
  const selected = data?.selected;
  const issue = reportIssue(query.error, query.isPaused);
  const warning = issue && (!query.isFetchNextPageError || blocksCachedData(issue)) && (
    <ReportError issue={issue} detail="bill details" retry={() => query.refetch()} busy={query.isFetching} cached={!!data} />
  );
  if (warning && (!selected || blocksCachedData(issue))) return warning;
  if (pending || query.isPending) return <BillSkeleton />;
  if (!data || !selected || selected.party.key !== party || !selected.totalBills)
    return (
      <EmptyState
        title="No matching bills"
        icon="search"
        action={filters.party && <button onClick={() => change({ party: null })}>Clear selection</button>}
      >
        Choose another {pay ? "supplier" : "customer"} to see open bills.
      </EmptyState>
    );
  const p = selected.party,
    amount = (v: string) => money(v, data.currency);
  return (
    <>
      {warning}
      <div className="box">
        <div className="who">
          <Avatar
            name={p.name}
            index={Math.max(
              0,
              report.parties.findIndex((x) => x.key === party),
            )}
          />
          <b>{p.name}</b>
        </div>
        <hr />
        <small>
          {filters.age !== "all" || filters.search
            ? "Filtered balance"
            : pay
              ? "You owe this supplier"
              : "This customer owes you"}
        </small>
        <div className="amt">
          <Amount fit as="b">{amount(p.pending)}</Amount>
        </div>
        <OverdueStatus value={p.overdue} currency={data.currency} variant="detail" />
        <hr />
        {uniqueRows(query.data?.pages.flatMap((page) => page.selected?.bills ?? []) ?? [], (b) => b.key).map(
          (b) => (
            <details key={b.key}>
              <summary className="line">
                <span>
                  {b.reference}
                  <small>{businessDate(b.date)}</small>
                </span>
                <span className="flex">
                  <span className="right">
                    <Amount as="b">{amount(b.pending)}</Amount>
                    <small className={Number(b.daysPastDue) > 0 ? "red" : "green"}>
                      {dueLabel(b.dueDate, data.status.asOfDate ?? "", b.daysPastDue)}
                    </small>
                  </span>
                  <Icon name="next" />
                </span>
              </summary>
              <div className="breakdown">
                <div className="bill-item">
                  <b>{b.reference}</b>
                  <div className="bill-due">
                    <small>Due date</small>
                    {businessDate(b.dueDate)}
                  </div>
                </div>
                <div className="bill-totals">
                  <div className="remaining">
                    <span className="bill-label">Balance</span>
                    <Amount as="b" className="bill-value">{amount(b.pending)}</Amount>
                  </div>
                </div>
              </div>
            </details>
          ),
        )}
        <MoreRows query={query} />
      </div>
      <Button variant="dark" className="wide" onClick={() => setDraft(true)}>
        <Icon name="copy" />
        {pay ? "Payment summary" : "Draft reminder"}
      </Button>
      {draft && <Draft party={party} report={data} filters={filters} onClose={() => setDraft(false)} />}
    </>
  );
}
