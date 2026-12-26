# Dashboard data audit

[Documentation](README.md) · [Architecture](architecture.md) · [Reporting database](rfcs/0007-data-platform.md)

**Status** Superseded implementation plan. This page preserves the data questions raised by the [seeded prototype](../reference/SuruchiV3.html). The [module RFCs](README.md#module-index) describe current behavior. Keep the prototype out of production builds and financial test expectations.

## What the source can establish

| Question | Available evidence | Interpretation limit |
| --- | --- | --- |
| How much is open? | Active customer and supplier snapshots, pending amounts, references, business dates and due dates | A missing row cannot prove settlement. The views do not establish original or paid amounts, allocation history or a party's city |
| How much was invoiced? | Voucher headers with dates, gross amounts, type, number and party | Gross invoiced amounts do not measure cash collected, net sales after returns or purchases ordered |
| What contributed to the total? | Header gross for parties, eligible line amounts for products and materials | Taxes and charges can cause a difference. Material share uses the eligible line-value denominator |
| How many invoices or units? | Distinct voucher IDs, line quantities and unit fields | Multiple lines can belong to one invoice. Missing or mixed units limit quantity aggregation |
| Who owes a payment? | Pending bills and aging in the relevant snapshot | A reminder or payment summary is editable text. Neither a payment nor a delivery is recorded |

Use tenant, company, entity and voucher GUID to associate scoped header and line data. When a source ID is absent, exact names can group records within the report. Names, dates and references alone cannot reliably join outstanding bills to invoices. Preserve PostgreSQL numeric precision for financial amounts.

## Unresolved source limitations

- **Coverage.** A recent ingestion timestamp can describe a backfill. Certifying a whole invoice window would require a scope-specific coverage range from the sender. A zero prior denominator cannot support a percentage increase.
- **Empty snapshots.** The bridge receiver rejects an empty records array. A verified transition to no outstanding bills needs a source contract that explicitly confirms completeness. A UI state for zero bills cannot itself establish this condition.
- **Freshness.** Compare the accounting date, source capture or receipt, activation and application refresh separately. See [time and accounting boundaries](architecture.md#time-and-accounting-boundaries).
- **Consistency.** A multi-page export can span source changes. [Count checks](rfcs/0014-exports.md) detect some inconsistencies but cannot prove snapshot isolation across requests.

## Decisions since the prototype

| Original planning area | Current implementation |
| --- | --- |
| Access and data scope | [Session checks](rfcs/0002-authentication.md) and a [single-company reporting RPC](rfcs/0007-data-platform.md) |
| First report and repeat visits | [Server hydration](rfcs/0005-rendering.md) and account-scoped TanStack Query with 30-second default freshness |
| Shared UI state | [URL history](rfcs/0004-navigation.md) for shareable choices, local React state for temporary interactions |
| Balance workflows | [Receivables](rfcs/0009-receivables.md) and [Payables](rfcs/0010-payables.md) with independent snapshot dates |
| Invoice workflows | [Sales](rfcs/0011-sales.md) and [Purchases](rfcs/0012-purchases.md) with [ranked drill-down](rfcs/0013-invoices.md) |

## Reconciliation checks

1. Compare the same company, currency, date range and snapshot side with a trusted Tally report. Compare invoice counts as well as gross and pending totals.
2. Exercise multi-line invoices, missing item names, mixed units, unknown due dates, backfills, empty filters and incomplete snapshots with synthetic data.
3. Follow the [operational checks](dashboard-operation.md#verify) and [engineering rules](../AGENTS.md). Record any remaining coverage gaps before presenting additional metrics.
