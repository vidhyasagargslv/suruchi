import "server-only";
import { createAuthClient } from "./server";
import { getAuthConfig } from "./session-config";
import type { ReportingClient } from "./reporting-rpc";

type Status = "unauthorized" | "unconfigured" | "unavailable";
type Session = { status: "ok"; client: ReportingClient; userId: string; username: string } | { status: Status };

export async function getReportingSession(): Promise<Session> {
  const config = getAuthConfig();
  if (!config) return { status: "unconfigured" };
  try {
    const client = await createAuthClient(config);
    const { data, error } = await client.auth.getUser();
    if (error) {
      const unavailable =
        error.name === "AuthRetryableFetchError" || error.status === 429 || (error.status ?? 0) >= 500;
      return { status: unavailable ? "unavailable" : "unauthorized" };
    }
    if (!data.user?.id || data.user.is_anonymous) return { status: "unauthorized" };
    return {
      status: "ok",
      client,
      userId: data.user.id,
      username: data.user.email?.split("@")[0]?.trim() || "Account",
    };
  } catch {
    return { status: "unavailable" };
  }
}
