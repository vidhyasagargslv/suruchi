# Suruchi dashboard operation

Open `/dashboard` to see sales invoices, purchase invoices, and outstanding bills. The bridge does not supply purchase orders. Suruchi does not infer payments or settlement from outstanding snapshots.

## Application configuration

Copy `.env.example` to `.env.local` and fill in only:

- `SUPABASE_URL`: the Tally Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: that project's modern publishable key.

There is no tenant or company setting, database password, service-role key, or user allowlist in the app environment. The browser uses the Next.js report routes; the server forwards report calls to Supabase Data API using the signed-in user's session. The publishable key is not the user's credential.

## One-time Supabase setup

1. Review and apply `supabase/migrations/20261222085220_suruchi_reporting_api.sql` in the target project **after** the Tally Bridge baseline is present. For the existing Tally project with the baseline installed outside the migration ledger, apply only the new reporting migration via a reviewed transaction; **do not** replay the baseline or blindly run a linked `db push`. A fresh local stack can apply both in order.
2. Keep `public` in the Data API exposed schemas and **do not expose** `tally_bridge`. The migration explicitly grants authenticated execution only on `public.suruchi_report`. The RPC owner is a dedicated no-login role with narrow read-only grants. The migration does not grant reporting access to any user.
3. Verify the project contains exactly one `tally_bridge.source_company` row. The RPC automatically uses its company and tenant for every report and rejects zero or multiple companies; it never accepts a scope from a request.
4. In Supabase Auth, use an existing verified user or create an invitation for the approved user. An administrator then adds the explicitly approved **Auth user UUID** to the private access table. This is a database authorization step, not an environment value. Never grant access based on login alone or by adding all existing Auth users.

   ```sql
   INSERT INTO tally_bridge.suruchi_reporting_member (user_id)
   VALUES ('<approved-auth-user-uuid>')
   ON CONFLICT DO NOTHING;
   ```

   To stop access, delete that membership row. The database checks membership on each report; no token reissue or app redeployment is needed. The app does not have public sign-up. An authenticated user with no membership gets no report data.

## Verify

1. `npm run supabase:check` checks the project gateway but cannot prove access to owner-only data.
2. Verify that anonymous and signed-in unapproved users cannot read reports. With an approved test account, compare dashboard totals for the same business date in Tally.
3. Check receivable and payable snapshot dates separately. Reloading an app report cannot make older source data current.
4. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Keep live data and credentials out of fixtures, logs and Git.

TanStack Query refetches report data; Zustand holds shared UI state only. Financial results are not persisted in browser storage. The app and the Data API RPC validate filters separately.
