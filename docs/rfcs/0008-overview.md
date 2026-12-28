# RFC 0008 — Dashboard overview

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Default balance cards and largest parties use ledger amounts and estimated FIFO overdue via the ledger RPC. Legacy bill totals apply only to bill-wise builds.

## Context and goals

The dashboard gives the owner a single view of recent invoicing and outstanding exposure. The date range must remain meaningful even when the two outstanding snapshots were captured on different days.

## Scope and exclusions

`/dashboard` and the `overview` report. The [overview controller](../../src/features/tally/analytics/overview-report.tsx) handles period selection and query state. The [view](../../src/features/tally/analytics/overview-view.tsx) composes the four cards, comparison and largest balances.

## Decision and flow

The [overview controller](../../src/features/tally/analytics/overview-report.tsx) uses the shared report hook. The view [publishes counts](../../src/features/tally/use-sidebar-counts.ts) after hydration. Sidebar navigation does not mount a second overview observer.

1. Normalize `period` to 7, 30 or 90 days. Default to 30. The RPC combines [invoice and balance summaries](../../supabase/migrations/20261222085220_suruchi_reporting_api.sql) in one response.
2. Show invoice totals for the inclusive window ending today in `Asia/Kolkata`. The preceding window has the same length. [Comparison](../../src/features/tally/analytics/comparison.tsx) receives paired sales and purchase series.
3. Render the two outstanding cards with their own as-of dates and the [largest balances](../../src/features/tally/analytics/largest-balances.tsx) on each side. Publish only the two party counts to the sidebar.
4. Follow a card into the relevant detail screen. Balance amounts stay independent of the carried period.

## Interfaces and invariants

The [response validator](../../src/features/tally/report-payload.ts) checks both invoice summaries, paired trend values and each balance side independently. An absent snapshot has null dates. An active snapshot must include the business date and both timestamps.

| Measure | Source | Selection effect |
| --- | --- | --- |
| Sales and purchases | Invoice header gross for each entity | Changes with period |
| Comparison bars | Daily for 7 days, 5-day groups for 30, 15-day groups for 90 | Rebuilt for the selected window |
| Receivables and payables | Pending and overdue balances per active snapshot | Independent of the invoice window |
| Largest customers and suppliers | Up to four leading balances per side | Based on the corresponding snapshot |

[Comparison formatting](../../src/features/tally/analytics/report-format.ts) uses `(gross / priorGross - 1) × 100` with one decimal place when the prior gross is usable.

## Alternatives and trade-offs

A combined response reduces initial requests and keeps the cards together. Changing the invoice period can also reload balance summaries. Separate cards could reduce that repeated work but would introduce independent loading and failure paths.

## Failure modes and security

A zero prior denominator produces an unavailable or unverified comparison. A source capture older than 24 hours can trigger an age warning. Missing snapshot data must remain distinguishable from a confirmed zero. A recent receipt can be a backfill.

## Verification

Check [comparison tests](../../src/features/tally/analytics/report-format.test.mjs) and [card interaction tests](../../src/features/tally/analytics/card-hover.test.mjs). Switch through all periods with fixed snapshots. Verify the gross windows change, balance values and dates hold, and the sidebar counts reflect parties.

## Change and recovery

Change overview SQL and the [OverviewReport contract](../../src/features/tally/contracts.ts) together. Reconcile with each detail page using the same period and snapshot. If a metric becomes untrustworthy, show its unavailable state until the source can substantiate it.

## Related RFCs

- [0004 — Dashboard shell and navigation](0004-navigation.md)
- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0009 — Receivables](0009-receivables.md)
- [0010 — Payables](0010-payables.md)
- [0011 — Sales](0011-sales.md)
- [0012 — Purchases](0012-purchases.md)
