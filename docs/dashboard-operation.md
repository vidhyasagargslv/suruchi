# Suruchi dashboard operation

Open `/dashboard` to see sales invoices, purchase invoices, and outstanding bills. The bridge does not supply purchase orders. Suruchi does not infer payments or settlement from outstanding snapshots.

## Application configuration

Copy `.env.example` to `.env.local` and fill in only:

- `SUPABASE_URL`: the Tally Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: that project's modern publishable key.

There is no tenant or company setting, database password, service-role key, or user allowlist in the app environment. The browser uses the Next.js report routes; the server forwards report calls to Supabase Data API using the signed-in user's session. The publishable key is not the user's credential.

## One-time Supabase setup

1. Disable public registration and anonymous sign-ins in Supabase Auth. Every account in the project can read all reports. Provision accounts through an administrator. There is no separate reporting membership step.
2. For a fresh database, apply the migrations in order. For an existing Tally project with the reporting API already installed, apply only the authenticated reports migration. Never replay the Tally Bridge baseline.
3. Keep `tally_bridge` private. Only the authenticated role needs execution of `public.suruchi_report`. The function checks the verified request identity and scopes reports to the single configured company. Clients receive no direct table grants.
4. Verify that `tally_bridge.source_company` contains exactly one row.

## Verify

1. Run `supabase/tests/reporting-access.sql` to check normal, missing and anonymous identities. Confirm that public registration is disabled on the hosted project separately.
2. Sign in with a provisioned account and compare report totals with Tally for the same business date.
3. Check receivable and payable snapshot dates separately. Reloading an app report cannot make older source data current.
4. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Keep live data and credentials out of fixtures, logs and Git.

TanStack Query refetches report data. React owns temporary UI state. Financial results are not persisted in browser storage. The app and the Data API RPC validate filters separately.
