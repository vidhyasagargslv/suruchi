import assert from "node:assert/strict";
import test from "node:test";
import { normalizeUuid, readReportingConfig } from "./scope.ts";

const company = "bbbbbbbb-1111-4444-8888-bbbbbbbbbbbb";
const user = "cccccccc-1111-4444-8888-cccccccccccc";
test("reporting access needs an approved user and fixed company, not a tenant setting", () => {
  assert.equal(normalizeUuid("00000000-0000-0000-0000-000000000000"), null);
  assert.equal(readReportingConfig({ TALLY_COMPANY_ID: company, TALLY_ALLOWED_USER_IDS: user + ",not-valid" }), null);
  assert.equal(readReportingConfig({ TALLY_ALLOWED_USER_IDS: user }), null);
  assert.deepEqual(readReportingConfig({ TALLY_COMPANY_ID: company, TALLY_ALLOWED_USER_IDS: user.toUpperCase() }), { companyId: company, allowedUserIds: new Set([user]) });
});
