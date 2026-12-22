"use client";

import { useRef, type FormEvent } from "react";
import { MetricCard, MetricGrid } from "@/components/analytics";
import { Reveal } from "@/components/motion/reveal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { ages, type Age, type BalanceSort, type OutstandingFilter, type OutstandingReport } from "../contracts";
import { businessDate, csvText, outstandingAmount, reportTimestamp } from "./format";
import { ReportPagination } from "./pagination";
import { PartyDrilldown } from "./party-drilldown";
import styles from "./outstanding.module.css";

const ageLabels: Record<Age, string> = {
  all: "All due statuses",
  overdue: "All overdue",
  week: "Due within 7 days",
  later: "Due after 7 days",
  current: "Not overdue",
  "1-30": "1–30 days overdue",
  "31-60": "31–60 days overdue",
  "61-90": "61–90 days overdue",
  "91+": "91+ days overdue",
  unknown: "Due date unknown",
};

const count = new Intl.NumberFormat("en-IN");
const firstPage = { page: 1, party: null, billPage: 1 } as const;

function downloadPage(report: OutstandingReport, page: number) {
  const heading = ["Party", "Open bills", "Pending amount", "Overdue amount", "Currency", "As of"];
  const data = csvText([
    heading.map((text) => ({ text })),
    ...report.parties.map((party) => [
      { text: party.name }, { decimal: String(party.billCount) }, { decimal: party.pending },
      { decimal: party.overdue }, { text: report.currency }, { text: report.status.asOfDate ?? "" },
    ]),
  ]);
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = `suruchi-${report.side === "payable" ? "payables" : "receivables"}-page-${page}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function OutstandingReportView({
  report, filters, onFiltersChange,
}: {
  report: OutstandingReport;
  filters: OutstandingFilter;
  onFiltersChange: (changes: Partial<OutstandingFilter>) => void;
}) {
  const payable = report.side === "payable";
  const partyLabel = payable ? "Supplier" : "Customer";
  const title = payable ? "Payables" : "Receivables";
  const { status, totals } = report;
  const partyTriggers = useRef(new Map<string, HTMLButtonElement>());
  const money = (value: string) => outstandingAmount(value, report.currency);
  const filtersActive = filters.search.length > 0 || filters.age !== "all";

  function changeAge(age: Age) { onFiltersChange({ ...firstPage, age }); }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = new FormData(event.currentTarget).get("search");
    if (typeof term === "string") onFiltersChange({ ...firstPage, search: term.trim() });
  }
  function sortBy(sort: BalanceSort) {
    onFiltersChange({ sort, order: filters.sort === sort ? filters.order === "desc" ? "asc" : "desc" : sort === "party" ? "asc" : "desc", page: 1 });
  }
  function columnSort(column: BalanceSort): "ascending" | "descending" | undefined {
    if (filters.sort === column) return filters.order === "asc" ? "ascending" : "descending";
  }
  function sortArrow(column: BalanceSort) {
    return <span aria-hidden="true"> {filters.sort === column ? filters.order === "asc" ? "↑" : "↓" : "↕"}</span>;
  }
  function closeParty() {
    const key = report.selected?.party.key;
    if (key) partyTriggers.current.get(key)?.focus();
    onFiltersChange({ party: null, billPage: 1 });
  }
  const unavailable = !status.hasSnapshot || totals.billCount === 0;
  const lastShown = Math.min(report.totalParties, (filters.page - 1) * report.pageSize + report.parties.length);
  const firstShown = report.parties.length ? (filters.page - 1) * report.pageSize + 1 : 0;

  return (
    <div className={styles.report}>
      <header className={styles.heading}>
        <div>
          <p>Open {payable ? "supplier" : "customer"} balances from the active Tally snapshot.</p>
        </div>
        {!unavailable && (
          <Button disabled={!report.parties.length} onClick={() => downloadPage(report, filters.page)}>
            Export current page (CSV)
          </Button>
        )}
      </header>

      {status.hasSnapshot && (
        <dl className={styles.freshness}>
          <div><dt>Accounting as of</dt><dd>{businessDate(status.asOfDate)}</dd></div>
          <div><dt>Captured by Tally</dt><dd>{reportTimestamp(status.capturedAt)}</dd></div>
          <div><dt>Snapshot activated</dt><dd>{reportTimestamp(status.activatedAt)}</dd></div>
        </dl>
      )}
      {unavailable ? (
        <div className={styles.notice} role="status">
          <strong>{status.hasSnapshot ? "Zero balance not confirmed" : `No confirmed ${title.toLowerCase()} snapshot`}</strong>
          <p>{status.hasSnapshot
            ? "No bills were returned. The current feed does not verify empty snapshots, so this is not a confirmed zero."
            : "Tally has not provided an active snapshot for this report. No amount can be confirmed yet."}</p>
        </div>
      ) : (
        <>
          <MetricGrid>
            <MetricCard emphasis label={payable ? "Total pending to pay" : "Total pending to receive"}
              value={money(totals.amount)}
              detail={`${count.format(totals.billCount)} open bills across ${count.format(totals.partyCount)} ${payable ? "suppliers" : "customers"}`} />
            <MetricCard label="Overdue" value={money(totals.overdue)} tone="negative" />
            <MetricCard label="Due within 7 days" value={money(totals.dueSoon)} />
            <MetricCard label="Due after 7 days" value={money(totals.dueLater)} />
            <MetricCard label="Due date unknown" value={money(totals.unknownDue)} tone="warning" />
          </MetricGrid>
          <Reveal as="section" className={styles.aging} aria-labelledby="outstanding-aging">
            <h2 id="outstanding-aging">Balance aging</h2>
            <p className={styles.supporting}>Applied against the accounting date, not today. Select a group to filter balances.</p>
            <ul className={styles.agingGrid} role="list">
              {report.buckets.map((bucket) => (
                <li key={bucket.key}>
                  <Button variant="secondary" aria-pressed={filters.age === bucket.key} onClick={() => changeAge(filters.age === bucket.key ? "all" : bucket.key)}>
                    <span>{ageLabels[bucket.key]}<small>{money(bucket.amount)}</small></span>
                  </Button>
                </li>
              ))}
            </ul>
          </Reveal>
          <div className={styles.content} data-drilldown={Boolean(report.selected)}>
            <Reveal as="section" className={styles.balances} aria-labelledby="outstanding-balances">
              <div className={styles.toolbar}>
                <h2 id="outstanding-balances">{partyLabel} balances</h2>
                {filtersActive && <Button size="small" variant="ghost" onClick={() => onFiltersChange({ ...firstPage, search: "", age: "all" })}>Clear filters</Button>}
              </div>
              <form className={styles.filters} onSubmit={search} role="search">
                <label>
                  <span>Search party</span>
                  <input key={filters.search} name="search" type="search" maxLength={100} defaultValue={filters.search} className={styles.field}
                    placeholder={`Search ${partyLabel.toLowerCase()} name`} />
                </label>
                <Button type="submit">Search</Button>
                <label>
                  <span>Due status</span>
                  <select className={styles.field} value={filters.age} onChange={(event) => {
                    const age = ages.find((item) => item === event.currentTarget.value);
                    if (age) changeAge(age);
                  }}>
                    {ages.map((age) => <option key={age} value={age}>{ageLabels[age]}</option>)}
                  </select>
                </label>
              </form>
              {report.parties.length ? (
                <div className={styles.tableScroll} role="region" aria-label={`${partyLabel} balances, scroll to see all columns`} tabIndex={0}>
                  <table className={styles.table} aria-label={`${partyLabel} balances`}>
                    <thead>
                      <tr>
                        <th scope="col" aria-sort={columnSort("party")}>
                          <button type="button" className={styles.sort} onClick={() => sortBy("party")}>{partyLabel}{sortArrow("party")}</button>
                        </th>
                        <th scope="col" className={styles.count}>Open bills</th>
                        <th scope="col" className={styles.amount} aria-sort={columnSort("outstanding")}>
                          <button type="button" className={styles.sort} onClick={() => sortBy("outstanding")}>Pending{sortArrow("outstanding")}</button>
                        </th>
                        <th scope="col" className={styles.amount} aria-sort={columnSort("overdue")}>
                          <button type="button" className={styles.sort} onClick={() => sortBy("overdue")}>Overdue{sortArrow("overdue")}</button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.parties.map((party) => {
                        const selected = report.selected?.party.key === party.key;
                        return (
                          <tr key={party.key} data-selected={selected}>
                            <th scope="row">
                              <div className={styles.partyName}>
                                <Avatar name={party.name} />
                                <button className={styles.openParty} type="button" aria-expanded={selected}
                                  ref={(element) => {
                                    if (element) partyTriggers.current.set(party.key, element);
                                    else partyTriggers.current.delete(party.key);
                                  }}
                                  aria-controls={selected ? "outstanding-party-details" : undefined}
                                  aria-label={`${selected ? "Close" : "Open"} bills for ${party.name}`}
                                  onClick={() => onFiltersChange({ party: selected ? null : party.key, billPage: 1 })}>
                                  {party.name}
                                </button>
                              </div>
                            </th>
                            <td className={styles.count}>{count.format(party.billCount)}</td>
                            <td className={styles.amount}><strong>{money(party.pending)}</strong></td>
                            <td className={styles.amount}><StatusBadge tone={/^0+(?:\.0+)?$/u.test(party.overdue) ? "neutral" : "negative"}>{money(party.overdue)}</StatusBadge></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title={report.totalParties > 0 ? "No balances on this page" : filtersActive ? "No matching balances" : "No confirmed balances in this snapshot"}
                  description={filtersActive && report.totalParties === 0 ? "Try another party name or due status." : undefined} />
              )}
              <p className={styles.caption} aria-live="polite">
                {firstShown ? `${count.format(firstShown)}–${count.format(lastShown)} of ` : ""}
                {count.format(report.totalParties)} matching {payable ? "suppliers" : "customers"} · {count.format(report.filtered.billCount)} open bills · {money(report.filtered.amount)} pending across all matching pages
              </p>
              <ReportPagination label="Balance pages" page={filters.page} pageSize={report.pageSize} total={report.totalParties}
                onChange={(page) => onFiltersChange({ page })} />
            </Reveal>
            {report.selected && (
              <PartyDrilldown selection={report.selected} side={report.side} currency={report.currency} asOfDate={status.asOfDate}
                billPage={filters.billPage} onBillPageChange={(billPage) => onFiltersChange({ billPage })}
                onClose={closeParty} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
