# RFC 0009 — Receivables

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · This bill-wise screen is preserved behind the build switch. The default Customer Ledger uses the shared layout with a closing balance and invoice history.

## Context and goals

Owners need the total to collect and a path from an overdue amount to the customer's open bills. Searching for one reference should leave the overall financial position visible.

## Scope and exclusions

`/dashboard/receivables` uses the `receivables` report with `side: "receivable"`. This RFC also defines the common balance filtering contract for Payables. The source supplies pending amounts. It cannot establish an original bill amount, payment allocation or settlement history.

## Decision and flow

The view composes a [balance summary](../../src/features/tally/outstanding/balance-summary.tsx), [filters and reset controls](../../src/features/tally/outstanding/balance-filters.tsx) and a [sortable table](../../src/features/tally/outstanding/balance-table.tsx). The [balance hook](../../src/features/tally/outstanding/use-balances.ts) handles both list and bill reads. The view retains the responsive panel and sheet selection.

1. [OutstandingReport](../../src/features/tally/outstanding/outstanding-report.tsx) starts with the customer list and no selected party in the initial request. The [view](../../src/features/tally/outstanding/outstanding-view.tsx) shows the snapshot date, totals and [aging breakdown](../../src/features/tally/outstanding/aging-breakdown.tsx).
2. Local search, age and sorting choose matching bills. The [SQL helper](../../supabase/migrations/20261222085220_suruchi_reporting_api.sql) filters bills before grouping parties. A bill-reference search can therefore restrict the amount shown for a customer.
3. On desktop, the first available party is the default unless a key is supplied. On small screens a selection opens a sheet. [PartyDrilldown](../../src/features/tally/outstanding/party-drilldown.tsx) loads matching bills separately. Changing search, age or sorting resets selection. The list polls while active. The bill panel follows the list snapshot and reuses matching pages for export.
4. The reminder draft gathers the selected customer's matching bills for review and manual copying.

## Interfaces and invariants

The [shared collection checks](0014-exports.md) require the same business date, capture and activation across all customer pages. Each reminder must reconcile its unique bill amounts and overdue subtotal with the selected customer. Both balance lists stop scrolling at page 10,000.

### Shared balance contract

| Input or result | Meaning |
| --- | --- |
| `search` | Trimmed to 120 characters, case-insensitive substring of party name or bill reference. Kept out of the URL |
| `age` | `all` by default. `overdue` means positive days past due. `current` means zero. `1-30`, `31-60`, `61-90`, `91+` are inclusive ranges. `unknown` preserves missing due information. RFC 0010 defines `week` and `later` |
| `sort`, `order` | Outstanding descending by default. Alternatives are overdue or party, ascending or descending |
| `page`, `billPage` | Independent one-based pages of 20. The UI restarts each list at page one and loads subsequent pages on demand |
| `party` | Opaque server key, 1–128 letters, digits, hyphens or underscores. Use the returned key |
| `totals`, `buckets` | Entire active snapshot for this side |
| `filtered`, `totalParties`, `selected` | Matching totals, party count and optional detail with its own bill count |

For example, a customer with two bills of 100 and 50 can appear with 50 after a reference search. The headline still includes both bills.

## Alternatives and trade-offs

Loading the party list and bills independently adds a possible second request on desktop. It avoids loading every customer's bills during the first render and allows independent pagination.

## Failure modes and security

Treat missing snapshots, zero open bills and zero matches separately. Never display a previous customer's bills while another party loads. A missing customer row does not demonstrate payment. Drafts and downloads contain sensitive financial information.

## Verification

Use [empty-state tests](../../src/features/tally/empty-reports.test.mjs), [date tests](../../src/features/tally/outstanding/format.test.mjs) and a fixture with more than 20 parties and bills. Search one reference, reset, switch customer, load the second page and verify the global total stays fixed.

## Change and recovery

Change age tokens in the [contract](../../src/features/tally/contracts.ts), parser, SQL and labels together. Verify both sides and CSV output. Reset obsolete selections and reload the current snapshot when identity or paging changes.

## Related RFCs

- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
- [0010 — Payables](0010-payables.md)
- [0014 — CSV exports and copyable drafts](0014-exports.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
