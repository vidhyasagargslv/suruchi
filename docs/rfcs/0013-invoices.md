# RFC 0013 — Rankings and invoice drill-down

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Ledger history reuses the invoice disclosure and reads item lines on expansion. Age and estimated remaining value are display annotations only.

## Context and goals

An owner selecting a ranked item or party needs the invoices behind its value. Repeated lines for one item must contribute value without duplicating the invoice.

## Scope and exclusions

Shared [ranking queries](../../src/features/tally/analytics/use-invoice-ranking.ts), [invoice dialog](../../src/features/tally/analytics/invoice-modal.tsx) and [detail expansion](../../src/features/tally/analytics/invoice-details.tsx) for Sales and Purchases. The report controller owns the period and selected bucket.

## Decision and flow

The [dialog shell](../../src/features/tally/analytics/invoice-list-dialog.tsx) renders the title and totals while the list body loads on demand. The [invoice list hook](../../src/features/tally/analytics/use-invoice-list.ts) handles all-invoice pagination independently of the selected ranking query.

1. [SQL](../../supabase/migrations/20261222131205_ranked_invoices.sql) selects the reporting window and groups eligible rows by source ID, falling back to the exact supplied name. Party value uses named headers. Named items use absolute line values with outbound direction for sales and inbound for purchases.
2. Sum values and count distinct voucher GUIDs per group. Sort by descending value, name and identity. Keep ten leaders and compute the denominator across all groups before limiting.
3. [Dialog history](../../src/features/tally/analytics/invoice-dialog.ts) accepts `invoices=all` or a key present in the current ranking. Opening pushes a history entry. Closing goes back to a known parent or removes the parameter on a direct visit.
4. For a selected leader, request matching invoices in pages of 20. Expand one row to fetch `invoice` by entity and ID. Active invoice lists use [paging helpers](../../src/features/tally/scroll-pages.ts) to preserve order and remove duplicate IDs.

## Interfaces and invariants

All invoice list and detail responses pass [nested validation](0006-report-api.md), including signed line amounts and nullable fields. Ranked and ordinary lists stop at page 10,000 even when the reported count is higher. Narrow the period or bucket to work within this limit.

| Signal | Behavior |
| --- | --- |
| Unfiltered response contains `rankingKey: null` | Server supports ranked paging. Pass the chosen key on the next request |
| Field absent | Reject the response. Check migrations 4 and 5 in RFC 0007 |
| Ranked page | Returned key and total must match the selected row, invoices must be an array and page size must be positive |
| Group quantity | Current SQL returns an aggregate only when every line has the same nonempty unit. The UI needs a finite quantity and a unit |

For one invoice containing two eligible lines worth 40 and 60 for the same product, that product contributes 100 and one invoice. The full invoice gross can include unrelated lines.

## Alternatives and trade-offs

Server paging limits transfer and avoids one detail request per invoice. The client uses server group keys and nullable quantity and unit fields throughout. A derived ranking key identifies a group within the scoped report and conveys no authorization.

## Failure modes and security

Rankings can change as new invoices arrive. A changed count or key must trigger recovery instead of presenting a partial selection as complete. Missing or mixed units cannot support a quantity comparison. Invoice detail errors are local to the expansion.

## Verification

Use [dialog tests](../../src/features/tally/analytics/invoice-dialog.test.mjs), [ranking tests](../../src/features/tally/analytics/ranking.test.mjs) and the [SQL fixtures](../../supabase/tests/phase-two.sql) on an empty disposable database. Check multiple pages, duplicate lines, unknown keys, closing a deep link and a missing invoice.

## Change and recovery

Deploy the private dependencies before the replacement RPC. Verify the explicit null marker on unfiltered reports before updating the application. Refresh the report and reselect the group after a mismatch.

## Related RFCs

- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0006 — Report HTTP API](0006-report-api.md)
- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
- [0011 — Sales](0011-sales.md)
- [0012 — Purchases](0012-purchases.md)
