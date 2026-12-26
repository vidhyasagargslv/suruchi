import { Amount } from "@/components/ui/amount";
import { ReportEmpty } from "../components/report-empty";
import { invoiceEmptyState } from "../empty-reports";
import { RankingSkeleton } from "../components/report-skeleton";
import { Stat } from "@/components/ui/stat";
import { ReportHero } from "../components/report-hero";
import { money } from "../format";
import { InvoiceRanking } from "./invoice-ranking";
import { InvoiceTrend } from "./invoice-trend";
import type { InvoiceViewProps } from "./invoice-view-props";
import { comparison } from "./report-format";

export function InvoiceReportView(props: InvoiceViewProps) {
  const { report, filters, pending } = props;
  const buying = report.entity === "purchase_invoice";
  const s = report.summary;
  const empty = invoiceEmptyState(report, filters.period);
  const selected = report.trend.find((point) => point.start === report.bucket);
  const type = buying ? "purchase" : "sales";
  return (
    <section>
      {(s.invoices > 0 || s.priorInvoices > 0) && (
        <ReportHero
          summary={
            <>
              <span className="mut">{buying ? "Purchase value" : "Invoiced sales"}</span>
              <Amount fit as="div" className="big">{money(s.gross, report.currency)}</Amount>
              <small title="Comparison of imported vouchers only. Import coverage is unverified.">
                {comparison(s, filters.period)}
              </small>
            </>
          }
        >
          <Stat label="Invoices" value={s.invoices} note={s.parties + (buying ? " suppliers" : " customers")} />
          <Stat
            label="Prior value"
            format="money"
            value={money(s.priorGross, report.currency)}
            note={"Previous " + filters.period + " days"}
          />
          <Stat label="Prior invoices" value={s.priorInvoices} note={"Previous " + filters.period + " days"} />
        </ReportHero>
      )}
      {/* Daily and five-day buckets can share start dates. Mount at final heights
          so CSS height transitions never compound the period change transforms. */}
      {s.invoices > 0 && report.trend.length > 0 && (
        <InvoiceTrend key={filters.period} {...props} />
      )}
      {pending ? (
        <RankingSkeleton buying={buying} />
      ) : empty === "bucket" ? (
        <ReportEmpty
          icon="search"
          title="No matching invoices"
          action={<button onClick={() => props.onFiltersChange({ bucket: null })}>Show all invoices</button>}
        >
          No {type} invoices were recorded for {selected?.label ?? "the selected dates"}.
        </ReportEmpty>
      ) : empty ? (
        <ReportEmpty
          icon="period"
          title={`No ${type} invoices in the last ${filters.period} days`}
          action={empty === "extend" && (
            <button onClick={() => props.onFiltersChange({ period: 90 })}>View last 90 days</button>
          )}
        >
          {empty === "extend"
            ? "Try a longer period to see earlier invoices."
            : "New invoices will appear here after they sync from Tally."}
        </ReportEmpty>
      ) : (
        <InvoiceRanking {...props} />
      )}
    </section>
  );
}
