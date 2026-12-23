import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useWorkspaceScope } from "../query-provider";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AsOfBadge } from "../components/as-of-badge";
import { ExportButton } from "../components/export-button";
import type { OutstandingReport as Report, OutstandingFilter } from "../contracts";
import { useBalances } from "./use-balances";
import { balanceKey, balanceFilters } from "../report-cache";
import { ReportFrame, updateUrl } from "../report-frame";
import { uniqueRows } from "../scroll-pages";
import { OutstandingReportView } from "./outstanding-view";

export default function OutstandingReport({ kind }: { kind: "receivables" | "payables" }) {
  const client = useQueryClient();
  const scope = useWorkspaceScope();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const filters = balanceFilters(Object.fromEntries(params.entries()), search);
  const query = useBalances(kind, { ...filters, party: null });
  const data = query.data?.pages[0];
  function change(changes: Partial<OutstandingFilter>) {
    const { search: nextSearch, ...urlFilters } = changes;
    const resets =
      nextSearch !== undefined ||
      changes.age !== undefined ||
      changes.sort !== undefined ||
      changes.order !== undefined;
    if (nextSearch !== undefined) setSearch(nextSearch);
    updateUrl({
      page: null,
      billPage: null,
      ...(resets ? { party: null } : {}),
      ...urlFilters,
    });
  }
  return (
    <ReportFrame
      kind={kind}
      query={query}
      controls={
        <div className="tools">
          <AsOfBadge date={data?.status.asOfDate} />
          <ExportButton
            key={JSON.stringify(filters)}
            run={
              data && data.status.hasSnapshot && data.totalParties > 0 && !query.isPlaceholderData
                ? async (signal) => {
                    const { exportOutstanding } = await import("../collections");
                    signal.throwIfAborted();
                    return exportOutstanding(kind, filters, data, signal, query.data?.pages, (party) => {
                      const key = balanceKey(scope, kind, { ...filters, party }, data.status);
                      return client.getQueryData<InfiniteData<Report>>(key)?.pages ?? [];
                    });
                  }
                : undefined
            }
          />
        </div>
      }
    >
      {data && query.data ? (
        <OutstandingReportView
          continuation={query}
          report={{
            ...data,
            parties: uniqueRows(
              query.data.pages.flatMap((page) => page.parties),
              (p) => p.key,
            ),
          }}
          filters={filters}
          onFiltersChange={change}
          pending={query.isPlaceholderData}
          checkedAt={query.dataUpdatedAt}
        />
      ) : null}
    </ReportFrame>
  );
}
