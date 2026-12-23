import { ReportRequestError } from "./read-report.ts";

export type ReportIssue = "session" | "denied" | "filters" | "offline" | "failed";

export function reportIssue(error: unknown, paused = false): ReportIssue | null {
  if (error instanceof ReportRequestError) {
    if (error.status === 401) return "session";
    if (error.status === 403) return "denied";
    if (error.status === 400) return "filters";
  }
  if (paused) return "offline";
  return error ? "failed" : null;
}

export function blocksCachedData(issue: ReportIssue | null) {
  return issue === "session" || issue === "denied" || issue === "filters";
}
