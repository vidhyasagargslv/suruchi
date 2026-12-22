"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InvoiceEntity, InvoiceRow } from "../contracts";
import { businessDate, outstandingAmount } from "../outstanding/format";
import { ReportRequestError, useTallyReport } from "../query-provider";
import styles from "./reports.module.css";

function money(value: string | null, currency: string) {
  return value == null ? "Not available" : outstandingAmount(value, currency);
}

export function InvoiceDetails({ invoice, entity, currency }: { invoice: InvoiceRow; entity: InvoiceEntity; currency: string }) {
  const [open, setOpen] = useState(false);
  const detail = useTallyReport("invoice", { entity, id: invoice.id }, open);
  const denied = detail.error instanceof ReportRequestError && (detail.error.status === 401 || detail.error.status === 403);
  return (
    <details className={styles.invoiceDetails} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span><strong>{invoice.number || "Unnumbered invoice"}</strong><small>{invoice.party || "Party not provided"} · {businessDate(invoice.date)}</small></span>
        <strong>{money(invoice.gross, currency)}</strong>
        <ChevronRight aria-hidden="true" size={16} />
      </summary>
      {open && <div className={styles.invoiceBody}>
        <dl className={styles.invoiceMeta}>
          <div><dt>Voucher type</dt><dd>{invoice.type || "Not available"}</dd></div>
          <div><dt>Reference</dt><dd>{invoice.reference || "Not available"}</dd></div>
        </dl>
        {detail.isPending && <p role="status" className={styles.muted}>Loading invoice lines…</p>}
        {denied && <p role="status">You no longer have access to these invoice lines.</p>}
        {detail.isError && !denied && <div className={styles.inline}><p role="status">Invoice lines couldn’t be refreshed.</p>
          <Button size="small" onClick={() => void detail.refetch()}>Try again</Button></div>}
        {!denied && detail.data && (detail.data.lines.length ? (
          <div className={styles.tableViewport}>
            <table className={styles.lines}>
              <caption>Invoice lines</caption>
              <thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Unit</th><th scope="col">Signed line amount</th></tr></thead>
              <tbody>{detail.data.lines.map((line) => (
                <tr key={line.number}>
                  <th scope="row">{line.item || "Item not provided"}</th>
                  <td>{line.quantity ?? "—"}</td><td>{line.unit || "—"}</td><td>{money(line.amount, detail.data.currency)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className={styles.muted}>Tally did not provide item lines for this invoice.</p>)}
      </div>}
    </details>
  );
}
