---
title: About Managed Better Auth
subtitle: How Neon's managed Better Auth works, when to use it, and what it costs
summary: >-
  Managed Better Auth is a managed authentication service built on Better Auth. It stores
  users, sessions, and OAuth configuration in your database under
  the neon_auth schema, compatible with Row Level Security. This page covers how
  it compares to self-hosting Better Auth, basic SDK usage, use cases, example
  applications, availability, pricing, and migration from Stack Auth.
enableTableOfContents: true
redirectFrom:
  - /docs/neon-auth/how-it-works
  - /docs/neon-auth/best-practices
  - /docs/neon-auth/concepts/backend-integration
  - /docs/neon-auth/concepts/custom-user-data
  - /docs/guides/neon-auth-how-it-works
  - /docs/guides/neon-auth-best-practices
  - /docs/neon-auth/about
updatedOn: '2026-12-18T01:04:32.676Z'
---

Managed Better Auth is the managed authentication service in the Neon backend for apps and agents. It stores users, sessions, and auth configuration directly in your Neon database. When you branch your database, your entire auth state branches with it, so you can test real authentication workflows in preview environments.

- **Identity lives in your database.** All authentication data is stored in the `neon_auth` schema, queryable with SQL and compatible with Row Level Security (RLS) policies.
- **Zero server management.** It runs as a managed REST API service. Configure it in the Console and use the [client SDK](/docs/reference/javascript-sdk) or [server SDK](/docs/auth/reference/nextjs-server) in your app.
- **Auth that branches with your data.** Test sign-up, login, password reset, and OAuth flows in isolated branches without touching production data.

## Set up with your AI editor

<AuthAISetup />

## Built on Better Auth

Managed Better Auth is powered by [Better Auth](https://www.better-auth.com/), which means you get familiar APIs. You can use Better Auth UI components or call auth methods directly to build your own UI.

Managed Better Auth runs Better Auth version **1.7.12**. Use `@neon/auth` **0.8.1 or later**, which uses a Better Auth 1.7.12 client. Apps on older `@neondatabase/auth` versions keep working, so you don't need to upgrade. If you use your own Better Auth client, use Better Auth 1.7 or later.

### When to use Managed Better Auth vs. self-hosting Better Auth

You can also run Better Auth yourself, inside your own app, and store its tables in a Neon database. Both options use the same Better Auth APIs. The difference is who runs the auth server and what you maintain.

|                     | Managed Better Auth                                                                           | Self-hosted Better Auth on Neon                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Auth server         | Neon runs it in the same region as your database                                              | You run it in your app, usually as an API route that calls `betterAuth()`                                                            |
| Auth tables         | Neon creates and upgrades them in the `neon_auth` schema                                      | You generate them with the Better Auth CLI and apply your own migrations                                                             |
| Better Auth version | Neon upgrades it for you                                                                      | You upgrade the package and migrate any schema changes                                                                               |
| Configuration       | Console, Neon CLI, Neon API, or MCP                                                           | Code in your app, plus a secret, a base URL, and a database connection                                                               |
| Branching           | Each branch gets its own users, sessions, configuration, and auth URL                         | Auth tables branch with your data, but you set the auth server URL, secret, and OAuth redirect URLs for each environment             |
| Data API            | Validates Managed Better Auth tokens with no setup                                            | Add the Better Auth JWT plugin and register it as a [custom authentication provider](/docs/data-api/custom-authentication-providers) |
| Plugins and hooks   | A supported subset (see the [roadmap](/docs/auth/roadmap#better-auth-plugins))                | Any Better Auth plugin, hook, or option                                                                                              |
| Email               | Built-in provider, [custom SMTP](/docs/auth/production-checklist#email-provider), or webhooks | You send every email through your own provider                                                                                       |
| OAuth for testing   | Shared Google OAuth credentials for development and pre-production testing only               | You bring your own OAuth credentials                                                                                                 |
| Where it works      | AWS regions, without IP Allow or Private Networking (see [Availability](#availability))       | Anywhere your app runs                                                                                                               |
| Cost                | Included in every plan, up to the plan's MAU limit (see [Pricing](#pricing))                  | Your app's compute, plus database usage on your Neon plan                                                                            |

Choose Managed Better Auth if you want auth that branches with your database and nothing extra to run or upgrade. Self-host Better Auth if you need a plugin, hook, or option Managed Better Auth doesn't support yet, or if your auth code has to run inside your own infrastructure.

For more details on the SDK differences between `@neon/auth` and `better-auth/client`, see [Why use @neon/auth over better-auth/client](https://github.com/neondatabase/neon-js/blob/main/packages/auth/neon-auth_vs_better-auth.md).

As Managed Better Auth evolves, more Better Auth integrations and features will be added. Check the [roadmap](/docs/auth/roadmap) to see what's currently supported and what's coming next.

## Basic usage

Enable Auth in the Neon Console, from the terminal with [`neon neon-auth enable`](/docs/cli/neon-auth#enable) or declaratively with [`neon config add auth`](/docs/cli/config#add), or [with your AI editor](#set-up-with-your-ai-editor), then add authentication to your app.

**For Next.js (server-side):**

See the [Next.js Server SDK reference](/docs/auth/reference/nextjs-server) for complete API documentation.

```typescript filename="lib/auth/server.ts"
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
```

```typescript filename="app/api/auth/[...path]/route.ts"
import { auth } from '@/lib/auth/server';

export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
```

**For React/Vite (client-side):**

See the [Client SDK reference](/docs/reference/javascript-sdk) for complete API documentation. If you want one client for both Managed Better Auth and the Data API, initialize `createClient()` from a single Neon URL as shown in [`createClient()` initialization](/docs/reference/javascript-sdk#initializing).

```typescript filename="src/auth.ts"
import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';

// credentials: 'include' sends the session cookie on cross-origin requests.
export const authClient = createAuthClient(import.meta.env.VITE_NEON_AUTH_URL, {
  adapter: BetterAuthReactAdapter({ fetchOptions: { credentials: 'include' } }),
});
```

For pre-built sign-in and sign-up forms, add [Better Auth UI](/docs/auth/reference/ui-components) with `npx shadcn@latest add @better-auth-ui/auth` and pass the client to its `AuthProvider`:

```tsx filename="src/App.tsx"
import { getSafeRedirectTo } from '@better-auth-ui/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/components/auth/auth-provider';
import { Auth } from '@/components/auth/auth';
import { Toaster } from '@/components/ui/sonner';
import { authClient } from './auth';

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider
        authClient={authClient}
        emailAndPassword={{ requireEmailVerification: false }} // match your branch's setting
        navigate={({ to }) => {
          const path = getSafeRedirectTo(to, window.location.origin);
          window.location.assign(path.startsWith('//') ? '/' : path);
        }}
        Link={({ to: _to, ...props }) => <a {...props} />}
      >
        <Auth view="signIn" />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
```

`navigate` checks the target because the components pass it the URL's `?redirectTo=` value after sign-in; see [Validate redirect targets](/docs/auth/reference/ui-components#validate-redirect-targets).

## Use cases

- **Production authentication**  
  Use Managed Better Auth as the identity system for your app. Store users, sessions, and OAuth configuration directly in Postgres, and pair with RLS for secure, database-centric access control.

- **Preview environments**  
  Test full authentication flows in Vercel previews with real users and sessions

- **Multi-tenant SaaS**  
  Test complex org and role hierarchies safely in isolated branches

- **CI/CD workflows**  
  Run end-to-end auth tests without touching production. The [Neon Create Branch GitHub Action](https://github.com/marketplace/actions/neon-create-branch-github-action) supports retrieving branch-specific auth URLs for testing authentication flows in GitHub Actions workflows.

- **Development workflows**  
  Spin up complete environments instantly with database and auth together

See [Branching authentication](/docs/auth/branching-authentication) for details on how auth branches with your database.

## Example applications

Beyond the quick starts on this site, the [neondatabase/neon-js](https://github.com/neondatabase/neon-js) monorepo ships **more runnable Managed Better Auth and `neon-js` samples** under [`examples/`](https://github.com/neondatabase/neon-js/tree/main/examples), including plugin demos (see [Plugins](/docs/auth/guides/plugins)), Next.js and React apps, cross-subdomain setups, alternative UI stacks, and Data API patterns. Each folder includes its own README (many workflows use **bun** from the repository root). Browse there when you want a full project to clone next to the guides here.

## Availability

Managed Better Auth is currently available for AWS regions only. Azure support is not yet available.

Managed Better Auth isn't supported on projects with [IP Allow](/docs/introduction/ip-allow#ip-allow-and-other-neon-services) or [Private Networking](/docs/guides/neon-private-networking#private-networking-and-other-neon-services) enabled. These controls don't protect Managed Better Auth, and auth requests fail while either is enabled. If IP Allow applies to [protected branches only](/docs/introduction/ip-allow#ip-allow-together-with-protected-branches), you can still use Managed Better Auth on branches that aren't protected.

## Pricing

Managed Better Auth is included in all Neon plans based on Monthly Active Users (MAU):

- **Free**: Up to 60,000 MAU per project
- **Launch**: Up to 1M MAU per project
- **Scale**: Up to 1M MAU per project

An MAU (Monthly Active User) is a unique user who authenticates at least once during a monthly billing period. If you need more than 1M MAU, request an increase in the [console feedback form](https://console.neon.tech/app/settings?modal=feedback&modalparams=%22Neon%20auth%20limit%20increase%22).

See [Neon plans](/docs/introduction/plans#auth) for more details.

## Migration from Stack Auth

If you're using legacy Neon Auth (Stack Auth), your version will continue to work. When you're ready to migrate to Managed Better Auth, see our [migration guide](/docs/auth/migrate/from-legacy-auth).

<NeedHelp/>
