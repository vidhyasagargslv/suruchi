import { reportSlug } from "../ledger-mode.ts";
import { CloudOff, LockKeyhole, RefreshCw, TriangleAlert } from "lucide-react";
import { blocksCachedData, type ReportIssue } from "../report-issue";
import { reports, type Screen } from "../reports";

export function ReportError({
  issue, kind, retry, busy = false, cached = false, detail,
}: {
  issue: ReportIssue;
  kind?: Screen;
  retry?: () => void;
  busy?: boolean;
  cached?: boolean;
  detail?: string;
}) {
  const stale = cached && !blocksCachedData(issue);
  const Icon = issue === "offline" ? CloudOff : blocksCachedData(issue) ? LockKeyhole : TriangleAlert;
  const subject = detail ?? (kind ? reports[kind].title : "this report");
  const [title, message] = {
    session: ["Your session has expired", "Sign in again to continue viewing reports."],
    denied: ["Report access unavailable", "Contact your workspace administrator to check your access."],
    filters: ["These filters are unavailable", "Open the report with its default filters."],
    offline: ["You’re offline", "Loading will resume when you reconnect."],
    failed: [
      stale ? `Couldn’t refresh ${subject}` : `Couldn’t load ${subject}`,
      "Check your connection and try again.",
    ],
  }[issue];
  const path = kind && kind !== "overview" ? "/dashboard/" + reportSlug(kind) : "/dashboard";
  return (
    <div className={`report-error${stale || detail ? " inline-error" : ""}`} role="alert">
      <span className="error-icon"><Icon aria-hidden /></span>
      <div>
        <strong>{title}</strong>
        <p>{stale ? "Showing the last available data. " : ""}{message}</p>
      </div>
      {issue === "session" ? (
        <a href="/sign-in">Sign in again</a>
      ) : issue === "filters" ? (
        <a href={path}>Reset filters</a>
      ) : issue === "failed" && (
        retry ? (
          <button type="button" onClick={retry} disabled={busy}>
            <RefreshCw aria-hidden /> {busy ? "Retrying…" : "Try again"}
          </button>
        ) : <a href={path}>Reload report</a>
      )}
    </div>
  );
}
