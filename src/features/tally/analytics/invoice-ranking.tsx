import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { LocalRows, MoreRows } from "@/components/ui/infinite-list";
import { Modal } from "@/components/ui/modal";
import { RowSkeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import type { InvoiceRow, RankingRow } from "../contracts";
import { money } from "../format";
import { useInvoiceList } from "../query-provider";
import { uniqueRows } from "../scroll-pages";
import { InvoiceDetails } from "./invoice-details";
import { closeInvoices, invoiceSelection, openInvoices } from "./invoice-dialog";
import { PurchaseMix } from "./purchase-mix";
import { useInvoiceRanking } from "./use-invoice-ranking";
import type { InvoiceViewProps } from "./invoice-view-props";

function InvoiceList({
  report,
  filters,
  render,
}: Pick<InvoiceViewProps, "report" | "filters"> & {
  render: (row: InvoiceRow, index: number) => React.ReactNode;
}) {
  const query = useInvoiceList(report.entity === "purchase_invoice" ? "purchases" : "sales", filters, report);
  if (query.isError && !query.isFetchNextPageError)
    return <button onClick={() => query.refetch()}>Retry loading invoices</button>;
  const rows = uniqueRows(
    query.data.pages.flatMap((page) => page.invoices),
    (row) => row.id,
  );
  return (
    <>
      {rows.map((row, i) => render(row, i))}
      <MoreRows query={query} />
    </>
  );
}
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
  const { qty, volume, ranks, failed, waiting, matches, retry } = useInvoiceRanking(props, dialog, units);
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
  const empty = !latest.length && <EmptyState>No invoices in this range.</EmptyState>;
  const problem = (
    <Notice tone="alert">
      Could not load invoices. <button onClick={retry}>Retry</button>
    </Notice>
  );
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
          <div>
            <div className="line">
              <h2>Top {items ? "products" : "customers"}</h2>
              <div className="tools">
                {items && (
                  <Dropdown
                    label="Rank by"
                    options={[
                      { value: "value", label: "Value" },
                      { value: "units", label: "Units" },
                    ]}
                    value={units ? "units" : "value"}
                    onChange={(value) => setUnits(value === "units")}
                  />
                )}
                <Dropdown
                  label="Group by"
                  options={
                    [
                      { value: "item", label: "Products" },
                      { value: "party", label: "Customers" },
                    ] as const
                  }
                  value={filters.rankBy}
                  onChange={(rankBy) => {
                    setUnits(false);
                    change({ rankBy });
                  }}
                />
              </div>
            </div>
            {units && failed ? (
              problem
            ) : units && waiting ? (
              <RowSkeleton label="Loading quantities" />
            ) : (
              ranks.map((row) => {
                const value = qty?.get(row.name);
                const fraction = units
                  ? volume(row) / (volume(ranks[0]) || 1)
                  : Number(row.amount) / (Number(ranks[0].amount) || 1);
                return (
                  <button
                    className="line wide item plain"
                    key={row.key}
                    aria-haspopup="dialog"
                    onClick={(e) => choose(row, e.currentTarget)}
                  >
                    <span className="grow">
                      <b>{row.name}</b>
                      <small>
                        {units
                          ? value?.comparable
                            ? value.quantity.toLocaleString("en-IN") + " " + (value.unit ?? "units")
                            : "Mixed or missing units"
                          : row.count + " invoices"}
                      </small>
                      <span className="bar" style={{ display: "block" }}>
                        <i style={{ width: 100 * fraction + "%" }} />
                      </span>
                    </span>
                    <span className="right">
                      <b>{money(row.amount, report.currency)}</b>
                      <small>
                        {((Number(row.amount) * 100) / (Number(report.rankTotal) || 1)).toFixed(1)}% of value
                      </small>
                    </span>
                    <Icon name="next" />
                  </button>
                );
              })
            )}
            {!ranks.length && empty}
          </div>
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
        <Modal
          title={dialog === "all" ? (buying ? "Purchase invoices" : "Sales invoices") : dialog.name}
          onClose={closeInvoices}
          subtitle={
            <>
              <span>
                {dialog === "all" ? report.totalInvoices : dialog.count}{" "}
                {(dialog === "all" ? report.totalInvoices : dialog.count) === 1 ? "invoice" : "invoices"}
              </span>
              {(dialog !== "all" || !report.bucket) && (
                <strong>
                  {dialog !== "all" && items && "Item value · "}
                  {money(dialog === "all" ? report.summary.gross : dialog.amount, report.currency)}
                </strong>
              )}
            </>
          }
        >
          {dialog === "all" ? (
            report.totalInvoices ? (
              <InvoiceList report={report} filters={filters} render={render} />
            ) : (
              empty
            )
          ) : failed ? (
            problem
          ) : waiting ? (
            <RowSkeleton label="Loading invoices" />
          ) : matches.length ? (
            <LocalRows rows={matches} render={(row, i) => render(row, i, false, !items)} />
          ) : (
            <EmptyState>No matching invoices in this range.</EmptyState>
          )}
        </Modal>
      )}
    </>
  );
}
