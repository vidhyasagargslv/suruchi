# RFC 0004 — Dashboard shell and navigation

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · The default page slugs are customer-ledger and supplier-ledger. The legacy routes below apply only to bill-wise builds.

## Context and goals

Users move among five reports frequently. They need linkable screens, working browser history and immediate reuse of already loaded results.

## Scope and exclusions

The [dashboard layout](../../src/app/dashboard/layout.tsx), [shell](../../src/features/tally/dashboard-shell.tsx), [screen catalogue](../../src/features/tally/reports.ts) and report selection own navigation. Query freshness and invoice dialog history have separate RFCs.

## Decision and flow

The shell keeps the header and content slot mounted. [Navigation](../../src/features/tally/components/navigation.tsx) renders links, active indicators and counts. The [account menu](../../src/features/tally/components/account-menu.tsx) is keyed by pathname so an open menu or create-user dialog closes on screen changes.

1. A direct load uses the App Router page. Unknown detail slugs return a 404.
2. For ordinary in-dashboard links, [navigation](../../src/features/tally/report-navigation.ts) pushes a different URL into history and scrolls to the top. Modified clicks and new tabs keep native link behavior.
3. [DashboardReport](../../src/features/tally/dashboard-report.tsx) observes the pathname and selects the view. [Filter changes](../../src/features/tally/report-frame.tsx) replace the current URL and remove cleared parameters. Browser Back and Forward restore the corresponding view.
4. The overview publishes validated party counts into the sidebar cache. On another screen a separate observer can request missing or stale counts. A late overview must not overwrite newer counts.

## Interfaces and invariants

| Path | Screen key | Shareable state |
| --- | --- | --- |
| `/dashboard` | `overview` | `period` |
| `/dashboard/receivables` | `receivables` | `age`, `sort`, `order`, `party` |
| `/dashboard/payables` | `payables` | Same balance selections |
| `/dashboard/sales` | `sales` | `period`, `bucket`, `rankBy`, `invoices` |
| `/dashboard/purchases` | `purchases` | Same invoice selections |

Sidebar links carry the period through balance screens and omit the default 30 days. Balance calculations ignore the period. Local search and loaded scroll pages are transient. Sidebar badges count parties, not bills.

## Alternatives and trade-offs

Native history keeps the dashboard provider mounted and avoids repeated server navigation for fresh queries. It requires the route catalogue, direct page resolver and client-side selection to agree.

## Failure modes and security

A route change cannot authorize a read. Every new data request still requires a session. A failed counts query hides the counts. It must not block the report or substitute zero.

## Verification

Check [navigation tests](../../src/features/tally/report-navigation.test.mjs) and [count tests](../../src/features/tally/sidebar-counts.test.mjs). Visit Sales for 90 days, open Payables and then Purchases. Confirm the period survives. Test Back, Forward, a new tab, a reload and an unknown slug.

## Change and recovery

When adding a screen, update the catalogue, page resolver, dynamic view, fallback and query parser together. Check navigation overflow on short screens. Restore ordinary direct links if the mounted navigation path regresses.

## Related RFCs

- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0008 — Dashboard overview](0008-overview.md)
- [0009 — Receivables](0009-receivables.md)
- [0010 — Payables](0010-payables.md)
- [0011 — Sales](0011-sales.md)
- [0012 — Purchases](0012-purchases.md)
- [0013 — Rankings and invoice drill-down](0013-invoices.md)
