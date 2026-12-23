import { shareOf } from "./report-format.ts";
import type { InvoiceLine, RankingRow } from "../contracts.ts";

export function slices(rows: RankingRow[], total: string) {
  let end = 0;
  return rows.map((row) => {
    const start = end;
    const percent = 100 * (shareOf(row.amount, total) ?? 0);
    end = Math.min(100, start + percent);
    return { ...row, start, end, percent };
  });
}
// The 98-unit radius gives a two-unit separator at the ring’s full size.
export function ringDash(start: number, end: number) {
  const span = end - start;
  const gap = span >= 100 ? 0 : Math.min(100 / (Math.PI * 98), span * 0.2);
  return (span - gap) + " 100";
}

export function quantities(lines: InvoiceLine[]) {
  const totals = new Map<string, { quantity: number; unit: string | null; comparable: boolean }>();
  for (const line of lines) {
    if (line.direction !== "out" || !line.item) continue;
    const current = totals.get(line.item);
    const qty = Number(line.quantity);
    totals.set(line.item, {
      unit: line.unit,
      quantity: (current?.quantity ?? 0) + Math.abs(qty),
      comparable:
        line.quantity !== null &&
        Number.isFinite(qty) &&
        (!current || (current.comparable && current.unit === line.unit)),
    });
  }
  return totals;
}

export function rankingQuantities(rows: RankingRow[], paged: boolean, lines: InvoiceLine[]) {
  const legacy = paged ? null : quantities(lines);
  const values = new Map<string, { quantity: number; unit: string | null; comparable: boolean }>();
  for (const row of rows) {
    if (legacy) {
      const value = legacy.get(row.name);
      if (value) values.set(row.key, value);
    } else if (row.quantity != null && row.unit && Number.isFinite(Number(row.quantity))) {
      values.set(row.key, { quantity: Number(row.quantity), unit: row.unit, comparable: true });
    }
  }
  return values;
}
