import { useQuery } from "@tanstack/react-query";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { money } from "../format";
import { businessDate } from "./format";

export function useBillDraft(report: OutstandingReport, filters: OutstandingFilter, party: string) {
  const pay = report.side === "payable";
  return useQuery({
    queryKey: ["draft", report.side, party, filters, report.status],
    refetchInterval: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { billGroups } = await import("../collection-rows");
      signal.throwIfAborted();
      const p = report.selected?.party;
      if (!p || p.key !== party) throw new Error("Refresh balances before drafting.");
      if(report.ledger) return (pay ? "Payment summary for " : "Hello ") + p.name +
        ",\nOur ledger shows a balance of " + money(p.pending, report.currency) + " as of " + businessDate(report.status.asOfDate) +
        (pay ? "." : ". Please confirm the expected payment date or share details if already paid. Thank you.");
      const [bills] = await billGroups(pay ? "payables" : "receivables", filters, report, [p], signal, () => [report]);
      return (
        (pay
          ? "Suruchi payments to " + p.name
          : "Hello " + p.name + ",\nOur records at Suruchi show the following open invoices") +
        " as of " +
        businessDate(report.status.asOfDate) +
        ":\n\n" +
        bills
          .map(
            (b) =>
              b.reference + " · " + money(b.pending, report.currency) + " · due " + businessDate(b.dueDate),
          )
          .join("\n") +
        "\n\nTotal listed: " +
        money(p.pending, report.currency) +
        (pay
          ? ""
          : "\nPlease confirm the expected payment date or share payment details if already settled. Thank you.")
      );
    },
  });
}
