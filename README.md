# Suruchi

Suruchi is a private owner dashboard built with Next.js App Router and strict TypeScript.

## Run locally

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run dev
```

Open [Suruchi](http://localhost:3000/) and sign in with an administrator-provided account. Signed-in users go to `/dashboard`.

The [component catalogue](http://localhost:3000/components) is available only in development. The catalogue uses example data only. Use its Theme control to preview System, Light, or Dark, and see the [design-system guide](docs/design-system.md) for tokens and motion conventions.

## Supabase

Suruchi is configured to work with the existing **Tally** project. Copy `.env.example` to `.env.local` and fill in Tally’s project URL and **publishable key** from [Supabase Connect](https://supabase.com/dashboard/projects). Do not commit `.env.local` or use a secret, service-role key, or database password.

```sh
npm run supabase:check
```

This verifies the project URL and publishable key without querying finance records. The dashboard uses Supabase Auth for sign-in and the signed-in account’s session for read-only report calls through the Supabase Data API. See [Dashboard operation](docs/dashboard-operation.md) for the required access setup. No live role, permission, user or migration is provisioned by the app.

The pinned Supabase CLI is initialized in `supabase/`. See the [local database guide](supabase/README.md) before using any remote migration command, and the [dashboard plan and data audit](docs/dashboard-plan.md) before wiring reports.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Structure

- `src/app/` contains the routes, global design tokens and catalogue.
- `src/components/` contains reusable, typed UI components.
- `reference/SuruchiV3.html` is the design reference only. Next.js does not serve or bundle it.

Prefer server components for presentation and limit client components to interactive controls. Put new example states in the catalogue before wiring them into future dashboard screens.
