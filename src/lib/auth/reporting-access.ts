import "server-only";
import { createAuthClient } from "./server";
import { getAuthConfig } from "./session-config";
import { normalizeUuid, readReportingConfig } from "./scope";

export type ReportingScope = Readonly<{ userId: string; tenantId: string; companyId: string }>;
export type ReportingAccess = { status: "ok"; scope: ReportingScope }
  | { status: "unauthorized" | "forbidden" | "unconfigured" | "unavailable" };

export function getWorkspaceConfig() {
  return readReportingConfig({
    TALLY_TENANT_ID: process.env.TALLY_TENANT_ID,
    TALLY_COMPANY_ID: process.env.TALLY_COMPANY_ID,
    TALLY_ALLOWED_USER_IDS: process.env.TALLY_ALLOWED_USER_IDS,
  });
}

export async function getReportingAccess(): Promise<ReportingAccess> {
  const config = getAuthConfig();
  const workspace = getWorkspaceConfig();
  if (!config || !workspace) return { status: "unconfigured" };
  try {
    const { data, error } = await (await createAuthClient(config)).auth.getUser();
    if (error) {
      const unavailable = error.name === "AuthRetryableFetchError" || error.status === 429 || (error.status ?? 0) >= 500;
      return { status: unavailable ? "unavailable" : "unauthorized" };
    }
    const userId = normalizeUuid(data.user?.id);
    if (!userId) return { status: "unauthorized" };
    if (!workspace.allowedUserIds.has(userId)) return { status: "forbidden" };
    return { status: "ok", scope: { userId, tenantId: workspace.tenantId, companyId: workspace.companyId } };
  } catch {
    return { status: "unavailable" };
  }
}
