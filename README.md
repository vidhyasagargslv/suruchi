# Suruchi

Suruchi is a private owner dashboard built with Next.js App Router and strict TypeScript.

## Documentation

Start with the [application architecture](docs/architecture.md) for the system diagram, request sequence and access boundaries. The [module index](docs/README.md) links each dashboard screen, workflow and shared service to its RFC.

- [Dashboard operation](docs/dashboard-operation.md) covers setup, verification and troubleshooting.
- [Report API](docs/rfcs/0006-report-api.md) defines inputs, responses and error handling.
- [Data platform](docs/rfcs/0007-data-platform.md) explains the bridge schema and migration dependencies.
- [RFC template](docs/rfcs/template.md) and [maintenance guide](docs/README.md#maintaining-an-rfc) describe how to document changes.

For new EXE endpoints and schema changes, follow [RFC 0018](docs/rfcs/0018-bridge-ingestion.md). For a fresh client project, use [Client installation](supabase/README.md#client-installation).

The default dashboard requires [ledger rollout](supabase/README.md#ledger-rollout). For the legacy bill-wise screens, set `NEXT_PUBLIC_BILL_OUTSTANDINGS=true` before building.

## Run locally

Use Node.js 22.13 or newer and npm. Configure [Supabase](#supabase) before starting the development server.

```sh
npm ci
npm run dev
```

Open [Suruchi](http://localhost:3000/) and sign in with an administrator-provided account. Signed-in users go to `/dashboard`.

The [component catalogue](http://localhost:3000/components) is available only in development. The catalogue uses example data only. Use its Theme control to preview System, Light, or Dark, and see the [design-system guide](docs/design-system.md) for tokens and motion conventions.

## Supabase

Suruchi is configured to work with the existing **Tally** project. Copy `.env.example` to `.env.local` and fill in Tally’s project URL and **publishable key** from [Supabase Connect](https://supabase.com/dashboard/projects). Never commit `.env.local`. To enable **Profile → Create user**, set `SUPABASE_SERVICE_ROLE_KEY` separately on the server and restart. Every signed-in user can then create accounts with full report access and the same ability to create users.

```sh
npm run supabase:check
```

This verifies the project URL and publishable key without querying finance records. The dashboard uses Supabase Auth for sign-in and the signed-in account’s session for read-only report calls through the Supabase Data API. See [Dashboard operation](docs/dashboard-operation.md) for the required access setup. The app does not apply migrations.

The pinned Supabase CLI is initialized in `supabase/`. Read the [local database guide](supabase/README.md) before using any remote migration command. For changes to a report, check its [module RFC](docs/README.md#module-index) and the [source data limitations](docs/dashboard-plan.md).

## Run database migrations

The app never applies schema changes on startup. SQL files live in [supabase/migrations](supabase/migrations). Run commands from the repository root after `npm ci`. Use the pinned CLI. It defaults to the local stack.

### Local development

Start Docker, then run the following commands. Starting a new stack applies the migrations. On an existing stack, preview pending files before applying them.

```sh
npx --no-install supabase start
npx --no-install supabase db push --dry-run
npx --no-install supabase migration up
npx --no-install supabase migration list
```

Use synthetic data locally. An empty database supports schema tests but needs one source company and a Supabase Auth user to display reports. Stop the stack with `npx --no-install supabase stop`.

### Hosted databases

**Existing Tally already has both reporting optimizations. Do not run a full push against it.** The original bridge is present outside the migration ledger, and the first reporting migration has a different hosted timestamp. See the [migration ledger and targeted procedure](supabase/README.md#hosted-tally) for this project.

For a new project or one with a reconciled history, authenticate with the CLI and set `PROJECT_REF` to the intended Supabase project reference. Check the reference and review the pending migrations against the target before applying anything.

```sh
npx --no-install supabase login
npx --no-install supabase migration list --remote="${PROJECT_REF:?Set PROJECT_REF}"
npx --no-install supabase db push --skip-vault --remote="${PROJECT_REF:?Set PROJECT_REF}" --dry-run
```

If the preview lists only the expected new files, apply them and verify the ledger.

```sh
npx --no-install supabase db push --skip-vault --remote="${PROJECT_REF:?Set PROJECT_REF}"
npx --no-install supabase migration list --remote="${PROJECT_REF:?Set PROJECT_REF}"
```

Run the [report verification steps](docs/dashboard-operation.md#verify) after migration. The CLI uses its own authentication. The app's service-role key is for user creation only.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Structure

- `src/app/` contains the routes, global design tokens and catalogue.
- `src/features/tally/` contains report views, filters, query keys, pagination, animations and CSV exports.
- `src/lib/auth/` verifies sessions, calls the reporting RPC and handles account creation.
- `src/components/` contains reusable, typed UI components.
- `reference/SuruchiV3.html` is the design reference only. Next.js does not serve or bundle it.

Prefer server components for presentation and limit client components to interactive controls. Put new example states in the catalogue before wiring them into future dashboard screens.
