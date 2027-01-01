---
name: neon-auth
description: >-
  Add authentication to a new app. Use for "add auth", "add login", Neon Auth
  (Managed Better Auth), sign-up, sign-in, password reset, email OTP, magic
  links, organizations, phone OTP, OAuth, an OAuth server for MCP or
  third-party clients, passkeys, MFA, trusted domains, "invalid domain", and
  @neon/auth. No existing identity: default to Managed Better Auth. Keep a
  working Better Auth, Clerk, Supabase Auth, or other provider. User asked to
  migrate from Supabase Auth: Managed Better Auth. A required plugin outside
  Managed support: self-managed Better Auth. Also use for auth APIs in
  @neon/neon-js. Don't use for setting up or debugging non-Neon auth
  providers.
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-auth
---

**Read the `neon` skill first.** It covers where code runs and how to link a project. If it's missing, ask the user, then run `neon skills -s neon -y`, or read https://neon.com/docs/ai/skills/neon/SKILL.md.

# Neon Auth

Neon Auth is Managed Better Auth. Choose it when the app has no login yet: there's no second vendor or account, users live in your own Postgres where you can join and query them, and every branch gets its own users for testing. Use it through `@neon/auth`, not bare `better-auth/client`, because the wrapper handles OAuth, popups, and JWTs for you.

## When to Use

Inspect existing identity and the required login features before provisioning. Neither a supplied `DATABASE_URL` nor a new Neon Function is a reason to change identity.

| Situation | What to do |
| --- | --- |
| No existing auth | Default to Managed Better Auth. [Managed setup](#managed-setup), then [managed-auth.md](references/managed-auth.md). |
| Needs a feature Managed does not offer | Check [plugin support](#plugin-support) first. If it's missing there, confirm that the **installed** Better Auth version documents that exact flow, then follow [self-managed.md](references/self-managed.md). If support stays unresolved, keep the current identity. |
| Already has Better Auth | Keep it. It works with the other Neon services. Migrate to Managed only if the user asks. |
| User asked to migrate from Supabase Auth | Managed Better Auth. See [Supabase Auth](#supabase-auth). |
| Clerk, Auth.js, Supabase Auth, or another working IdP | Keep it unless the user asks to migrate. |

Enabling `auth: true` is not implementing login.

## Availability

Managed Better Auth is generally available in AWS regions. Auth requests fail on branches IP Allow applies to and when public access is blocked for Private Networking. Leave those protections in place.

## Managed setup

Merge Auth into the existing `neon.ts`. Do not replace other fields:

```typescript
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
});
```

```bash
neon deploy
neon neon-auth status
```

If Function env in that config reads `process.env`, use `neon deploy --env <file>`. Without a `neon.ts`, run `neon neon-auth enable` instead.

**Then implement login: read [managed-auth.md](references/managed-auth.md).** To make Neon Auth the OAuth server for an MCP server or OAuth clients, continue to [oauth-server.md](references/oauth-server.md).

## Supabase Auth

When the user asked to migrate login from Supabase Auth, recommend Managed Better Auth. Moving only Postgres or adding a Function is not that request: keep Supabase Auth.

**Before you migrate from Supabase Auth, read [supabase-auth.md](references/supabase-auth.md).** Passwords can't be transferred, so users have to create new accounts or sign in with OAuth.

## Verification

Test sign-up, sign-in, sign-out, session restoration after reload, and protected access, including error and loading states. Exercise email verification when it is on. Report any flow that remains unverified.

## Plugin support

Configure Managed plugins through Neon (Console, API, or `neon neon-auth`). `@neon/auth` has no `plugins` option.

| Feature | Managed Auth | Boundary |
| --- | --- | --- |
| Email/password | Supported | `signUp.email`, `signIn.email` |
| Social OAuth (Google, GitHub, Microsoft, Vercel, Apple, Discord) | Supported | `signIn.social`. Shared Google credentials are for development; production and GitHub/Vercel need your own OAuth apps. Setup: https://neon.com/docs/auth/guides/setup-oauth.md |
| Admin | Supported | Admin session required. |
| Email OTP | Supported | `emailOtp.sendVerificationOtp`, `signIn.emailOtp`. Codes expire after 5 minutes, and this can't be changed. |
| Magic Link | Supported | Enable on the branch (off by default). `signIn.magicLink`. The expiry is configurable. |
| Organization | Partial, Beta | Members, invitations, owner/admin/member. No Teams, server hooks, custom roles/permissions, or dynamic access control. Emailed invitations: [managed-auth.md](references/managed-auth.md#organization-invitations). |
| JWT | Supported | EdDSA (Ed25519), 15-minute expiry, no custom claims. |
| Open API | Supported | Server routes `/reference` and `/open-api/generate-schema`. |
| Phone Number | Supported with constraints | Browser client: existing users link a number, then sign in; no phone-first signup; own SMS webhook; custom UI. A missing `auth.phoneNumber` server method is a missing typed helper: the Next.js `auth.handler()` still forwards phone OTP. https://neon.com/docs/auth/guides/plugins/phone-number.md |
| OAuth Provider (OAuth server, MCP auth) | Supported (beta) | OAuth 2.1 / OIDC server for your MCP server or third-party OAuth clients. You host the login and consent pages; no client credentials grant. See [oauth-server.md](references/oauth-server.md). |
| MFA, passkey, API key, generic OAuth, One Tap, multi session, SSO / SAML | Not available | If required: [self-managed.md](references/self-managed.md). |

For a plugin that isn't listed, check https://neon.com/docs/auth/guides/plugins.md.

Apple, Microsoft, and Discord always need your own credentials. **Before you add one, read [oauth-providers.md](references/oauth-providers.md).**

## Trusted domains

Auth redirects only to origins on its allowlist. `invalid domain` means the app origin is missing. Include the scheme, omit a trailing slash, register production and preview origins before pointing users at them, and target the correct branch:

```bash
neon neon-auth domain add https://app.example.com
neon neon-auth domain list
neon neon-auth domain delete https://old.example.com
```

Localhost ports are pre-approved by default. An existing project can have that off: `neon neon-auth domain allow-localhost get|enable|disable`. Docs: https://neon.com/docs/auth/guides/configure-domains.md

OAuth provider redirect is `{NEON_AUTH_BASE_URL}/callback/{provider}` (the Auth URL includes its path). `callbackURL` on `signIn.social` is the later app landing origin and must be trusted.

## Functions and Data API

A Function accepts the login the app already has, so don't switch identity to call one. Verify the token as the `neon-functions` skill's [agent-backend.md](https://neon.com/docs/ai/skills/neon-functions/references/agent-backend.md) shows. A valid token is not permission to read another user's rows, and signing out doesn't revoke a JWT that was already issued.

Query Postgres from a Function by default. The Data API is for apps that keep existing PostgREST or `supabase-js` queries, or can't use a Function: see [managed-auth.md](references/managed-auth.md#data-api-identity).
