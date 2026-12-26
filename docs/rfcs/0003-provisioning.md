# RFC 0003 — Profile and user provisioning

[Documentation](../README.md) · [Architecture](../architecture.md) · **Status** Implemented

## Context and goals

An existing dashboard user can provision another user from Profile without replacing their own session. This feature grants substantial access.

## Scope and exclusions

The [profile menu](../../src/features/tally/components/account-menu.tsx), [create user modal](../../src/features/tally/components/create-user-modal.tsx) and [server action](../../src/lib/auth/create-user.ts) cover creation. There is no role editor, invitation workflow or separate profile route.

## Decision and flow

1. **Profile → Create user** opens the email and password form. The control is visible to all signed-in dashboard users, including when the server key is missing.
2. The action verifies the current reporting session, checks configuration and passes only validated credentials to a separate server-side admin client.
3. The admin call sets `email_confirm: true`. No confirmation email is sent. The new account can sign in immediately. Session persistence, auto-refresh and URL session detection are disabled for the admin client.
4. The modal handles success, correctable errors and unknown outcomes. **Refresh reports** is a separate profile action that invalidates reporting queries.

## Interfaces and invariants

[Provisioning contract](../../src/lib/auth/user-provisioning.ts) accepts a trimmed email with a domain suffix up to 254 characters and a nonblank password of 8–1,024 characters. Extra caller-supplied roles and metadata are discarded.

| Outcome | Meaning | Next step |
| --- | --- | --- |
| `created` | Auth returned a user ID | Close the dialog and keep the original session |
| `error` | Configuration, access, validation or provider rejection | Correct the field when identified or resolve the configuration |
| `unknown` | Timeout, ambiguous provider failure or missing ID | Check Supabase Auth for the address before retrying |

## Alternatives and trade-offs

Direct creation avoids an invitation dependency. It also bypasses mailbox verification and lets every eligible caller extend workspace access. An administrator-only workflow would require a new server-side permission check.

## Failure modes and security

**Every verified non-anonymous user can create another full-access user when enabled.** The server-only `SUPABASE_SERVICE_ROLE_KEY` is optional for reports. Never expose it to browser code. The admin fetch has a 15-second timeout. An interrupted write may have succeeded. Do not retry automatically.

## Verification

Run [provisioning tests](../../src/lib/auth/user-provisioning.test.mjs). In an isolated project verify missing-key behavior, invalid fields, duplicate email, double submission and an ambiguous timeout. Confirm the creator stays signed in.

## Change and recovery

To disable further creation, remove the server key and restart the application. Review existing accounts separately. Disabling creation does not revoke any user's access. Bootstrap the first account through a project administrator.

## Related RFCs

- [0002 — Sign-in and session management](0002-authentication.md)
- [0005 — Server rendering, hydration and caching](0005-rendering.md)
- [0007 — Tally Bridge and reporting database](0007-data-platform.md)
