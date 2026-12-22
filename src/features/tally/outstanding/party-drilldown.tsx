"use client";

import { useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import type { OutstandingReport } from "../contracts";
import { businessDate, dueLabel, outstandingAmount } from "./format";
import { ReportPagination } from "./pagination";
import styles from "./outstanding.module.css";

type Selection = NonNullable<OutstandingReport["selected"]>;

function CopyDraft({ example }: { example: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const [status, setStatus] = useState("");

  async function copy() {
    if (!field.current) return;
    try {
      await navigator.clipboard.writeText(field.current.value);
      setStatus("Draft copied. Nothing was sent.");
    } catch {
      field.current.focus();
      field.current.select();
      setStatus("Automatic copy was unavailable. Copy the selected text manually.");
    }
  }

  return (
    <div>
      <label htmlFor={fieldId}>Editable draft</label>
      <textarea id={fieldId} className={styles.draft} ref={field} defaultValue={example} onChange={() => setStatus("")} />
      <Button variant="primary" onClick={() => { void copy(); }}>Copy draft</Button>
      <p className={styles.muted} role="status">{status}</p>
    </div>
  );
}

export function PartyDrilldown({
  selection, side, currency, asOfDate, billPage, onBillPageChange, onClose,
}: {
  selection: Selection;
  side: OutstandingReport["side"];
  currency: string;
  asOfDate: string | null;
  billPage: number;
  onBillPageChange: (next: number) => void;
  onClose: () => void;
}) {
  const { party, bills, totalBills, billPageSize } = selection;
  const money = (value: string) => outstandingAmount(value, currency);
  const payable = side === "payable";
  const draftTitle = payable ? "Payables summary draft" : "Receivables reminder draft";
  const draft = [
    payable ? `Outstanding balances for ${party.name}` : `Hello ${party.name},`,
    ...(asOfDate ? [`Based on Suruchi’s outstanding report as of ${businessDate(asOfDate)}:`] : ["Based on Suruchi’s outstanding report:"]),
    "",
    ...bills.map((bill) => `${bill.reference} · ${money(bill.pending)} pending · ${bill.dueDate ? `due ${businessDate(bill.dueDate)}` : "due date not recorded"}`),
    "",
    `These are ${bills.length} listed bill${bills.length === 1 ? "" : "s"} on page ${billPage}. Total pending across ${totalBills} matching bill${totalBills === 1 ? "" : "s"}: ${money(party.pending)}.`,
    ...(payable ? [] : ["Please confirm the expected payment date, or share the payment details if you have already paid. Thank you."]),
  ].join("\n");

  return (
    <section id="outstanding-party-details" className={styles.partyPanel} aria-labelledby="outstanding-party-title">
      <div className={styles.panelHeading}>
        <div className={styles.partyName}>
          <Avatar name={party.name} />
          <div>
            <h2 id="outstanding-party-title">{party.name}</h2>
            <p className={styles.supporting}>{totalBills} matching open bill{totalBills === 1 ? "" : "s"}</p>
          </div>
        </div>
        <Button size="small" variant="ghost" onClick={onClose}>Close bills</Button>
      </div>
      <dl className={styles.panelTotal}>
        <dt>Matching pending balance</dt>
        <dd>{money(party.pending)}</dd>
      </dl>
      {bills.length ? (
        <div className={styles.tableScroll} role="region" aria-label="Open bills, scroll to see all columns" tabIndex={0}>
          <table aria-label="Open bills" className={`${styles.table} ${styles.bills}`}>
            <thead><tr><th scope="col">Bill</th><th scope="col">Due date</th><th scope="col" className={styles.amount}>Pending</th></tr></thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.key}>
                  <th scope="row">
                    {bill.reference}
                    <div className={styles.muted}>{businessDate(bill.date)}</div>
                  </th>
                  <td>
                    {bill.dueDate && <div>{businessDate(bill.dueDate)}</div>}
                    <StatusBadge tone={(bill.daysPastDue ?? 0) > 0 ? "negative" : bill.dueDate ? "neutral" : "warning"}>
                      {dueLabel(bill.dueDate, asOfDate ?? "", bill.daysPastDue)}
                    </StatusBadge>
                  </td>
                  <td className={styles.amount}>{money(bill.pending)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="No open bills on this page" />}
      <ReportPagination label="Bill pages" page={billPage} pageSize={billPageSize} total={totalBills} onChange={onBillPageChange} />
      {bills.length > 0 && (
        <div className={styles.partyActions}>
          <Dialog title={draftTitle} trigger={draftTitle}>
            <p className={styles.supporting}>Includes the bills on this page only. Review the text before copying. Nothing is sent.</p>
            <CopyDraft key={`${party.key}:${billPage}:${bills.map((bill) => bill.key).join(",")}`} example={draft} />
          </Dialog>
        </div>
      )}
    </section>
  );
}
