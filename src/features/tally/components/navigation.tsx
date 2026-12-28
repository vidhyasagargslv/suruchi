import { ledgerMode, reportSlug } from "../ledger-mode.ts";
import * as m from "motion/react-m";
import { useReducedMotion } from "motion/react";
import { navigateReport } from "../report-navigation";
import Link from "next/link";
import { reports, type Screen } from "../reports";
import { parsePeriod } from "../filters";
import { useSearchParams } from "next/navigation";
import { useSidebarCounts } from "../use-sidebar-counts";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/ui/icon";
import { GoldenCountryside } from "./golden-countryside";

export function Navigation({ path }: { path: string }) {
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const { period } = parsePeriod({ period: params.get("period") });
  const counts = useSidebarCounts(path === "/dashboard");
  function link(kind: Screen) {
    const { title, icon } = reports[kind];
    const slug = kind === "overview" ? "" : kind;
    const href = slug ? "/dashboard/" + reportSlug(slug) : "/dashboard";
    const target = period === 30 ? href : href + "?period=" + period;
    const count = slug === "receivables" || slug === "payables" ? counts?.[slug] : null;
    return (
      <Link
        href={target}
        prefetch={false}
        onNavigate={(event) => {
          // Use full Next navigation if the initial server render is still pending or failed.
          if (!document.querySelector("[data-report-screen]")) return;
          event.preventDefault();
          navigateReport(target);
        }}
        aria-current={path === href ? "page" : undefined}
        className={(!slug ? "homeLink " : "") + (path === href ? "active" : "")}
      >
        {path === href && (
          <m.i
            aria-hidden
            className="nav-highlight"
            layoutId="report-navigation"
            initial={false}
            transition={
              reduce ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 37, mass: 0.85 }
            }
          />
        )}
        <Icon name={icon} />
        {title}
        {count != null && <span>{count}</span>}
      </Link>
    );
  }
  return (
    <aside className="report-rail">
      <Brand />
      <nav aria-label="Reports">
        {link("overview")}
        <small>{ledgerMode ? "Ledgers" : "Outstanding"}</small>
        {link("receivables")}
        {link("payables")}
        <small>Intelligence</small>
        {link("sales")}
        {link("purchases")}
      </nav>
      <GoldenCountryside />
    </aside>
  );
}
