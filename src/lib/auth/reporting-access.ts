import "server-only";
import { createAuthClient } from "./server";
import { getAuthConfig } from "./session-config";
import { hasReportingAccess, type ReportingClient } from "./reporting-rpc";

type Status = "unauthorized" | "forbidden" | "unconfigured" | "unavailable";
type Session = { status: "ok"; client: ReportingClient; userId: string } | { status: Status };

export async function getReportingSession(): Promise<Session> {
  const config = getAuthConfig();
  if (!config) return { status: "unconfigured" };
  try {
    const client = await createAuthClient(config);
    const { data, error } = await client.auth.getUser();
    if (error) {
      const unavailable = error.name === "AuthRetryableFetchError" || error.status === 429 || (error.status ?? 0) >= 500;
      return { status: unavailable ? "unavailable" : "unauthorized" };
    }
    if (!data.user?.id) return { status: "unauthorized" };
    return { status: "ok", client, userId: data.user.id };
  } catch {
    return { status: "unavailable" };
  }
}

export async function getReportingAccess(): Promise<{ status: "ok"; userId: string } | { status: Status }> {
  const session = await getReportingSession();
  if (session.status !== "ok") return session;
  try {
    return await hasReportingAccess(session.client)
      ? { status: "ok", userId: session.userId }
      : { status: "forbidden" };
  } catch {
    return { status: "unavailable" };
  }
}
