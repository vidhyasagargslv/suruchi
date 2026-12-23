import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AsOfBadge } from "../components/as-of-badge";
import { ExportButton } from "../components/export-button";
import type { OutstandingFilter } from "../contracts";
import { useBalances } from "../query-provider";
import { balanceFilters } from "../report-cache";
import { ReportFrame, updateUrl } from "../report-frame";
import { uniqueRows } from "../scroll-pages";
import { OutstandingReportView } from "./outstanding-view";

export default function OutstandingReport({ kind }: { kind: "receivables" | "payables" }) {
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
                    return exportOutstanding(kind, filters, data, signal);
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
