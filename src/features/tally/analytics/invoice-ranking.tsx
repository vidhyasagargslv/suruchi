import { InvoiceListDialog } from "./invoice-list-dialog";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SalesRanking } from "./sales-ranking";
import { EmptyState } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import type { InvoiceRow, RankingRow } from "../contracts";
import { InvoiceDetails } from "./invoice-details";
import { invoiceSelection, openInvoices } from "./invoice-dialog";
import { PurchaseMix } from "./purchase-mix";
import { useInvoiceRanking } from "./use-invoice-ranking";
import type { InvoiceViewProps } from "./invoice-view-props";

export function InvoiceRanking(props: InvoiceViewProps) {
  const { report, filters, onFiltersChange: change, pending } = props;
  const buying = report.entity === "purchase_invoice";
  const items = filters.rankBy === "item";
  const [rankByUnits, setUnits] = useState(false);
  const units = items && rankByUnits;
  const params = useSearchParams();
  const selection = params.get("invoices");
  const dialog = pending ? null : invoiceSelection(selection, report.ranking);
  function choose(row: RankingRow | "all", trigger: HTMLButtonElement) {
    trigger.focus({ preventScroll: true });
    openInvoices(row === "all" ? "all" : row.key);
  }
  const ranking = useInvoiceRanking(props, dialog, units);
  const render = (row: InvoiceRow, i: number, compact = false, hideParty = false) => (
    <InvoiceDetails
      key={row.id}
      invoice={row}
      entity={report.entity}
      index={i}
      currency={report.currency}
      compact={compact}
      hideParty={hideParty}
    />
  );
  const latest = report.invoices.slice(0, 5).map((row, i) => render(row, i, buying));
  const empty = !latest.length && <EmptyState>No invoices to display</EmptyState>;
  return (
    <>
      {buying ? (
        <div id="purchasePair">
          <article>
            <div className="top">
              <h2>Top {items ? "materials" : "suppliers"}</h2>
              <Tabs
                variant="tabs"
                label="Group by"
                options={["item", "party"] as const}
                value={filters.rankBy}
                format={(v) => (v === "item" ? "Materials" : "Suppliers")}
                onChange={(rankBy) => change({ rankBy })}
              />
            </div>
            <PurchaseMix items={items} report={report} choose={choose} />
          </article>
          <article>
            <div className="top">
              <h2>Latest invoices</h2>
              <Button
                variant="view-all"
                aria-haspopup="dialog"
                onClick={(e) => choose("all", e.currentTarget)}
              >
                View all ({report.totalInvoices}) <Icon name="next" />
              </Button>
            </div>
            {latest}
            {empty}
          </article>
        </div>
      ) : (
        <div className="lower report">
          <SalesRanking
            report={report}
            filters={filters}
            onFiltersChange={change}
            ranking={ranking}
            units={units}
            setUnits={setUnits}
            choose={choose}
          />
          <div className="panel ranking">
            <div className="line">
              <h3>Latest invoices</h3>
              <button aria-haspopup="dialog" onClick={(e) => choose("all", e.currentTarget)}>
                All {report.totalInvoices}
              </button>
            </div>
            <div className="box">
              {latest}
              {empty}
            </div>
          </div>
        </div>
      )}
      {dialog && (
        <InvoiceListDialog report={report} filters={filters} dialog={dialog} ranking={ranking} render={render} />
      )}
    </>
  );
}
