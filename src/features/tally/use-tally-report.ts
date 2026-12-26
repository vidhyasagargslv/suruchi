import { useQuery } from "@tanstack/react-query";
import type { ReportData, ReportKind } from "./contracts";
import { reportKey } from "./report-cache";
import { readReport } from "./read-report";
import { useWorkspaceScope } from "./query-provider";

export function useTallyReport<K extends ReportKind>(report: K, parameters: object, enabled = true) {
  const scope = useWorkspaceScope();
  return useQuery<ReportData[K]>({
    queryKey: reportKey(scope, report, parameters),
    enabled: enabled && scope !== null,
    // Individual invoice details refresh on focus/reconnect, not on a timer.
    ...(report === "invoice" ? { refetchInterval: false } : {}),
    // A bucket/group change leaves the trend and totals intact. Never
    // present values for a previous period under a new date selection.
    placeholderData: (previous, query) => {
      if (report !== "sales" && report !== "purchases") return undefined;
      if (query?.queryKey[1] !== scope || query.queryKey[2] !== report) return undefined;
      const prior = query.queryKey[3];
      return prior && typeof prior === "object" && "period" in prior &&
        "period" in parameters && prior.period === parameters.period ? previous : undefined;
    },
    queryFn: ({ signal }) => readReport(report, parameters, signal),
  });
}
