# RFC 0014 — CSV exports and copyable drafts

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Exports should include every matching record even when the UI has loaded one page. Drafts should describe exactly the selected party's matching bills and remain under the user's control.

## Scope and exclusions

The [export button](../../src/features/tally/components/export-button.tsx), [collection helpers](../../src/features/tally/collection-rows.ts), [CSV builders](../../src/features/tally/collections.ts) and [draft dialog](../../src/features/tally/outstanding/party-drilldown.tsx). There is no server file store, delivery service or payment action.

## Decision and flow

1. Start from the report filters and the first result. The UI disables export when data is absent, empty or a placeholder. It loads collection code on demand.
2. Collect remaining pages in source order. [Batching](../../src/features/tally/batch.ts) permits up to four workers per collection. Nested party and bill collections can exceed four simultaneous requests overall. Page counts above 10,000 require narrowing the report.
3. Check counts and identities before creating a CSV Blob or an editable draft. The button initiates a download and offers a manual link for 60 seconds. Cleanup revokes the URL and aborts work on unmount.
4. Drafts ask the user to review the text. Copy uses the current edited value and offers manual selection when clipboard access fails.

## Interfaces and invariants

| Output | Included data | Consistency checks |
| --- | --- | --- |
| Sales or Purchases CSV | Invoice headers for the period or chosen bucket, independent of an open ranking dialog | Row count matches total, invoice IDs unique |
| Receivables or Payables CSV | All matching bills across parties under current search and age filters | Distinct party count, requested party per bill page, bill totals per party and overall filtered count |
| Reminder or payment summary | Matching bills for one party with the snapshot date | Collected count matches the selected party's count |

[CSV encoding](../../src/features/tally/outstanding/format.ts) produces UTF-8 with a byte-order mark and CRLF rows. Text is quoted with escaped internal quotes. Risky spreadsheet prefixes receive a leading apostrophe. Decimal cells follow a separate numeric pattern. Missing due dates leave the overdue value blank.

## Alternatives and trade-offs

Browser collection avoids persisting files on the server. Large exports use browser memory and several reads. Matching counts cannot guarantee an atomic snapshot if records change between pages without changing the count.

## Failure modes and security

Reject detected changes and incomplete collections. Refresh before retrying. Downloaded files and clipboard contents outlive sign-out and require careful handling. Drafts are never sent automatically. The draft query is scoped by provider, side, party, filters and snapshot capture.

## Verification

Run [collection tests](../../src/features/tally/collections.test.mjs), [batch tests](../../src/features/tally/batch.test.mjs) and [CSV tests](../../src/features/tally/outstanding/format.test.mjs). Check multi-page exports, formula-like names, negative amounts, filter changes during export and clipboard rejection.

## Change and recovery

Update headers, cell types and export tests together. If completeness checks fail, narrow the filters or reload the source report. Never recover by silently exporting only loaded rows.

## Related RFCs

- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0009 — Receivables](0009-receivables.md)
- [0010 — Payables](0010-payables.md)
- [0011 — Sales](0011-sales.md)
- [0012 — Purchases](0012-purchases.md)
