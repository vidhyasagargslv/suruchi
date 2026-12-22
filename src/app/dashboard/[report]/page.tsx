import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardReport } from "@/features/tally/dashboard-report";
export default async function ReportPage({ params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  if (report !== "sales" && report !== "purchases" && report !== "receivables" && report !== "payables") notFound();
  return <Suspense fallback={<p role="status">Loading report…</p>}><DashboardReport kind={report} /></Suspense>;
}
