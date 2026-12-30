---
title: Neon Functions
subtitle: Long-running serverless functions on your Neon branch, next to your data.
summary: >-
  Neon Functions are long-running serverless functions you deploy onto a Neon branch. Host
  an API, AI agent, real-time server, or webhook handler that runs next to your
  Postgres data, with DATABASE_URL injected automatically.
enableTableOfContents: true
redirectFrom:
  - /docs/compute/functions/preview-access
  - /docs/functions
  - /docs/functions/overview
  - /docs/compute/functions
updatedOn: '2026-12-30T20:09:08.718Z'
layout: wide
hideCopyPage: true
---

<div className="not-prose -mb-4 grid grid-cols-[minmax(0,7fr)_minmax(0,4fr)] items-start gap-16 lg:mb-6 lg:grid-cols-1 lg:gap-10">

<div className="[&>div]:my-0!">
<p className="mt-0 mb-6 max-w-2xl text-base leading-[1.6] tracking-tight text-gray-new-20 [text-wrap:pretty] dark:text-gray-new-80">Host APIs, agents, and webhooks at an HTTP URL, with no servers to manage, running on your Neon branch right next to your Postgres data.</p>
<AgentPrompt title="Set up with your agent" src="/prompts/functions-landing.md" buttonText="Copy prompt" />
</div>

<img
  src="/docs/compute/functions/hero-functions.svg"
  alt="Your app calls your function, which runs at an HTTP URL, queries the Postgres database next to it, and reaches more of your backend such as Object Storage and AI Gateway."
  className="not-prose aspect-[364/350] w-full max-w-[320px] object-contain object-top lg:max-w-[420px]"
/>

</div>

## Get started

<DetailIconCards>

<a href="/docs/compute/functions/get-started" description="Deploy your first function and call it over HTTP in under 5 minutes." icon="code">Quickstart</a>

<a href="/docs/compute/functions/templates" description="Add a ready-made API, MCP server, AI agent, or bot to your project with one command." icon="cli">Function templates</a>

<a href="/docs/compute/functions/triggers/overview" description="Invoke a function on a cron schedule or an object upload, with no external scheduler." icon="stopwatch">Function Triggers</a>

<a href="/docs/compute/functions/custom-domains" description="Serve a function from a domain you own with automatic TLS." icon="globe">Custom domains</a>

<a href="/docs/compute/functions/agents" description="Run streaming, tool-calling AI agents next to your data." icon="openai">AI agents</a>

<a href="/docs/compute/functions/websockets" description="Hold long-lived connections open with WebSockets or SSE." icon="globe">WebSockets and SSE</a>

<a href="/docs/compute/functions/authentication" description="Verify callers before a function does any work." icon="lock-landscape">Authentication</a>

<a href="/docs/compute/functions/environment-variables" description="Neon-injected variables and how to add your own secrets." icon="gear">Environment variables</a>

<a href="/docs/compute/functions/deploy" description="CLI and API reference for deploying and managing functions." icon="cli">Deploy and manage</a>

<a href="/docs/compute/functions/logs" description="View, search, and download a function's logs in the Console." icon="search">Logs</a>

<a href="/docs/compute/functions/reference/runtime-limits" description="Timeouts, slug constraints, memory, and other hard limits." icon="sparkle">Runtime limits</a>

</DetailIconCards>

## About Neon Functions

Neon Functions put your backend code on a Neon branch, in the same region as your data. Use them for APIs, AI agents, real-time servers, and webhook handlers, with no servers to set up or manage. They're long-running, and branch with your database, so each branch runs its own copy of your functions against its own data.

What makes Neon Functions different from lambda-style serverless?

- **Next to your data.** A function runs in the same region as its branch, so queries reach Postgres with no cross-region hops.
- **Long-running.** Start responding within 15 minutes, then keep streaming while data flows, so agents and WebSocket/SSE servers aren't cut off by a short execution limit. They're still serverless: idle functions can be evicted (see [Runtime limits](/docs/compute/functions/reference/runtime-limits)).
- **Branch-scoped.** Functions branch with your project. Each branch runs its own deployment of them, at branch-specific URLs, against that branch's data.
- **Event-driven.** Invoke a function on a cron schedule or an object upload with [Function Triggers](/docs/compute/functions/triggers/overview), no external scheduler.

Functions run on Neon's own compute platform, the same infrastructure that runs your Postgres.

> Functions are currently available in AWS US East (Ohio) (`aws-us-east-2`), AWS US East (N. Virginia) (`aws-us-east-1`), AWS Europe (Frankfurt) (`aws-eu-central-1`), and AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`). Create your project in one of these regions to use them. Support is expanding toward [all regions](/docs/introduction/regions). Functions are available on any plan, subject to [usage limits](/docs/compute/functions/reference/runtime-limits). See [plans and pricing](/docs/introduction/plans#functions) for rates.

<Admonition type="note" title="Runtimes">
Neon Functions run JavaScript or TypeScript on Node.js 24, or a Python ASGI app (FastAPI, Django, and others) on Python 3.14. See [Python functions](/docs/compute/functions/python).
</Admonition>

## When to use Neon Functions

- **REST APIs and CRUD backends**: request in, JSON out, queries running next to Postgres. See [Quickstart](/docs/compute/functions/get-started).
- **AI agents**: stream tokens back across multiple model calls and tool invocations without a short execution limit cutting the run off. See [AI agents](/docs/compute/functions/agents).
- **Real-time apps**: WebSocket servers for chat and presence, or SSE for live updates. See [WebSockets and SSE](/docs/compute/functions/websockets).
- **MCP servers**: expose database-backed tools to AI clients over a single `fetch` endpoint. See the [with-mcp example](https://github.com/neondatabase/examples/tree/main/with-mcp).
- **File upload APIs**: receive a file, write it to [Object Storage](/docs/storage/overview), return a result.
- **Webhook handlers and bots**: receive events and query Postgres in the same region.
- **Server-side calls for a frontend**: call paid APIs and models from a function so their keys never reach the browser.
- **Scheduled and event-driven jobs**: run a function on a cron schedule or when a file lands in Object Storage, with no external scheduler. See [Function Triggers](/docs/compute/functions/triggers/overview).

## Use your other Neon services from a function

A function is where the rest of your Neon backend comes together. Each service you enable on the branch is a few lines of code away, and for most of them Neon injects the credentials into the function at runtime, so there are no keys to copy.

| Service                                      | What a function does with it                                                                                                           | Credentials                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [Lakebase Postgres](/docs/postgres/overview) | Reads and writes your data in the same region                                                                                          | `DATABASE_URL`, injected                                                                                                      |
| [Object Storage](/docs/storage/overview)     | Accepts uploads, hands out presigned URLs, and processes new files with a [storage trigger](/docs/compute/functions/triggers/overview) | `AWS_*`, injected                                                                                                             |
| [AI Gateway](/docs/ai-gateway/overview)      | Calls LLMs and embedding models and streams the response back, keeping model keys off the client                                       | `NEON_AI_GATEWAY_*`, injected                                                                                                 |
| [Managed Better Auth](/docs/auth/overview)   | Verifies the signed-in user's JWT before doing any work                                                                                | `NEON_AUTH_JWKS_URL`, injected                                                                                                |
| [Realtime](/docs/realtime/overview)          | Seals live queries for your frontend; rows the function writes show up live in subscribed clients                                      | Add `NEON_REALTIME_SECRET` as an [environment variable](/docs/compute/functions/environment-variables#user-defined-variables) |

For example, one function can verify the user, save an uploaded image to Object Storage, ask a vision model on AI Gateway to describe it, and store the description in Postgres. The [image analysis template](/functions/templates/image-analysis) shows the AI Gateway step. Declare the services in [`neon.ts`](/docs/reference/neon-ts), run `neon deploy`, and the function picks up the credentials on every branch. See [Environment variables](/docs/compute/functions/environment-variables) for the full list.

## How Functions fit with your app

A function can be the backend for an app you host on Vercel, Netlify, or another frontend host, or it can serve the whole app. Three common shapes:

- **Add a function to a full-stack app.** Your Next.js or TanStack Start app owns the UI, auth, and most routes. When one workload outgrows the host's short serverless limit (a WebSocket or SSE server, or a long-running agent), move only that piece onto a function and call it directly from the client. See [Authentication](/docs/compute/functions/authentication) for the direct-call pattern.
- **Run the backend on functions.** When the frontend is client-only (a React or TanStack SPA), the client calls functions directly: REST APIs, request/response agents, MCP servers, and anything stateful that belongs close to Postgres and Object Storage.
- **Serve the whole app from a function.** If your framework's production build has a server entry with a `fetch` handler, as TanStack Start's does, one function can render pages, serve the built client files, and handle API routes on the same origin.

<Admonition type="note" title="Serving an app from a function">
Your handler has to serve the app's static files. The default build bundles one JavaScript module and doesn't copy a `public/` folder, so build the server and client files into one directory and deploy it with [`bundler: "none"`](/docs/reference/neon-ts#functions). Functions have no built-in CDN, so each request for a file that isn't cached invokes the function and counts toward the [concurrency limit](/docs/compute/functions/reference/runtime-limits#concurrency). A Next.js app needs a host that runs the Next.js server.
</Admonition>

## Request/response, not background jobs

A function always runs in response to a request and returns a web response: JSON, an HTTP stream, an SSE feed, or a WebSocket upgrade. The request usually comes from a client (a `fetch`, a browser, an agent), but it can also come from Neon: a [Function Trigger](/docs/compute/functions/triggers/overview) invokes the function on a cron schedule.

Functions fit request/response work, including scheduled runs with [Function Triggers](/docs/compute/functions/triggers/overview). They aren't a job queue. Queued, retryable, cancellable work with its own lifecycle, like sending a welcome email after signup, still needs a queue or workflow engine to own that lifecycle. You can pair a function with a third-party queue like [Upstash QStash](https://upstash.com/docs/qstash) or [Inngest](https://www.inngest.com), which owns the queue and retries and invokes your function over HTTP. A native Neon job queue and workflow engine is a separate, upcoming offering.

Any module whose default export provides a `fetch(request)` method that returns a `Response` is a function. It embraces the web platform standards: the Fetch API's `Request` and `Response` interface, the same handler shape used by other serverless runtimes and standardized by [WinterTC](https://wintertc.org/). That can be an object with a `fetch` method, assigned to a name before it is exported so that Next.js's ESLint config (`import/no-anonymous-default-export`) accepts it:

```ts
const handler = {
  fetch: (request: Request) => new Response('Hello world'),
};

export default handler;
```

Or a bare async function:

```ts
export default async function handler(request: Request) {
  return new Response('Hello world');
}
```

A [Hono](https://hono.dev) app exports the object shape, so `export default app` works directly. Hono is the recommended framework. Other frameworks with a built-in `fetch` method work the same way: see [Run an h3 app on Neon Functions](/guides/h3-neon-functions).

## Starter templates

Each example is a complete, runnable build. Read the source on GitHub, or scaffold one with `neon bootstrap --template <id>` (it copies the files, links a Neon project, and pulls env vars). You can also browse them at [build-on-neon.vercel.app](https://build-on-neon.vercel.app/). To add one function to an existing project, use a [function template](/docs/compute/functions/templates) instead of bootstrap.

| Example                  | `--template`        | Source                                                                                                                  | Neon services                                   | Stack                 |
| ------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| REST API                 | `hono`              | [with-hono](https://github.com/neondatabase/examples/tree/main/with-hono)                                               | Functions, Postgres                             | Hono, Drizzle         |
| Image-generation agent   | `ai-sdk`            | [with-ai-sdk](https://github.com/neondatabase/examples/tree/main/with-ai-sdk)                                           | Functions, Postgres, AI Gateway, Object Storage | AI SDK, Drizzle       |
| Personal-assistant agent | `mastra`            | [with-mastra](https://github.com/neondatabase/examples/tree/main/with-mastra)                                           | Functions, Postgres, AI Gateway                 | Mastra                |
| MCP server               | `mcp`               | [with-mcp](https://github.com/neondatabase/examples/tree/main/with-mcp)                                                 | Functions, Postgres                             | Hono, Drizzle         |
| WebSocket chat           | `realtime-chat`     | [with-websockets-function](https://github.com/neondatabase/examples/tree/main/with-websockets-function)                 | Functions, Postgres, Managed Better Auth        | Next.js, Hono         |
| SSE counter              | `realtime-sse`      | [with-server-sent-events-function](https://github.com/neondatabase/examples/tree/main/with-server-sent-events-function) | Functions, Postgres                             | TanStack Router, Hono |
| Discord bot              | `discord-bot-http`  | [bots/discord-bot-http](https://github.com/neondatabase/examples/tree/main/bots/discord-bot-http)                       | Functions, Postgres                             | Drizzle               |
| Telegram bot             | `telegram-bot-http` | [bots/telegram-bot-http](https://github.com/neondatabase/examples/tree/main/bots/telegram-bot-http)                     | Functions, Postgres                             | Drizzle               |
| WhatsApp bot             | `whatsapp-bot-http` | [bots/whatsapp-bot-http](https://github.com/neondatabase/examples/tree/main/bots/whatsapp-bot-http)                     | Functions, Postgres                             | Drizzle               |

<NeedHelp/>
