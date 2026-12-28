import { reportSlug, ledgerMode } from "../ledger-mode.ts";
import { Amount } from "@/components/ui/amount";
import { navigateReport } from "../report-navigation";
import dynamic from "next/dynamic";
import { EmptyState } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { ComparisonSkeleton, LargestSkeleton } from "../components/report-skeleton";
import { AsOfBadge } from "@/features/tally/components/as-of-badge";
import { money } from "@/features/tally/format";
import { usePublishSidebarCounts } from "../use-sidebar-counts";
import type { OverviewReport, Period } from "../contracts";
import { reports, detailReports } from "../reports";
import { trackCardHover } from "./card-hover";
import { olderThanDay, comparison } from "./report-format";

// Both panels use the same validated overview, but their code can stream
// independently of the cards and each other. Keep server rendering enabled.
const Comparison = dynamic(() => import("./comparison").then((module) => module.Comparison), {
  loading: ComparisonSkeleton,
});
const LargestBalances = dynamic(() => import("./largest-balances"), {
  loading: LargestSkeleton,
});

export function OverviewReportView({
  report,
  period,
  checkedAt,
}: {
  report: OverviewReport;
  period: Period;
  checkedAt: number;
}) {
  usePublishSidebarCounts(report, checkedAt);
  const hasActivity = report.sales.invoices > 0 || report.purchases.invoices > 0;
  const amount = (value: string) => money(value, report.currency);
  return (
    <>
      <div className="cards">
        {detailReports.map((key) => {
          const data = report[key];
          const balance = "totals" in data;
          return (
            <button
              className="card"
              key={key}
              onPointerEnter={trackCardHover}
              onPointerLeave={trackCardHover}
              onPointerCancel={trackCardHover}
              onClick={() => navigateReport("/dashboard/" + reportSlug(key) + "?period=" + period)}
            >
              <span className="line">
                <span className="flex">
                  <Icon name={reports[key].icon} />
                  {reports[key].title}
                </span>
                <Icon name="next" />
              </span>
              <Amount fit as="strong">
                {balance ? (data.status.hasSnapshot ? amount(data.totals.amount) : "—") : amount(data.gross)}
              </Amount>
              <small
                title={
                  balance ? undefined : "Comparison of imported vouchers only. Import coverage is unverified."
                }
                className={
                  balance
                    ? data.status.hasSnapshot && Number(data.totals.overdue) > 0
                      ? "red"
                      : "mut"
                    : key === "sales" && Number(data.gross) > Number(data.priorGross)
                      ? "green"
                      : "mut"
                }
              >
                {balance ? (
                  !data.status.hasSnapshot ? (
                    "Awaiting Tally sync"
                  ) : (ledgerMode ? data.totals.partyCount : data.totals.billCount) ? (
                    <>
                      <Amount>{amount(data.totals.overdue)}</Amount> {ledgerMode ? "est. overdue" : "overdue"}
                    </>
                  ) : ledgerMode ? (
                    "No balance due"
                  ) : (
                    "No open bills"
                  )
                ) : data.invoices ? (
                  comparison(data, period)
                ) : (
                  "No invoices this period"
                )}
              </small>
              <span className="when">
                {balance ? (
                  <>
                    {data.status.hasSnapshot && <AsOfBadge date={data.status.asOfDate} compact />}
                    {data.status.asOfDate &&
                      ((ledgerMode && data.status.asOfDate < report.through) ||
                        olderThanDay(data.status.capturedAt, checkedAt)) &&
                      " · Stale"}
                  </>
                ) : (
                  "Last " + period + " days"
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div className="homeGrid">
        {hasActivity && report.trends.length ? (
          <Comparison report={report} />
        ) : (
          <section className="homeBox">
            <h2>Sales &amp; purchases</h2>
            <EmptyState icon="period" title={hasActivity ? "Trend unavailable" : "No invoices this period"}>
              {hasActivity
                ? "Daily totals are unavailable for this period."
                : period < 90
                  ? "Choose a longer period to look for earlier sales and purchases."
                  : "New sales and purchases will appear after they sync from Tally."}
            </EmptyState>
          </section>
        )}
        <LargestBalances report={report} period={period} />
      </div>
    </>
  );
}
