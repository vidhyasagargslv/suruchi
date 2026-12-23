"use client";

import { usePathname } from "next/navigation";
import { ReportError } from "@/features/tally/components/report-error";
import { reportScreen } from "@/features/tally/report-navigation";
import { reports } from "@/features/tally/reports";

export default function DashboardError({ retry }: { retry: () => void }) {
  const kind = reportScreen(usePathname()) ?? "overview";
  return (
    <>
      <div className="line title"><h1>{reports[kind].title}</h1></div>
      <ReportError issue="failed" kind={kind} retry={retry} />
    </>
  );
}
