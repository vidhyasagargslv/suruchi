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
