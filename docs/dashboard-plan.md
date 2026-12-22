# Suruchi dashboard: data audit and implementation plan

The [HTML prototype](../reference/SuruchiV3.html) uses seeded examples. It defines screen behavior, not accounting rules. Validate each user-visible metric against the live Tally Bridge reporting contract before displaying it as fact.

## Prototype vs data

| Screen | Supported from Tally Bridge | Gaps and treatment |
| --- | --- | --- |
| Overview | Current receivables and payables, overdue balances, largest open customer/supplier balances; invoice-header totals and trends by date. | Outstanding uses the active snapshot for each side. The 7/30/90-day choice applies to sales/purchases, not outstanding. If invoice coverage is unknown for the selected window, show a coverage warning, not a confident zero. |
| Receivables and Payables | Snapshot status, business as-of date, bill reference/date, due date, current pending amount, currency, overdue/aging and bill counts. Search, sort, filters and copy-only drafts can use these fields. | Report unknown due dates separately. No city in the party master; no payment allocations or authoritative original/paid amount in the outstanding views. Do not invent a join to invoices by party name, bill reference or date. Show pending amount with available fields. |
| Sales and Purchases | Invoice date, voucher identity/number/type, party name and gross amount; latest invoices, invoice counts, prior-period comparison, chart buckets and scoped invoice lines. Lines carry quantity, unit and signed amount. | Use gross invoiced totals, not cash collected or net sales after returns. Invoice detail supports multiple lines and distinct invoice counts. Missing outstanding snapshot rows do not prove settlement. No authoritative period Paid/Collected, invoice payment status or applied-payment totals from this feed. |
| Rankings, material mix and exports | Party rankings from invoice gross; product/material value from eligible item lines; filtered CSV and editable reminder/payment-summary copy. | ID fields are nullable. Until stable identity is populated, use exact names for clearly labeled report grouping, not to join records or merge through fuzzy matching. Keep mixed units separate. Compute material share against the same included line-value denominator, not gross invoices including taxes/charges. Use only confirmed export fields and proper CSV quoting/formula safety. |

Use voucher headers for invoice volume and gross totals; use item lines only for item metrics and detail, joined by tenant, company, entity and voucher GUID. Preserve PostgreSQL numeric precision for money. If prior-period coverage is missing or its total is zero, show unavailable/new activity instead of a bogus percentage.

## Freshness rules

- Show three different concepts: accounting **as-of date**, **last source capture/activation** (or invoice ingestion watermark), and **last successful app refresh**. New ingestion can be a backfill of old vouchers. Never use the newest invoice's business date or a successful HTTP call as proof that Tally is up to date.
- Outstanding reports use only activated, complete snapshots. The current receiver rejects an empty records array. A zero-balance transition needs an explicit verified-empty snapshot contract before we can trust that zero; until then, show the last confirmed snapshot with a stale/unknown warning when appropriate.
- For invoice reports, certify the window with a scope-specific ingestion watermark and coverage range. Show no coverage, stale data, missing snapshot, verified empty, refresh failure, and loading as distinct states. When a refresh fails, retain the last good data with its age and a visible warning.
- TanStack Query owns server state. Start with `staleTime: 0`, refetch on mount/focus/reconnect and every 60 seconds while visible, plus manual refresh. Tune polling to the bridge's actual sync cadence and service load. Cancel obsolete reads and retry only transient errors. Invalidate affected scope after a trusted sync event if one becomes available.
- Scope query keys by approved user, configured company, report and normalized filters. Resolve the tenant for the company server-side before running each report. Clear cached private reports on logout or scope changes. Do not persist financial responses to browser storage or share them through CDN/server caches. If one request needs several related reads, use a consistent read-only database snapshot.

## Build order

1. **Safe reporting access.** Keep `tally_bridge` private. Verify the owner session and company membership on every server read; use a separate least-privilege, read-only reporting identity and narrow outputs. No service-role key in the browser. Reconcile the existing schema/migration baseline in an isolated environment before any hosted change.
2. **One real slice.** Overview receivables card → receivables list → one party's outstanding bills. Reconcile it against a redacted Tally report for the same company and business date, including counts and amounts. Then repeat for payables.
3. **Sales and purchases.** Add 7/30/90-day windows, comparison chart, rankings and invoice drilldown. Keep full-period KPIs separate from an explicitly labeled selected chart bucket; the bucket scopes rankings, latest invoices and exports as in the prototype. Do not call data current until ingestion coverage is proven.
4. **Complete the workflows.** Add aging/search/sort/pagination, CSV and copy-only drafts. Reuse the existing dashboard components, themes and motion support. Add authentication failures, stale/offline states and mobile/keyboard coverage.

Use thin App Router routes, a server-only reporting layer with validated inputs and typed report contracts, and a dashboard-scoped TanStack Query provider. Keep filters/date range/sort/page in the URL where appropriate; use Zustand for shared UI only (e.g. sidebar and temporary panel state), not invoices, payments, authorization, filters already in the URL, or the existing theme preference.

## Release checks

- Match Tally totals with the same as-of date and scope; reject cross-company reads and isolate caches when user or company changes.
- Cover multi-line invoices, absent item details, mixed units, unknown due dates, aging boundaries, partial and verified-empty snapshots, backfills and failed refresh. Never classify an omitted bill as settled.
- Verify API contracts, decimal precision, CSV quoting, table pagination, chart selection and keyboard/mobile interactions. Run lint, type checks, unit tests and production build as required by [AGENTS.md](../AGENTS.md).
