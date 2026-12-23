# Suruchi dashboard operation

[Documentation](README.md) · [Architecture](architecture.md) · [Report API](rfcs/0006-report-api.md) · [Database runbook](../supabase/README.md)

Open `/dashboard` to see sales invoices, purchase invoices, and outstanding bills. The bridge does not supply purchase orders. Suruchi does not infer payments or settlement from outstanding snapshots.

## Application configuration

Copy `.env.example` to `.env.local` and configure the server environment.

- `SUPABASE_URL`: the Tally Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: that project's modern publishable key.
- `SUPABASE_SERVICE_ROLE_KEY` is optional for reporting. Set it only in the server environment for the same project and restart to enable **Profile → Create user**. Never use a public prefix.

All signed-in, non-anonymous users may create accounts with an email and password of at least eight characters. New accounts can immediately sign in, view every financial report and create other accounts. No confirmation email is sent. Leave the key unset if this access policy is unsuitable. If creation times out, verify the account in Supabase Auth before retrying.

The browser uses the Next.js report routes. The server forwards report calls to Supabase Data API using the signed-in user's session. The publishable key is not the user's credential.

## One-time Supabase setup

1. Disable public registration and anonymous sign-ins in Supabase Auth. Every account in the project can read all reports. Bootstrap the first account through an administrator. There is no separate reporting membership step.
2. For a fresh database, follow the [migration instructions](../README.md#run-database-migrations). For existing Tally, compare the [recorded ledger](../supabase/README.md#hosted-tally) with the target before any change. Both optimizations are already recorded there. Never replay the bridge baseline. The [data platform RFC](rfcs/0007-data-platform.md) explains dependency order and compatibility.
3. Keep `tally_bridge` private. Only the authenticated role needs execution of `public.suruchi_report`. The function checks the verified request identity and scopes reports to the single configured company. Clients receive no direct table grants.
4. Verify that `tally_bridge.source_company` contains exactly one row.

## Verify

1. Run `supabase/tests/reporting-access.sql` to check normal, missing and anonymous identities. Confirm that public registration is disabled on the hosted project separately.
2. Sign in with a provisioned account and compare report totals with Tally for the same business date.
3. Check receivable and payable snapshot dates separately. Reloading an app report cannot make older source data current.
4. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Keep live data and credentials out of fixtures, logs and Git.

TanStack Query refetches report data. React owns temporary UI state. Financial results are not persisted in browser storage. The app and the Data API RPC validate filters separately.

## Report workflows

| Screen | Route | What to check |
| --- | --- | --- |
| Dashboard | `/dashboard` | Compare sales and purchases for 7, 30 or 90 days. Balance cards show the latest outstanding snapshots, independent of the selected period. |
| Receivables | `/dashboard/receivables` | Search customers, filter by age, sort and select a customer to inspect open bills. |
| Payables | `/dashboard/payables` | Review supplier balances and bill due dates. Verify the snapshot date before relying on totals. |
| Sales | `/dashboard/sales` | Select a trend bucket or product/customer ranking to inspect invoices. Units sort the top value-ranked products with comparable quantities. |
| Purchases | `/dashboard/purchases` | Inspect material or supplier spend and drill into the corresponding invoices. |

The sidebar carries the reporting period between screens. A copied URL can retain the selected trend bucket, party or invoice list. Search text stays local. Bill drafts can be copied for review. They are never sent automatically. CSV export gathers the matching pages and prepares a download in the browser.

## Rendering, refresh and privacy

1. A direct visit or reload verifies the Supabase user on the server. The initial page calls `public.suruchi_report` with that user's session. A request-local React Query cache hydrates the browser with the validated result.
2. Sidebar links and dashboard cards update browser history within the mounted dashboard. The URL selects the report component. Back and Forward restore the corresponding view. Opening a link in another tab starts a new server render.
3. Cached data is scoped to the account, report and filters. The default freshness window is 30 seconds. Invoice lists and bill details follow the parent report version without their own polling timer. Older results can appear immediately while the active view refreshes. Unused report queries are normally removed after 10 minutes. Sign-out cancels queries and clears the cache.
4. Main reports poll every 60 seconds only while the tab is visible and the window has focus. Returning to a stale screen can trigger a refresh. Invoice details, ranked pages and sidebar counts have no periodic timer. Sidebar counts also skip focus and reconnect refresh. Use **Profile → Refresh reports** to invalidate report queries. See the [cache policy](rfcs/0005-rendering.md).
5. Browser reads use authenticated POST requests under `/api/dashboard/`. The server checks the request origin, session and filters. Report responses are private and uncached by HTTP. Only the authenticated public RPC can access the private reporting helpers.

## Diagnosing network activity

- An initial overview provides both sidebar counts. Opening a detail URL directly can call `/api/dashboard/sidebar` for just those two numbers.
- A desktop balance report can call the same endpoint twice. The first request loads parties. The second includes a party key and loads its bills. Additional requests can fetch another page. Compare filters locally without sharing financial data.
- A ranked invoice dialog requests up to 20 matching invoices at a time. The server groups repeated item lines by invoice. Mixed or missing units have no quantity total. Both sidebar and ranked invoice migrations are required. Check the ledger if counts disappear or invoice reports return invalid responses.
- A request may be canceled if navigation or a filter change makes its result obsolete. Development remounts are checked before sending the request. Persistent cancellations without a replacement result, repeated server renders on fresh sidebar revisits, or HTTP errors warrant investigation.
- For a 401, sign in again. For a 403, check the request origin, authenticated account, RPC grants and whether the project contains exactly one source company. The current database function returns `PT403` when that scope check fails. For a 503, check server configuration, Auth availability and RPC connectivity. Inspect server logs without logging credentials, filter bodies or report rows.

To check a change, run `npm run build` and `npm run start`. In the browser Network panel, visit each report, then revisit it within 30 seconds with the same filters. Check that the heading and amount update, no fresh report is requested on the revisit, and Back, Forward and refresh still work. Measure navigation to the first displayed KPI separately from the rolling animation.

### Rolling totals regression check

Run this check in development so React reports hydration mismatches. With motion enabled, open the dashboard directly at each of `?period=7`, `?period=30` and `?period=90`. Hard reload with the console open. Verify that the cards and both Sales & Purchases totals roll, no hydration warning appears, and `document.querySelectorAll("[data-counting]").length` returns zero once the animation settles. Change the period using the keyboard and check that the totals transition to the new amounts. With reduced motion enabled, the final values should appear immediately.

The comparison panel hydrates separately. Its own layout effect starts the two counters. Keep these elements out of the parent report's counter selector so the parent cannot change their server-rendered attributes before hydration.

## Loading and recovery checks

- On a direct visit, wait for session verification and the report-specific skeleton. Check the four dashboard cards, the balance table and bill panel, the sales ranking or the purchases donut. On a phone the bill panel opens only for a selection. The placeholders stop pulsing when reduced motion is enabled.
- Switching periods must never display the previous period’s totals under the newly selected dates. A trend bucket changes only the breakdown below the chart. A balance filter leaves the overall totals and search controls available.
- Test errors with an isolated fixture. Fail the first request and the automatic retry. **Try again** should restore the same report and filters. Fail a background refresh and verify that the existing figures remain visible with a warning. A failed next page should offer **Retry loading more** without clearing loaded rows.
- Check that an expired session prompts sign-in, denied access hides cached report content, and offline requests wait for reconnection. Confirm that errors never display upstream response bodies. A missing report or failed request should never be presented as an empty dataset.
