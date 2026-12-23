import { useSearchParams } from "next/navigation";
import { ExportButton } from "../components/export-button";
import { PeriodControl } from "../components/period-control";
import type { PeriodFilter } from "../contracts";
import { useTallyReport } from "../query-provider";
import { analyticsFilters } from "../report-cache";
import { ReportFrame, updateUrl } from "../report-frame";
import { InvoiceReportView } from "./invoice-view";

export default function InvoiceReport({ kind }: { kind: "sales" | "purchases" }) {
  const params = useSearchParams();
  const filters = analyticsFilters(Object.fromEntries(params.entries()));
  const query = useTallyReport(kind, filters);
  const data = query.data;
  function change(changes: Partial<PeriodFilter>) {
    updateUrl({ invoices: null, page: null, ...(changes.period ? { bucket: null } : {}), ...changes });
  }
  return (
    <ReportFrame
      kind={kind}
      query={query}
      period={filters.period}
      controls={
        <div className="tools">
          <PeriodControl value={filters.period} onChange={(period) => change({ period })} />
          <ExportButton
            key={JSON.stringify(filters)}
            run={
              data && data.totalInvoices > 0 && !query.isPlaceholderData
                ? async (signal) => {
                    const { exportInvoices, invoiceRows } = await import("../collections");
                    signal.throwIfAborted();
                    return exportInvoices(kind, data, await invoiceRows(kind, filters, data, signal));
                  }
                : undefined
            }
          />
        </div>
      }
    >
      {data && (
        <InvoiceReportView
          report={data}
          filters={filters}
          onFiltersChange={change}
          pending={query.isPlaceholderData}
        />
      )}
    </ReportFrame>
  );
}
