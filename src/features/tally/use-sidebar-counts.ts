import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { OverviewReport } from "./contracts";
import { sidebarKey } from "./report-cache";
import { readSidebarCounts, sidebarCounts } from "./sidebar-counts";
import { useWorkspaceScope } from "./query-provider";

// Publish just the counts after hydration. Mounting an overview observer in
// the layout would race the streamed page's hydration and duplicate its RPC.
export function usePublishSidebarCounts(report: OverviewReport, checkedAt: number) {
  const client = useQueryClient();
  const scope = useWorkspaceScope();
  useEffect(() => {
    const key = sidebarKey(scope);
    const counts = sidebarCounts({
      receivables: report.receivables.totals.partyCount,
      payables: report.payables.totals.partyCount,
    });
    if (counts && checkedAt > (client.getQueryState(key)?.dataUpdatedAt ?? 0)) {
      client.setQueryData(key, counts, { updatedAt: checkedAt });
    }
  }, [client, scope, report, checkedAt]);
}

export function useSidebarCounts(onOverview: boolean) {
  const scope = useWorkspaceScope();
  const query = useQuery({
    queryKey: sidebarKey(scope),
    enabled: !onOverview && !!scope,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => readSidebarCounts(signal),
  });
  return query.isError ? undefined : query.data;
}
