---
name: neon-functions
description: >-
  Use Neon Functions to build or deploy a JavaScript or TypeScript backend
  on a Neon branch. Reuse an existing backend unless a separate service is
  needed. Use for a frontend's first API, CRUD endpoints, webhook handlers,
  and server-side calls that need a private API key. Also use for
  long-running Node.js requests, streaming agents, WebSocket and server-sent
  events (SSE) servers, Discord bots, and MCP servers. Function Triggers run
  a handler on a cron schedule or an Object Storage upload. Triggers include
  "serverless function", "deploy an API", "scheduled function", "on upload",
  "function timeout", "function logs", "Neon Compute", "DDoS protection",
  "rate limiting", and "production hardening". Don't use for live UIs over
  database rows; use neon-realtime.
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-functions
---

**FIRST**: Use the parent `neon` skill for a Neon overview, getting started with Neon, Neon development best practices, and more.

If the `neon` skill is not installed, fetch it from https://neon.com/docs/ai/skills/neon/SKILL.md or, after the user confirms, install it with:

```bash
neon skills -s neon -y
```

# Neon Functions

Each Function runs on a Neon branch at its own public HTTPS URL. On branches with Postgres, Neon injects `DATABASE_URL` and runs the handler in the database's region. Test locally with `neon dev`. For deployments, verify the route and return its invocation URL.

## When to Use

If the app needs a new Node.js backend on Neon, use a Function even for a single short request. One Function can serve several routes with shared middleware. Keep the frontend on its web host.

Use `waitUntil` only for best-effort work after the response. Commit required writes before responding or enqueue them for durable delivery.

## Availability

Check this precondition before setting anything up: Neon Functions is currently available in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, and `aws-ap-southeast-1`. Confirm the user's Neon project is in one of these regions.

## Architecture: Where Functions Fit

- **Existing backend:** reuse its authenticated routes. Add a Function when you need a separate service, such as an API shared with a mobile client or a [streaming agent](#functions-as-an-agent-backend-nextjs-and-similar-frameworks).
- **Client-only app:** resolve the Function URL for each build's target branch, including previews. Call it directly with a short-lived user token and configure CORS for the app's origin.

Authenticate callers and authorize access to protected data in the handler. Verify provider signatures for webhooks and use `parseTriggerDelivery` for Function Triggers.

Prefer a Function, or an existing framework handler, that queries Postgres. Use Data API when the application already uses PostgREST/Supabase-js database calls or is migrating that client.

## Production hardening

Before exposing production routes, read [Production hardening](references/production-hardening.md).

Pick by caller: trusted app server, Function Trigger, or public consumer. Keep long browser streams on the client-direct JWT path unless a verified streaming-compatible proxy is required. Authentication rejects application work; requests to the native URL still reach the Function.

## Setup

Functions are declared in `neon.ts` (see the `neon` skill for the branch-first workflow and `neon.ts` basics). Add `@neon/config` and declare functions under `functions`, keyed by **slug**:

```typescript
// neon.ts
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    todos: {
      // slug: ^[a-z0-9]{1,20}$ — lowercase letters/digits, no hyphens
      name: "todo api", // display label only
      source: "src/index.ts", // entry file, relative to neon.ts
    },
  },
});
```

The slug is the function's permanent identity (it appears in the invocation URL and CLI commands) and can't be changed after the first deploy. Use `name` for a human-readable label.

Default-export a handler that takes a `Request` and returns a `Response` or a promise of one, or an object with a `fetch` method. This Hono example uses the branch's Postgres database and assumes a `todos` table. Add authentication and per-user authorization before deploying it with private data.

```typescript
// src/index.ts
import { Hono } from "hono";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { parseEnv } from "@neon/env";
import { attachDatabasePool } from "@neon/functions";
import config from "../neon";
import { todos } from "./db/schema";

const env = parseEnv(config, ["DATABASE_URL"]);
const pool = new Pool({ connectionString: env.postgres.databaseUrl, max: 5 });
attachDatabasePool(pool);
const db = drizzle(pool);

const app = new Hono();
app.get("/", (c) => c.text("Neon + Hono + Drizzle"));
app.post("/todos", async (c) => {
  const { text } = await c.req.json<{ text: string }>();
  const [row] = await db.insert(todos).values({ text }).returning();
  return c.json(row, 201);
});
app.get("/todos", async (c) => c.json(await db.select().from(todos)));

export default app;
```

Create the `pg` pool at module scope (reused across requests on the same isolate) and keep `max` small (e.g. 5), since each isolate keeps its own pool. Call `attachDatabasePool(pool)` so an idle disconnect is not an `uncaughtException` — see [Connecting to Postgres](#connecting-to-postgres).

`parseEnv(config)` requires _every_ variable the config implies. To validate only some keys, such as just `DATABASE_URL`, see [Validate only the variables a function needs](references/environment-variables.md#validate-only-the-variables-a-function-needs).

## Develop Locally and Deploy

```bash
neon dev      # serves every function in neon.ts with hot reload; injects DATABASE_URL & friends
neon deploy --env <file>   # preferred full deploy from neon.ts; --env is the file Function env is read from
```

Keep `.env` or `.env.local` up to date with every key under `functions.*.env`. `neon env pull` writes Neon-managed vars only; add Function secrets to that file, then pass it as `--env`. `neon deploy --env <file>` loads that file into `process.env` each time, then uploads the declared values. Declare each secret as `{ value: process.env.X, required: true }` (see [Environment Variables](#environment-variables)): an unset required value fails `neon deploy` and `neon dev` before anything changes, and never fails an import of `neon.ts`. Never coerce a missing value to `""` (that uploads `""` and deletes the live key); an empty assignment (`KEY=`) counts as unset.

To deploy a single function without applying `neon.ts`: `neon functions deploy <slug> --src src/index.ts` (`--src` takes either the entry file or a directory containing `index.ts`, `index.mjs`, or `index.js`). That command's `--env` is `KEY=VALUE` (repeatable), not a file path. Use it for a targeted env update. Retrieve the public URL with `neon functions get <slug>` (the `invocation_url` field, of the form `https://<branch_id>-<slug>.compute.<cell>.us-east-2.aws.neon.tech`). Manage with `neon functions list|get|delete`.

When `neon checkout` _creates_ a new branch and a `neon.ts` is present, it applies the policy automatically. Pass `--env <file>` on that create so Function env that reads `process.env` resolves (`neon checkout feat --create --env .env.local`). Existing process env wins over the file. Checking out an existing branch never reconciles it — apply config changes with `neon deploy --env <file>` (add `--update-existing` only after reviewing those changes).

### Native binaries and custom builds

The default deploy bundles `source` into one `index.mjs`, which cannot hold a compiled binary (`sharp` and other Node addons, `.node`, `.so`, `.wasm`, or an executable you spawn). **Before you ship one, read [references/native-binaries.md](references/native-binaries.md)**: it has `externalPackages`, `bundler: "none"`, a custom `bundler`, and why executables must be copied to `/run`.

## Neon Infrastructure as Code (`neon.ts`)

The `functions` block is part of `neon.ts`, Neon's infrastructure-as-code file (see the `neon` skill). Functions are **branch-scoped**: each branch runs its own deployment at its own URL, and checking out an _existing_ branch doesn't redeploy. **Before you change `neon.ts` or tune a function per branch, read [references/neon-ts.md](references/neon-ts.md)** for `neon config status|plan|apply` and the `branch` closure (for example `runtime`).

## Environment Variables

Neon injects branch variables and credentials for enabled services (Postgres, Auth, Data API, Object Storage, AI Gateway). Declare your own secrets and any Realtime sealing secret in `neon.ts`. **Before you add or change a Function secret, read [references/environment-variables.md](references/environment-variables.md)** for the variable table and how required values resolve per branch and in `neon dev`.

## How to get the function URL

In server code, call `functionBaseUrl(slug)` from `@neon/env`. **Before you call a function by URL from code, read [the function URL section](references/environment-variables.md#how-to-get-the-function-url).**

## Connecting to Postgres

Use Drizzle (or another ORM) on node-postgres (`pg`), not Neon's serverless driver. Create one pool **at module scope** with a small `max` (e.g. `5`) and call `attachDatabasePool(pool)` (`@neon/functions` 0.8.0 or later) right after it, or an idle disconnect crashes the isolate. Use `DATABASE_URL_UNPOOLED` for migrations, `LISTEN`/`NOTIFY`, and long transactions. **Before you write database code in a function, read [references/postgres.md](references/postgres.md).**

## Timeouts and Runtime Limits

Functions are long-running but **still serverless**: a request/response runtime, not a background job runner.

- **15 minutes** to the first byte of a response, 15 minutes of silence before an open WebSocket/SSE stream closes, and 15 minutes for `waitUntil` work after the response.
- **Isolates are reused and run in parallel.** Module state is per-isolate and lost on eviction, so persist what matters in Postgres. Clients must reconnect after eviction.
- Node.js 24, 2048 MiB memory, slugs match `^[a-z0-9]{1,20}$`.

**Before you design long-running work, `waitUntil`, or eviction handling, read [references/runtime-limits.md](references/runtime-limits.md).**

## Functions as an Agent Backend (Next.js and Similar Frameworks)

**Don't proxy a long agent stream** through a Next.js route, Remix/SvelteKit/Nuxt action, or similar on Vercel or Netlify: the host cuts it. The browser calls the Function directly with `Authorization: Bearer <short-lived token>` from the identity the app already uses, plus CORS. Build the agent with the Vercel AI SDK or Mastra on the Neon AI Gateway.

> [!WARNING]
> A Neon Function has a **public HTTPS URL — it is reachable by anyone.** A direct client→function call means there is no app backend in front of it to gate access, so **you must authenticate the function yourself.** Verify a JWT against the caller's JWKS, check a shared secret / API key, or reject the request. Never deploy an unauthenticated agent. Browser callers use short-lived user tokens. Server or proxy origin secrets (`X-Secret`) stay server-side; see [Production hardening](references/production-hardening.md).

**Before you build an agent backend or any browser-to-Function call, read [references/agent-backend.md](references/agent-backend.md)** for getting the token from each identity provider, the JWT verification and CORS code, and the two-user test. A valid token is not permission to read another user's rows.

## WebSocket Servers

Upgrade inside `fetch` with `upgradeWebSocket(request)` from `@neon/functions` (Hono: `@neon/functions/hono`), return its `response` unchanged, and authenticate with `?token=` before upgrading. For live UIs over database rows, use the `neon-realtime` skill. **Before you write a WebSocket server, read [references/websockets.md](references/websockets.md).** Every server needs all three:

- **Heartbeat:** an application-level ping about every 25 seconds.
- **Fan-out across isolates (do not skip this):** in-process broadcast works in `neon dev` but silently breaks in production. Poll Postgres by default.
- **Client reconnect:** capped exponential backoff with a fresh token each attempt.

## Server-Sent Events (SSE)

For **server → client** streaming only, SSE is simpler than a WebSocket: return a `Response` whose body is a `ReadableStream` with `Content-Type: text/event-stream`, and the browser's `EventSource` reconnects on its own. The WebSocket rules still apply: a `: ping\n\n` heartbeat every ~25–30s, state in Postgres, and [fan-out across isolates](references/websockets.md#fan-out-across-isolates-do-not-skip-this). Authenticate with `?token=` or a cookie. **Before you write an SSE endpoint, read [references/sse.md](references/sse.md).**

## Function Triggers

A Function Trigger POSTs JSON to your function on a cron (`schedule`) or when an object is created in Object Storage (`storage_object_created`). Declare it in `neon.ts`, apply with `neon deploy`, and authenticate the delivery with `parseTriggerDelivery` (`@neon/functions/triggers`). `parseTrigger` (Hono) and `parseTriggerInvocation` stay schedule-only. Prefer `neon.ts`; CLI and the Neon MCP trigger tools (`list_triggers`, `create_trigger`, …) are the backup.

Trigger routes must not require a user JWT or `X-Secret`; Neon POSTs to the native URL without those. Production caller shapes: [references/production-hardening.md](references/production-hardening.md). Full field list, CLI, MCP, payload, inheritance, and both handler shapes: [references/function-triggers.md](references/function-triggers.md).

## MCP Servers

An [MCP](https://modelcontextprotocol.io) server fits Functions well: MCP's streamable HTTP transport is a plain `POST` on one endpoint (`/mcp`). Use the official `@modelcontextprotocol/sdk` 1.30.0 or later with `WebStandardStreamableHTTPServerTransport` on Hono, build a stateless server and transport per request, and return `405` with `Allow: POST` for GET and DELETE. Use `@hono/mcp` only for a known client that doesn't send the MCP `Accept` headers.

Because the function's URL is public, **authenticate before connecting the transport**: Managed Better Auth as the OAuth server for third-party clients (`@neon/oauth`; see the `neon-auth` skill's [oauth-server.md](https://neon.com/docs/ai/skills/neon-auth/references/oauth-server.md)), or an API-key or session-JWT check for your own callers. Public-consumer edge protection: [references/production-hardening.md](references/production-hardening.md). **Before you build an MCP server, read [references/mcp.md](references/mcp.md).**

## Integrations and Observability

### Built-in branch logs

```bash
neon logs query --branch production --source function --since 1h
```

Logs are scoped to a single branch, so pass `--branch` when the deployed function isn't on the branch you're checked out on. Everything else about logs — the required CLI version, filters, the SDK, and the Loki-compatible read API — is in the parent `neon` skill's **Observability** section.

### Application instrumentation

A function is a long-lived Node.js process running a web-standard request/response handler, so standard Node integration SDKs work unchanged. Initialize them once at module load, gated on an env var so local dev and unconfigured branches stay a no-op, and pass secrets via `--env` or `neon.ts` `env`.

- **Sentry** — error monitoring across the HTTP framework, the function runtime, and an agent's own caught/fallback failures (the long-running case Functions target): see [references/sentry.md](references/sentry.md).
- **Mastra Studio (Mastra Cloud)** — run a Mastra agent on a function and ship its traces to a Studio project for observability: see [references/mastra-studio.md](references/mastra-studio.md).

## Neon Documentation

The Neon documentation is the source of truth and Functions is evolving rapidly, so always verify against the official docs. Any doc page can be fetched as markdown by appending `.md` to the URL or by requesting `Accept: text/markdown`. Find the right page from the docs index (https://neon.com/docs/llms.txt) and the changelog announcements.

## Further Reading

- https://neon.com/docs/compute/functions/overview.md
- https://neon.com/docs/compute/functions/get-started.md
- https://neon.com/docs/compute/functions/deploy.md
- https://neon.com/docs/compute/functions/environment-variables.md
- https://neon.com/docs/compute/functions/reference/neon-ts.md
- https://neon.com/docs/compute/functions/reference/runtime-limits.md
- https://neon.com/docs/compute/functions/authentication.md
- https://neon.com/docs/compute/functions/custom-domains.md
- https://neon.com/docs/cli/triggers.md
- [references/function-triggers.md](references/function-triggers.md)
- [references/native-binaries.md](references/native-binaries.md)
- [references/production-hardening.md](references/production-hardening.md)
