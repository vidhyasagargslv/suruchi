# RFC 0007 — Tally Bridge and reporting database

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Two additive ledger migrations provide private snapshot staging, verified ID links and a separate authenticated ledger RPC. The original five files remain the baseline.

## Context and goals

Financial reports need consistent company scope and accounting rules across server rendering, interactive views and exports. The database is the authority for allowed scope, grouping and totals.

## Scope and exclusions

Versioned [migrations](../../supabase/migrations), receiver boundaries, private reporting views and the public report RPC. The external sender, its schedule and hosted configuration are outside this repository's application runtime.

See [RFC 0018](0018-bridge-ingestion.md) for receiver installation, machine authentication and migration ownership. The original bridge baseline is applied once per fresh project.

## Decision and flow

| Order | Migration | Responsibility |
| --- | --- | --- |
| 1 | [Tally Bridge](../../supabase/migrations/20261222073005_tally_bridge.sql) | Receiver functions, source records, snapshots and reporting views |
| 2 | [Reporting API](../../supabase/migrations/20261222085220_suruchi_reporting_api.sql) | Private helpers, reader role and initial public function |
| 3 | [Authenticated reports](../../supabase/migrations/20261222100058_authenticated_reports.sql) | Replaces the original membership requirement with authenticated access |
| 4 | [Sidebar counts](../../supabase/migrations/20261222131155_sidebar_counts.sql) | Adds the private compact counts helper |
| 5 | [Ranked invoices](../../supabase/migrations/20261222131205_ranked_invoices.sql) | Replaces the invoice report helper and public dispatcher, including the sidebar branch |

1. Upstream ingestion supplies invoice batches, outstanding parts and masters through bridge receivers. The report helpers read `report_invoices`, `report_invoice_items`, `report_outstanding_status` and `report_current_outstanding_bills`.
2. The [server adapter](../../src/lib/auth/reporting-rpc.ts) calls `public.suruchi_report(report_name, input_filters)` through the signed-in session. The latest definition is in migration 5. Read replacements in order.
3. The function checks verified claims, validates the request and derives tenant, company and currency from the sole `source_company` row. Private helpers return JSON for the requested report.

## Interfaces and invariants

### Ingestion and visibility

The [bridge baseline](../../supabase/migrations/20261222073005_tally_bridge.sql) grants receiver execution to the service role and revokes it from ordinary application users. The dashboard never invokes these receivers.

| Receiver | Batch size | What becomes visible |
| --- | --- | --- |
| `public.tally_receive_invoice_batch` | 1–5,000 records | Changed vouchers replace their own item lines. Omission of a different voucher does not delete it |
| `public.tally_receive_outstanding_part` | 1–250 records per part | A complete, validated snapshot can advance the current pointer for its side |
| `public.tally_receive_master_batch` | 1–250 records | Master data is stored separately. An equal display name alone cannot establish a link to a voucher |

Invoice identity includes tenant, company, entity and voucher GUID. The receiver skips an identical record or a lower alteration counter when both counters exist. The reporting view excludes cancelled, optional, deleted and undated vouchers. The item view joins eligible headers on the complete identity.

For outstanding balances, the receiver stages parts and their bills under a snapshot ID. If only two of three parts arrive, the previous active snapshot remains visible. Once all parts arrive, the receiver validates the snapshot and advances the pointer only for a newer capture or when no current snapshot exists. An older completed delivery cannot displace a newer one. Conflicting replays and ambiguous captures fail. This is why a successful upload of one part need not change the dashboard.

### Reporting access

The original reporting API checked `tally_bridge.suruchi_reporting_member`. The [authenticated reports migration](../../supabase/migrations/20261222100058_authenticated_reports.sql) removed the lookup, revoked the reader's access to `user_id` and dropped the membership policy. It preserved the table and historical rows for rollback. The [current dispatcher](../../supabase/migrations/20261222131205_ranked_invoices.sql) checks identity and company scope directly. New accounts need no membership row, and deleting a row does not revoke access.

- The stable `SECURITY DEFINER` function uses `search_path = pg_catalog` and the `suruchi_api_reader` role. Keep bridge tables private and grant eligible users execution of the reporting entry point.
- Claims must have role `authenticated`, a nonempty subject and no anonymous flag set to true. The SQL-only `access` probe checks identity before company resolution. Probe success does not prove the workspace can serve a report.
- The dispatcher checks the report name, JSON object and a 4,096-byte limit on its text representation. The HTTP byte limit applies to the raw body, which can have a different size.
- Scope comes from the database. Caller-supplied company IDs cannot select a company. Latest activated outstanding snapshots and dated invoices have separate accounting rules.

## Alternatives and trade-offs

A single function keeps authorization and scoping consistent and avoids direct table grants. The cost is coupling several helpers to one public dispatcher and supporting only one company per project.

## Failure modes and security

Invalid claims raise `42501`. Zero or multiple source companies raise `PT403`. Invalid arguments can raise `22023`. The application maps these to denial or bad input. Never bypass a scope failure using a privileged reporting client. An absent snapshot or unverified invoice coverage limits what the dashboard can claim.

## Verification

Use the [identity checks](../../supabase/tests/reporting-access.sql) with synthetic claims. Run [paging and unit fixtures](../../supabase/tests/phase-two.sql) only on an **empty disposable database**. Compare known gross, pending amounts and distinct invoice counts against the same company and business date. Check the grants after replacing a function.

## Change and recovery

Follow the [migration commands](../../README.md#run-database-migrations) and [hosted ledger](../../supabase/README.md#hosted-tally). The recorded hosted bridge lacks a ledger entry and the first API timestamp differs. Never full-push that history onto the existing Tally workspace. Deploy the counts helper before the dispatcher. Migrations 4 and 5 are required before this application version. Verify numeric sidebar counts, an explicit null ranking key on unfiltered invoice pages and quantity and unit fields on leaders. Roll back the application first if a database rollback is necessary. Recover the compatible dispatcher before removing a dependency and preserve the access checks and grants.

## Related RFCs

- [0002 — Sign-in and session management](0002-authentication.md)
- [0006 — Report HTTP API](0006-report-api.md)
- [0008 — Dashboard overview](0008-overview.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
