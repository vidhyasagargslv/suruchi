import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { AsOfBadge } from "@/features/tally/components/as-of-badge";
import { money } from "@/features/tally/format";
import { OverdueStatus } from "../components/overdue-status";
import type { OverviewReport, Period } from "../contracts";
import { reports, detailReports } from "../reports";
import { Comparison } from "./comparison";
import { trackCardHover } from "./card-hover";
import { olderThanDay, comparison } from "./report-format";

export function OverviewReportView({
  report,
  period,
  checkedAt,
}: {
  report: OverviewReport;
  period: Period;
  checkedAt: number;
}) {
  const router = useRouter();
  const [side, setSide] = useState<"Customers" | "Suppliers">("Customers");
  const kind = side === "Customers" ? "receivables" : "payables";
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
              onClick={() => router.push("/dashboard/" + key + "?period=" + period)}
            >
              <span className="line">
                <span className="flex">
                  <Icon name={reports[key].icon} />
                  {reports[key].title}
                </span>
                <Icon name="next" />
              </span>
              <strong>
                {balance ? (data.status.hasSnapshot ? amount(data.totals.amount) : "—") : amount(data.gross)}
              </strong>
              <small
                title={
                  balance ? undefined : "Comparison of imported vouchers only. Import coverage is unverified."
                }
                className={
                  balance
                    ? "red"
                    : key === "sales" && Number(data.gross) > Number(data.priorGross)
                      ? "green"
                      : "mut"
                }
              >
                {balance
                  ? data.status.hasSnapshot
                    ? amount(data.totals.overdue) + " overdue"
                    : "No snapshot"
                  : comparison(data, period)}
              </small>
              <span className="when">
                {balance ? (
                  <>
                    <AsOfBadge date={data.status.asOfDate} compact />
                    {data.status.asOfDate && olderThanDay(data.status.capturedAt, checkedAt) && " · Stale"}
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
        <Comparison key={report.from} report={report} />
        <section className="homeBox">
          <div className="line">
            <h2>Largest balances</h2>
            <Button
              variant="view-all"
              onClick={() => router.push("/dashboard/" + kind + "?period=" + period)}
            >
              View all <Icon name="next" />
            </Button>
          </div>
          <Tabs
            label="Largest balances"
            value={side}
            options={["Customers", "Suppliers"] as const}
            onChange={setSide}
          />
          {report[kind].largest.map((party, i) => (
            <button
              key={party.key}
              className="line topParty"
              onClick={() =>
                router.push(
                  "/dashboard/" +
                    kind +
                    "?period=" +
                    period +
                    "&party=" +
                    encodeURIComponent(party.key) +
                    "#balances",
                )
              }
            >
              <span className="who">
                <Avatar name={party.name} index={i} />
                <span className="name">
                  {party.name}
                  <OverdueStatus value={party.overdue} currency={report.currency} />
                </span>
              </span>
              <b>{amount(party.pending)}</b>
              <Icon name="next" />
            </button>
          ))}
          {!report[kind].largest.length && (
            <EmptyState>
              {report[kind].status.hasSnapshot ? "No open balances" : "No snapshot available"}
            </EmptyState>
          )}
        </section>
      </div>
    </>
  );
}
