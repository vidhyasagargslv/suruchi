# RFC 0001 — Application architecture

[Documentation](README.md) · [RFC template](rfcs/template.md) · **Status** Implemented

## Context and goals

Suruchi is a private Next.js App Router application for inspecting one Tally company's invoices and outstanding bills. The dashboard needs a useful first render, fast repeat navigation and an explicit distinction between source data freshness and browser cache freshness.

**Both report paths use the signed-in user's session.** The Next.js server calls the applicable authenticated Postgres function directly during rendering. Subsequent browser reads reach the same function through a Next.js route handler.

## Scope and exclusions

The [application](../src/app) owns authentication screens, server rendering and HTTP handlers. [Tally features](../src/features/tally) own report interactions and presentation. [Server libraries](../src/lib/auth) verify identity and call Supabase. [SQL migrations](../supabase/migrations) define the bridge schema and reporting logic. The upstream Tally sender and the hosted project's administrative settings are external.

The default screens are overview, Customer Ledger, Supplier Ledger, sales and purchases. A build-time switch restores the previous bill-wise pair. Account creation is a separate privileged write. The application does not post vouchers, send reminders, reconcile payments or manage a queue of sync jobs.

## Decision and flow

### System boundaries

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI["Report views and filters"]
    Cache["TanStack Query in memory"]
    UI <--> Cache
  end
  subgraph Web["Next.js server"]
    Page["Dashboard layout and initial report"]
    API["Report POST handlers"]
    Ledger["Ledger balance receiver"]
    Session["Session verification"]
    Read["Reporting RPC client"]
    Action["Sign-in and sign-out actions"]
    Create["Create user action"]
  end
  subgraph Backend["Supabase project"]
    Auth["Supabase Auth"]
    RPC["suruchi_report or suruchi_ledger_report"]
    Private["Private reporting helpers and views"]
    Data["tally_bridge data"]
    Ingest["Bridge receiver functions"]
  end
  UI -->|direct visit| Page
  Page -->|HTML and hydrated state| UI
  Cache -->|same-origin reads| API
  Page --> Session
  API --> Session
  Session --> Auth
  Page --> Read
  API --> Read
  Read -->|user session| RPC
  RPC --> Private --> Data
  UI --> Action --> Auth
  UI --> Create
  Create --> Session
  Create -->|server admin client| Auth
  Sender["External Tally sender"] --> Ingest --> Data
  Sender -->|SYSTEM_TOKEN| Ledger -->|Privileged RPC| Data
```

The sender delivers invoices, masters and outstanding snapshot parts independently of browser requests. A refresh reads what the bridge has already accepted. It cannot start a Tally sync.

[RFC 0018](rfcs/0018-bridge-ingestion.md) defines the ingestion boundary. The existing EXE posts to a Supabase Edge Function using `SYSTEM_TOKEN`. This repository packages a copy for new installations. [RFC 0019](rfcs/0019-party-ledgers.md) adds a ledger receiver and verified voucher links. Both Edge Functions use the same machine authentication and restricted receiver RPCs. The dashboard continues to read through user sessions.

### Next.js rendering boundaries

| Entry point | Runs where | Responsibility |
| --- | --- | --- |
| [Sign-in page](../src/app/sign-in/page.tsx) | Server Component | Check the session and redirect an authenticated user |
| [Sign-in form](../src/app/sign-in/form.tsx) | Client Component | Collect credentials, invoke the server action and display feedback |
| [Dashboard layout](../src/app/dashboard/layout.tsx) and report pages | Server Components, dynamic per request | Verify identity, select the initial report and stream the result inside Suspense |
| [Dashboard shell](../src/features/tally/dashboard-shell.tsx) and [report selector](../src/features/tally/dashboard-report.tsx) | Client Components with initial server rendering | Bind navigation, filters and interactive report observers after hydration |
| [Report handlers](../src/app/api/dashboard) | Server | Validate browser reads and return private JSON |
| [Auth actions](../src/lib/auth/actions.ts) and [provisioning](../src/lib/auth/create-user.ts) | Server | Handle credentials, session changes and account creation |

The report selector splits the overview, invoice and outstanding views into separate bundles with server rendering enabled. Streaming can show the shell before report data arrives. The dashboard uses `force-dynamic` and does not depend on a statically generated financial page or a shared partial prerender. The hydrated browser cache explains fast repeat visits.

### Dashboard module boundaries

The shell composes navigation and the account menu. Both use the same account-scoped [query provider](../src/features/tally/query-provider.tsx). It owns the client, focus tracking and defaults. [Cache keys](../src/features/tally/report-cache.ts) keep the same identity across server hydration and client navigation. [RFC 0005](rfcs/0005-rendering.md#query-ownership) maps each observer to its implementation.

| Area | Data and interaction owner | Presentation |
| --- | --- | --- |
| [Shell](rfcs/0004-navigation.md) | Navigation shows report names without counts. The account menu owns refresh, theme, provisioning and sign-out controls | Persistent rail and header |
| [Outstanding balances](rfcs/0009-receivables.md) | The controller owns filters and paging. The selected party and its draft each use a separate query | Summary, filters, table and desktop panel or mobile sheet |
| [Invoices](rfcs/0013-invoices.md) | The ranking controller owns selection, units and the URL dialog. The list owns its paging | Sales rankings, purchase mix and a shared invoice dialog |
| [Motion](rfcs/0016-motion.md) | Report effects animate period changes across distinct Sales and Purchases chart instances. Amount counters track visits separately from query freshness | The streamed comparison panel starts its own counters |

### First visit and subsequent reads

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant A as Supabase Auth
  participant D as Reporting RPC
  B->>N: GET /dashboard/sales?period=90
  N->>A: Verify session with getUser
  A-->>N: Authenticated user
  N-->>B: Dashboard shell and Suspense fallback if pending
  N->>D: sales with normalized filters and user session
  D-->>N: Company-scoped report
  N-->>B: Rendered view and dehydrated query
  B->>B: Hydrate the matching account and filter key
  B->>B: Choose Purchases in the mounted shell
  alt Matching fresh query
    B->>B: Render from memory
  else Missing or stale report
    B->>N: POST /api/dashboard/purchases
    N->>A: Verify session
    N->>D: purchases with normalized filters
    D-->>N: Company-scoped report
    N-->>B: Private JSON response
  end
```

1. [Proxy](../src/proxy.ts) maintains auth cookies. The [dynamic layout](../src/app/dashboard/layout.tsx) verifies access, binds the query provider to the user ID and mounts the persistent shell. The [overview route](../src/app/dashboard/page.tsx) and [report route](../src/app/dashboard/%5Breport%5D/page.tsx) select the initial screen and fallback.
2. [InitialReport](../src/features/tally/initial-report.tsx) resolves session and search parameters together. Request-scoped session reuse avoids repeating the same application check. The server calls the [RPC adapter](../src/lib/auth/reporting-rpc.ts) directly. A successful report with an accepted shape seeds a request-local query client.
3. The [client report selector](../src/features/tally/dashboard-report.tsx) renders the URL-selected view inside the hydration boundary. A fresh match avoids another browser fetch for that report. Sidebar counts, selected bills and expanded invoice details can each require a separate query.
4. An ordinary sidebar click updates browser history inside the mounted dashboard. The [query provider](../src/features/tally/query-provider.tsx) reuses matching data or fetches via the [report handler](../src/app/api/dashboard/%5Breport%5D/route.ts). A hard reload or new tab follows the initial server path again.

### Separate write path

The profile modal submits a Server Action. The server verifies the caller before using a separate admin client to create a confirmed account. This is the only application feature that requires the service-role key. The session and reporting clients use the publishable configuration.

## Interfaces and invariants

### Report validation and reconciliation

The [shared response checks](../src/features/tally/report-payload.ts) run before server hydration, before the report handler returns JSON and before browser reads reach the cache or export code. They check nested records, decimal strings, business dates, timestamps and page sizes. A malformed result cannot seed a query. The browser receives a recoverable 502 for an invalid report response. Sidebar counts have their own narrow contract.

The application requires the compact sidebar and ranked invoice migrations described in [RFC 0007](rfcs/0007-data-platform.md). The active report owns the refresh timer. Its snapshot timestamps or invoice window, receipt time and count determine which detail pages can be reused. A changed version selects a separate cache entry. Manual refresh still invalidates report keys.

[Export collection](../src/features/tally/export-pages.ts) reuses matching scroll pages and sends missing page numbers or bill selections to the same authenticated report handler in bounded groups. A request shares one session check across up to 12 reads, with at most four concurrent SQL RPCs. Each page still requires a database call. CSV encoding and downloads stay in the browser.

The SQL API supports pages 1 through 10,000. The [application limit](../src/features/tally/contracts.ts) bounds scrolling and collection. Oversized HTTP page requests fail with 400. The [export and draft workflow](rfcs/0014-exports.md) checks identities, source timestamps and totals across pages using exact decimal arithmetic. These safeguards detect inconsistent results across separate reads. Only a database snapshot could guarantee a single point in time.

### Ownership of state

| State | Authority | Lifetime and boundary |
| --- | --- | --- |
| Auth identity | Supabase Auth | HTTP-only session cookies, verified for protected work |
| Company, tenant and currency | Reporting SQL | Derived from the sole source company for each report |
| Financial totals and pages | Reporting SQL and [typed payloads](../src/features/tally/contracts.ts) | Decimal amounts cross the boundary as strings. A visible page cannot determine a report total |
| Screen and shareable filters | Path and query string | History restores the report, period and applicable selection |
| Search, focus and editable drafts | Local UI state | No search text or password in the URL |
| Report responses | Request-local server cache, then account-scoped browser memory | Default freshness 30 seconds, inactive retention 10 minutes, active polling 60 seconds with exceptions in RFC 0005 |
| Theme | Browser preference and system setting | Persistent preference contains no financial records |

### Time and accounting boundaries

- Invoice windows end on the current business day in `Asia/Kolkata`. A voucher date describes the transaction. `latestReceivedAt` describes receipt of data and can move on a backfill.
- Ledger mode uses one atomic balance snapshot and a separate invoice feed. The authenticated ledger RPC handles both sides, overview and sidebar counts without reading bill snapshots. The effective date determines estimated FIFO ageing.
- In bill-wise mode receivables and payables each have a snapshot. `asOfDate` governs aging, `capturedAt` records source capture and `activatedAt` records activation. The two sides can refer to different dates.
- A query's `dataUpdatedAt` describes an application cache update. Neither a recent fetch nor a recent voucher certifies full source coverage.
- Invoice header gross, eligible line value and current pending bills have different meanings. A missing bill cannot establish settlement. A missing snapshot cannot establish zero debt.

## Alternatives and trade-offs

A server-only navigation model would repeat work on sidebar changes. A browser-only initial fetch would delay useful content until after hydration. The combined model requires identical query keys and filter defaults on both sides. In-memory reuse ends on a reload.

SQL centralizes scoping and aggregation. It also couples UI capabilities to migration order. Separate requests, including export pages, may observe different source updates.

## Failure modes and security

- **Access policy.** Every verified non-anonymous account can read all reports for the single configured company. The [legacy membership table](rfcs/0007-data-platform.md#reporting-access) is retained for rollback. Editing its rows has no effect on current access. With provisioning enabled every such user can create another full-access account. There is no per-report role or tenant picker. Disable public and anonymous registration in the project.
- **Isolation.** Report HTTP responses are private and uncached. Never use a shared server cache for financial payloads. Account changes replace the provider. Explicit sign-out cancels and clears its queries. Cached data alone cannot establish current permission.
- **Failures.** Missing identity redirects a direct visit to sign-in. Denied access blocks the report. Recoverable initial RPC failures leave the cache unseeded so a browser read can retry. Background failures may preserve prior values with a warning. A rejected request must never appear as zero revenue.
- **Scope guard.** Zero or multiple source companies fail the reporting scope check. Supporting multiple companies would require an explicit authorization model, a company-aware cache key and a database contract change.

## Verification

1. Follow the [local setup](../README.md#run-locally) and [verification runbook](dashboard-operation.md#verify) with synthetic data. A loaded page alone does not verify financial correctness.
2. Load `/dashboard/sales?period=90` directly, visit Purchases and return promptly. Check the same period, one initial report seed and reuse of the fresh Sales entry. Inspect sidebar and detail calls separately.
3. Blur the tab for more than one polling interval. Verify polling stops, then restore focus with stale data and verify recovery. Sign out and verify a second account cannot see the previous cache.
4. Exercise missing snapshots, mixed units, denied access and stale captures. Use the [database checks](../supabase/README.md#hosted-tally) only in the environments specified there.

## Change and recovery

For a new report, trace the change from SQL scope and output through [contracts](../src/features/tally/contracts.ts), [parsers](../src/features/tally/filters.ts), [initial keys](../src/features/tally/initial-query.ts), [payload guards](../src/features/tally/report-payload.ts), [screen catalogue](../src/features/tally/reports.ts) and the browser view. Verify direct and in-app entry. Add its RFC to the [index](README.md).

Roll out compatible database helpers before dependent readers. If a client change regresses, restore a compatible reader while keeping database access restrictions intact. Follow the [recorded Tally ledger](../supabase/README.md#hosted-tally) before any hosted migration. Replaying the baseline against the existing project is unsafe.

## Related RFCs

- [0002 — Sign-in and session management](rfcs/0002-authentication.md)
- [0003 — Profile and user provisioning](rfcs/0003-provisioning.md)
- [0004 — Dashboard shell and navigation](rfcs/0004-navigation.md)
- [0005 — Server rendering, hydration and caching](rfcs/0005-rendering.md)
- [0006 — Report HTTP API](rfcs/0006-report-api.md)
- [0007 — Tally Bridge and reporting database](rfcs/0007-data-platform.md)
- [0017 — Report loading, empty states and recovery](rfcs/0017-report-states.md)
