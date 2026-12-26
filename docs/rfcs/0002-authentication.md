# RFC 0002 — Sign-in and session management

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

Users must authenticate before financial information is rendered or returned by a handler. An expired session, a configuration problem and an Auth outage need different recovery paths.

## Scope and exclusions

[Sign-in](../../src/app/sign-in/page.tsx), [Server Actions](../../src/lib/auth/actions.ts), cookie handling and the shared reporting session check. Account creation belongs to RFC 0003. SQL enforces its own identity and company checks.

## Decision and flow

1. `/` redirects to `/sign-in`. A verified user visiting sign-in continues to `/dashboard`. The [form](../../src/app/sign-in/form.tsx) submits email and password to `signIn`.
2. The server trims the email, checks length and presence of `@`, and calls Supabase password sign-in. A valid session and non-anonymous user ID are required. Success replaces the current history entry with the dashboard.
3. [Proxy](../../src/proxy.ts) handles session refresh for matching requests with cookies and copies changes to the request and response. [getReportingSession](../../src/lib/auth/reporting-access.ts) uses `getUser()` for protected work and deduplicates checks within a render.
4. The [account menu](../../src/features/tally/components/account-menu.tsx) cancels and clears queries on sign-out. The server requests local sign-out, clears the browser's auth cookies even if the provider is unreachable and redirects to sign-in.

## Interfaces and invariants

| Boundary | Contract |
| --- | --- |
| [Configuration](../../src/lib/supabase/config.ts) | Server project URL and publishable key. HTTPS required outside permitted loopback hosts |
| Sign-in action | Email up to 254 characters, nonempty password up to 1,024. Auth decides whether the credentials are valid |
| [Cookie configuration](../../src/lib/auth/session-config.ts) | `suruchi-auth` and chunks, HTTP-only, SameSite Lax, root path, secure in production |
| Session result | `ok` with client, user ID and display name, or `unauthorized`, `unavailable`, `unconfigured` |

## Alternatives and trade-offs

Verifying the user on the server adds an Auth call but keeps a browser-stored profile or a cookie's presence from becoming the authorization decision. Local sign-out leaves other devices independent.

## Failure modes and security

Invalid credentials get a generic message. Rate limits and provider failures have distinct messages. Protected handlers return 401 for missing identity and 503 for unavailable verification. Keep secrets and tokens out of client state, examples and logs. The dashboard assumes public registration and anonymous sign-ins are disabled.

## Verification

With isolated accounts, open a protected URL signed out, submit invalid credentials, sign in and reload. Sign out, use Back, and open a report endpoint again. Check access is denied and the previous account's data is gone. Simulate missing configuration separately from an invalid password.

## Change and recovery

Change [cookie reads and cleanup](../../src/lib/auth/server.ts) together with proxy handling. If a cookie change strands sessions, restore compatible readers and require re-authentication. Keep server verification enabled during recovery.

## Related RFCs

- [0003 — Profile and user provisioning](0003-provisioning.md)
- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0006 — Report HTTP API](0006-report-api.md)
- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
