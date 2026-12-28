# RFC 0006 — Report HTTP API

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · The default balance POST slugs are customer-ledger and supplier-ledger. Inactive slugs return 404. The ledger RPC also serves overview and sidebar requests.

## Context and goals

Interactive filters, paging and drill-down need an authenticated read API with bounded input, predictable errors and no financial data in HTTP caches.

## Scope and exclusions

The [report handler](../../src/app/api/dashboard/%5Breport%5D/route.ts) and [sidebar handler](../../src/app/api/dashboard/sidebar/route.ts) accept POST requests. Initial server rendering calls the same underlying RPC adapter directly. All of these operations are reads.

## Decision and flow

1. Resolve the report allowlist. [Origin validation](../../src/features/tally/filters.ts) rejects `Sec-Fetch-Site: cross-site`. An absent Origin is accepted. When present, Origin must use HTTP or HTTPS and match the incoming Host or Next.js URL host, including any port.
2. Verify the server session. For a named report, require JSON content type, stream at most 4,096 bytes and parse one object. Normalize the supported fields before passing them to [fetchReportingRpc](../../src/lib/auth/reporting-rpc.ts) with a 12-second RPC timeout.
3. Return the report object directly with `Cache-Control: private, no-store`. The handler and browser reader apply the [shared response contract](../../src/features/tally/report-payload.ts) to each report, including nested lines, bills, trends and rankings. The sidebar handler projects only the two counts.

## Interfaces and invariants

### Request catalogue

All paths are relative to `/api/dashboard/`. The [TypeScript contracts](../../src/features/tally/contracts.ts) define the response fields. Money crosses the API as decimal strings.

| Path | Request fields | Successful response |
| --- | --- | --- |
| `overview` | `period` | `OverviewReport` with both invoice summaries and balance snapshots |
| `receivables`, `payables` | `age`, `search`, `sort`, `order`, `page`, `party`, `billPage` | `OutstandingReport` with totals, filtered parties and optional selected bills |
| `sales`, `purchases` | `period`, `bucket`, `rankBy`, `page`, optional `rankingKey` | `InvoiceReport` with summary, trend, leaders and invoice page |
| `invoice` | `entity` and `id` | `InvoiceDetail` with header, lines and currency |
| `sidebar` | No body required | Two nonnegative safe integers, for example `{"receivables":3,"payables":2}` |

A product ranking request to `POST /api/dashboard/sales` with `Content-Type: application/json` can use this body.

```json
{"period": 90, "rankBy": "item", "page": 1}
```

- Periods are 7, 30 or 90 days. Invalid periods default to 30. The handler rejects page numbers above 10,000 with 400. Missing or invalid lower values default to page 1. The standalone API defaults `rankBy` to `party`. The dashboard explicitly supplies `item` by default.
- A bucket is a calendar date in `YYYY-MM-DD` format. A ranking key, when supplied, must be 64 lowercase hexadecimal characters. Omit it on ordinary requests, including when an earlier response contained `rankingKey: null`.
- Invoice entity must be `sales_invoice` or `purchase_invoice`. Pass the opaque invoice ID from the list, 1–160 characters without control characters.
- The sidebar internally calls overview with `{ sidebarOnly: true, period: 7 }`. [Count extraction](../../src/features/tally/sidebar-counts.ts) requires numeric counts. The dashboard publishes counts directly from validated overview totals.

### Export batches

The four list endpoints accept [exportPages](../../src/features/tally/export-pages.ts) with 1–12 distinct cursors under shared filters, for example `{"period":90,"exportPages":[2,3]}`. A cursor is a page integer from 1 through 10,000. Balance endpoints also accept `{"party":"abc","billPage":2}` entries. Ranked filters, overview and invoice detail are excluded. Invalid batches return 400.

The handler verifies one session and runs at most four reads concurrently with a separate timeout per read. It returns a validated array in request order. A failure aborts remaining work and returns a single error. The usual body limit, origin checks and private cache policy apply.

## Alternatives and trade-offs

POST keeps search input out of request URLs and permits a bounded JSON body. There are two validation layers because the SQL function is also callable by authenticated Data API clients.

## Failure modes and security

| Status | Meaning and recovery |
| --- | --- |
| 400 | Invalid object, invoice selector, ranking key or rejected SQL input. Correct the request |
| 401 | No valid session. Sign in again |
| 403 | Origin rejected, access denied or workspace scope invalid. Check origin, account and company configuration |
| 404 | Unknown report or missing invoice. Refresh the list and verify the selector |
| 413 / 415 | Body too large or wrong content type |
| 502 | Invalid report or sidebar response. Browser validation also rejects malformed successful responses locally |
| 503 | Configuration, verification, RPC or unexpected response failure. Check service availability |

The report handler returns a short `error` string on failure. Sidebar failures have an empty body. [Status mapping](../../src/lib/auth/reporting-rpc-status.ts) shields raw database errors. Keep filter bodies and rows out of diagnostics.

## Verification

Run [filter tests](../../src/features/tally/filters.test.mjs) and [status tests](../../src/lib/auth/reporting-rpc-status.test.mjs). With a test session check a valid request, an array body, an oversized body and a disallowed origin. Verify private response headers on errors too.

## Change and recovery

Keep the name allowlist, parser, SQL dispatcher, response guard and query key in sync. Introduce new response fields compatibly and test old and updated readers before removing a fallback.

## Related RFCs

- [0002 — Sign-in and session management](0002-authentication.md)
- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
