import { reportSlug, ledgerMode } from "../ledger-mode.ts";
import { Amount } from "@/components/ui/amount";
import { navigateReport } from "../report-navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import type { OverviewReport, Period } from "../contracts";
import { money } from "../format";
import { OverdueStatus } from "../components/overdue-status";

export default function LargestBalances({ report, period }: { report: OverviewReport; period: Period }) {
  const [side, setSide] = useState<"Customers" | "Suppliers">("Customers");
  const kind = side === "Customers" ? "receivables" : "payables";
  const { largest, status } = report[kind];
  return (
    <section className="homeBox">
      <div className="line">
        <h2>Largest balances</h2>
        {largest.length > 0 && (
          <Button variant="view-all" onClick={() => navigateReport("/dashboard/" + reportSlug(kind) + "?period=" + period)}>
            View all <Icon name="next" />
          </Button>
        )}
      </div>
      <Tabs
        label="Largest balances"
        value={side}
        options={["Customers", "Suppliers"] as const}
        onChange={setSide}
      />
      {largest.map((party, i) => (
        <button
          key={party.key}
          className="line topParty"
          onClick={() =>
            navigateReport(
              "/dashboard/" +
                reportSlug(kind) +
                "?period=" +
                period +
                "&party=" +
                encodeURIComponent(party.key) +
                "#balances",
            )
          }
        >
          <span className="who">
            <Avatar name={party.name} index={i} />
            <span className="name">
              {party.name}
              <OverdueStatus value={party.overdue} currency={report.currency} />
            </span>
          </span>
          <Amount as="b">{money(party.pending, report.currency)}</Amount>
          <Icon name="next" />
        </button>
      ))}
      {!largest.length && (
        <EmptyState title={status.hasSnapshot ? "No open balances" : "Awaiting Tally sync"}>
          {status.hasSnapshot
            ? `No balances due for ${side.toLowerCase()} in the latest snapshot.`
            : `Balances will appear when Tally sends the first ${ledgerMode ? "ledger" : kind} report.`}
        </EmptyState>
      )}
    </section>
  );
}
