# RFC 0005 — Server rendering, hydration and caching

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Direct visits should deliver useful report HTML. Repeat visits should reuse account-specific results and avoid polling when the page is hidden or the window loses focus.

## Scope and exclusions

Initial report rendering, hydration, query lifetime and read cancellation. The application does not persist financial query data to local storage or prebuild private reports.

## Decision and flow

1. [InitialReport](../../src/features/tally/initial-report.tsx) runs inside a report-specific Suspense boundary in the dynamic dashboard. It calls the RPC using the verified session.
2. [Initial query construction](../../src/features/tally/initial-query.ts) takes the last value of repeated URL keys. Overview uses only the period. Analytic views start on page one. Balance views start with a party list and `party: null`, even for a deep link.
3. A [payload guard](../../src/features/tally/report-payload.ts) checks the report envelope. A new server QueryClient seeds one query and dehydrates it. Infinite balances use `{ pages: [data], pageParams: [1] }`. The guard is a structural check, not exhaustive row validation.
4. The user-keyed [provider](../../src/features/tally/query-provider.tsx) maintains a browser client across dashboard navigation. A matching key hydrates immediately. A selected party or dialog may trigger additional work.

## Interfaces and invariants

[Cache policy](../../src/features/tally/report-cache.ts) uses `["suruchi-tally", userId, kind, filters]` for ordinary reports. Infinite lists add `"scroll"` and invoice lists include the window end, receipt timestamp and count. Account changes replace the provider.

| Observer | Freshness and automatic refresh |
| --- | --- |
| Main reports and balance lists | Fresh for 30 seconds. Poll every 60 seconds when visible and focused. Stale queries can refresh on mount, focus and active reconnect |
| Invoice scroll list | Seeded with page one, fresh for 60 seconds, inherits active polling |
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
