import type { ReactNode } from "react";
import { Avatar, type AvatarTone } from "../ui/avatar";
import { EmptyState } from "../ui/empty-state";
import { StatusBadge } from "../ui/status-badge";
import { BillDetails, type Bill, type FinancialDirection } from "./bill-details";
import { formatMoney, formatQuantity } from "./format";
import styles from "./finance.module.css";

export interface Party {
  name: string;
  city?: string;
  tone?: AvatarTone;
  outstanding: number;
  overdue: number;
  bills: readonly Bill[];
}

export interface PartyDetailsProps {
  party?: Party | null;
  direction?: FinancialDirection;
  filtered?: boolean;
  action?: ReactNode;
}

export function PartyDetails({ party, direction = "receivable", filtered, action }: PartyDetailsProps) {
  return (
    <section className={styles.partyPanel} aria-label="Bill details">
      <div className={styles.panelHeading}>
        <h3>Bill details</h3>
        {party && <span>{formatQuantity(party.bills.length)} open</span>}
      </div>
      {!party ? <EmptyState title="No party selected" /> : (
        <>
          <div className={styles.detailCard}>
            <div className={styles.partyIdentity}>
              <Avatar name={party.name} tone={party.tone} />
              <div><strong>{party.name}</strong>{party.city && <small>{party.city}</small>}</div>
            </div>
            <div className={styles.partyTotal}>
              <small>{filtered ? "Filtered balance" : direction === "payable" ? "You owe this supplier" : "This customer owes you"}</small>
              <strong>{formatMoney(party.outstanding)}</strong>
              <StatusBadge tone={party.overdue > 0 ? "negative" : "positive"}>
                {party.overdue > 0 ? `${formatMoney(party.overdue)} overdue` : "No overdue bills"}
              </StatusBadge>
            </div>
            {party.bills.length ? party.bills.map((bill) => <BillDetails key={bill.id} bill={bill} direction={direction} />)
              : <EmptyState title="No open bills" />}
          </div>
          {action && <div className={styles.panelAction}>{action}</div>}
        </>
      )}
    </section>
  );
}
