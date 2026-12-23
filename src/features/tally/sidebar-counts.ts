import { toRecord } from "./filters.ts";
import { ReportRequestError } from "./read-report.ts";

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function sidebarCounts(payload: unknown) {
  const { receivables, payables } = toRecord(payload);
  return isCount(receivables) && isCount(payables) ? { receivables, payables } : null;
}

export async function readSidebarCounts(signal: AbortSignal) {
  // Allow same-turn unmounts (including Strict Mode's effect replay) to
  // cancel before dispatch. In-flight reads still use the query signal.
  await Promise.resolve();
  signal.throwIfAborted();
  const res = await fetch("/api/dashboard/sidebar", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    signal,
  });
  if (!res.ok) throw new ReportRequestError(res.status, "Could not load sidebar counts.");
  const counts = sidebarCounts(await res.json());
  if (!counts) throw new ReportRequestError(502, "Invalid sidebar counts.");
  return counts;
}
