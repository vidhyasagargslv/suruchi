import { shareOf } from "./report-format.ts";
import type { RankingRow } from "../contracts.ts";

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

export function rankingQuantities(rows: RankingRow[]) {
  const values = new Map<string, { quantity: number; unit: string }>();
  for (const row of rows) {
    if (row.quantity != null && row.unit && Number.isFinite(Number(row.quantity))) {
      values.set(row.key, { quantity: Number(row.quantity), unit: row.unit });
    }
  }
  return values;
}
