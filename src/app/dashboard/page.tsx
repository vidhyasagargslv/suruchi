import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import { Suspense } from "react";
import { DashboardReport } from "@/features/tally/dashboard-report";
export default function DashboardPage() {
  return (
    <Suspense fallback={<ReportSkeleton kind="overview" />}>
      <DashboardReport kind="overview" />
    </Suspense>
  );
}
