import type { ReactNode } from "react";
import { EmptyState } from "../ui/empty-state";
import { BillDetails, type Bill, type FinancialDirection } from "./bill-details";
import styles from "./finance.module.css";

export interface InvoiceListProps {
  bills: readonly Bill[];
  title?: string;
  direction?: FinancialDirection;
  variant?: "latest" | "invoice";
  action?: ReactNode;
}

export function InvoiceList({
  bills,
  title = "Latest invoices",
  direction = "payable",
  variant = "latest",
  action,
}: InvoiceListProps) {
  return (
    <section className={styles.invoiceList} aria-label={title}>
      <div className={styles.panelHeading}><h3>{title}</h3>{action}</div>
      {bills.length ? bills.map((bill) => <BillDetails key={bill.id} bill={bill} direction={direction} variant={variant} />)
        : <EmptyState title="No invoices" />}
    </section>
  );
}
