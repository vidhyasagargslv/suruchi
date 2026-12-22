import { Avatar } from "../ui/avatar";
import { StatusBadge } from "../ui/status-badge";
import { formatMoney, formatQuantity } from "./format";
import styles from "./finance.module.css";

export type FinancialDirection = "receivable" | "payable";
export type BillStatus = "overdue" | "due" | "settled";

export interface Bill {
  id: string;
  issuedOn: string;
  dueOn: string;
  item: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  paid: number;
  balance: number;
  status: BillStatus;
  statusLabel: string;
  party?: string;
}

export interface BillDetailsProps {
  bill: Bill;
  direction?: FinancialDirection;
  variant?: "balance" | "invoice" | "latest";
}

const statusTone = { overdue: "negative", due: "warning", settled: "positive" } as const;

export function BillDetails({ bill, direction = "receivable", variant = "balance" }: BillDetailsProps) {
  const partyInSummary = variant === "latest" && bill.party;
  const amount = variant === "balance" ? bill.balance : bill.amount;
  return (
    <details className={styles.bill} data-variant={variant}>
      <summary className={styles.billSummary}>
        <span className={styles.billIdentity}>
          {partyInSummary && <Avatar name={partyInSummary} />}
          <span>
            <strong>{partyInSummary || bill.id}</strong>
            <small>{partyInSummary && `${bill.id} · `}{bill.issuedOn}</small>
          </span>
        </span>
        <span className={styles.billStatus}>
          <strong>{formatMoney(amount)}</strong>
          <StatusBadge tone={statusTone[bill.status]}>{bill.statusLabel}</StatusBadge>
        </span>
        <span className={styles.billChevron} aria-hidden="true">›</span>
      </summary>
      <div className={styles.breakdown}>
        {variant === "invoice" && bill.party && <p className={styles.invoiceParty}>{bill.party}</p>}
        <div className={styles.breakdownHeader}>
          <div>
            <strong>{bill.item}</strong>
            <small>{formatQuantity(bill.quantity)} {bill.unit} × {formatMoney(bill.rate)}</small>
          </div>
          <div><small>Due date</small><span>{bill.dueOn}</span></div>
        </div>
        <dl className={styles.billTotals}>
          <div><dt>Bill amount</dt><dd>{formatMoney(bill.amount)}</dd></div>
          <div><dt>{direction === "payable" ? "Paid" : "Received"}</dt><dd>{formatMoney(bill.paid)}</dd></div>
          <div className={styles.billRemaining}><dt>Balance</dt><dd>{formatMoney(bill.balance)}</dd></div>
        </dl>
      </div>
    </details>
  );
}
