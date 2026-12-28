# Suruchi local Supabase

The project pins the CLI as an npm dev dependency. After `npm ci`:

```sh
npx --no-install supabase --version
npx --no-install supabase start
npx --no-install supabase stop
```

Local startup requires Docker. The config uses Postgres 17 to match Tally, does not expose `tally_bridge` through the Data API, and does not load a seed file. Use synthetic test data only. The CLI folder is not linked to hosted Tally.

## Existing database baseline

`migrations/20261222073005_tally_bridge.sql` preserves the supplied Tally Bridge SQL. Hosted Tally already contains `tally_bridge`, but its CLI migration ledger did not record this file when checked. Do not push this baseline to the existing project or mark it applied just because the schema exists. First compare the definitions and grants with the live project, reconcile any drift (including objects that are not in this file), and review the baseline plan before linking or changing remote migration history. Do not commit CLI state, database credentials, or production data.

## Hosted Tally

The following version mapping was verified on 22 December 2026. The two newest files use the timestamps assigned by Supabase during application.

| Migration | Repository version | Hosted version |
| --- | --- | --- |
| Tally bridge | 20261222073005 | Existing schema, no ledger entry |
| Reporting API | 20261222085220 | 20261222090316 |
| Authenticated reports | 20261222100058 | 20261222100058 |
| Sidebar counts | 20261222131155 | 20261222131155 |
| Ranked invoices | 20261222131205 | 20261222131205 |

For this existing workspace, use targeted migrations until the history has been reconciled. Check the target project reference against the configured Supabase hostname. Read the ledger in the project's SQL editor.

```sql
select version, name
from supabase_migrations.schema_migrations
order by version;
```

1. Compare the migration name, version and current definitions before changing the database. Stop on unexpected differences. Never replay an existing function replacement just to align timestamps.
2. Test new SQL on a disposable local stack. Check role grants, schema dependencies and a recovery plan for the previous function definitions.
3. In the Supabase integration, use `apply_migration` with the verified project ID, a snake_case name and the entire SQL file as the query. Apply each missing migration separately in dependency order. This records it in the ledger. If a request times out, read the ledger and definitions before retrying.
4. Record the assigned version, verify the grants and exercise the signed-in reports. For the December updates, the sidebar helper precedes the public RPC replacement. Rolling back that helper alone would break the public RPC.

The [reporting access test](tests/reporting-access.sql) uses synthetic claims inside a transaction. The [paging and unit test](tests/phase-two.sql) requires an empty disposable database and rolls back its fixtures. Never run the fixture test against a populated workspace.

If the CLI reports an environment parse failure, check for stray text, incomplete assignments and unmatched quotes in local environment files. Keep credentials out of logs and migration files.

## Client installation

Use this path for a **fresh, dedicated hosted project**. For existing Tally follow [Hosted Tally](#hosted-tally). The desktop Python installer also creates the baseline. Do not combine both installation paths. See [RFC 0018](../docs/rfcs/0018-bridge-ingestion.md) for ownership and API contracts.

### 1. Verify the target and migrate

Run from the Next.js repository root after `npm ci`. Export `PROJECT_REF` and its matching `SUPABASE_URL=https://<project-ref>.supabase.co` in the deployment shell. Supply `SUPABASE_ACCESS_TOKEN` privately with project and function read access plus deployment access for apply. This management token is separate from application keys. The installer reads exported variables only. Keep deployment credentials out of Next.js and the EXE.

```sh
npm run bridge:test
npm run bridge:install
npx --no-install supabase migration list --remote="${PROJECT_REF:?Set PROJECT_REF}"
npx --no-install supabase db push --skip-vault --remote="${PROJECT_REF:?Set PROJECT_REF}" --dry-run
```

Confirm the project in the client's dashboard. Check for existing schemas, functions and conflicting roles even if migration history is empty. Stop on unexpected objects or pending files. Supply database credentials privately if prompted. For a verified fresh target only, apply the reviewed migrations and confirm the ledger.

```sh
npx --no-install supabase db push --skip-vault --remote="${PROJECT_REF:?Set PROJECT_REF}"
npx --no-install supabase migration list --remote="${PROJECT_REF:?Set PROJECT_REF}"
```

### 2. Bind the company once

Check `select * from tally_bridge.source_company` in the target SQL editor. If empty, replace both placeholders below with verified Tally values and confirm the currency. The two internal UUIDs match the bundled handler. Only use them in this single-company project. Keep client-specific values outside versioned migrations. If a row exists, verify it and stop on any mismatch. Never change the identity of an existing dataset to onboard a different client.

```sql
insert into tally_bridge.source_company
  (tenant_id, company_id, tally_company_name, tally_company_guid, currency_code)
values
  ('00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000002',
   '<exact company name>', '<verified company GUID>', 'INR');
```

### 3. Provision the receiver

For a new installation generate 32 random bytes as 64 hexadecimal characters in a trusted secret manager. Store the value as the project's Edge Function secret `TALLY_SYSTEM_TOKEN` and as `system_token` for the corresponding EXE streams. Do not replace a pre-existing secret during setup. Keep the EXE stopped until verification.

```sh
npm run bridge:install
npm run bridge:install -- --apply
npm run bridge:install -- --apply
```

The first command previews. Apply checks project health and the exact function slug. An existing function is skipped even if its code differs. On absence, the script cross-checks the function list, uploads only the two runtime files and checks the returned version, status and JWT setting. A second apply should skip. It never writes secrets or schema. Skipping does not prove compatibility.

Use only one deployment process per project. The [Supabase deployment API](https://supabase.com/docs/reference/api/v1-deploy-a-function) can update a function between the existence check and upload. There is no atomic create-only guarantee. Avoid concurrent dashboard, installer and CI deployments. On timeout or unexpected metadata inspect the remote version and logs before retrying. Review any upgrade separately. Keep the [receiver](receivers/tally-bridge/index.ts) outside `supabase/functions` and avoid `--prune`, which can remove remote functions missing from discovery.

### 4. Connect and verify

- Set EXE endpoints to `https://<project-ref>.supabase.co/functions/v1/tally-bridge/<suffix>` using the [route table](../docs/rfcs/0018-bridge-ingestion.md). Verify exact company name, GUID, sync start and stream settings. Use a separate configuration and SQLite state per client.
- Verify the function is active with JWT verification disabled for this function only. POST JSON `{}` to each route without a token and expect 401. With the valid `SYSTEM_TOKEN` header expect 400 for the same invalid body. Neither probe should write data. Check that a synthetic batch and its replay produce 204 and one business result on a disposable project.
- Set the client's `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the web deployment. Configure server-only `SUPABASE_SERVICE_ROLE_KEY` only if enabling user creation. Disable public signup and anonymous access, provision the intended Auth users, redeploy Next.js and follow [Dashboard verification](../docs/dashboard-operation.md#verify).
- A fresh installation starts without historical records or users. Plan the EXE backfill or a separate verified data transfer. Compare counts, balances and dates with Tally before cutover. Preserve the previous deployment and state until verification is complete.

## Ledger rollout

Read [RFC 0019](../docs/rfcs/0019-party-ledgers.md). For an existing project follow the [targeted procedure](#hosted-tally) for the two new migrations only, receiver before reports. Verify the actual ledger first. Do not replay the baseline or redeploy the existing tally-bridge function. For a fresh project use [Client installation](#client-installation) including its company binding. Verify the single source company's name and GUID before enabling the stream.

1. Reuse the project's existing Edge Function secret `TALLY_SYSTEM_TOKEN`. Check its name with `npx --no-install supabase secrets list --remote="${PROJECT_REF:?Set PROJECT_REF}"`. Never reset it for a ledger deployment. Supabase provides the server credentials. Set `NEXT_PUBLIC_BILL_OUTSTANDINGS=false` before building the Next.js dashboard.
2. From the repository root deploy only the new function with `npx --no-install supabase functions deploy ledger-balances --remote="${PROJECT_REF:?Set PROJECT_REF}" --use-api --no-verify-jwt`. It authenticates the EXE via `SYSTEM_TOKEN`. POST JSON `{}` to `https://<project-ref>.supabase.co/functions/v1/ledger-balances`. Expect 401 without the token and 400 with the existing invoice token. Neither request writes data.
3. Configure the matching URL and machine token in the Windows stream. Run one manual sync. Compare the effective date and party totals with Tally. Verify 30/31-day estimates, unknown amounts, invoice history, and advances. Then enable periodic sync. The bill-wise EXE stream is controlled independently.
4. To restore the previous UI set `NEXT_PUBLIC_BILL_OUTSTANDINGS=true` and rebuild. Review bill snapshot freshness before switching. Disable the new EXE stream independently if needed. Preserve both sets of SQL objects and local checkpoints.

Run [ledger.sql](tests/ledger.sql) only against an empty disposable migrated database. Review incomplete uploads before removing abandoned staging rows. Active snapshots retain the latest two completed versions and one per earlier day. Protect this history as financial data.
