import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import type { InvoiceLine, InvoiceRow } from "../contracts";
import { money, shortDate } from "../format";
import { businessDate } from "../outstanding/format";

export type InvoiceDisplayProps = {
  invoice: InvoiceRow;
  currency: string;
  index: number;
  compact?: boolean;
  hideParty?: boolean;
  estimate?: string;
  aged?: boolean;
};

export function InvoiceDisclosure({
  invoice,
  currency,
  index,
  compact = false,
  hideParty = false,
  estimate,
  aged,
  open,
  onOpenChange,
  children,
}: InvoiceDisplayProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const name = invoice.party || "Unknown party";
  const number = invoice.number || invoice.reference || "Unnumbered invoice";
  return (
    <details onToggle={(e) => onOpenChange(e.currentTarget.open)}>
      <summary className={compact ? "" : "line invoice-summary"}>
        {compact ? (
          <>
            <Avatar name={name} index={index} />
            <span>
              <b>{name}</b>
              <small>
                {number} · {shortDate(invoice.date)}
              </small>
            </span>
            <span className="right">
              <b className="money">{money(invoice.gross, currency)}</b>
              <small className="status">{invoice.type}</small>
            </span>
            <Icon name="next" />
          </>
        ) : (
          <>
            <span>
              <b>{hideParty ? number : name}</b>
              <small>
                {!hideParty && number + " · "}
                {businessDate(invoice.date)}
              </small>
            </span>
            <span className="flex">
              <span className="right">
                <b className="money">{money(invoice.gross, currency)}</b>
                <small className={aged ? "red" : undefined}>{invoice.type}</small>
                {estimate && <small>Est. pending {estimate}</small>}
              </span>
              <Icon name="next" />
            </span>
          </>
        )}
      </summary>
      {open && (
        <div className="breakdown">
          {invoice.reference && <small>Reference · {invoice.reference}</small>}
          {children}
          <div className="bill-totals">
            <div className="remaining">
              <span className="bill-label">Invoice amount</span>
              <span className="bill-value money">{money(invoice.gross, currency)}</span>
            </div>
          </div>
        </div>
      )}
    </details>
  );
}

export function InvoiceLines({ lines, currency }: { lines: InvoiceLine[]; currency: string }) {
  return lines.length ? (
    lines.map((line) => (
      <div className="bill-item" key={line.number}>
        <div>
          <b>{line.item || "Item unavailable"}</b>
          <small>
            {line.quantity} {line.unit}
          </small>
        </div>
        <span className="money">{money(line.amount, currency)}</span>
      </div>
    ))
  ) : (
    <small>No item lines available</small>
  );
}
