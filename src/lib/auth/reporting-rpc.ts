import "server-only";
import type { createAuthClient } from "./server";
import { reportRpcStatus } from "./reporting-rpc-status";

export type ReportingClient = Awaited<ReturnType<typeof createAuthClient>>;
type RpcResult = { status: 200; data: unknown } | { status: 400 | 401 | 403 | 503 };

export async function fetchReportingRpc(
  client: ReportingClient, name: string, filters: object = {},
): Promise<RpcResult> {
  const { data, error, status } = await client.rpc("suruchi_report", { report_name: name, input_filters: filters })
    .abortSignal(AbortSignal.timeout(12_000));
  if (error) return { status: reportRpcStatus(error.code, status) };
  return { status: 200, data };
}

export async function hasReportingAccess(client: ReportingClient): Promise<boolean> {
  const result = await fetchReportingRpc(client, "access");
  if (result.status === 401 || result.status === 403) return false;
  if (result.status === 200 && result.data === true) return true;
  throw new Error("Reporting access is unavailable.");
}
