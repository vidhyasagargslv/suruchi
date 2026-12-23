import "server-only";
import { HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { fetchReportingRpc } from "@/lib/auth/reporting-rpc";
import { DashboardReport } from "./dashboard-report";
import { initialQuery, initialState, type ReportParams } from "./initial-query";
import { ReportError } from "./components/report-error";
import { reports, type Screen } from "./reports";

function InitialFailure({ kind, issue }: { kind: Screen; issue: "denied" | "failed" }) {
  return (
    <>
      <div className="line title"><h1>{reports[kind].title}</h1></div>
      <ReportError kind={kind} issue={issue} />
    </>
  );
}

export async function InitialReport({
  kind,
  searchParams,
}: {
  kind: Screen;
  searchParams: Promise<ReportParams>;
}) {
  const [session, raw] = await Promise.all([getReportingSession(), searchParams]);
  if (session.status === "unauthorized") redirect("/sign-in");
  if (session.status !== "ok") return <InitialFailure kind={kind} issue="failed" />;

  const query = initialQuery(session.userId, kind, raw);
  const result = await fetchReportingRpc(session.client, kind, query.filters).catch(
    () => ({ status: 503 } as const),
  );
  if (result.status === 401) redirect("/sign-in");
  if (result.status === 403) return <InitialFailure kind={kind} issue="denied" />;
  // Leave failures out of the cache so the authenticated browser query can recover.
  const state = result.status === 200 ? initialState(query, result.data) : null;
  return (
    <HydrationBoundary state={state}>
      <DashboardReport kind={kind} />
    </HydrationBoundary>
  );
}
