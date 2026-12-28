import { Amount } from "@/components/ui/amount";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { BalanceRowsSkeleton } from "../components/report-skeleton";
import { money } from "@/features/tally/format";
import { OverdueStatus } from "../components/overdue-status";
import type { BalanceSort, OutstandingFilter, OutstandingReport } from "../contracts";

type Props = {
  label: string;
  report: OutstandingReport;
  filters: OutstandingFilter;
  change: (changes: Partial<OutstandingFilter>) => void;
  party: string | null;
  pending: boolean;
};

export function BalanceTable({ label, report, filters, change, party, pending }: Props) {
  const { parties } = report;
  const amount = (v: string) => money(v, report.currency);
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
  return (
    <div className="list">
      <div className="head row">
        <span>{sort("party", label)}</span>
        <span>{report.ledger ? "Invoices" : "Bills"}</span>
        {sort("outstanding", report.ledger ? "Closing balance" : "Outstanding")}
        {sort("overdue", report.ledger ? "Est. overdue" : "Overdue")}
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
            <Amount as="b">
              {amount(p.closing ?? p.pending) +
                (p.direction && p.direction !== "Zero" ? " " + p.direction : "")}
            </Amount>
            <OverdueStatus
              unknown={!!Number(p.unclassified)}
              value={p.overdue}
              currency={report.currency}
              variant="badge"
            />
            <Icon name="next" />
          </button>
        ))
      )}
    </div>
  );
}
