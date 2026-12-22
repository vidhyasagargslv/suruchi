import assert from "node:assert/strict";
import test from "node:test";
import { normalizeUuid, readReportingConfig } from "./scope.ts";

const tenant = "aaaaaaaa-1111-4444-8888-aaaaaaaaaaaa";
const company = "bbbbbbbb-1111-4444-8888-bbbbbbbbbbbb";
const user = "cccccccc-1111-4444-8888-cccccccccccc";
test("reporting scope is configured only by valid fixed identifiers", () => {
  assert.equal(normalizeUuid("00000000-0000-0000-0000-000000000000"), null);
  assert.equal(readReportingConfig({ TALLY_TENANT_ID: tenant, TALLY_COMPANY_ID: company, TALLY_ALLOWED_USER_IDS: user + ",not-valid" }), null);
  assert.deepEqual(readReportingConfig({ TALLY_TENANT_ID: tenant, TALLY_COMPANY_ID: company, TALLY_ALLOWED_USER_IDS: user.toUpperCase() }), { tenantId: tenant, companyId: company, allowedUserIds: new Set([user]) });
});
