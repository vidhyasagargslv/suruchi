# Suruchi

Next.js App Router and strict TypeScript scaffold for Suruchi. This phase delivers reusable UI components and a catalogue of their visual states. It does not implement the dashboard or connect to Supabase.

## Run locally

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run dev
```

Open [the component catalogue](http://localhost:3000/components). The catalogue uses example data only. Use its Theme control to preview System, Light, or Dark, and see the [design-system guide](docs/design-system.md) for tokens and motion conventions.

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
