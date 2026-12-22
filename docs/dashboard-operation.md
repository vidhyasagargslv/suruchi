# Suruchi dashboard operation

Open `/dashboard` for the owner dashboard and `/components` for design examples. Dashboard reports are always read-only. The application recognizes sales invoices, purchase invoices, and outstanding bills. The bridge does not supply purchase orders. It does not infer payment history, settled status, or an invoice-to-outstanding link.

## Hosted setup — administrator action

Use an existing, verified Supabase Auth account intended for the owner. The app has no registration flow. Configure these variables on the server or in an ignored `.env.local`:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The Tally project URL and its modern publishable key. |
| `TALLY_ALLOWED_USER_IDS` | Comma-separated Supabase Auth user UUIDs already approved for this one workspace. |
| `TALLY_COMPANY_ID` | The selected Tally Bridge company UUID. The server finds its tenant via the existing `tally_bridge.report_outstanding_status` view; no tenant environment variable is needed. A missing or ambiguous mapping denies reporting. The API never accepts scope identifiers from report requests. |
| `TALLY_REPORTING_DATABASE_URL` | Server-only PostgreSQL URL for `suruchi_report_reader` (or its project-qualified pooler username). Percent-encode credential URL characters, omit query parameters, and use a verified TLS endpoint. Never use the project owner or service-role credential. |

Provision a dedicated read-only database role through the reviewed deployment process; do **not** run the baseline migration against the already-installed bridge. The server expects SELECT from `tally_bridge.report_invoices`, `report_invoice_items`, `report_outstanding_status` and `report_current_outstanding_bills`. Receipt metadata needs only column-level SELECT on `tally_bridge.invoice (tenant_id, company_id, entity, received_at)`. It does not need `raw_record`, receiver functions, or write access. For this single-owner workspace, verify allowed user IDs and the fixed scope before launch. If deploying against a shared database with other owners, constrain the database credential itself to the approved workspace before reuse; a frontend filter is not a security boundary. Keep `tally_bridge` out of the Data API exposed schemas.

A DBA can use the following grants after creating a dedicated non-admin login and setting its password securely. Ensure the login inherits no broader grants and has no receiver RPC access. Do not store a password in this file or in migration history.

```sql
GRANT USAGE ON SCHEMA tally_bridge TO suruchi_report_reader;
GRANT SELECT ON tally_bridge.report_invoices,
  tally_bridge.report_invoice_items,
  tally_bridge.report_outstanding_status,
  tally_bridge.report_current_outstanding_bills
  TO suruchi_report_reader;
GRANT SELECT (tenant_id, company_id, entity, received_at)
  ON tally_bridge.invoice TO suruchi_report_reader;
```

Use a direct connection or a supported pooler connection that accepts the dedicated server role with trusted TLS. The driver validates the certificate. Supply the provider CA through your runtime's trusted certificate setup if needed; never disable verification. Startup without reporting credentials is intentional and fails closed.

## Verify

1. Run `npm run supabase:check` for the project gateway. It does **not** verify private reporting access.
2. Sign in with an approved user. Verify dashboard totals using the same company and business date in Tally. Test an unapproved account and confirm it gets no data.
3. Check both outstanding sides' as-of and capture times. A successful app refresh cannot make old source data current. Invoice coverage is not inferred from the latest received record; unavailable windows say so.
4. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Keep live data and connection strings out of fixtures, logs and Git.

The dashboard uses TanStack Query for server data and refresh. Zustand holds shared UI state only; refreshes retain the last successful same-filter report on transient errors. Search terms stay out of the URL and financial results are never persisted to browser storage.
