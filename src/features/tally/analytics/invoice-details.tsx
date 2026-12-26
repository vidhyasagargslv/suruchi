import { useState } from "react";
import { RowSkeleton } from "@/components/ui/skeleton";
import { ReportError } from "../components/report-error";
import { blocksCachedData, reportIssue } from "../report-issue";
import { useTallyReport } from "../use-tally-report";
import type { InvoiceEntity } from "../contracts";
import { InvoiceDisclosure, InvoiceLines, type InvoiceDisplayProps } from "./invoice-disclosure";

export function InvoiceDetails({ entity, ...display }: InvoiceDisplayProps & { entity: InvoiceEntity }) {
  const [open, setOpen] = useState(false);
  const detail = useTallyReport("invoice", { entity, id: display.invoice.id }, open);
  const issue = reportIssue(detail.error, detail.isPaused);
  return (
    <InvoiceDisclosure {...display} open={open} onOpenChange={setOpen}>
      {issue && (
        <ReportError
          issue={issue}
          detail="invoice lines"
          cached={!!detail.data}
          retry={() => detail.refetch()}
          busy={detail.isFetching}
        />
      )}
      {!issue && detail.isPending && <RowSkeleton label="Loading invoice lines" count={2} />}
      {detail.data && !blocksCachedData(issue) && (
        <InvoiceLines lines={detail.data.lines} currency={display.currency} />
      )}
    </InvoiceDisclosure>
  );
}
