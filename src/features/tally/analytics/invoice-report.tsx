import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useWorkspaceScope } from "../query-provider";
import { useSearchParams } from "next/navigation";
import { ExportButton } from "../components/export-button";
import { PeriodControl } from "../components/period-control";
import type { InvoiceReport as Report, PeriodFilter } from "../contracts";
import { useTallyReport } from "../use-tally-report";
import { invoiceListKey, analyticsFilters } from "../report-cache";
import { ReportFrame, updateUrl } from "../report-frame";
import { InvoiceReportView } from "./invoice-view";

export default function InvoiceReport({ kind }: { kind: "sales" | "purchases" }) {
  const client = useQueryClient();
  const scope = useWorkspaceScope();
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
                    const key = invoiceListKey(scope, kind, filters, data);
                    const cached = client.getQueryData<InfiniteData<Report>>(key);
                    return exportInvoices(kind, data, await invoiceRows(kind, filters, data, signal, cached?.pages));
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
