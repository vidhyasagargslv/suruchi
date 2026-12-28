import { resolveSlug } from "./ledger-mode.ts";
import { isDetailReport, type Screen } from "./reports.ts";

export function reportScreen(path: string): Screen | null {
  if (path === "/dashboard") return "overview";
  if (!path.startsWith("/dashboard/")) return null;
  const slug = resolveSlug(path.slice("/dashboard/".length));
  return isDetailReport(slug) ? slug : null;
}

// Within the mounted dashboard, the URL selects the observer on the existing
// QueryClient. Direct loads and new tabs still use the authenticated server page.
export function navigateReport(href: string) {
  if (location.pathname + location.search + location.hash === href) return;
  window.history.pushState(null, "", href);
  window.scrollTo({ top: 0, behavior: "instant" });
}
