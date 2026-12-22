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
