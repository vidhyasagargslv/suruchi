import { Button } from "@/components/ui/button";
import { OverdueStatus } from "../components/overdue-status";
import { RowSkeleton } from "@/components/ui/skeleton";
import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { MoreRows } from "@/components/ui/infinite-list";
import { uniqueRows } from "../scroll-pages";
import { useBalances } from "../query-provider";
import { allBills } from "../collections";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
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

function Draft({
  report,
  filters,
  party,
  onClose,
}: {
  report: OutstandingReport;
  filters: OutstandingFilter;
  party: string;
  onClose: () => void;
}) {
  const pay = report.side === "payable";
  const area = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("Copy text");
  const draft = useQuery({
    queryKey: ["draft", report.side, party, filters, report.status.capturedAt],
    refetchInterval: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const bills = await allBills(pay ? "payables" : "receivables", filters, party, signal);
      const p = report.selected?.party;
      if (!p || bills.length !== p.billCount) throw new Error("Refresh balances before drafting.");
      return (
        (pay
          ? "Suruchi payments to " + p.name
          : "Hello " + p.name + ",\nOur records at Suruchi show the following open invoices") +
        " as of " +
        businessDate(report.status.asOfDate) +
        ":\n\n" +
        bills
          .map(
            (b) =>
              b.reference + " · " + money(b.pending, report.currency) + " · due " + businessDate(b.dueDate),
          )
          .join("\n") +
        "\n\nTotal listed: " +
        money(p.pending, report.currency) +
        (pay
          ? ""
          : "\nPlease confirm the expected payment date or share payment details if already settled. Thank you.")
      );
    },
  });
  async function copy() {
    const field = area.current;
    if (!field) return;
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      setMessage("Copied");
    } catch {
      setMessage("Select and copy the text above");
    }
  }
  return (
    <Modal title={pay ? "Payment summary" : "Reminder draft"} onClose={onClose}>
      {draft.isError ? (
        <p role="alert">
          Could not prepare the draft. <button onClick={() => draft.refetch()}>Try again</button>
        </p>
      ) : draft.data ? (
        <>
          <textarea
            ref={area}
            aria-label="Editable message"
            defaultValue={draft.data}
            onChange={() => setMessage("Copy text")}
          />
          <button className="wide dark" onClick={copy} aria-live="polite">
            {message}
          </button>
        </>
      ) : (
        <RowSkeleton label="Preparing draft" />
      )}
    </Modal>
  );
}
export function PartyDrilldown({ party, report, filters, pending, change }: Props) {
  const pay = report.side === "payable";
  const [draft, setDraft] = useState(false);
  const query = useBalances(pay ? "payables" : "receivables", { ...filters, party }, !pending);
  const data = query.data?.pages[0];
  const selected = data?.selected;
  if (pending || query.isPending) return <RowSkeleton label="Loading bills" />;
  if (query.isError && !query.isFetchNextPageError)
    return <button onClick={() => query.refetch()}>Retry loading bills</button>;
  if (!data || !selected || selected.party.key !== party)
    return (
      <p>
        No matching bills. <button onClick={() => change({ party: null })}>Reset selection</button>
      </p>
    );
  const p = selected.party,
    amount = (v: string) => money(v, data.currency);
  return (
    <>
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
          <b>{amount(p.pending)}</b>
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
                    <b>{amount(b.pending)}</b>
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
                    <b className="bill-value">{amount(b.pending)}</b>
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
