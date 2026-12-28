import "server-only";
import {ledgerMode, reportSlug} from "@/features/tally/ledger-mode";
import type { createAuthClient } from "./server";
import { reportRpcStatus } from "./reporting-rpc-status";

export type ReportingClient = Awaited<ReturnType<typeof createAuthClient>>;
type RpcResult = { status: 200; data: unknown } | { status: 400 | 401 | 403 | 503 };

export async function fetchReportingRpc(
  client: ReportingClient, name: string, filters: object = {}, signal?: AbortSignal,
): Promise<RpcResult> {
  const timeout = AbortSignal.timeout(12_000);
  const ledger = ledgerMode && ["receivables","payables","overview"].includes(name);
  const { data, error, status } = await client.rpc(ledger ? "suruchi_ledger_report" : "suruchi_report", { report_name: reportSlug(name), input_filters: filters })
    .abortSignal(signal ? AbortSignal.any([signal, timeout]) : timeout);
  if (error) return { status: reportRpcStatus(error.code, status) };
  return { status: 200, data };
}
