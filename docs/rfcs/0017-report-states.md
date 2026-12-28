# RFC 0017 — Report loading, empty states and recovery

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Ledger reports distinguish missing snapshots, no matching parties, stale cutoffs and unclassified balances. A party with no matched invoices can still owe money.

## Context and goals

Users must be able to distinguish waiting, a missing source, an empty filter, a failed request and a previous successful result. A failed fetch must never look like zero debt or zero sales.

## Scope and exclusions

Shared [report frame](../../src/features/tally/report-frame.tsx), [issue classification](../../src/features/tally/report-issue.ts), [empty rules](../../src/features/tally/empty-reports.ts), local pagination and [dashboard boundary](../../src/app/dashboard/error.tsx). Sign-in uses separate [loading](../../src/app/sign-in/loading.tsx) and [error](../../src/app/sign-in/error.tsx) surfaces.

## Decision and flow

1. On initial or unresolved reads show a [report-specific skeleton](../../src/features/tally/components/report-skeleton.tsx). Match the relevant cards, table, chart or bill panel. Keep accessible busy indicators available.
2. Classify the query error and paused status before choosing whether to show previous data. An error with placeholder data cannot present that placeholder as ready.
3. Render [empty guidance](../../src/features/tally/components/report-empty.tsx) only for a successful response. Preserve reset controls for a filtered list and distinguish an empty trend interval from an empty period.
4. Keep a nonblocking next-page failure near the affected list. An unexpected render exception falls through to the route boundary.

## Interfaces and invariants

Malformed nested report data follows the failed-read path. The server omits invalid hydration data, and an invalid API result produces 502. A rejected export or draft leaves the report available. Refresh the report to obtain consistent pages before retrying.

| Condition | User-visible behavior |
| --- | --- |
| No result, request pending | Relevant skeleton while the query resolves |
| 400, 401 or 403 | Block cached content. Offer filter recovery, sign-in or access guidance |
| Paused offline | Explain the connection state. Preserve a valid previous result when safe |
| Temporary failure with valid prior data | Keep values with a visible warning and recovery action |
| Temporary failure without usable data | [Error panel](../../src/features/tally/components/report-error.tsx) with retry where applicable |
| No balance snapshot | Source unavailable, distinct from a snapshot with zero bills |
| No matching parties | Filter-specific hint and reset while global totals stay intact |
| Empty invoice result | Clear the bucket if the window has invoices, otherwise offer a longer period when available |

Only a matching account, report and period may reuse an invoice placeholder during breakdown changes. Balance list placeholders stay on the same side. A selected party's bills never use another party's placeholder.

## Alternatives and trade-offs

Preserving verified results during a transient failure keeps the report useful. The cost is explicit freshness messaging and stricter handling of permission errors. Rendering every query transition as a full skeleton would obscure valid cached data.

## Failure modes and security

A blocking authorization or filter error takes priority over cached data and offline status. Retry the failed read without clearing unrelated rows. Do not expose provider messages, stack traces or financial payloads on the error surface.

## Verification

Run [issue tests](../../src/features/tally/report-issue.test.mjs), [empty-state tests](../../src/features/tally/empty-reports.test.mjs) and the [browser scenarios](../dashboard-operation.md#loading-and-recovery-checks). Fail a first load, a background refresh and a later page independently. Confirm denial hides previously visible data.

## Change and recovery

Update the classifier, renderer, loading layout and corresponding fixture together. When adding failure types, decide whether it is safe to retain the previous result before introducing recovery controls.

## Related RFCs

- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0006 — Report HTTP API](0006-report-api.md)
- [0009 — Receivables](0009-receivables.md)
- [0011 — Sales](0011-sales.md)
- [0015 — Shared UI and component gallery](0015-design-system.md)
- [0016 — Theme and motion](0016-motion.md)
