# Suruchi

Next.js App Router and strict TypeScript scaffold for Suruchi. This phase delivers reusable UI components and a catalogue of their visual states. The dashboard is not wired to live data yet.

## Run locally

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run dev
```

Open [the component catalogue](http://localhost:3000/components). The catalogue uses example data only. Use its Theme control to preview System, Light, or Dark, and see the [design-system guide](docs/design-system.md) for tokens and motion conventions.

## Supabase

Suruchi is configured to work with the existing **Tally** project. Copy `.env.example` to `.env.local` and fill in Tally’s project URL and **publishable key** from [Supabase Connect](https://supabase.com/dashboard/projects). Do not commit `.env.local` or use a secret, service-role key, or database password.

```sh
npm run supabase:check
```

This verifies the project URL and publishable key against the Supabase API without querying table rows. The server client is initialized on demand with the publishable key. No database migration, Auth flow, or reporting permissions are set up by this change. Add authenticated, appropriately scoped database access before connecting private Tally records.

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
