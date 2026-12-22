import { Suspense } from "react";
import { DashboardReport } from "@/features/tally/dashboard-report";
export default function DashboardPage() {
  return <Suspense fallback={<p role="status">Loading dashboard…</p>}><DashboardReport kind="overview" /></Suspense>;
}
