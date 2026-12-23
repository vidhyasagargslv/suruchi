import type { ReactNode } from "react";
import { ReportError } from "./components/report-error";
import { blocksCachedData, reportIssue } from "./report-issue";
import { ReportSkeleton } from "./components/report-skeleton";
import { useReportMotion } from "./motion";
import { reports, type Screen } from "./reports";

export function updateUrl(values: object) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
export function ReportFrame({
  kind,
  children,
  controls,
  query,
  period,
}: {
  kind: Screen;
  children: ReactNode;
  controls: ReactNode;
  query: {
    isFetching: boolean;
    isPaused: boolean;
    isPlaceholderData: boolean;
    isFetchNextPageError?: boolean;
    error: Error | null;
    refetch: () => unknown;
  };
  period?: number;
}) {
  const issue = reportIssue(query.error, query.isPaused);
  const blocked = blocksCachedData(issue);
  const ready = !!children && !blocked && !(issue && query.isPlaceholderData);
  const ref = useReportMotion(kind, ready, period);
  return (
    <div ref={ref} data-report-screen={kind} aria-busy={query.isFetching}>
      <div className="line title">
        <h1>{reports[kind].title}</h1>
        {!blocked && (!issue || ready) && controls}
      </div>
      {issue && (blocked || !query.isFetchNextPageError) && (
        <ReportError
          kind={kind}
          issue={issue}
          cached={ready}
          busy={query.isFetching}
          retry={() => query.refetch()}
        />
      )}
      {!ready && !issue && <ReportSkeleton kind={kind} bodyOnly />}
      {ready && children}
    </div>
  );
}
