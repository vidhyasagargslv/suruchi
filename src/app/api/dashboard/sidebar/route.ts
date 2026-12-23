import { NextResponse, type NextRequest } from "next/server";
import { allowsReportOrigin } from "@/features/tally/filters";
import { sidebarCounts } from "@/features/tally/sidebar-counts";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { fetchReportingRpc } from "@/lib/auth/reporting-rpc";

const headers = { "Cache-Control": "private, no-store" };
const failure = (status: number) => new NextResponse(null, { status, headers });

export async function POST(request: NextRequest) {
  if (!allowsReportOrigin(
    request.headers.get("origin"),
    request.headers.get("sec-fetch-site"),
    request.headers.get("host"),
    request.nextUrl.host,
  )) return failure(403);
  try {
    const session = await getReportingSession();
    if (session.status !== "ok") return failure(session.status === "unauthorized" ? 401 : 503);
    const result = await fetchReportingRpc(session.client, "overview", { sidebarOnly: true, period: 7 });
    if (result.status !== 200) return failure(result.status);
    const counts = sidebarCounts(result.data);
    return counts ? NextResponse.json(counts, { headers }) : failure(502);
  } catch {
    console.error("[dashboard] sidebar counts request failed");
    return failure(503);
  }
}
