import { isDetailReport } from "@/features/tally/reports";
import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardReport } from "@/features/tally/dashboard-report";
export default async function ReportPage({ params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  if (!isDetailReport(report)) notFound();
  return (
    <Suspense fallback={<ReportSkeleton kind={report} />}>
      <DashboardReport kind={report} />
    </Suspense>
  );
}
