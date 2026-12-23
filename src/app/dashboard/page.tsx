import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import { Suspense } from "react";
import type { ReportParams } from "@/features/tally/initial-query";
import { InitialReport } from "@/features/tally/initial-report";

export default function DashboardPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  return (
    <Suspense fallback={<ReportSkeleton kind="overview" />}>
      <InitialReport searchParams={searchParams} kind="overview" />
    </Suspense>
  );
}
