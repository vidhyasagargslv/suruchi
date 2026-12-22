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
  return (
    <section>
      <ReportHero
        summary={
          <>
            <span className="mut">{buying ? "Purchase value" : "Invoiced sales"}</span>
            <div className="big">{money(s.gross, report.currency)}</div>
            <small title="Comparison of imported vouchers only. Import coverage is unverified.">
              {comparison(s, filters.period)}
            </small>
          </>
        }
      >
        <Stat label="Invoices" value={s.invoices} note={s.parties + (buying ? " suppliers" : " customers")} />
        <Stat
          label="Prior value"
          value={money(s.priorGross, report.currency)}
          note={"Previous " + filters.period + " days"}
        />
        <Stat label="Prior invoices" value={s.priorInvoices} note={"Previous " + filters.period + " days"} />
      </ReportHero>
      <InvoiceTrend {...props} />
      <div style={{ display: "contents" }} inert={pending}>
        <InvoiceRanking {...props} />
      </div>
    </section>
  );
}
