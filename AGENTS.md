# Frontend engineering rules

Apply the relevant sections to standalone React and Next.js projects.

## 1. Before editing

- Identify the affected user flow, acceptance criteria and likely failure cases.
- Map every affected module to its RFC in the [module index](docs/README.md#module-index). Read those RFCs and the [application architecture](docs/architecture.md) before changing the module.
- Check `package.json`, the lockfile and CI for versions, package manager and commands.
- Inspect the closest implementation and tests. Follow local conventions and preserve unrelated edits.
- For new apps, default to strict TypeScript and set up lint, typecheck, test and build scripts.

For bridge ingestion, receiver deployment or database migrations, follow [RFC 0018](docs/rfcs/0018-bridge-ingestion.md) and the [database runbook](supabase/README.md). Run `npm run bridge:test` when changing receiver code or installation.

## 2. Architecture

- Keep routes focused on composition. Separate business rules, data access and rendering.
- In new projects, group code by feature. Keep feature-specific components, hooks and tests together.
- Share code when multiple features need the same behavior. Keep shared modules independent of features.

## 3. Types and contracts

- Preserve public props, URLs and API contracts unless the task requires a change.
- In TypeScript, narrow `unknown` at boundaries. Avoid unverified casts and implicit or explicit `any`.
- Validate untrusted data at runtime. Confirm payloads against schemas or actual API definitions.
- Follow project formatting and naming. Never weaken checks or edit generated files to hide errors.

## 4. Components and hooks

- Keep renders pure. Treat props and state as immutable. Use stable item IDs as list keys.
- Prefer composition over growing sets of boolean props. Extract hooks for reusable stateful behavior.
- Handle user actions in event handlers. Reserve Effects for synchronization with external systems.
- Declare Effect dependencies and clean up listeners, timers and connections on change or unmount.

## 5. State ownership

- Keep transient UI state local. Lift it only as far as its consumers require.
- Put shareable filters, sorting and pagination in the URL when appropriate. Exclude sensitive values.
- Reuse the existing data layer. Derive local views during render. Use server totals for paginated data.
- Use global state only for genuinely shared client concerns. Avoid duplicate sources of truth.

## 6. Requests and live updates

- Reuse the project’s API client and authentication flow. Handle HTTP failures and network errors.
- Scope cache keys by identity, tenant and query inputs where relevant. Clear private data on sign-out.
- Cancel obsolete reads or ignore stale responses. Limit automatic retries to transient failures of idempotent requests.
- After writes, update or invalidate affected lists, details and totals. Roll back failed optimistic updates.
- For live data, deduplicate subscriptions, batch rapid refreshes and reconcile missed updates on reconnect.

## 7. Forms and writes

- Validate for immediate feedback. Treat server validation as authoritative.
- Associate errors with fields, focus the first invalid field and preserve correctable input.
- Prevent duplicate submissions. Use the API’s idempotency mechanism when available.
- After an ambiguous timeout, verify the outcome before repeating a non-idempotent write.

## 8. UI and accessibility

- Reuse design tokens and accessible primitives. Prefer native controls with descriptive labels.
- Support keyboard navigation, visible focus, sufficient contrast, zoom and reduced motion.
- Manage focus when dialogs open and close. Announce important status changes to assistive technology.
- Handle loading, empty, error, permission-denied and success states where applicable.

## 9. Next.js only

- Follow the affected route’s App Router or Pages Router conventions. Avoid incidental migrations.
- Check `node_modules/next/dist/docs/` first. If absent, use official docs for the installed version.
- In App Router, default to Server Components. Place `'use client'` at the smallest interactive boundary.
- Keep initial server and client output consistent. Pass only necessary, serializable data to clients.
- Choose caching and revalidation based on freshness and privacy. Never share private responses across users.

## 10. Security

- Keep secrets out of client bundles, public environment variables, URLs and logs. Never persist session tokens in localStorage.
- Enforce authorization on the server for every protected operation, including Server Actions.
- For frontend-only work, flag any gaps in server enforcement. Hiding a control cannot secure an endpoint.
- Render untrusted content as text. Sanitize required rich HTML and restrict untrusted link protocols.

## 11. Performance

- Preserve [server-side report fetching, hydration and cached navigation](docs/rfcs/0005-rendering.md). Check for duplicate reads and unnecessary renders. Poll only while the report is visible and the window has focus.
- Avoid request waterfalls. Fetch independent data concurrently and paginate large results.
- Size images to prevent layout shifts. Lazy-load heavy, noncritical features.
- Profile before adding memoization or virtualization. Verify improvements against the original behavior.

## 12. Recovery and monitoring

- Isolate rendering failures with appropriate error boundaries. Handle async failures at their source.
- Offer actionable recovery without exposing stack traces. Preserve usable data during refresh failures.
- Report unexpected failures through existing monitoring. Redact personal data, credentials and request bodies.

## 13. Tests

- Test observable outcomes. Use unit tests for business rules and integration tests for interactions.
- Add regression coverage for bug fixes. Include relevant failures, permissions and race conditions.
- Cover critical journeys with end-to-end tests where supported. Use isolated fixtures and test accounts.

## 14. Definition of done

- For code changes, run available lint, type checks, relevant tests and a production build. Follow CI requirements.
- For UI changes, exercise the flow at mobile and desktop widths, including keyboard and error paths.
- Check for new console errors, hydration warnings, unexpected requests and broken navigation.
- Verify that every changed module has the documentation updates required by section 15. Link the updated RFCs and architecture sections in the handoff.
- Review the diff for scope, secrets and unintended lockfile changes. Deploy only when explicitly requested.
- Report what changed, checks run, failures and anything unverified. Never claim an unrun check passed.

## 15. Module documentation

- Every module change must update its RFC and [application architecture](docs/architecture.md) in the same change. Include all affected modules when shared behavior changes.
- In each RFC, update the affected decisions, contracts, edge cases, implementation links and verification steps. For a new module, use the [RFC template](docs/rfcs/template.md), assign the next available number and register it in the [module index](docs/README.md#module-index).
- In the architecture document, describe the effect on the relevant responsibility, interaction or data flow. If a change stays inside one module, document the boundary it preserves and link to the RFC for details. Update diagrams when the flow changes.
- Keep related runbooks and the README consistent. Check local links, headings, examples and diagrams against the final implementation. A timestamp or change-log entry alone is insufficient.

## 16. Self-improvement

At the end of each task, compare the instructions you followed with what you verified. Propose a change only when it would help a future agent avoid a concrete problem.

- Add missing prerequisites, constraints, conventions or steps that required independent discovery.
- Correct inaccurate or ambiguous commands, flags, paths, names or instructions that required guesses, retries or workarounds.
- Remove obsolete, contradictory or redundant guidance that no longer helps someone complete the task.

Put task-specific proposals in the relevant skill and shared rules in the nearest applicable repository or package `AGENTS.md`. For each proposal, identify the file and section, explain the observed problem and provide the exact text to add, replace or remove.

Leave proposals for separate review. Do not edit instructions during unrelated work. If the guidance matched the evidence or only stylistic changes remain, propose nothing.

## 17. Code maintainability

- Split components when they mix unrelated responsibilities. Prefer early returns and extract repeated logic once the shared behavior is clear.
- Preserve financial amounts as decimal strings across API boundaries. Use the [shared currency formatters](src/features/tally/format.ts) for display.

## 18. Design system consistency

- Follow the [design system](docs/design-system.md) for controls, typography, spacing, color and motion. Add gallery examples for new shared components.
- Check loading, empty, error and access-denied states in both themes for each new screen.

## 19. Database and migrations

- Add new migrations for schema changes. Preserve applied migrations and check the [target database history](supabase/README.md#hosted-tally) before rollout.
- Test compatibility with existing readers on a disposable database. Document deployment order, verification and recovery steps.

## 20. Dependency management

- Prefer existing tools. Justify new dependencies by the gap they fill, maintenance cost and client bundle impact. Review lockfile changes.

## 21. Technical debt and cleanup

- Remove unused code, styles and redundant queries in the affected scope. For temporary workarounds, document why they exist and when to remove them.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
