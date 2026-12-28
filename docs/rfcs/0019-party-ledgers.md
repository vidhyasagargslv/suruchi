# RFC 0019 — Customer and supplier ledgers

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented in source

## Context and goals

An on-account receipt reduces the customer's balance even when a bill remains open. Show the Tally closing balance separately from the estimated amount older than 30 days. Preserve the existing two-panel report and mobile sheet.

## Scope and exclusions

The EXE owns read-only XML capture, date confirmation and replay. The dashboard repository owns the [Edge Function](../../supabase/functions/ledger-balances/index.ts), [receiver](../../supabase/functions/ledger-balances/handler.ts), [database writes](../../supabase/migrations/20261228090000_ledger_balance_receiver.sql), [reporting](../../supabase/migrations/20261228090100_ledger_balance_reports.sql) and [report view](../../src/features/tally/outstanding/outstanding-view.tsx). No payment vouchers, confirmed bill allocations, supplier terms or settlement claims are inferred.

## Decision and flow

```mermaid
flowchart LR
  Tally -->|Bulk balances and invoice identities| EXE
  EXE -->|SYSTEM_TOKEN| Receiver[Supabase Edge Function]
  Receiver -->|Server credentials| Stage[Private snapshot parts]
  Stage -->|All parts committed| Current[Active ledger snapshot]
  Current --> FIFO[Ledger reporting SQL]
  Invoices[Existing report_invoices] --> FIFO
  FIFO -->|User session| UI[Party list and invoice history]
```

The bridge confirms the company name, GUID and books date around each capture. It checks the group hierarchy and reads signed closing balances in bulk. Blank balances require explicit zero confirmation. A computed Tally field echoes the period end for every row. In Educational Mode the reader requests day 2 on days 3–30 and the current day otherwise. An absent or mismatched echo fails the run. India business dates determine age. A later capture timestamp never extends the accounting cutoff.

The legacy invoice receiver does not populate a stable party ID on every invoice. A separate slim voucher collection computes `$GUID:Ledger:$PartyLedgerName` in Tally. The bridge sends the resulting ledger GUID with voucher GUID, entity and date. It excludes future, cancelled and optional vouchers. The configured invoice start date bounds history. This index is reread on each capture in windows up to 366 days, halved on timeout or excessive response size. Account for this cost on large companies. No per-party reads occur when a dashboard opens.

## Interfaces and invariants

- POST JSON to `/functions/v1/ledger-balances` under [RFC 0018](0018-bridge-ingestion.md). The server selects the sole source company and checks its name and GUID. Envelopes carry `entity=ledger_balances`, version 1, company, company_guid, snapshot_id (32 lowercase hex characters), as_of_date, captured_at (UTC), part_number, part_count and records. Limits are 400 parts, 250 records per part and 1,000,000 bytes per POST. Balance rows carry guid, name, parent_group, root_group, closing_balance (decimal string) and balance_type (Dr, Cr, Zero). Link rows carry guid, voucher_guid, entity and voucher_date.
- On identical content and date, send the same identity fields with the previous snapshot ID and `unchanged=true` in place of the part fields and records. Confirmation updates freshness only for the current snapshot. A conflict requires a complete snapshot. A 204 acknowledges a durable part. Duplicate parts with different content are refused. A transaction publishes a complete set or leaves the previous pointer untouched.
- [Mode selection](../../src/features/tally/ledger-mode.ts) maps the internal receivables and payables side keys to `customer-ledger` and `supplier-ledger`. These are the dashboard page and POST route suffixes. Direct legacy requests return 404. The [adapter](../../src/lib/auth/reporting-rpc.ts) sends overview, sidebar and both ledger reads to `suruchi_ledger_report`. Other invoice reads use the original RPC. Both require a verified non-anonymous account and one company.
- The default list shows debtor debits or creditor credits. Other directions and zero balances remain available through filters. Age filters select parties without reducing their actual balances or hiding invoices. Sidebar counts include only balances due. The left list has 30 parties per page and the right history has 20 invoices per page. The ledger CSV contains party balances, direction, unclassified amount, estimated overdue and invoice count. Reminder drafts state the ledger amount and date only.
- Join scoped voucher GUID, entity and date, rejecting conflicting source party IDs. Display both types in history. Allocate only sales for customers and purchases for suppliers. For each eligible invoice in descending date and GUID order, allocate the lesser of invoice gross and the nonnegative balance remaining after newer invoices. Day 30 is current. Day 31 contributes the allocated amount to estimated overdue. Age buckets are 0–30, 31–60, 61–90, 91+ and unclassified. Unmatched residuals and balances with missing expected eligible invoice rows remain unclassified. No allocation changes the books.

## Alternatives and trade-offs

This preserves the familiar UI without reconstructing a full accounting statement. FIFO assumes the oldest transactions are cleared first. Returns, opening balances, journals, backdated changes and incomplete history may make estimates inaccurate. Invoice and closing balance feeds can refresh independently. The report includes the latest invoice receipt timestamp in detail cache identity.

## Failure modes and security

Keep privileged credentials on the server. Missing snapshots show a waiting state. An older effective date is flagged even after a recent sync. Never copy a production payload into fixtures. Replaying a failed upload uses the original SQLite parts. Review persistent 409 errors before attempting recovery.

## Verification

Run the [SQL fixture](../../supabase/tests/ledger.sql) and [receiver tests](../../src/lib/bridge/ledger-receiver.test.mjs) using the [rollout guide](../../supabase/README.md#ledger-rollout). Verify day 30 versus 31, a missing invoice, an opposite balance, a changed name, replay, invalid credentials, mobile history and CSV totals. Inspect requests for hidden report slugs. Run the application tests in both build modes.

## Change and recovery

Apply the two SQL migrations in order before enabling this UI. Use the [rollout guide](../../supabase/README.md#ledger-rollout) for keys and rollback. A build with the bill-wise switch enabled restores the previous pair of screens. The two modes are mutually exclusive. The existing Edge Function, outstanding tables and EXE stream remain independent.

## Related RFCs

[Navigation](0004-navigation.md), [Reporting API](0006-report-api.md), [Database](0007-data-platform.md), [Overview](0008-overview.md), [Receiver conventions](0018-bridge-ingestion.md).
