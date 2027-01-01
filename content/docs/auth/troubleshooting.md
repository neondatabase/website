---
title: Auth troubleshooting
subtitle: Common issues when implementing Managed Better Auth and how to fix them
summary: >-
  Troubleshooting for common Managed Better Auth errors in `@neon/auth` (Next.js
  and React SPA). Covers missing `NEON_AUTH_COOKIE_SECRET`,
  missing `force-dynamic` on server components, `NETWORK_DNS` / `NETWORK_TIMEOUT`
  upstream errors, `Origin` errors when scripts call the
  Auth API directly, OAuth `redirect_uri_mismatch` from misconfigured callback
  URIs, and `error=invalid_code` when the OAuth token exchange fails. Use this page when Managed Better Auth fails at startup, sessions do not persist,
  or OAuth logins loop back to the provider instead of the app.
enableTableOfContents: true
updatedOn: '2026-12-30T14:14:07.223Z'
---

This page covers common issues when integrating [Managed Better Auth](/docs/auth/overview) with `@neon/auth` in Next.js apps and React SPAs.

## Missing NEON_AUTH_COOKIE_SECRET

If your Next.js app throws an error about a missing or invalid cookie secret at startup, the `NEON_AUTH_COOKIE_SECRET` environment variable is either unset or too short. The secret must be at least 32 characters for HMAC-SHA256. Generate one with:

```bash
openssl rand -base64 32
```

See the [Next.js Server SDK reference](/docs/auth/reference/nextjs-server) for the full list of required environment variables.

## Build fails on a page that calls getSession()

`next build` fails on a page that calls `auth.getSession()` with one of these errors:

- `Dynamic server usage`
- `Route segment config "dynamic" is not compatible with nextConfig.cacheComponents`, if the page exports `dynamic = 'force-dynamic'` and the app enables Cache Components

`getSession()` reads cookies, so the page must render at request time. Remove any `force-dynamic` export and read the session in a component wrapped in `<Suspense>`. See [getSession](/docs/auth/reference/nextjs-server#auth-getsession) in the Next.js Server SDK reference for the full pattern.

## Managed Better Auth server logging in the terminal

You may see structured **`warn`** or **`error`** lines in the Next.js server console when the auth proxy cannot reach Managed Better Auth or when session cookies fail validation. This is expected: the SDK defaults to **`logLevel: 'warn'`** (opt-out).

With `@neon/auth` 0.9.0 and later, `next build` doesn't print `[neon-auth]` lines for routes that call `getSession()`, with or without Cache Components. You don't need `await connection()` to silence them.

`@neon/auth` 0.8.2 and earlier log `[neon-auth] Cookie validation error before getSession upstream call` during `next build`, and in production logs when Next.js prerenders a route that calls `getSession()`. The detail depends on whether Cache Components is on:

- With Cache Components: `During prerendering, cookies() rejects when the prerender is complete`
- Without Cache Components: `Dynamic server usage: Route / couldn't be rendered statically because it used cookies`

Next.js stops the prerender at the session read, which is how request-time rendering works. These lines aren't failures, and the build still succeeds. To stop them, upgrade to 0.9.0 or later.

To mute Managed Better Auth console output:

```typescript
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  logLevel: 'silent',
});
```

To investigate further, use **`logLevel: 'debug'`** or a custom **`logger`**. See [Server logging](/docs/auth/reference/nextjs-server#server-logging).

## Upstream NETWORK\_\* errors

Server actions or API routes may return errors with **`code`** values such as **`NETWORK_DNS`**, **`NETWORK_REFUSED`**, or **`NETWORK_TIMEOUT`**. These mean your app could not reach the Auth server at **`NEON_AUTH_BASE_URL`** (typo, wrong branch URL, offline network, or TLS issue).

1. Confirm **`NEON_AUTH_BASE_URL`** in `.env.local` matches the Auth URL in the Neon Console (**Settings** > **Better Auth** > **Project Info**).
2. Restart the dev server after changing env vars.
3. Enable **`logLevel: 'debug'`** and retry; logs include a safe **`detail`** field.

See [Upstream fetch errors](/docs/auth/reference/nextjs-server#upstream-fetch-errors) for the full code list.

## Origin errors from scripts and server-side calls (#origin-errors)

Managed Better Auth checks the `Origin` header on `POST` requests such as sign-up, sign-in, and sign-out. Sign-up always needs it; sign-in and sign-out need it when the request sends cookies, such as a session. Browsers send it for you, and so does the `@neon/auth` Next.js handler. Seed scripts, tests, and server code that call `NEON_AUTH_BASE_URL` directly have to send it themselves. Without a trusted `Origin`, these requests fail. A failed sign-up also makes the next sign-in return `INVALID_EMAIL_OR_PASSWORD`, because the user was never created:

| Response                       | Cause                                                                 |
| ------------------------------ | --------------------------------------------------------------------- |
| `403` `MISSING_OR_NULL_ORIGIN` | `Origin: null`, or no `Origin` header on a request that sends cookies |
| `400` `MISSING_ORIGIN`         | No `Origin` header on sign-up                                         |
| `403` `INVALID_ORIGIN`         | The `Origin` isn't a trusted domain                                   |

Set `Origin` to a trusted domain:

```typescript
const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-in/email`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Origin: 'http://localhost:3000',
  },
  body: JSON.stringify({ email: 'alex@example.com', password: 'AbC123dEf' }),
});
```

Any `localhost` origin is trusted while [localhost access](/docs/auth/production-checklist#localhost-access) is on, which it is by default. Add any other origin as a [trusted domain](/docs/auth/guides/configure-domains), for example with `neon neon-auth domain add https://myapp.com`.

## Session is null after sign-in from a script

A browser stores the session cookie that sign-in sets and sends it on later requests. `fetch` in a script doesn't, so `get-session` returns `null` even after a successful sign-in. Send the cookie yourself, using `res` from the [sign-in example](#origin-errors):

```typescript
// Keep each cookie's name=value pair and drop attributes such as Path and HttpOnly
const cookie = res.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ');

const sessionRes = await fetch(`${process.env.NEON_AUTH_BASE_URL}/get-session`, {
  headers: { Cookie: cookie },
});
const data = await sessionRes.json(); // { session, user }, or null without a valid cookie
```

## Cookies blocked in iframe or cross-site embeds

Cookies that the Next.js server SDK (`createNeonAuth`) sets default to **`SameSite=Lax`**, which allows top-level cross-site navigations such as OAuth callbacks but not third-party **iframe** embeds. If your app runs inside another site's iframe, cookies are not sent and sessions may not persist.

Set `sameSite: 'none'` when creating the auth instance so cookies are sent in a cross-site iframe:

```typescript
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
    sameSite: 'none', // required for third-party iframe contexts (requires HTTPS)
  },
});
```

See [Configuration reference](/docs/auth/reference/nextjs-server#configuration-reference) and the [Next.js quick start](/docs/auth/quick-start/nextjs-api-only).

## Using v0.1 API patterns

If you are upgrading from v0.1, use `createNeonAuth()` + `auth.handler()` instead of the old standalone `authApiHandler()`. See the [migration guide](/docs/auth/migrate/from-auth-v0.1) for details.

## Using useSession() without adapter in React SPA

In a React SPA, `createAuthClient(url)` without an adapter returns a vanilla client with no React hooks. Calling `useSession()` on this client will fail. Either pass `BetterAuthReactAdapter()`, or read the session with `useSession(authClient)` from `@better-auth-ui/react`, which takes any Managed Better Auth client. It reads the session through TanStack Query, so wrap your app in a `QueryClientProvider` (or pass a `queryClient` as the third argument).

```typescript
import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';

const authClient = createAuthClient(url, {
  adapter: BetterAuthReactAdapter(),
});
```

The [TanStack Router quick start](/docs/auth/quick-start/tanstack-router) shows a complete setup with the React adapter.

## Wrong BetterAuthReactAdapter import

The adapter must be imported from a subpath and called as a function:

```typescript
// Wrong
import { BetterAuthReactAdapter } from '@neon/auth';

// Correct
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';
const client = createAuthClient(url, { adapter: BetterAuthReactAdapter() });
```

## Auth UI components are unstyled

Better Auth UI's components are compiled by your app's Tailwind build. If they render without styles, check that your global CSS imports the shadcn/ui theme that `npx shadcn@latest init` adds (`tw-animate-css` and `shadcn/tailwind.css`, plus the theme variables), and that Tailwind scans the folder the components were copied to.

See the [UI Components reference](/docs/auth/reference/ui-components) for complete setup instructions.

## Missing "use client" directive

In Next.js, any component that uses `useSession()` or other React hooks must include `"use client"` at the top of the file. Without it, Next.js treats the file as a server component where React hooks are not available.

## Wrong createAuthClient signature

The `createAuthClient` function has different signatures depending on the import path:

```typescript
// React SPA — import from @neon/auth
import { createAuthClient } from '@neon/auth';
createAuthClient(url);
createAuthClient(url, { adapter: BetterAuthReactAdapter() });

// Next.js — import from @neon/auth/next (no arguments, uses proxy)
import { createAuthClient } from '@neon/auth/next';
createAuthClient();
```

See the [Next.js quick start](/docs/auth/quick-start/nextjs-api-only) and the [React quick start](/docs/auth/quick-start/react) for complete client setup examples.

## OAuth errors (`redirect_uri_mismatch`, blocked consent, redirect loops)

**`redirect_uri_mismatch` from Google (or another provider)**

The authorized redirect URI in the provider's dashboard must match Managed Better Auth's callback route exactly: **`{NEON_AUTH_BASE_URL}/callback/{provider}`** (for example `.../callback/google`). See [Production setup](/docs/auth/guides/setup-oauth#production-setup).

Common mistakes:

- Registering only your marketing site or only the `callbackURL` from `signIn.social()`, instead of **`{NEON_AUTH_BASE_URL}/callback/{provider}`**.
- Using a branch's **`NEON_AUTH_BASE_URL`** in your app while Google still lists redirect URIs for a different branch's Auth base URL.

**Sign-in returns to your app with `error=invalid_code`**

The provider sent the user back with an authorization code, but Managed Better Auth couldn't exchange that code for tokens. No session is created, and your `callbackURL` receives `?error=invalid_code`.

Check the OAuth credentials on the branch your app uses:

- Confirm the client secret belongs to the client ID you configured. Managed Better Auth sends both to the provider when it exchanges the code.
- Confirm you updated the credentials on the same branch whose `NEON_AUTH_BASE_URL` your app uses. Each branch has its own OAuth provider settings, so updating one branch doesn't change another.

To fix the credentials, update the provider with the ID and secret from your provider's dashboard. See [Replace shared Google keys](/docs/auth/guides/setup-oauth#replace-shared-google-keys). Run `neon neon-auth oauth-provider list` to check which client ID a branch uses.

**OAuth succeeds but the user never reaches your app**

Managed Better Auth only redirects to [trusted domains](/docs/auth/guides/configure-domains). Add every origin you use in **`callbackURL`** (including `https://www.example.com` separately if you use www).

**Google consent screen shows an unexpected hostname**

That hostname comes from the OAuth redirect URI (your app vs Managed Better Auth). See [Google OAuth branding](/docs/auth/guides/setup-oauth#google-oauth-branding).

**Google says the app is in Testing / users outside test accounts cannot sign in**

Add testers in Google Cloud Console or publish the OAuth consent screen for production use. See [Google OAuth branding](/docs/auth/guides/setup-oauth#google-oauth-branding).

<NeedHelp/>
