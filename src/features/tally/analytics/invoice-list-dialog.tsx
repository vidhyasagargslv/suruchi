import dynamic from "next/dynamic";
import { RowSkeleton } from "@/components/ui/skeleton";
import { money } from "../format";
import { Modal } from "@/components/ui/modal";
import { closeInvoices } from "./invoice-dialog";

const InvoiceModalBody = dynamic(() => import("./invoice-modal"), {
  loading: () => <RowSkeleton label="Loading invoices" avatar />,
});

type Props = React.ComponentProps<typeof InvoiceModalBody>;

export function InvoiceListDialog({ report, filters, dialog, ranking, render }: Props) {
  const buying = report.entity === "purchase_invoice";
  const items = filters.rankBy === "item";
  const count = dialog === "all" ? report.totalInvoices : dialog.count;
  return (
    <Modal
      title={dialog === "all" ? (buying ? "Purchase invoices" : "Sales invoices") : dialog.name}
      onClose={closeInvoices}
      subtitle={
        <>
          <span>
            {count} {count === 1 ? "invoice" : "invoices"}
          </span>
          {(dialog !== "all" || !report.bucket) && (
            <strong>
              {dialog !== "all" && items && "Item value · "}
              <span className="money">
                {money(dialog === "all" ? report.summary.gross : dialog.amount, report.currency)}
              </span>
            </strong>
          )}
        </>
      }
    >
      <InvoiceModalBody report={report} filters={filters} dialog={dialog} ranking={ranking} render={render} />
    </Modal>
  );
}
