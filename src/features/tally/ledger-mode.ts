// Retain the internal side keys for shared components. Only the selected
// public slugs are accepted on the server and sent by the browser.
export const ledgerMode = process.env.NEXT_PUBLIC_BILL_OUTSTANDINGS !== "true";

export function reportSlug(name: string) {
  if (ledgerMode && name === "receivables") return "customer-ledger";
  if (ledgerMode && name === "payables") return "supplier-ledger";
  return name;
}
export function resolveSlug(slug: string) {
  if (slug === reportSlug("receivables")) return "receivables";
  if (slug === reportSlug("payables")) return "payables";
  return ["receivables", "payables", "customer-ledger", "supplier-ledger"].includes(slug) ? "" : slug;
}
