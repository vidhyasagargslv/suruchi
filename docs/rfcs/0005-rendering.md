# RFC 0005 — Server rendering, hydration and caching

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Ledger detail keys include the current snapshot and latest invoice receipt timestamp. The initial side request still seeds only the list.

## Context and goals

Direct visits should deliver useful report HTML. Repeat visits should reuse account-specific results and avoid polling when the page is hidden or the window loses focus.

## Scope and exclusions

Initial report rendering, hydration, query lifetime and read cancellation. The application does not persist financial query data to local storage or prebuild private reports.

## Decision and flow

1. [InitialReport](../../src/features/tally/initial-report.tsx) runs inside a report-specific Suspense boundary in the dynamic dashboard. It calls the RPC using the verified session.
2. [Initial query construction](../../src/features/tally/initial-query.ts) takes the last value of repeated URL keys. Overview uses only the period. Analytic views start on page one. Balance views start with a party list and `party: null`, even for a deep link.
3. A [payload guard](../../src/features/tally/report-payload.ts) checks the report and each nested record before hydration. A new server QueryClient seeds one query and dehydrates it. Infinite balances use `{ pages: [data], pageParams: [1] }`. The [browser reader](../../src/features/tally/read-report.ts) uses the same check for subsequent pages, details and refreshes.
4. The user-keyed [provider](../../src/features/tally/query-provider.tsx) maintains a browser client across dashboard navigation. A matching key hydrates immediately. A selected party or dialog may trigger additional work.

### Query ownership

| Module | Responsibility |
| --- | --- |
| [Provider](../../src/features/tally/query-provider.tsx) | Account scope, client lifetime, focus and default settings |
| [Main report hook](../../src/features/tally/use-tally-report.ts) | Ordinary reads, period-safe placeholders and individual invoice details |
| [Sidebar hooks](../../src/features/tally/use-sidebar-counts.ts) | Publish hydrated counts and fetch standalone counts off the overview |
| [Balance hook](../../src/features/tally/outstanding/use-balances.ts) | Independent list and party bill pagination |
| [Draft hook](../../src/features/tally/outstanding/use-bill-draft.ts) | Collect bills and prepare text for one snapshot and selection |
| [Invoice list](../../src/features/tally/analytics/use-invoice-list.ts) and [ranking](../../src/features/tally/analytics/use-invoice-ranking.ts) | Seed list pages, load matching invoices from the ranked RPC |

The [cache module](../../src/features/tally/report-cache.ts) defines the report prefix used for manual invalidation and the account-scoped keys. The draft cache stays separate. [Cache tests](../../src/features/tally/report-cache.test.mjs) cover key layout and isolation.

## Interfaces and invariants

[Cache policy](../../src/features/tally/report-cache.ts) uses `["suruchi-tally", userId, kind, filters]` for ordinary reports. Infinite lists add `"scroll"` and invoice lists include the window end, receipt timestamp and count. Account changes replace the provider.

| Observer | Freshness and automatic refresh |
| --- | --- |
| Main reports and party lists | Fresh for 30 seconds. Poll every 60 seconds when visible and focused. Stale queries can refresh on mount, focus and active reconnect |
| Invoice scroll list | Seeded by the parent and fresh for that report version. No timer. A new end date, receipt timestamp or count switches keys |
| Selected bills | Fresh for the parent snapshot, keyed by status including capture and activation. No independent timer. A new snapshot loads the selection again |
| Ranked pages and individual invoice details | No periodic timer |
| Sidebar counts | Enabled away from overview, no timer, focus or reconnect refresh |
| Draft collection | Separate key within the provider, immediate garbage collection when unused, no timer or focus refresh |

Inactive browser report entries normally expire after 10 minutes. The activity test uses visibility and window focus. It does not measure time since the last user input. Manual refresh invalidates the `suruchi-tally` prefix.

## Alternatives and trade-offs

Short freshness avoids immediate duplicate reads while bounding how long a revisit can use a fresh entry. Server hydration increases response size. Shared HTTP caching would introduce a risk of cross-account disclosure.

## Failure modes and security

- Unauthorized initial reads redirect. Denials show an access error. Other unsuccessful RPC reads and invalid envelopes leave no seed so the browser can recover.
- [Browser reads](../../src/features/tally/read-report.ts) yield one microtask and check cancellation before sending. A request can also be aborted after dispatch. Cancellation does not prove upstream SQL stopped.
- The default policy retries once for non-report exceptions or report status 500 and above. It does not retry ordinary 4xx report failures. This policy applies to reads only.

## Verification

Run [cache tests](../../src/features/tally/report-cache.test.mjs) and [paging tests](../../src/features/tally/scroll-pages.test.mjs). Use the [network checks](../dashboard-operation.md#diagnosing-network-activity) to distinguish initial reads, stale revisits, secondary queries and same-turn cancellation. Test a hidden tab and a visible unfocused window.

## Change and recovery

Update server and browser key builders together. A mismatch can cause a duplicate first request. If a new payload cannot hydrate safely, omit that seed and let the authenticated client recover. Never reuse another account's query client.

## Related RFCs

- [0004 — Dashboard shell and navigation](0004-navigation.md)
- [0006 — Report HTTP API](0006-report-api.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
