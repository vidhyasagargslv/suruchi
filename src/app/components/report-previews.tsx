"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { LocalRows, MoreRows } from "@/components/ui/infinite-list";
import { Modal } from "@/components/ui/modal";
import { Search } from "@/components/ui/search";
import { Stat } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";
import { Comparison } from "@/features/tally/analytics/comparison";
import { InvoiceDisclosure, InvoiceLines } from "@/features/tally/analytics/invoice-disclosure";
import { InvoiceTrend } from "@/features/tally/analytics/invoice-trend";
import { PurchaseMix } from "@/features/tally/analytics/purchase-mix";
import { ExportButton } from "@/features/tally/components/export-button";
import { ReportHero } from "@/features/tally/components/report-hero";
import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import type { Age, InvoiceRow, RankingRow } from "@/features/tally/contracts";
import { money } from "@/features/tally/format";
import { AgingBreakdown } from "@/features/tally/outstanding/aging-breakdown";
import { csvText } from "@/features/tally/outstanding/format";
import styles from "./gallery.module.css";

const currency = "INR";
const trends = [18, 26, 15, 31, 22, 34, 28].map((sales, i) => {
  const start = "2026-12-" + (14 + i);
  return {
    start,
    end: start,
    label: 14 + i + " Dec",
    sales: String(sales * 1000),
    purchases: String((sales - 8 + i) * 1000),
  };
});
const dates = { from: trends[0].start, through: trends[trends.length - 1].end };
const total = (key: "sales" | "purchases") => String(trends.reduce((sum, row) => sum + Number(row[key]), 0));
const ranking = [
  { key: "ghee", quantity: null, unit: null, name: "Cow ghee", amount: "42000", count: 12 },
  { key: "butter", quantity: null, unit: null, name: "Butter", amount: "28000", count: 8 },
  { key: "cream", quantity: null, unit: null, name: "Cream", amount: "14000", count: 4 },
];
const invoice: InvoiceRow = {
  id: "sample",
  number: "INV-1024",
  date: dates.through,
  reference: null,
  party: "Lotus Stores",
  type: "Sales",
  gross: "2400",
};

export function Charts() {
  const [bucket, setBucket] = useState<string | null>(null);
  const [selected, setSelected] = useState<RankingRow | null>(null);
  return (
    <>
      <div className={styles.charts}>
        <Comparison
          report={{
            ...dates,
            trends,
            currency,
            sales: { gross: total("sales") },
            purchases: { gross: total("purchases") },
          }}
        />
        <div className={styles.trend}>
          <InvoiceTrend
            report={{
              ...dates,
              currency,
              entity: "sales_invoice",
              bucket,
              trend: trends.map((p) => ({ ...p, amount: p.sales })),
            }}
            onFiltersChange={(next) => setBucket(next.bucket)}
          />
        </div>
      </div>
      <div id="purchasePair" className={styles.purchase}>
        <article>
          <div className="top">
            <h2>Purchase mix</h2>
          </div>
          <PurchaseMix
            report={{ currency, ranking, rankTotal: "84000" }}
            items
            choose={(row, trigger) => {
              trigger.focus({ preventScroll: true });
              setSelected(row);
            }}
          />
        </article>
      </div>
      {selected && (
        <Modal title={selected.name} onClose={() => setSelected(null)}>
          {selected.count} invoices · <span className="money">{money(selected.amount, currency)}</span>
        </Modal>
      )}
    </>
  );
}

export function InvoicePreview() {
  const [open, setOpen] = useState(false);
  return (
    <div className="box">
      <InvoiceDisclosure invoice={invoice} currency={currency} index={0} open={open} onOpenChange={setOpen}>
        <InvoiceLines
          currency={currency}
          lines={[
            { number: 1, item: "Cow ghee", quantity: "4", unit: "jars", amount: "2400", direction: "out" },
          ]}
        />
      </InvoiceDisclosure>
    </div>
  );
}

export function ListPreview() {
  const [search, setSearch] = useState("");
  const [retry, setRetry] = useState(true);
  const rows = ranking
    .slice(0, retry ? 2 : 3)
    .filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <div className={styles.row}>
        <Search
          label="Filter sample products"
          placeholder="Search products"
          value={search}
          onChange={setSearch}
        />
        <ExportButton
          run={
            rows.length
              ? async () => ({
                  filename: "sample-products.csv",
                  blob: new Blob(
                    [
                      csvText([
                        [{ text: "Product" }, { text: "Amount" }],
                        ...rows.map((row) => [{ text: row.name }, { decimal: row.amount }]),
                      ]),
                    ],
                    { type: "text/csv" },
                  ),
                })
              : undefined
          }
        />
      </div>
      <LocalRows
        rows={rows}
        render={(row) => (
          <div className={styles.listRow} key={row.key}>
            {row.name}
            <b className="money">{money(row.amount, currency)}</b>
          </div>
        )}
      />
      {!rows.length && <EmptyState>No matching products</EmptyState>}
      <MoreRows
        query={{
          hasNextPage: retry,
          isFetching: false,
          isFetchingNextPage: false,
          isFetchNextPageError: retry,
          fetchNextPage: () => setRetry(false),
        }}
      />
      {!retry && (
        <Button variant="plain" onClick={() => setRetry(true)}>
          Simulate load error
        </Button>
      )}
    </>
  );
}

export function LoadingPreview() {
  const [kind, setKind] = useState<"overview" | "sales" | "purchases" | "receivables" | "payables">("overview");
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.row}>
      <Tabs
        label="Loading layout"
        options={["overview", "sales", "purchases", "receivables", "payables"] as const}
        value={kind}
        format={(v) => v[0].toUpperCase() + v.slice(1)}
        onChange={setKind}
      />
      <Button onClick={() => setOpen(true)}>Preview loading</Button>
      {open && (
        <Modal title="Report skeleton" onClose={() => setOpen(false)}>
          <ReportSkeleton kind={kind} />
        </Modal>
      )}
    </div>
  );
}

export function BalancePreview() {
  const [age, setAge] = useState<Age>("all");
  return (
    <>
      <ReportHero
        summary={
          <>
            <div className="mut">Total to collect</div>
            <div className="big money">₹16,000</div>
            <div className="mut">8 customers · 24 open bills</div>
          </>
        }
      >
        <Stat format="money" label="Overdue" value="₹3,200" note="Past due" tone="red" />
        <Stat format="money" label="Due within 7d" value="₹4,400" note="Including today" />
        <Stat format="money" label="Due later" value="₹8,400" note="After 7 days" tone="green" />
      </ReportHero>
      <AgingBreakdown
        age={age}
        onChange={setAge}
        report={{
          currency,
          totals: { amount: "16000" },
          buckets: [
            { key: "current", amount: "12800" },
            { key: "1-30", amount: "2100" },
            { key: "31-60", amount: "800" },
            { key: "61-90", amount: "300" },
          ],
        }}
      />
    </>
  );
}
