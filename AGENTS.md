# Frontend engineering rules

Apply the relevant sections to standalone React and Next.js projects.

## 1. Before editing

- Identify the affected user flow, acceptance criteria and likely failure cases.
- Check `package.json`, the lockfile and CI for versions, package manager and commands.
- Inspect the closest implementation and tests. Follow local conventions and preserve unrelated edits.
- For new apps, default to strict TypeScript and set up lint, typecheck, test and build scripts.

## 2. Architecture

- Keep routes focused on composition. Separate business rules, data access and rendering.
- In new projects, group code by feature. Keep feature-specific components, hooks and tests together.
- Share code when multiple features need the same behavior. Keep shared modules independent of features.
- Reuse existing tools. Justify new dependencies by the gap they fill and their runtime cost.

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
- Review the diff for scope, secrets and unintended lockfile changes. Deploy only when explicitly requested.
- Report what changed, checks run, failures and anything unverified. Never claim an unrun check passed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
