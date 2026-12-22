const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nilUuid = "00000000-0000-0000-0000-000000000000";

export function normalizeUuid(raw?: string): string | null {
  const value = raw?.trim().toLowerCase();
  return value && uuidPattern.test(value) && value !== nilUuid ? value : null;
}

export function readReportingConfig(env: { TALLY_TENANT_ID?: string; TALLY_COMPANY_ID?: string; TALLY_ALLOWED_USER_IDS?: string }) {
  const tenantId = normalizeUuid(env.TALLY_TENANT_ID);
  const companyId = normalizeUuid(env.TALLY_COMPANY_ID);
  const allowed = env.TALLY_ALLOWED_USER_IDS?.split(",").map(normalizeUuid) ?? [];
  if (!tenantId || !companyId || !allowed.length || !allowed.every((id): id is string => id !== null)) return null;
  return { tenantId, companyId, allowedUserIds: new Set(allowed) };
}
