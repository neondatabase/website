---
name: neon-functions
description: >-
  Build and deploy a JavaScript or TypeScript backend on Neon. Use for "build
  a backend", "deploy an API", REST API, CRUD endpoints, server-side logic,
  webhooks ("add Stripe"), cron and scheduled jobs, "on upload" processing,
  streaming AI agents, MCP servers, WebSockets, server-sent events (SSE),
  Discord bots, server-side rendering (SSR), "backend for my frontend", "hide
  an API key", and "contact form", even for a single short request. Also use
  for "Neon Functions", "Neon Compute", "serverless function", "host my app",
  Function Triggers, "function timeout", "function logs", "rate limiting",
  "DDoS protection", and "production hardening". Functions run next to
  Postgres and branch with the database. Don't use for non-Neon backends, or
  for live UIs over database rows (use neon-realtime).
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-functions
---

**Read the `neon` skill first.** It covers where code runs and how to link a project. If it's missing, ask the user, then run `neon skills -s neon -y`, or read https://neon.com/docs/ai/skills/neon/SKILL.md.

# Neon Functions

A Neon Function runs JavaScript or TypeScript on your Neon branch, from a single endpoint to a whole app. It gets a public HTTPS URL, scales out under load, and scales to zero when idle.

**Default to Neon Functions for new JavaScript and TypeScript backends on Neon**, even for a single short request. They run in the same availability zone as the database, so the median query round trip is under 2 ms over a pooled connection.

## Availability

Needs a project in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`. A project can't change regions.

If IP Allow covers the branch or the project blocks public connections, a Function can't connect to Postgres. If the Function needs Postgres, tell the user before you build (`references/network-controls.md` in the `neon` skill).

## Architecture: Where Functions Fit

One Function can serve an entire app with multiple routes, middleware, and modules. Export a web-standard `(request: Request) => Response | Promise<Response>` handler or an object with a `fetch(request)` method. With Hono, use `export default app`. Split services into separate Functions when they need independent deployments.

- **Existing apps.** Keep working routes and the current auth provider. New endpoints, webhooks, and jobs go on a Function that the app calls.
- **Client-only apps.** Resolve the Function URL for each build's target branch, including previews. Call it directly with a short-lived user token and configure CORS for the app's origin.
- **Database access.** Query Postgres from the Function.
- **Frontend.** It can stay on Vercel or another host and call the Function. A Function can also serve a static build, such as a Vite app, or a framework with a Fetch-compatible server handler, such as TanStack Start. Read [static-assets.md](references/static-assets.md). Next.js needs a host that runs its server.

## Secure every Function

A Function's URL is public. Never deploy one that reads or changes private data without checking the caller:

- **Users:** verify the JWT, then check that this user may access the row. **Before you write a route for signed-in users, read [agent-backend.md](references/agent-backend.md)** for tokens, JWT verification, and CORS. It applies to every API.
- **Servers:** check a shared secret or API key. Never send it to a browser.
- **Webhooks:** verify the provider's signature.
- **Function Triggers:** use `parseTriggerDelivery`.

**Before production, read [production-hardening.md](references/production-hardening.md)** for rate limits and DDoS protection.

## Setup

Install `@neon/config` and declare Functions in `neon.ts`, keyed by **slug**:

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

The slug is part of the URL and can't be changed after the first deploy. Use `name` for a human-readable label.

### An API with Hono and Postgres

This example assumes a Drizzle schema with a `todos` table. Its data is public: add the checks from [Secure every Function](#secure-every-function) before you store private data.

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
app.post("/todos", async (c) => {
  const body = await c.req.json<{ text?: unknown }>().catch(() => null);
  const text = body?.text;
  if (typeof text !== "string" || text.length < 1 || text.length > 500) {
    return c.json({ error: "text must be 1 to 500 characters" }, 400);
  }
  const [row] = await db.insert(todos).values({ text }).returning();
  return c.json(row, 201);
});
app.get("/todos", async (c) => c.json(await db.select().from(todos).limit(100)));

export default app;
```

- **Use `pg`, not Neon's serverless driver.** A Function stays up across requests, so a pool pays off.
- **Create one pool at module scope** with a small `max`, because each isolate has its own.
- **Call `attachDatabasePool(pool)` right after it.** Without it, an idle disconnect crashes the isolate.
- **Use `DATABASE_URL_UNPOOLED`** for migrations, `LISTEN`/`NOTIFY`, and long transactions.

**For more on connections, read [postgres.md](references/postgres.md).**

### Function templates

Before writing a Function from scratch, run `neon functions templates list`. Add a match with `neon functions new <template> -y`, or read its code as a reference ([template docs](https://neon.com/docs/compute/functions/templates.md)).

## Develop Locally and Deploy

```bash
neon dev                    # serves every Function in neon.ts with hot reload and the branch's variables
neon deploy --env <file>    # deploys everything in neon.ts; Function secrets are read from <file>
```

To deploy one Function without applying `neon.ts`, run `neon functions deploy <slug> --src src/index.ts`. Its `--env` takes `KEY=VALUE`, not a file.

After a deploy, get the URL with `neon functions get <slug>` (`invocation_url`), call the changed route, and give the user the URL.

### Release to production

Each branch has its own deployment and URL. Pushing to git or deploying the frontend doesn't deploy a Function. Release when the user asks for it, before the frontend that calls it. Apply schema migrations to the production branch first, then:

```bash
neon config plan --branch <production-branch> --env <production-env-file>
neon deploy --branch <production-branch> --env <production-env-file> --no-env-pull
neon functions get <slug> --branch <production-branch>   # the production URL
```

Register webhooks with the production URL, and tell the user if you haven't released yet.

### Native binaries and custom builds

The default deploy bundles `source` into one `index.mjs`, which can't hold a compiled binary (`sharp` and other Node addons, `.node`, `.so`, `.wasm`, or an executable you spawn). **Before you ship one, read [native-binaries.md](references/native-binaries.md).** It covers `externalPackages`, `bundler: "none"`, custom bundlers, and how to run an executable.

## Environment Variables

Neon injects the variables of every enabled service. Declare your own secrets and the Realtime secret in `neon.ts`. To call another Function, use `functionBaseUrl(slug)` from `@neon/env`. **Before you do either, read [environment-variables.md](references/environment-variables.md).**

## Timeouts and Runtime Limits

- **15 minutes** to the first byte of a response, 15 minutes of silence before an open WebSocket or SSE stream closes, and 15 minutes for `waitUntil` work after the response.
- **Isolates are reused and run in parallel.** Module state is per isolate and lost on eviction, so persist what matters in Postgres. Clients must reconnect after eviction.
- **Node.js 24, 2048 MiB memory.**
- **`waitUntil` from `@neon/functions` is best effort.** Commit required writes before you respond. For background work that needs retries, use a queue such as Upstash QStash to call a Function, and make the handler safe to run twice.

**Before you design long-running work or eviction handling, read [runtime-limits.md](references/runtime-limits.md).**

## Functions as an Agent Backend

**Don't proxy a long agent stream** through an app route on another host, which can cut it off. The browser calls the Function directly with `Authorization: Bearer <short-lived token>` from the identity the app already uses, plus CORS. Build the agent with the Vercel AI SDK or Mastra on the Neon AI Gateway.

**Before you build an agent backend or any browser-to-Function call, read [agent-backend.md](references/agent-backend.md)** for getting the token from each identity provider, the JWT verification and CORS code, and the two-user test.

## WebSocket Servers

Upgrade inside `fetch` with `upgradeWebSocket(request)` from `@neon/functions` (Hono: `@neon/functions/hono`), return its `response` unchanged, and authenticate with `?token=` before upgrading. For live UIs over database rows, use the `neon-realtime` skill. **Before you write a WebSocket server, read [websockets.md](references/websockets.md).** Every server needs all three:

- **Heartbeat:** an application-level ping about every 25 seconds.
- **Fan-out across isolates (do not skip this):** in-process broadcast works in `neon dev` but silently breaks in production. Poll Postgres by default.
- **Client reconnect:** capped exponential backoff with a fresh token each attempt.

## Server-Sent Events (SSE)

SSE needs the same three rules as a WebSocket server, but `EventSource` reconnects on its own. Authenticate with `?token=` or a cookie. **Before you write an SSE endpoint, read [sse.md](references/sse.md).**

## Function Triggers

A Function Trigger POSTs JSON to a Function on a cron (`schedule`) or when an object is created in Object Storage (`storage_object_created`). Declare it under `triggers` in `neon.ts`, and check each delivery with `parseTriggerDelivery` from `@neon/functions/triggers`. Don't put these routes behind a user JWT or a shared secret, because Neon sends neither. **Before you write one, read [function-triggers.md](references/function-triggers.md).**

## MCP Servers

Use the official `@modelcontextprotocol/sdk` with `WebStandardStreamableHTTPServerTransport` on Hono, and create a stateless server and transport per request. **Authenticate before you connect the transport:** Neon Auth as the OAuth server for third-party clients (the `neon-auth` skill's [oauth-server.md](https://neon.com/docs/ai/skills/neon-auth/references/oauth-server.md)), or an API key or session JWT for your own callers. **Before you build an MCP server, read [mcp.md](references/mcp.md).**

## Logs and Tracing

```bash
neon logs query --branch <deployed-branch> --source function --since 1h
```

More in the `neon` skill's Observability section. To track errors with Sentry, read [sentry.md](references/sentry.md). To trace a Mastra agent, read [mastra-studio.md](references/mastra-studio.md).

## Neon Documentation

Check the current docs before you rely on an API, limit, or price: `neon docs "<terms>"` or `search_docs` on the Neon MCP server finds the page, and adding `.md` to its URL returns markdown.
