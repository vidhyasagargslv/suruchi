import { maxReportPage } from "./contracts.ts";

export function nextBatch(page: number, size: number, total: number, received: number) {
  return page >= 1 && page < maxReportPage && size > 0 && received === size && page * size < total ? page + 1 : undefined;
}

// Keep server order even if a record moves across a page boundary during refresh.
export function uniqueRows<T>(rows: T[], key: (row: T) => string) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const id = key(row);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
