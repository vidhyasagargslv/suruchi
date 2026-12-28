# RFC 0014 — CSV exports and copyable drafts

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Ledger exports reconcile party totals and invoice versions. Drafts use the dated balance without asserting which invoice is unpaid.

## Context and goals

Exports should include every matching record even when the UI has loaded one page. Drafts should describe exactly the selected party's matching bills and remain under the user's control.

## Scope and exclusions

The [export button](../../src/features/tally/components/export-button.tsx), [collection helpers](../../src/features/tally/collection-rows.ts), [CSV builders](../../src/features/tally/collections.ts) and [draft dialog](../../src/features/tally/outstanding/bill-draft.tsx). There is no server file store, delivery service or payment action.

## Decision and flow

The [draft hook](../../src/features/tally/outstanding/use-bill-draft.ts) loads the collection helpers on demand and builds the initial message. The dialog owns the editable text and clipboard feedback.

1. Start from the report filters and the first result. The UI disables export when data is absent, empty or a placeholder. It loads collection code on demand.
2. Reuse loaded party pages, matching snapshot bill pages and unranked invoice pages for the current account and filters. Gather missing pages in source order. Discover bill page sizes before fetching continuations across parties. [Export batches](0006-report-api.md#export-batches) run sequentially with up to 12 reads each and [four server workers](../../src/features/tally/batch.ts). A single missing page uses the ordinary report request. Page counts above 10,000 require narrowing the report.
3. Check counts, identities, source consistency and exact totals before creating a CSV Blob or an editable draft. The button initiates a download and offers a manual link for 60 seconds. Cleanup revokes the URL and aborts work on unmount.
4. Drafts ask the user to review the text. Copy uses the current edited value and offers manual selection when clipboard access fails.

## Interfaces and invariants

| Output | Included data | Consistency checks |
| --- | --- | --- |
| Sales or Purchases CSV | Invoice headers for the period or chosen bucket, independent of an open ranking dialog | Unique IDs, count, currency, window, bucket, page size and receipt time. Header sum equals period gross or selected trend amount |
| Receivables or Payables CSV | All matching bills across parties under current search and age filters | Unique party and bill keys, stable snapshot, bill counts and exact pending and overdue totals per party and across filtered results |
| Reminder or payment summary | Matching bills for one party with the snapshot date | Selected party, snapshot, unique bills, count, pending and overdue amounts match the source report |

[Reconciliation](../../src/features/tally/reconciliation.ts) scales decimal strings to a common precision and sums integer units using BigInt. A difference of 0.01 stops collection even for amounts above the safe JavaScript integer range. Balance reads compare the as-of date, capture and activation timestamps to the starting report. Invoice reads compare the latest receipt time. Refresh the report before retrying a failed consistency check.

[CSV encoding](../../src/features/tally/outstanding/format.ts) produces UTF-8 with a byte-order mark and CRLF rows. Text is quoted with escaped internal quotes. Risky spreadsheet prefixes receive a leading apostrophe. Decimal cells follow a separate numeric pattern. Missing due dates leave the overdue value blank.

## Alternatives and trade-offs

Browser collection avoids persisting files on the server. Large exports use browser memory and several reads. Invoice timestamps, identities and totals can detect drift but do not provide transaction isolation across separate page reads.

## Failure modes and security

Reject detected changes and incomplete collections. The error dialog ships with the button so a connection failure cannot block loading the dialog. Refresh before retrying. Downloaded files and clipboard contents outlive sign-out and require careful handling. Drafts are never sent automatically. The draft query is scoped by provider, side, party, filters and snapshot status. Drafts start from the selected first page and fetch missing continuations.

## Verification

Run [export page tests](../../src/features/tally/export-pages.test.mjs), [collection tests](../../src/features/tally/collections.test.mjs), [batch tests](../../src/features/tally/batch.test.mjs) and [CSV tests](../../src/features/tally/outstanding/format.test.mjs). Check multi-page exports, formula-like names, negative amounts, filter changes during export and clipboard rejection.

## Change and recovery

Update headers, cell types and export tests together. If completeness checks fail, narrow the filters or reload the source report. Never recover by silently exporting only loaded rows.

## Related RFCs

- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0009 — Receivables](0009-receivables.md)
- [0010 — Payables](0010-payables.md)
- [0011 — Sales](0011-sales.md)
- [0012 — Purchases](0012-purchases.md)
