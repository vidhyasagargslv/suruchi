import {resolveSlug} from "@/features/tally/ledger-mode";
import { isDetailReport } from "@/features/tally/reports";
import { ReportSkeleton } from "@/features/tally/components/report-skeleton";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { ReportParams } from "@/features/tally/initial-query";
import { InitialReport } from "@/features/tally/initial-report";

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<ReportParams>;
}) {
  const report = resolveSlug((await params).report);
  if (!isDetailReport(report)) notFound();
  return (
    <Suspense fallback={<ReportSkeleton kind={report} />}>
      <InitialReport searchParams={searchParams} kind={report} />
    </Suspense>
  );
}
