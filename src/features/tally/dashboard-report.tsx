"use client";

import { usePathname } from "next/navigation";
import { reportScreen } from "./report-navigation";
import { ReportSkeleton } from "./components/report-skeleton";
import dynamic from "next/dynamic";
import type { Screen } from "./reports";

function LoadingReport() {
  return <ReportSkeleton kind={reportScreen(usePathname()) ?? "overview"} />;
}

// Keep SSR enabled so the initial HTML and preload hints include the selected report.
const OverviewReport = dynamic(() => import("./analytics/overview-report"), { loading: LoadingReport });
const InvoiceReport = dynamic(() => import("./analytics/invoice-report"), { loading: LoadingReport });
const OutstandingReport = dynamic(() => import("./outstanding/outstanding-report"), { loading: LoadingReport });

export function DashboardReport({ kind: initial }: { kind: Screen }) {
  const kind = reportScreen(usePathname()) ?? initial;
  if (kind === "overview") return <OverviewReport />;
  if (kind === "receivables" || kind === "payables") return <OutstandingReport key={kind} kind={kind} />;
  return <InvoiceReport key={kind} kind={kind} />;
}
