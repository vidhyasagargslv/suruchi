# RFC 0015 — Shared UI and component gallery

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

**[Ledger mode](0019-party-ledgers.md)** · Ledger routes use reduced desktop sidebar padding to accommodate the longer labels. The site icon reuses the Suruchi brand mark.

## Context and goals

Five financial screens and the sign-in flow need consistent controls, readable numbers and accessible keyboard behavior at narrow and wide widths.

## Scope and exclusions

[Shared UI](../../src/components/ui), [global styles](../../src/app/globals.css), [brand](../../src/components/brand.tsx) and the [development gallery](../../src/app/components). Tally-specific controls and queries remain in the feature directory.

## Decision and flow

The [shell stylesheet](../../src/features/tally/styles/shell.css) defines the root layout and shared easing. [Account styles](../../src/features/tally/styles/account.css) include menu actions and narrow-screen sizing. [Aging styles](../../src/features/tally/outstanding/aging-breakdown.css) include the meter and responsive legend. The development gallery loads the pour demo styles with its component.

1. Compose shared primitives from typed props, display values and callbacks. Keep feature queries in containers. Use gallery fixtures to preview controls independently of private report data.
2. The dashboard and gallery load the scoped [style entry point](../../src/features/tally/suruchi.css). Sign-in has its own [CSS Module](../../src/app/sign-in/sign-in.module.css). Preserve import order for responsive rules and motion overrides.
3. Use [Amount](../../src/components/ui/amount.tsx) when fitting long values. It accepts formatted text, adds optional break opportunities between groups and exposes an estimated width when `fit` is enabled.
4. Mount [Modal](../../src/components/ui/modal.tsx) for dialogs and sheets. Provide a title, a close action and a focusable trigger.

## Interfaces and invariants

| Surface | Convention |
| --- | --- |
| Body, controls and headings | DM Sans Variable with bold report headings |
| Wordmark | Georgia with serif fallback |
| Financial amounts | Inter Medium 500, tabular numerals via `.money`, labels outside the numeric element |
| Currency | Use [report formatters](../../src/features/tally/format.ts) with the report currency and decimal string |
| Gallery | `/components` and `/components/modal-test` use local examples and return 404 in production |

## Alternatives and trade-offs

Scoped feature styles allow dense financial layouts without making shared primitives dependent on accounting state. Estimated widths reserve space without measuring the DOM on every render. Different fonts, zoom levels and long currency strings still warrant visual checks.

## Failure modes and security

The gallery must use synthetic fixtures. Preserve visible keyboard focus and text alternatives for icon-only controls. Confirm long values remain available at zoom and focus returns after closing a dialog.

## Verification

Use [amount-width tests](../../src/components/ui/amount-width.test.mjs), [modal motion tests](../../src/components/ui/modal-motion.test.mjs) and the [visual regression checklist](../design-system.md#visual-regression-checks). Verify the gallery is unavailable in a production build.

## Change and recovery

Add a fixture with each reusable primitive. Check both themes and mobile before changing shared tokens. Recover an incompatible feature layout using a scoped adjustment while preserving the public component contract.

## Related RFCs

- [0002 — Sign-in and session management](0002-authentication.md)
- [0016 — Theme and motion](0016-motion.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
