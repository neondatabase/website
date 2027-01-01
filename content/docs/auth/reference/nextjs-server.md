---
title: Next.js Server SDK Reference
subtitle: Server-side authentication API for Next.js with Managed Better Auth
summary: >-
  Managed Better Auth Next.js Server SDK (`@neon/auth/next/server`) provides
  server-side authentication for Next.js apps via React Server Components, API
  routes, middleware, and server actions. Session caching uses a signed HTTP-only
  cookie to reduce Auth Server calls. Use this page to implement or debug
  server-side sign-in, sign-up, route protection, and admin user management in
  Next.js. Covers `createNeonAuth()` configuration, `auth.middleware()`,
  `auth.getSession()`, email/OTP/OAuth sign-in, organization and admin APIs,
  structured upstream error codes, and migration from v0.1.
enableTableOfContents: true
layout: wide
updatedOn: '2027-01-01T14:35:00.030Z'
---

Reference documentation for the Managed Better Auth Next.js server SDK (`@neon/auth/next/server`). This package provides server-side authentication for Next.js applications using React Server Components, API routes, middleware, and server actions.

For client-side authentication, see the [Client SDK reference](/docs/reference/javascript-sdk). For UI components, see the [UI Components reference](/docs/auth/reference/ui-components).

<TwoColumnLayout>

<TwoColumnLayout.Item title="Installation" id="installation">
<TwoColumnLayout.Block>

Install the Managed Better Auth package in your Next.js project using npm, yarn, pnpm, or bun.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```bash
npm install @neon/auth@latest
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Environment variables" id="environment-variables">
<TwoColumnLayout.Block>

Configure these environment variables in your `.env.local` file:

- **NEON_AUTH_BASE_URL** (required): Your Managed Better Auth server URL from the Neon Console
- **NEON_AUTH_COOKIE_SECRET** (required): Secret for signing session cookies (must be 32+ characters for HMAC-SHA256 security)

Generate a secure secret with: `openssl rand -base64 32`

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```bash
# Required: Your Managed Better Auth server URL
NEON_AUTH_BASE_URL=https://your-neon-auth-url.neon.tech

# Required: Cookie secret for session data signing (32+ characters)
NEON_AUTH_COOKIE_SECRET=your-secret-at-least-32-characters-long
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="createNeonAuth()" method="createNeonAuth(config)" id="createneonauth">
<TwoColumnLayout.Block>

Creates a unified auth instance that provides all server-side authentication functionality.

Returns an `auth` object with:

- `handler()` - Creates API route handlers
- `middleware()` - Creates Next.js middleware for route protection
- `getSession()` - Retrieves current session
- [`token()`](#auth-token) - Retrieves a JWT for the signed-in user
- All Better Auth server methods (signIn, signUp, signOut, etc.)

### Parameters

| Parameter                       | Type   | Required | Default               |
| ------------------------------- | ------ | -------- | --------------------- |
| <tt>baseUrl</tt>                | string | ✓        | -                     |
| <tt>cookies.secret</tt>         | string | ✓        | -                     |
| <tt>cookies.sessionDataTtl</tt> | number |          | 300                   |
| <tt>cookies.domain</tt>         | string |          | -                     |
| <tt>cookies.sameSite</tt>       | string |          | `lax`                 |
| <tt>logLevel</tt>               | string |          | `warn`                |
| <tt>logger</tt>                 | object |          | `console` (per level) |

See [Server logging](#server-logging) and [Upstream fetch errors](#upstream-fetch-errors).

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
// lib/auth/server.ts
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
  // logLevel: 'silent',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Server logging" id="server-logging">
<TwoColumnLayout.Block>

Managed Better Auth emits structured logs from the API proxy, middleware, and Better Auth server `fetch` for upstream failures and session issues.

**Defaults:** `logLevel: 'warn'` writes **`error`** and **`warn`** to **`console`**. Set **`logLevel: 'silent'`** to disable all Managed Better Auth `console` output (`'silent'` ignores any custom **`logger`**). Use **`info`** or **`debug`** for more detail during local troubleshooting.

**Custom sink:** Pass a partial **`logger`** object with `error`, `warn`, `info`, and/or `debug` methods. Omitted methods still use `console`. Metadata may include `err` and `detail` for observability tools.

`auth.middleware()` inherits the same resolved logging configuration from `createNeonAuth` (no per-request reconfiguration).

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  logLevel: 'debug',
  logger: {
    warn(message, meta) {
      myLogger.warn({ message, ...meta });
    },
  },
});
```

| <tt>logLevel</tt> | Console output          |
| ----------------- | ----------------------- |
| `silent`          | None                    |
| `error`           | `error` only            |
| `warn` (default)  | `error`, `warn`         |
| `info`            | `error`, `warn`, `info` |
| `debug`           | all levels              |

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.handler()" method="auth.handler()" id="auth-handler">
<TwoColumnLayout.Block>

Creates GET and POST route handlers for the Managed Better Auth API proxy.

Create a catch-all route at `app/api/auth/[...path]/route.ts`. This handles all authentication API calls from your client, including:

- Sign in/sign up requests
- OAuth callbacks
- Session management
- Email verification
- Password reset

### Returns

Object with `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` Next.js route handlers.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
// app/api/auth/[...path]/route.ts
import { auth } from '@/lib/auth/server';

export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.middleware()" method="auth.middleware(options)" id="auth-middleware">
<TwoColumnLayout.Block>

Creates Next.js middleware for session validation and route protection.

The middleware automatically:

- Validates session cookies on each request
- Provides session data to server components
- Redirects unauthenticated users to the login page
- Refreshes session tokens when needed

### Parameters (#parameters-2)

<details>
<summary>View parameters</summary>

| Parameter             | Type     | Required | Default                                             |
| --------------------- | -------- | -------- | --------------------------------------------------- |
| <tt>loginUrl</tt>     | string   |          | `/auth/sign-in`                                     |
| <tt>publicRoutes</tt> | string[] |          | `/api/auth` and the Better Auth UI signed-out views |
| <tt>basePath</tt>     | string   |          | `/api/auth`                                         |

`publicRoutes` adds routes that don't require a session, on top of the defaults. An entry matches the exact path and its subpaths, so `/pricing` also matches `/pricing/enterprise`. `"/"` matches only `/`. An invalid entry throws. `/auth` itself and `/settings/*` stay protected.

`basePath` is the path your auth handler is mounted at. Requests under it skip authentication, and the middleware leaves their session verifiers to the handler. Set it when the handler isn't at `/api/auth`. Adding the path to `publicRoutes` isn't enough, because `publicRoutes` only skips authentication. The value must start with `/`, can't be `/` alone, and can't end with `/` or contain `?` or `#`. Requires `@neon/auth` 0.9.0 or later.

Use the same path for the handler directory, the middleware `basePath`, and the browser client. `createAuthClient()` from `@neon/auth/next` always calls `/api/auth`, so for a custom mount, create the client with `createAuthClient` from `@neon/auth` and the full URL, including the path:

```typescript filename="lib/auth/client.ts"
'use client';

import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';

// Handler at app/api/identity/[...path]/route.ts, middleware basePath: '/api/identity'
export const authClient = createAuthClient('https://app.example.com/api/identity', {
  adapter: BetterAuthReactAdapter(),
});
```

</details>

<NextjsProxyNote/>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript filename="proxy.ts"
import { auth } from '@/lib/auth/server';

export default auth.middleware({
  loginUrl: '/auth/sign-in',
  publicRoutes: ['/']
});

export const config = {
  matcher: [
    // Match all paths except static files
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.getSession()" method="auth.getSession()" id="auth-getsession">
<TwoColumnLayout.Block>

Retrieves the current session in Server Components, Server Actions, and API Routes.

- Returns cached session if available (fast)
- Automatically refreshes expired tokens
- Returns null if no active session

Session data depends on cookies, so a Server Component that calls `auth.getSession()` must render at request time. Read the session in a component wrapped in `<Suspense>`, as in the example. This works whether or not your app enables Next.js [Cache Components](https://nextjs.org/docs/app/getting-started/caching), which current `create-next-app` projects enable by default.

Without `<Suspense>`, `next build` fails with a "Dynamic server usage" error. Don't fix it by exporting `dynamic = 'force-dynamic'`. With Cache Components enabled, that export fails the build with `Route segment config "dynamic" is not compatible with nextConfig.cacheComponents`.

### Returns (#returns-2)

| Field   | Type            | Description                                          |
| ------- | --------------- | ---------------------------------------------------- |
| `data`  | Session \| null | Session with user data, or null if not authenticated |
| `error` | Error \| null   | Error object if session retrieval failed             |

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>
<CodeTabs labels={["Server Component", "Server Action", "API Route"]}>

```typescript
// app/dashboard/page.tsx
import { auth } from '@/lib/auth/server';
import { Suspense } from 'react';

async function Welcome() {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    return <div>Not authenticated</div>;
  }

  return <h1>Welcome, {session.user.name}</h1>;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <Welcome />
    </Suspense>
  );
}
```

```typescript
// app/actions.ts
'use server';
import { auth } from '@/lib/auth/server';
import { redirect } from 'next/navigation';

export async function updateProfile(formData: FormData) {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  // Update user profile...
}
```

```typescript
// app/api/user/route.ts
import { auth } from '@/lib/auth/server';

export async function GET() {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return Response.json({ user: session.user });
}
```

</CodeTabs>
</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.token()" method="auth.token()" id="auth-token">
<TwoColumnLayout.Block>

Call `auth.token()` when your Next.js server needs to call another service on behalf of the signed-in user. The method reads the session cookie from the current request and returns `{ data, error }`. On success, `data.token` is a JWT string.

If TypeScript reports `auth.token` as `unknown` with `@neon/auth` 0.8.2, [upgrade to 0.9.0 or later](#installation).

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript filename="lib/auth/get-jwt.ts"
import 'server-only';
import { auth } from '@/lib/auth/server';

export async function getJwt(): Promise<string> {
  const { data, error } = await auth.token();
  if (error) throw new Error(error.message);
  return data.token;
}
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.signIn.email()" method="auth.signIn.email(credentials)" id="auth-signin-email">
<TwoColumnLayout.Block>

Sign in with email and password. Use in Server Actions for form-based authentication.

### Parameters (#parameters-3)

<details>
<summary>View parameters</summary>

| Parameter         | Type   | Required |
| ----------------- | ------ | -------- |
| <tt>email</tt>    | string | ✓        |
| <tt>password</tt> | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
'use server';
import { auth } from '@/lib/auth/server';
import { redirect } from 'next/navigation';

export async function signIn(formData: FormData) {
  const { data, error } = await auth.signIn.email({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  });

  if (error) return { error: error.message };
  redirect('/dashboard');
}
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.signIn.social()" method="auth.signIn.social(options)" id="auth-signin-social">
<TwoColumnLayout.Block>

Sign in with OAuth provider like Google, GitHub, etc.

### Parameters (#parameters-4)

<details>
<summary>View parameters</summary>

| Parameter            | Type   | Required |
| -------------------- | ------ | -------- |
| <tt>provider</tt>    | string | ✓        |
| <tt>callbackURL</tt> | string |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.signIn.social({
  provider: 'google',
  callbackURL: '/dashboard',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.signIn.emailOtp()" method="auth.signIn.emailOtp(credentials)" id="auth-signin-emailotp">
<TwoColumnLayout.Block>

Sign in with email OTP (one-time password). First call `emailOtp.sendVerificationOtp()` to send the code.

### Parameters (#parameters-5)

<details>
<summary>View parameters</summary>

| Parameter      | Type   | Required |
| -------------- | ------ | -------- |
| <tt>email</tt> | string | ✓        |
| <tt>otp</tt>   | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.signIn.emailOtp({
  email: 'user@example.com',
  otp: '123456',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.signUp.email()" method="auth.signUp.email(credentials)" id="auth-signup-email">
<TwoColumnLayout.Block>

Create a new user account with email and password.

### Parameters (#parameters-6)

<details>
<summary>View parameters</summary>

| Parameter         | Type   | Required |
| ----------------- | ------ | -------- |
| <tt>email</tt>    | string | ✓        |
| <tt>password</tt> | string | ✓        |
| <tt>name</tt>     | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.signUp.email({
  email: 'user@example.com',
  password: 'secure-password',
  name: 'John Doe',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.signOut()" method="auth.signOut()" id="auth-signout">
<TwoColumnLayout.Block>

Sign out the current user. Clears session and authentication tokens.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
'use server';
import { auth } from '@/lib/auth/server';
import { redirect } from 'next/navigation';

export async function signOut() {
  await auth.signOut();
  redirect('/auth/sign-in');
}
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.updateUser()" method="auth.updateUser(data)" id="auth-updateuser">
<TwoColumnLayout.Block>

Update the current user's profile. Password updates require the password reset flow for security.

### Parameters (#parameters-7)

<details>
<summary>View parameters</summary>

| Parameter      | Type                | Required |
| -------------- | ------------------- | -------- |
| <tt>name</tt>  | string \| undefined |          |
| <tt>image</tt> | string \| undefined |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.updateUser({
  name: 'Jane Doe',
  image: 'https://example.com/avatar.jpg',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.changePassword()" method="auth.changePassword(passwords)" id="auth-changepassword">
<TwoColumnLayout.Block>

Change the current user's password.

### Parameters (#parameters-8)

<details>
<summary>View parameters</summary>

| Parameter                    | Type    | Required |
| ---------------------------- | ------- | -------- |
| <tt>currentPassword</tt>     | string  | ✓        |
| <tt>newPassword</tt>         | string  | ✓        |
| <tt>revokeOtherSessions</tt> | boolean |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.changePassword({
  currentPassword: 'old-password',
  newPassword: 'new-password',
  revokeOtherSessions: true,
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.sendVerificationEmail()" method="auth.sendVerificationEmail(options)" id="auth-sendverificationemail">
<TwoColumnLayout.Block>

Send email verification to the current user.

### Parameters (#parameters-9)

<details>
<summary>View parameters</summary>

| Parameter            | Type   | Required |
| -------------------- | ------ | -------- |
| <tt>callbackURL</tt> | string |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.sendVerificationEmail({
  callbackURL: '/dashboard',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Account deletion" id="auth-deleteuser">
<TwoColumnLayout.Block>

Managed Better Auth doesn't support self-service account deletion. The SDK exposes `auth.deleteUser()`, but the managed service returns HTTP 404 and leaves the account in place.

A project administrator can delete a user with the [Neon API](/docs/auth/guides/manage-auth-api#related-auth-endpoints) or the [Neon CLI](/docs/cli/neon-auth#user-delete). Confirm the project, branch, and user ID before deleting the account.

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.emailOtp.sendVerificationOtp()" method="auth.emailOtp.sendVerificationOtp(options)" id="auth-emailotp-sendverificationotp">
<TwoColumnLayout.Block>

Send a one-time password via email. Available when Email OTP authentication is enabled.

### Parameters (#parameters-10)

<details>
<summary>View parameters</summary>

| Parameter      | Type   | Required |
| -------------- | ------ | -------- |
| <tt>email</tt> | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.emailOtp.sendVerificationOtp({
  email: 'user@example.com',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.emailOtp.verifyEmail()" method="auth.emailOtp.verifyEmail(credentials)" id="auth-emailotp-verifyemail">
<TwoColumnLayout.Block>

Verify email with OTP code.

### Parameters (#parameters-11)

<details>
<summary>View parameters</summary>

| Parameter      | Type   | Required |
| -------------- | ------ | -------- |
| <tt>email</tt> | string | ✓        |
| <tt>otp</tt>   | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.emailOtp.verifyEmail({
  email: 'user@example.com',
  otp: '123456',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.listSessions()" method="auth.listSessions()" id="auth-listsessions">
<TwoColumnLayout.Block>

List all active sessions for the current user.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.listSessions();
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.revokeSession()" method="auth.revokeSession(options)" id="auth-revokesession">
<TwoColumnLayout.Block>

Revoke a session using its token. If your UI sends a session ID, look up the matching session on the server with `auth.listSessions()`. Keep the token on the server.

### Parameters (#parameters-12)

<details>
<summary>View parameters</summary>

| Parameter      | Type   | Required |
| -------------- | ------ | -------- |
| <tt>token</tt> | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

In this example, `selectedSessionId` is the ID of the session the signed-in user selected.

```typescript
const { data: sessions, error: listError } = await auth.listSessions();
if (listError) throw listError;

const session = sessions.find((s) => s.id === selectedSessionId);
if (!session) throw new Error('Session not found');

const { data, error } = await auth.revokeSession({
  token: session.token,
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.revokeOtherSessions()" method="auth.revokeOtherSessions()" id="auth-revokeothersessions">
<TwoColumnLayout.Block>

Revoke all sessions except the current one.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.revokeOtherSessions();
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.organization.create()" method="auth.organization.create(data)" id="auth-organization-create">
<TwoColumnLayout.Block>

Create a new organization. Available when the organizations plugin is enabled.

### Parameters (#parameters-13)

<details>
<summary>View parameters</summary>

| Parameter     | Type   | Required |
| ------------- | ------ | -------- |
| <tt>name</tt> | string | ✓        |
| <tt>slug</tt> | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.organization.create({
  name: 'My Organization',
  slug: 'my-org',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.organization.list()" method="auth.organization.list()" id="auth-organization-list">
<TwoColumnLayout.Block>

List the current user's organizations.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.organization.list();
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.organization.inviteMember()" method="auth.organization.inviteMember(options)" id="auth-organization-invitemember">
<TwoColumnLayout.Block>

Invite a member to an organization.

### Parameters (#parameters-14)

<details>
<summary>View parameters</summary>

| Parameter               | Type   | Required |
| ----------------------- | ------ | -------- |
| <tt>organizationId</tt> | string | ✓        |
| <tt>email</tt>          | string | ✓        |
| <tt>role</tt>           | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.organization.inviteMember({
  organizationId: 'org-id',
  email: 'member@example.com',
  role: 'member',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.admin.listUsers()" method="auth.admin.listUsers(options)" id="auth-admin-listusers">
<TwoColumnLayout.Block>

List all users. Available for users with admin role.

### Parameters (#parameters-15)

<details>
<summary>View parameters</summary>

| Parameter       | Type   | Required |
| --------------- | ------ | -------- |
| <tt>limit</tt>  | number |          |
| <tt>offset</tt> | number |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.admin.listUsers({
  limit: 100,
  offset: 0,
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.admin.banUser()" method="auth.admin.banUser(options)" id="auth-admin-banuser">
<TwoColumnLayout.Block>

Ban a user. Available for users with admin role.

### Parameters (#parameters-16)

<details>
<summary>View parameters</summary>

| Parameter       | Type   | Required |
| --------------- | ------ | -------- |
| <tt>userId</tt> | string | ✓        |
| <tt>reason</tt> | string |          |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.admin.banUser({
  userId: 'user-id',
  reason: 'Violation of terms',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="auth.admin.setRole()" method="auth.admin.setRole(options)" id="auth-admin-setrole">
<TwoColumnLayout.Block>

Set a user's role. Available for users with admin role.

### Parameters (#parameters-17)

<details>
<summary>View parameters</summary>

| Parameter       | Type   | Required |
| --------------- | ------ | -------- |
| <tt>userId</tt> | string | ✓        |
| <tt>role</tt>   | string | ✓        |

</details>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
const { data, error } = await auth.admin.setRole({
  userId: 'user-id',
  role: 'admin',
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Upstream fetch errors" id="upstream-fetch-errors">
<TwoColumnLayout.Block>

When the SDK cannot reach your Managed Better Auth server (wrong `baseUrl`, DNS, TLS, timeout), the API proxy returns a synthetic **502** JSON body with a stable **`code`**. Server methods such as `auth.signIn.email()` surface the same codes on **`error.code`** when the failure is transport-related.

| Code              | Typical cause             |
| ----------------- | ------------------------- |
| `NETWORK_DNS`     | Hostname does not resolve |
| `NETWORK_REFUSED` | Connection refused        |
| `NETWORK_TIMEOUT` | Request timed out         |
| `NETWORK_TLS`     | TLS / certificate error   |
| `NETWORK_RESET`   | Connection reset          |
| `NETWORK_ABORT`   | Request aborted           |
| `NETWORK_ERROR`   | Other transport failure   |

Client-visible messages are generic (for example, “Could not resolve authentication server hostname”). Check server logs (set `logLevel: 'debug'`) for `detail` and the raw error.

**Non-transport failures** (unexpected exceptions while handling a response) are **re-thrown** so Next.js error boundaries still receive the original error. HTTP **4xx** upstream responses are logged at **`info`**; **5xx** at **`warn`**.

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
'use server';

import { auth } from '@/lib/auth/server';

export async function signIn(formData: FormData) {
  const { error } = await auth.signIn.email({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  });

  if (error?.code === 'NETWORK_DNS') {
    return { error: 'Check NEON_AUTH_BASE_URL in .env.local' };
  }

  if (error) {
    return { error: error.message };
  }
}
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Performance features" id="performance-features">
<TwoColumnLayout.Block>

### Session caching

Session data is automatically cached in a signed, HTTP-only cookie to reduce API calls to the Auth Server by 95-99%.

- Default cache TTL: 5 minutes (300 seconds)
- Configurable via `cookies.sessionDataTtl`
- Automatic expiration based on JWT `exp` claim
- Synchronous cache clearing on sign-out
- Secure HMAC-SHA256 signing

### Request deduplication

Multiple concurrent `getSession()` calls are automatically deduplicated:

- Single network request for concurrent calls
- 10x faster cold starts
- Reduces server load

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
// First call: Fetches from Auth Server
const { data: session } = await auth.getSession();

// Subsequent calls within TTL: Uses cached data (no API call)
const { data: session2 } = await auth.getSession();
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Configuration reference" id="configuration-reference">
<TwoColumnLayout.Block>

Complete configuration options for `createNeonAuth()`:

| Option                   | Type   | Required | Default   |
| ------------------------ | ------ | -------- | --------- |
| `baseUrl`                | string | Yes      | -         |
| `cookies.secret`         | string | Yes      | -         |
| `cookies.sessionDataTtl` | number | No       | 300       |
| `cookies.domain`         | string | No       | undefined |
| `cookies.sameSite`       | string | No       | `lax`     |
| `logLevel`               | string | No       | `warn`    |
| `logger`                 | object | No       | `console` |

- **baseUrl**: Your Managed Better Auth server URL from the Neon Console
- **cookies.secret**: Secret for HMAC-SHA256 signing (32+ characters)
- **cookies.sessionDataTtl**: Cache TTL in seconds for the signed `session_data` cookie
- **cookies.domain**: For cross-subdomain sessions (for example, ".example.com")
- **cookies.sameSite**: `lax` (default), `strict`, or `none`. `lax` supports OAuth callbacks and top-level cross-site navigations; use `strict` to prevent cross-site sending; use `none` for third-party iframe embedding (requires Secure)
- **logLevel**: `silent`, `error`, `warn`, `info`, or `debug` — see [Server logging](#server-logging)
- **logger**: Optional custom logger; see [Server logging](#server-logging)

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```typescript
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

<TwoColumnLayout.Item title="Project structure" id="project-structure">
<TwoColumnLayout.Block>

Recommended file structure for Next.js with Managed Better Auth:

- `app/api/auth/[...path]/route.ts` - Auth API handlers
- `app/auth/[path]/page.tsx` - Auth views (sign-in, sign-up)
- `app/dashboard/page.tsx` - Protected pages
- `lib/auth/server.ts` - Server auth instance
- `lib/auth/client.ts` - Client auth instance
- `proxy.ts` (Next.js 16+) or `middleware.ts` (earlier versions) - Route protection

<NextjsProxyNote/>

</TwoColumnLayout.Block>
<TwoColumnLayout.Block>

```
app/
├── api/
│   └── auth/
│       └── [...path]/
│           └── route.ts
├── auth/
│   └── [path]/
│       └── page.tsx
├── dashboard/
│   └── page.tsx
├── actions.ts
└── layout.tsx

lib/
└── auth/
    ├── server.ts
    └── client.ts

proxy.ts          # or middleware.ts on Next.js < 16
.env.local
```

</TwoColumnLayout.Block>
</TwoColumnLayout.Item>

</TwoColumnLayout>

## Migration from v0.1

If you're upgrading from Managed Better Auth SDK v0.1, see the [migration guide](/docs/auth/migrate/from-auth-v0.1) for step-by-step instructions.

## Related documentation

- [Client SDK Reference](/docs/reference/javascript-sdk) - Client-side authentication
- [UI Components Reference](/docs/auth/reference/ui-components) - Pre-built auth UI
- [Next.js quick start](/docs/auth/quick-start/nextjs-api-only) - Getting started guide
- [Migration Guide](/docs/auth/migrate/from-auth-v0.1) - Upgrading from v0.1

<NeedHelp/>
