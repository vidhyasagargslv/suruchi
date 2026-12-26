# RFC 0011 — Sales

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Users need to compare sales invoice gross against a prior window and investigate which customers or products account for the activity.

## Scope and exclusions

`/dashboard/sales` requests `sales` with entity `sales_invoice`. This RFC defines the invoice-window behavior also used by Purchases. The feed does not establish cash collected, payment status or net sales after returns.

## Decision and flow

[SalesRanking](../../src/features/tally/analytics/sales-ranking.tsx) renders grouping, quantity controls and ranked rows. [InvoiceRanking](../../src/features/tally/analytics/invoice-ranking.tsx) retains the selected mode, preview rows and invoice dialog history.

1. The [invoice controller](../../src/features/tally/analytics/invoice-report.tsx) normalizes filters and fetches the report. The [view](../../src/features/tally/analytics/invoice-view.tsx) displays the window summary, trend, rankings and recent invoices.
2. Choose a [trend bar](../../src/features/tally/analytics/invoice-trend.tsx) to focus the breakdown and CSV on its date range. Changing period clears the selected bucket. Filter changes clear the invoice dialog.
3. Switch between product and customer rankings. Products use named outbound lines. Customers use named invoice headers. Open a leader to inspect the distinct matching invoices.
4. The Units view reorders the value leaders using the quantity and unit fields supplied by the ranked RPC. Switching to Units requires no invoice detail reads. It does not request a separate global ranking by volume.

## Interfaces and invariants

For a CSV, the sum of distinct invoice headers must match the selected trend amount or the full-period gross when no bucket is selected. A change in the receipt timestamp or reporting window aborts [collection](0014-exports.md).

### Shared invoice windows

| `period` | Trend step on Sales and Purchases | Prior comparison |
| --- | --- | --- |
| 7 | 1 day | Previous 7 days |
| 30 | 1 day | Previous 30 days |
| 90 | 5 days | Previous 90 days |

The inclusive window ends today in `Asia/Kolkata`. `bucket` must match the start of a returned interval. An unmatched date resolves to the full window. `summary` and `trend` remain full-period. `ranking`, `rankTotal`, `invoices` and `totalInvoices` follow the selected interval.

Product value sums the absolute signed amount of eligible `out` lines. Header gross can include other amounts. The [ranking rules](0013-invoices.md) govern repeated lines, units and identity.

## Alternatives and trade-offs

Keeping the headline fixed gives users context while investigating one bar. Displaying the top value leaders limits rendering work but means a high-volume, low-value product can be absent from Units.

## Failure modes and security

When the prior denominator is zero, avoid a percentage claim. Missing names can leave an empty ranking despite valid invoices. Do not convert quantities across units. A stale or pending selection must not enable an export of the preceding filters.

## Verification

Check the [cached 30D and 90D bar transition](0016-motion.md#verification) in both directions.

Run [ranking tests](../../src/features/tally/analytics/ranking.test.mjs) and [format tests](../../src/features/tally/analytics/report-format.test.mjs). Select a 5-day bucket in the 90-day window, compare its list and CSV with a synthetic fixture, then change to 7 days and verify the bucket clears.

## Change and recovery

Coordinate [window SQL](../../supabase/migrations/20261222085220_suruchi_reporting_api.sql), [ranking SQL](../../supabase/migrations/20261222131205_ranked_invoices.sql) and chart labeling. Restore the full-window view when a previous bucket no longer exists.

## Related RFCs

- [0008 — Dashboard overview](0008-overview.md)
- [0012 — Purchases](0012-purchases.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
- [0014 — CSV exports and copyable drafts](0014-exports.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
