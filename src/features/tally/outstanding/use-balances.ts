import { useInfiniteQuery } from "@tanstack/react-query";
import type { OutstandingFilter, SnapshotStatus } from "../contracts";
import { balanceKey } from "../report-cache";
import { nextBatch } from "../scroll-pages";
import { readReport } from "../read-report";
import { useWorkspaceScope } from "../query-provider";

export function useBalances(kind: "receivables" | "payables", filters: OutstandingFilter, snapshot?: SnapshotStatus, enabled = true) {
  const scope = useWorkspaceScope();
  const bills = filters.party !== null;
  return useInfiniteQuery({
    queryKey: balanceKey(scope, kind, filters, snapshot),
    ...(bills ? { refetchInterval: false, staleTime: Infinity } : {}),
    enabled: enabled && scope !== null,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      readReport(kind, { ...filters, [bills ? "billPage" : "page"]: pageParam }, signal),
    placeholderData: bills
      ? undefined
      : (previous, query) =>
          query?.queryKey[1] === scope && query.queryKey[2] === kind ? previous : undefined,
    getNextPageParam: (last, _pages, page) => {
      if (!bills) return nextBatch(page, last.pageSize, last.totalParties, last.parties.length);
      const selection = last.selected;
      return selection && selection.party.key === filters.party
        ? nextBatch(page, selection.billPageSize, selection.totalBills, selection.bills.length)
        : undefined;
    },
  });
}
