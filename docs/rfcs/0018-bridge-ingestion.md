# RFC 0018 — Bridge ingestion and client deployment

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented for receiver packaging and installation. Proposed convention for future ingestion routes.

## Context and goals

Each client runs a Windows connector against one Tally dataset and a dedicated Supabase project. Keep database history and backend contracts in this repository so a new client can start with an empty project. Preserve the four existing receiver URLs on current installations.

## Scope and exclusions

The Go repository owns read-only Tally extraction, scheduling, retries, SQLite checkpoints and EXE configuration. This repository owns new SQL migrations, receiver contracts, reporting and deployment instructions. The [receiver snapshot](../../supabase/receivers/tally-bridge/handler.ts) comes from the desktop repository’s `docs/supabase-receiver-setup/supabase/functions/tally-bridge`. It includes local working-tree changes. Compare both copies and rerun contract tests before refreshing it. This copy does not identify the version running on any hosted project.

[RFC 0019](0019-party-ledgers.md) implements a separate Supabase Edge Function for closing balances and invoice links.

## Decision and flow

```mermaid
flowchart LR
  EXE[Windows bridge] -->|Existing POST routes| Edge[tally-bridge Edge Function]
  EXE -->|Ledger balances| Ledger[ledger-balances Edge Function]
  Edge --> Write[Restricted receiver RPCs]
  Ledger --> Write
  Write --> DB[(Private tally_bridge schema)]
  Browser -->|Signed-in session| Reports[Next.js dashboard]
  Reports --> Read[Authenticated report RPCs]
  Read --> DB
```

| Existing suffix after `/functions/v1/tally-bridge/` | Entity | Receiver RPC | Maximum records per POST |
| --- | --- | --- | --- |
| `sales-invoices` | `sales_invoice` | `tally_receive_invoice_batch` | 5,000 |
| `purchase-invoices` | `purchase_invoice` | `tally_receive_invoice_batch` | 5,000 |
| `outstandings` | `outstandings` | `tally_receive_outstanding_part` | 250 per part, at most 400 parts |
| `masters` | `masters` | `tally_receive_master_batch` | 250 |

For ledger ingestion use `supabase/functions/ledger-balances/` and deploy by function name. Keep `/api/dashboard/*` for signed-in reads. A new stream must document its exact envelope, data units, identity, limits, replay rules and EXE configuration in its module RFC.

## Interfaces and invariants

1. Accept HTTPS POST with `Content-Type: application/json` and the EXE's `SYSTEM_TOKEN` header. Authenticate before reading the body. No browser session is required. The existing function uses `verify_jwt: false` because the handler authenticates every route. Never disable JWT checks globally.
2. Compare against a server-only `TALLY_SYSTEM_TOKEN` using the [handler's token validation and timing-safe comparison](../../supabase/receivers/tally-bridge/handler.ts). Require 32–200 printable ASCII characters without spaces or commas. Provision independent secrets per client. Both functions in one project share the existing secret and rotate together. Map each enabled EXE stream to its intended token. Verify that proxies preserve the underscore header.
3. Count streamed bytes even without Content-Length. Default ceiling is 1,000,000 bytes including the envelope. Validate UTF-8, JSON, route/entity pairing, dates, record limits and identifiers. Preserve numeric precision through to PostgreSQL using original JSON numeric tokens or a specified decimal-string contract.
4. Resolve tenant and company on the server. Existing invoice RPCs check company name. Masters and outstandings also check GUID. Require both for new streams. Never trust caller-provided scope or database credentials.
5. Call a fixed SQL function using a dedicated server-side client. Limit execution to the backend role, revoke public, anonymous and authenticated access, and keep base tables private. Never use the privileged client for dashboard reads.
6. Return empty HTTP 204 with `Cache-Control: no-store` only after durable acceptance. The EXE regards any 2xx as success. Stage multipart snapshots by scope, stream and snapshot ID. Deduplicate identical part retries, reject conflicting replays and activate only complete validated snapshots. Acknowledging a part does not publish the snapshot.

## Alternatives and trade-offs

Keeping existing ingestion on Supabase isolates it from dashboard deployments. Check hosting limits and retain EXE retry state. The [installer](../../scripts/install-bridge.mjs) stores the existing function outside CLI discovery so routine bulk deploys cannot pick up this copy. Installation and intentional upgrades are separate operations.

## Failure modes and security

Use 401 for bad tokens, 400 for malformed payloads, 413 for oversized requests and 415 for incorrect media types. The reference maps SQL authorization, conflict and validation failures to 403, 409 and 422. Return 503 on missing secrets, timeouts or uncertain writes. Never return database errors or log tokens, request bodies or personal data. Retry the same batch after uncertainty. Preserve the last complete snapshot on failure.

## Verification

Follow the [client runbook](../../supabase/README.md#client-installation). [Installer tests](../../scripts/install-bridge.test.mjs) mock management requests. [Contract tests](../../supabase/receivers/tally-bridge/handler_test.ts) mock RPC responses. For each new stream also test wrong company, duplicate and conflicting delivery, rollback, precision, grants and lost responses against a disposable database. Verify real gateway behaviour separately.

## Change and recovery

Add timestamped files under [supabase/migrations](../../supabase/migrations). Keep applied files immutable. Review schema, indexes, permissions, receiver and reader dependencies. Test clean installation and upgrade from the previous version. Deploy compatible SQL first, receiver second and EXE configuration last. Pause the new stream on failure, retain checkpoints and repair with a forward migration. Never replay the desktop installer over a migrated project. Restore service with a compatible receiver before resuming delivery.

## Related RFCs

- [0006 — Report HTTP API](0006-report-api.md)
- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
