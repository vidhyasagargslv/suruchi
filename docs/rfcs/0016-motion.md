# RFC 0016 — Theme and motion

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Theme changes should keep the application readable throughout the transition. Decorative motion should respect reduced motion and avoid delaying report navigation.

## Scope and exclusions

Theme bootstrap, preferences, the Molten Ghee transition, Golden Countryside sidebar, sign-in workshop and report effects. Each layer can render without its animation.

## Decision and flow

1. [Theme bootstrap](../../src/components/theme/theme-bootstrap.tsx) resolves the stored choice and system preference. The [store](../../src/components/theme/theme-store.ts) synchronizes theme state with browser changes.
2. [Theme transition](../../src/components/theme/theme-transition.ts) measures the toggle icon before the menu closes. [Wave geometry](../../src/components/theme/ghee-wave.ts) generates complementary masks. Motion's `animateView` coordinates old and new views for 720 ms with immediate interruption.
3. The [sidebar scene](../../src/features/tally/components/golden-countryside.css) has independent day and night layers. The [sign-in workshop](../../src/app/sign-in/workshop.tsx) uses a static illustration with selective motion overlays.
4. [Report motion](../../src/features/tally/motion.ts) starts after the corresponding view is ready. The [counter module](../../src/features/tally/amount-counters.ts) owns first-visit tracking and frame cleanup. The comparison panel starts its own counters to avoid touching separately hydrated markup.

The [invoice view](../../src/features/tally/analytics/invoice-view.tsx) keys the trend by period. Daily and five-day buckets can start on the same date. Reusing those buttons would let CSS interpolate their height while [report motion](../../src/features/tally/motion.ts) scales them, causing spikes. Fresh buttons have their final layout height before measurement. Same-period updates retain the existing CSS transitions.

## Interfaces and invariants

| Effect | Eligibility and fallback |
| --- | --- |
| Theme preference | `suruchi-theme` stores a display preference. Supported choices are system, light and dark |
| Liquid reveal | Requires View Transitions and CSS path clipping. Unsupported or reduced-motion cases switch immediately |
| Sidebar | Decorative desktop artwork yields space to navigation on constrained layouts |
| Workshop | [Capability checks](../../src/app/sign-in/workshop-motion.ts) skip optional effects for devices reporting at most four logical processors or 4 GB of memory. The [motion styles](../../src/app/sign-in/workshop.module.css) require a visible page, at least 761 pixels of width, fast display updates and no reduced-motion preference |
| Skeleton reveal | [Replacement observer](../../src/components/motion/skeleton-reveal.tsx) fades eligible new content for 175 ms only after a visible placeholder. Cached content needs no entry delay |

## Alternatives and trade-offs

Snapshot transitions and decorative overlays add visual continuity but consume rendering resources. Hardware hints are coarse. They cannot guarantee frame rate. Preserve a complete static experience for users who disable motion.

## Failure modes and security

Keep theme preference independent of financial data and authentication. Avoid mutating a child counter before it hydrates. Rapid navigation should never fade another screen's result or leave a stale amount overlay.

## Verification

On Sales and Purchases, load 30D and 90D once to warm the cache. Switch both ways and sample each trend button’s bounding rectangle on animation frames for 450 ms. Every bar should stay within the plot height (allow 1 px for rounding). Check again at mobile width. No button should have an active CSS height transition during the period animation.

Run [theme tests](../../src/components/theme/theme-transition.test.mjs), [preference tests](../../src/components/theme/preferences.test.mjs) and [workshop tests](../../src/app/sign-in/workshop-motion.test.mjs). Check both transition directions, rapid toggling, a hidden tab, reduced motion and the [counter regression check](../dashboard-operation.md#rolling-totals-regression-check).

## Change and recovery

Keep theme application independent of the reveal. If motion causes regressions, use the immediate theme path and static artwork. Recheck first paint and reload in each stored preference.

## Related RFCs

- [0002 — Sign-in and session management](0002-authentication.md)
- [0004 — Dashboard shell and navigation](0004-navigation.md)
- [0015 — Shared UI and component gallery](0015-design-system.md)
- [0017 — Report loading, empty states and recovery](0017-report-states.md)
