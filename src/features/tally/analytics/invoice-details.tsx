import { useState } from "react";
import { RowSkeleton } from "@/components/ui/skeleton";
import { useTallyReport } from "../query-provider";
import type { InvoiceEntity } from "../contracts";
import { InvoiceDisclosure, InvoiceLines, type InvoiceDisplayProps } from "./invoice-disclosure";

export function InvoiceDetails({ entity, ...display }: InvoiceDisplayProps & { entity: InvoiceEntity }) {
  const [open, setOpen] = useState(false);
  const detail = useTallyReport("invoice", { entity, id: display.invoice.id }, open);
  return (
    <InvoiceDisclosure {...display} open={open} onOpenChange={setOpen}>
      {open &&
        (detail.isPending ? (
          <RowSkeleton label="Loading invoice lines" />
        ) : detail.isError ? (
          <p role="alert">
            Could not load invoice lines. <button onClick={() => detail.refetch()}>Try again</button>
          </p>
        ) : (
          <InvoiceLines lines={detail.data.lines} currency={display.currency} />
        ))}
    </InvoiceDisclosure>
  );
}
