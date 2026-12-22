import type { ReactNode } from "react";
import { Avatar } from "../ui/avatar";
import { EmptyState } from "../ui/empty-state";
import { StatusBadge } from "../ui/status-badge";
import type { BalanceRow } from "./balance-table";
import { formatMoney, internalHref } from "./format";
import styles from "./finance.module.css";

export interface PartyBalanceListProps {
  parties: readonly Omit<BalanceRow, "bills">[];
  title?: string;
  action?: ReactNode;
  controls?: ReactNode;
}

export function PartyBalanceList({
  parties,
  title = "Largest balances",
  action,
  controls,
}: PartyBalanceListProps) {
  return (
    <section className={styles.ranking} aria-label={title}>
      <div className={styles.panelHeading}><h3>{title}</h3>{action}</div>
      {controls && <div className={styles.listControls}>{controls}</div>}
      {parties.length ? (
        <ul className={styles.rankingList} role="list">
          {parties.map(({ id, name, outstanding, overdue, tone, href }) => {
            const link = internalHref(href);
            const content = (
              <>
                <span className={styles.partyIdentity}>
                  <Avatar name={name} tone={tone} />
                  <span>
                    <strong>{name}</strong>
                    <span className={styles.listBadge}>
                      <StatusBadge tone={overdue > 0 ? "negative" : "positive"}>
                        {overdue > 0 ? `${formatMoney(overdue)} overdue` : "Current"}
                      </StatusBadge>
                    </span>
                  </span>
                </span>
                <strong className={styles.rankValue}>{formatMoney(outstanding)}</strong>
              </>
            );
            return <li key={id}>{link ? <a href={link} className={styles.rankRow}>{content}</a> : <div className={styles.rankRow}>{content}</div>}</li>;
          })}
        </ul>
      ) : <EmptyState title="No outstanding balances" />}
    </section>
  );
}
