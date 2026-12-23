# RFC 0012 — Purchases

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Owners need to see invoiced purchasing activity and understand the share of eligible material spend. The chart must explain why the displayed materials may cover only part of total spend.

## Scope and exclusions

`/dashboard/purchases` requests `purchases` with entity `purchase_invoice`. It follows the [shared invoice windows](0011-sales.md#shared-invoice-windows). Supplier outstanding balances belong to Payables.

## Decision and flow

The [ranking controller](../../src/features/tally/analytics/invoice-ranking.tsx) pairs the purchase mix with the latest invoices. Material and supplier selections use the [shared invoice dialog](../../src/features/tally/analytics/invoice-list-dialog.tsx).

1. The [invoice controller](../../src/features/tally/analytics/invoice-report.tsx) loads purchase gross, comparison, trend and the selected breakdown.
2. The [SQL ranking](../../supabase/migrations/20261222131205_ranked_invoices.sql) includes named inbound item lines for materials. The supplier grouping uses named invoice headers.
3. [PurchaseMix](../../src/features/tally/analytics/purchase-mix.tsx) renders a material ring and interactive legend or a supplier list. Hovering a material updates the center label and value. Selecting the corresponding entry opens matching invoices.
4. A trend selection changes the breakdown, list and exported records. The period's header gross and trend remain stable.

## Interfaces and invariants

The invoice dialog uses the parent report version for pagination. Loaded unranked pages can be reused for CSV downloads. The [export checks](0014-exports.md) reconcile purchase invoice headers against the chosen trend interval or period gross. Material shares and supplier rankings have different denominators and cannot serve as CSV control totals.

| Measure | Calculation |
| --- | --- |
| Purchase gross | Header gross over the selected period |
| Material spend | Sum of absolute signed line amounts with `direction = in` and an item name |
| Material share | Material value divided by `rankTotal` over all eligible material groups in the selected interval |
| Supplier share | Named supplier gross divided by the corresponding party ranking total |

If eligible materials total 1,000 and the ten leaders total 800, [ring geometry](../../src/features/tally/analytics/ranking.ts) leaves 20% as track. A material worth 200 occupies 20% of the full ring. The center total in material mode is the eligible line total.

## Alternatives and trade-offs

Using the whole eligible denominator preserves the size of the unlisted remainder. Filling the ring with just the leaders would overstate their shares. The visual therefore needs an explicit unfilled track.

## Failure modes and security

Zero eligible spend or absent rankings produce a breakdown-specific empty state. Invoice rows may still exist. Invalid shares cannot expand the ring past 100%. Material purchases do not establish amounts still due to suppliers.

## Verification

Check the [cached 30D and 90D bar transition](0016-motion.md#verification) in both directions.

Run [slice and gap tests](../../src/features/tally/analytics/ranking.test.mjs). Use more than ten groups and a header total that differs from line value. Check the remainder, a tiny segment, one full segment, focusable legend entries and both themes.

## Change and recovery

Update numerator and denominator together when eligibility changes. Compare the chart with the RPC ranking and distinct invoice results. Keep invoice totals available when a breakdown cannot be drawn.

## Related RFCs

- [0010 — Payables](0010-payables.md)
- [0011 — Sales](0011-sales.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
- [0014 — CSV exports and copyable drafts](0014-exports.md)
- [0016 — Theme and motion](0016-motion.md)
