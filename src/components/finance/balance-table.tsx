"use client";

import { useId, useState } from "react";
import { Reveal } from "@/components/motion/reveal";
import { Avatar, type AvatarTone } from "../ui/avatar";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { StatusBadge } from "../ui/status-badge";
import { formatMoney, formatQuantity, internalHref } from "./format";
import styles from "./finance.module.css";

export interface BalanceRow {
  id: string;
  name: string;
  city?: string;
  bills: number;
  outstanding: number;
  overdue: number;
  href?: string;
  tone?: AvatarTone;
}

export type BalanceSort = {
  key: "outstanding" | "overdue";
  direction: "ascending" | "descending";
};

type BalanceFilter = "all" | "overdue" | "current";

export interface BalanceTableProps {
  rows: readonly BalanceRow[];
  partyLabel?: string;
  initialSort?: BalanceSort;
  emptyMessage?: string;
  selectedId?: string;
  onSelectParty?: (id: string) => void;
}

const terms = [
  { value: "all", label: "All dues" },
  { value: "overdue", label: "Overdue" },
  { value: "current", label: "Current" },
] as const;

export function BalanceTable({
  rows,
  partyLabel = "Customer",
  initialSort = { key: "outstanding", direction: "descending" },
  emptyMessage = "No matching bills.",
  selectedId,
  onSelectParty,
}: BalanceTableProps) {
  const title = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BalanceFilter>("all");
  const [sort, setSort] = useState(initialSort);
  const term = query.trim().toLocaleLowerCase("en-IN");
  const hasFilters = Boolean(term) || filter !== "all";
  const visible = rows.filter((row) => {
    const matchesQuery = !term || `${row.name} ${row.city ?? ""}`.toLocaleLowerCase("en-IN").includes(term);
    const matchesStatus = filter === "all" || (filter === "overdue" ? row.overdue > 0 : row.overdue <= 0);
    return matchesQuery && matchesStatus;
  }).sort((a, b) => (sort.direction === "ascending" ? 1 : -1) * (a[sort.key] - b[sort.key]));

  function toggleSort(key: BalanceSort["key"]) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === "descending" ? "ascending" : "descending",
    }));
  }

  const columns = [{ key: "outstanding", name: "Outstanding" }, { key: "overdue", name: "Overdue" }] as const;

  return (
    <Reveal as="section" className={styles.balanceTable} aria-labelledby={title}>
      <div className={styles.toolbar}>
        <h3 id={title}>{partyLabel} balances</h3>
        <div className={styles.filters}>
          <label className={styles.filterField}>
            <span>Search</span>
            <input type="search" placeholder={`Search ${partyLabel.toLowerCase()} or city`} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          </label>
          <label className={styles.filterField}>
            <span>Due status</span>
            <select value={filter} onChange={(event) => {
              const choice = terms.find((entry) => entry.value === event.currentTarget.value);
              if (choice) setFilter(choice.value);
            }}>
              {terms.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      {visible.length ? (
        <div className={styles.tableScroll} role="region" aria-labelledby={title} tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{partyLabel}</th>
                <th scope="col">Bills</th>
                {columns.map(({ key, name }) => (
                  <th key={key} scope="col" aria-sort={key === sort.key ? sort.direction : undefined}>
                    <button type="button" className={styles.sort} onClick={() => toggleSort(key)}>
                      {name} <span aria-hidden="true">{key === sort.key ? (sort.direction === "ascending" ? "↑" : "↓") : "↕"}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const href = internalHref(row.href);
                const selected = selectedId === row.id;
                const actionLabel = <>{row.name}<span aria-hidden="true" className={styles.chevron}>›</span></>;
                return (
                  <tr key={row.id} data-selected={selected || undefined}>
                    <th scope="row">
                      <div className={styles.partyIdentity}>
                        <Avatar name={row.name} tone={row.tone} />
                        <div>
                          {onSelectParty ? (
                            <button className={styles.partyAction} type="button" aria-pressed={selected} onClick={() => onSelectParty(row.id)}>{actionLabel}</button>
                          ) : href ? (
                            <a className={styles.partyAction} href={href}>{actionLabel}</a>
                          ) : <span>{row.name}</span>}
                          {row.city && <small>{row.city}</small>}
                        </div>
                      </div>
                    </th>
                    <td>{formatQuantity(row.bills)}</td>
                    <td><strong>{formatMoney(row.outstanding)}</strong></td>
                    <td><StatusBadge tone={row.overdue > 0 ? "negative" : "positive"}>{row.overdue > 0 ? formatMoney(row.overdue) : "Current"}</StatusBadge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={emptyMessage}
          action={hasFilters ? <Button size="small" onClick={() => { setQuery(""); setFilter("all"); }}>Reset filters</Button> : undefined}
        />
      )}
      <p className={styles.tableSummary} aria-live="polite">
        {formatQuantity(visible.length)} of {formatQuantity(rows.length)} balances shown
      </p>
    </Reveal>
  );
}
