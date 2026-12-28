# Suruchi engineering documentation

Start with [RFC 0001 — Application architecture](architecture.md) for the system diagram, trust boundaries and request lifecycle. For local setup and migrations, start with the [project README](../README.md).

## Module index

These RFCs describe the implementation reviewed at `a03e35f`. The unit of documentation is a product or infrastructure module. Shared components and helpers are covered by their owning module. An implemented RFC records behavior in the repository. It does not certify the state of a hosted project.

| Area | RFC | Read this to understand |
| --- | --- | --- |
| System | [0001 — Application architecture](architecture.md) | How the browser, Next.js, Auth, Postgres and the external bridge interact |
| Access | [0002 — Sign-in and session management](rfcs/0002-authentication.md) | Session cookies, sign-in, sign-out and protected routes |
| Access | [0003 — Profile and user provisioning](rfcs/0003-provisioning.md) | Who can create users and how to handle uncertain outcomes |
| Platform | [0004 — Dashboard shell and navigation](rfcs/0004-navigation.md) | Route ownership, history, deep links and sidebar counts |
| Platform | [0005 — Server rendering, hydration and caching](rfcs/0005-rendering.md) | Initial data, query identity, freshness and cancellation |
| Platform | [0006 — Report HTTP API](rfcs/0006-report-api.md) | Request examples, validation, responses and status codes |
| Platform | [0007 — Tally Bridge and reporting database](rfcs/0007-data-platform.md) | Company scope, SQL permissions, migrations and test isolation |
| Reports | [0008 — Dashboard overview](rfcs/0008-overview.md) | Period comparisons, four headline cards and snapshot dates |
| Reports | [0009 — Receivables](rfcs/0009-receivables.md) | Customer balances, aging and open bills |
| Reports | [0010 — Payables](rfcs/0010-payables.md) | Supplier liabilities, due windows and party selection |
| Reports | [0011 — Sales](rfcs/0011-sales.md) | Invoiced gross, trend selection and product units |
| Reports | [0012 — Purchases](rfcs/0012-purchases.md) | Spend, material mix and the donut denominator |
| Workflows | [0013 — Rankings and invoice drill-down](rfcs/0013-invoices.md) | Group identity, invoice paging and required database fields |
| Workflows | [0014 — CSV exports and copyable drafts](rfcs/0014-exports.md) | Export completeness, CSV safety and editable text |
| Presentation | [0015 — Shared UI and component gallery](rfcs/0015-design-system.md) | Reusable controls, typography and development previews |
| Presentation | [0016 — Theme and motion](rfcs/0016-motion.md) | Theme preference, transitions and reduced motion |
| Presentation | [0017 — Report loading, empty states and recovery](rfcs/0017-report-states.md) | Differentiate missing data, errors, stale values and access loss |
| Platform | [0018 — Bridge ingestion and client deployment](rfcs/0018-bridge-ingestion.md) | EXE authentication, new API and migration conventions, existing receiver installation |
| Reports | [0019 — Customer and supplier ledgers](rfcs/0019-party-ledgers.md) | Closing balances, invoice identity, estimated ageing and rollout |

## Practical guides

- [Dashboard operation](dashboard-operation.md) covers configuration, reconciliation, network diagnosis and browser checks.
- [Database operations](../supabase/README.md) records the existing Tally migration history and targeted procedure. Check it before planning a hosted change.
- [Design system](design-system.md) shows how to use the component library and test responsive layouts.
- [Original data audit](dashboard-plan.md) preserves prototype assumptions and gaps. Use the RFCs for current decisions.

## Maintaining an RFC

1. For a new module or a material design change, copy the [template](rfcs/template.md) to `rfcs/NNNN-short-name.md` using the next free number. Add the module to this table and link dependent RFCs.
2. Start with **Proposed**. Describe the motivation, boundaries, contract, alternatives, risks, tests and recovery path. Identify any decision that still needs review.
3. Use **Implemented** once the behavior is in the codebase. Link to the source and tests. Record outstanding limitations separately from intended work. For a replacement, mark the previous document **Superseded** and link both directions.
4. For every module change, update the affected RFCs and [architecture](architecture.md) together. Describe the system impact or the boundary preserved by a local change. Follow the [module documentation rules](../AGENTS.md#15-module-documentation). Keep commands in the runbooks and link to them.
5. Check Markdown links, diagrams and examples against the changed files. Use synthetic examples. Follow the [engineering checks](../AGENTS.md) for application changes. Verification sections describe checks to perform, not a record of completed runs.
