import { useSearchParams } from "next/navigation";
import { AsOfBadge } from "../components/as-of-badge";
import { PeriodControl } from "../components/period-control";
import { useTallyReport } from "../use-tally-report";
import { analyticsFilters } from "../report-cache";
import { ReportFrame, updateUrl } from "../report-frame";
import { OverviewReportView } from "./overview-view";

export default function OverviewReport() {
  const params = useSearchParams();
  const { period } = analyticsFilters(Object.fromEntries(params.entries()));
  const query = useTallyReport("overview", { period });
  return (
    <ReportFrame
      kind="overview"
      query={query}
      period={period}
      controls={
        <div className="flex overview-tools">
          <AsOfBadge date={query.data?.through} />
          <PeriodControl
            value={period}
            onChange={(period) => updateUrl({ period, bucket: null, invoices: null, page: null })}
          />
        </div>
      }
    >
      {query.data && <OverviewReportView period={period} report={query.data} checkedAt={query.dataUpdatedAt} />}
    </ReportFrame>
  );
}
