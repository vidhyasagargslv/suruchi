# RFC 0010 — Payables

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · This bill-wise screen is preserved behind the build switch. The default Supplier Ledger ages eligible purchases and displays the full linked history.

## Context and goals

Owners need the outstanding supplier liability and a reliable distinction between overdue bills and amounts due soon. The reference day must remain the supplier snapshot date even if viewed later.

## Scope and exclusions

`/dashboard/payables` uses the `payables` report with `side: "payable"`. It shares [balance filtering and paging](0009-receivables.md#shared-balance-contract) with Receivables. Purchase orders, payment execution and bank reconciliation are outside this flow.

## Decision and flow

Payables uses the [shared balance components](0009-receivables.md#decision-and-flow) with supplier labels. The [draft dialog](../../src/features/tally/outstanding/bill-draft.tsx) owns edits and copying. The draft hook reuses the selected supplier’s first bill page. The parent list refreshes the snapshot for both the bill panel and the [export collector](0014-exports.md).

1. Fetch the payable side's active snapshot and report its own `asOfDate`. The [balance view](../../src/features/tally/outstanding/outstanding-view.tsx) selects supplier labels and the total to pay.
2. Show overdue, due within seven days and due later. Selecting a due window or [aging band](../../src/features/tally/outstanding/aging-breakdown.tsx) narrows the supplier list and matching bills.
3. Use the returned party key to inspect bill reference, bill date, due date and pending amount. The [payment summary](../../src/features/tally/outstanding/use-bill-draft.ts) collects matching bills into editable text.

## Interfaces and invariants

Supplier CSVs and payment summaries use the [same reconciliation rules](0014-exports.md) as receivables. Unknown due dates contribute to pending balances and stay outside overdue totals. A changed snapshot during collection requires refreshing the report.

[Reporting SQL](../../supabase/migrations/20261222085220_suruchi_reporting_api.sql) computes days until due as `due_date - as_on_date`. For a synthetic snapshot dated 10 January the boundaries are as follows.

| Bill due date | Classification | Filter |
| --- | --- | --- |
| 9 January | One day overdue | `overdue` and `1-30` |
| 10 January | Due today | `week` and `current` |
| 17 January | Seven days remaining | `week` and `current` |
| 18 January | More than seven days remaining | `later` and `current` |
| Missing | Unknown due date | `unknown` |

The overdue, soon and later figures can sum to less than the total when `unknownDue` is nonzero. The `current` aging bucket overlaps the two future-facing windows.

## Alternatives and trade-offs

Reusing the outstanding controller gives both sides identical paging and selection behavior. Side-specific snapshots, labels and draft copy remain separate. Recomputing against the viewer's clock would change aging without a new snapshot.

## Failure modes and security

Warn when the source capture is old. A supplier balance can differ from purchase invoice gross because they answer different questions. Do not imply a transfer occurred when someone copies a payment summary.

## Verification

Test the five boundary cases above with [date and CSV formatting tests](../../src/features/tally/outstanding/format.test.mjs) and a disposable fixture. Select an empty age band, reset it, open the supplier on mobile and compare the draft total to the filtered bills.

## Change and recovery

Recheck summary buckets, due labels, exports and reminder text whenever business-day logic changes. If the payable snapshot is missing, surface that condition and investigate source activation before drawing conclusions.

## Related RFCs

- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
- [0009 — Receivables](0009-receivables.md)
- [0012 — Purchases](0012-purchases.md)
- [0014 — CSV exports and copyable drafts](0014-exports.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
