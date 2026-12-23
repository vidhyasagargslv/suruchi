import type { ReportData, ReportKind } from "./contracts.ts";
export class ReportRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ReportRequestError";
  }
}

export async function readReport<K extends ReportKind>(
  report: K,
  parameters: object,
  signal: AbortSignal,
): Promise<ReportData[K]> {
  // Allow same-turn unmounts (including Strict Mode's effect replay) to
  // cancel before dispatch. In-flight reads still use the query signal.
  await Promise.resolve();
  signal.throwIfAborted();
  const res = await fetch(`/api/dashboard/${report}`, {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parameters),
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : "Could not load this report.";
    throw new ReportRequestError(res.status, message);
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new ReportRequestError(502, "Invalid report response.");
  return body as ReportData[K];
}
