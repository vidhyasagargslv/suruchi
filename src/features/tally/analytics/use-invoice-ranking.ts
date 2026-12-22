import { useQuery } from "@tanstack/react-query";
import { collect } from "../batch";
import { invoiceRows } from "../collections";
import { readReport } from "../query-provider";
import type { RankingRow } from "../contracts";
import { quantities } from "./ranking";
import type { InvoiceViewProps } from "./invoice-view-props";

export function useInvoiceRanking(
  { report, filters, pending }: InvoiceViewProps,
  dialog: RankingRow | "all" | null,
  units: boolean,
) {
  const buying = report.entity === "purchase_invoice";
  const items = filters.rankBy === "item";
  const kind = buying ? "purchases" : "sales";
  const needsLines = items && (units || (!!dialog && dialog !== "all"));
  const key = [
    kind,
    filters.period,
    filters.bucket,
    report.through,
    report.totalInvoices,
    report.summary.latestReceivedAt,
  ];

  const all = useQuery({
    queryKey: ["invoice-list", ...key],
    enabled: !pending && (needsLines || (!!dialog && dialog !== "all")),
    refetchInterval: false,
    retry: false,
    queryFn: ({ signal }) => invoiceRows(kind, filters, report, signal),
  });
  const details = useQuery({
    queryKey: ["invoice-lines", ...key],
    enabled: !pending && needsLines && all.isSuccess,
    refetchInterval: false,
    retry: false,
    queryFn: ({ signal }) =>
      collect(all.data ?? [], signal, (row) =>
        readReport("invoice", { entity: report.entity, id: row.id }, signal),
      ),
  });
  const qty = units ? quantities(details.data?.flatMap((d) => d.lines) ?? []) : undefined;
  function volume(row: RankingRow) {
    const value = qty?.get(row.name);
    return value?.comparable ? value.quantity : 0;
  }
  const ranks = units ? [...report.ranking].sort((a, b) => volume(b) - volume(a)) : report.ranking;
  const failed = all.isError || (needsLines && details.isError);
  const waiting = all.isPending || (needsLines && details.isPending);
  const matches =
    !dialog || dialog === "all"
      ? (all.data ?? [])
      : items
        ? (details.data
            ?.filter((d) =>
              d.lines.some((line) => line.item === dialog.name && line.direction === (buying ? "in" : "out")),
            )
            .map((d) => d.invoice) ?? [])
        : (all.data?.filter((x) => x.party === dialog.name) ?? []);
  const retry = () => (all.isError ? all.refetch() : details.refetch());
  return { qty, volume, ranks, failed, waiting, matches, retry };
}
