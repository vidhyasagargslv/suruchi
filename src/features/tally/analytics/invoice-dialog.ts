import type { RankingRow } from "../contracts.ts";

export function invoiceSelection(value: string | null, ranking: RankingRow[]) {
  if (value === "all") return "all";
  return ranking.find((row) => row.key === value) ?? null;
}

export function invoiceUrl(href: string, key: string | null) {
  const url = new URL(href);
  if (key) url.searchParams.set("invoices", key);
  else url.searchParams.delete("invoices");
  return url.pathname + url.search + url.hash;
}

export function openInvoices(key: string) {
  const href = window.location.href;
  window.history.pushState({ invoiceParent: invoiceUrl(href, null) }, "", invoiceUrl(href, key));
}

export function closeInvoices() {
  const parent = invoiceUrl(window.location.href, null);
  if (window.history.state?.invoiceParent === parent) window.history.back();
  else window.history.replaceState(null, "", parent);
}
