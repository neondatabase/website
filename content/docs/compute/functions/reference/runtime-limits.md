---
title: Neon Functions runtime limits
subtitle: Hard constraints for Neon Functions.
summary: >-
  Hard limits for Neon Functions: lifecycle and eviction behavior, 15-minute
  timeouts, slug constraints, and the Node.js 24 and Python 3.14 runtimes. Functions are
  long-running but still serverless.
enableTableOfContents: true
redirectFrom:
  - /docs/compute/functions/runtime-limits
  - /docs/compute/functions/limits
  - /docs/functions/runtime-limits
  - /docs/functions/limits
updatedOn: '2026-12-23T14:27:39.383Z'
---

Neon Functions run on Node.js 24 (`nodejs24`) or Python 3.14 (`python314`). Python functions run an ASGI app; see [Python functions](/docs/compute/functions/python).

## Lifecycle

Neon Functions are long-running: you can host WebSocket servers, SSE endpoints, and agents that stream over HTTP without hitting a short execution timeout. They're still serverless. The platform shuts a function down when it's idle, with no open connections or pending `waitUntil` work, and can also evict and restart it for operational reasons. Treat eviction like a process restart: clients should reconnect when a connection drops.

When the platform stops a function, it sends `SIGINT`. If the process is still running 5 seconds later, the platform forcibly stops the function. Handle `SIGINT` with `process.on('SIGINT', ...)` to flush in-flight work within that window. A Python function doesn't see `SIGINT`: put cleanup in the app's [lifespan shutdown](/docs/compute/functions/python#startup-and-shutdown) instead. You don't need to drain a `pg` pool: when the process exits, the OS closes its sockets and Neon's pooler reclaims those connections, so dropped connections are detected without extra handling.

## Timeouts

**Time to first byte: 15 minutes.** Your handler must begin returning a response within 15 minutes of receiving a request. The limit prevents runaway functions that hold resources indefinitely with no way to cancel them. In practice most handlers complete in seconds. The 15-minute limit gives agent workloads like image or video generation enough time to finish.

**Heartbeat: 15 minutes.** Active WebSocket connections and HTTP streams stay open as long as data flows. The timeout only fires when the connection goes silent. Send at least one byte every 15 minutes to keep a quiet stream alive.

**`waitUntil`: 15 minutes.** Work registered with `waitUntil` continues after the response is sent. It's for short post-response work: analytics writes, audit logs, webhook fan-outs, agent callbacks, and other short follow-up calls. It's not a background job runner. Use a dedicated system for work that needs its own lifecycle or cancellation.

```ts
import { Hono } from 'hono';
import { waitUntil } from '@neon/functions';

const app = new Hono();

app.post('/event', async (c) => {
  waitUntil(writeAnalytics(c.req.raw)); // writeAnalytics returns Promise
  return c.json({ ok: true });
});

export default app;
```

Pass `waitUntil` a promise and the invocation stays alive until the promise settles, up to the 15-minute cap. The API follows the same shape as `waitUntil` on [Vercel](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#waituntil) and other serverless platforms. In a Python function, use [`BackgroundTasks` or `wait_until`](/docs/compute/functions/python#work-after-the-response), which have the same 15-minute budget. Off the Neon runtime (local dev, tests) `waitUntil` is a no-op: the promise still runs but isn't tracked, so the same code is safe to call in `neon dev`.

## Concurrency

In a Node.js function, each isolate is a Node.js process. Because work runs on the event loop, a single isolate can handle several requests at once, interleaving them. Under load the platform starts more isolates on demand: a request that doesn't fit on an existing isolate goes to a freshly booted one or waits briefly in a queue.

Because each isolate is its own process and handles concurrent requests, module-scope state behaves as follows:

- **Shared within an isolate**: module-scope objects (a `pg` pool, an in-memory cache) are shared across all requests on the same isolate. Create connection pools once at module scope and reuse them.
- **Not shared across isolates**: every isolate holds its own module state. Keep `max` small on `pg` pools (for example, 5). The effective connection count is `max` × the number of live isolates. Any module-scope setup (seeding, migrations) runs once per isolate, so make it safe to repeat or guard it with a Postgres advisory lock.
- **Lost on eviction**: in-memory state disappears when an isolate is evicted. Persist anything that matters in Postgres.

To prevent abusive use, Neon also enforces an account-wide limit of **100 concurrent invocations** across all your functions. This is a default, not a hard ceiling tied to your plan; due to internal load balancing, the effective ceiling can run modestly higher. Exceeding it returns a `429 Too Many Requests` with the plain-text body `per-account concurrency limit reached` and a `Retry-After` header (in seconds). A slot frees up as soon as one of your in-flight requests completes, so a near-term retry is usually enough.

## Slug constraints

Slugs must match `^[a-z0-9]{1,20}$` and are immutable after the first deployment. See [Slugs](/docs/compute/functions/deploy#slugs) for the full rules.

## Runtime

| Property                | Value                                                                                                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime                 | Node.js 24 or Python 3.14                                                                                                                                                           |
| Isolation               | microVM per isolate                                                                                                                                                                 |
| Concurrency             | Multiple requests in flight per isolate (interleaved on the event loop), scaling out with additional isolates. See [Concurrency](#concurrency).                                     |
| Concurrency limit       | 100 concurrent invocations per account (default). See [Concurrency](#concurrency).                                                                                                  |
| Memory                  | 2048 MiB (fixed, not configurable)                                                                                                                                                  |
| Bundle size (ZIP)       | 256 MiB compressed                                                                                                                                                                  |
| Bundle size (extracted) | 1 GiB total. A single file can use all of it.                                                                                                                                       |
| Bundle entries          | 262,144 ZIP entries and 262,144 directories, counting those implied by file paths. Archives with more than 65,535 entries need ZIP64, which standard zip tools write automatically. |

To deploy up to these limits, check your Neon CLI version and [upgrade if needed](/docs/cli/install#upgrade):

- **[Python](/docs/compute/functions/python#bundle-limits):** 9.22.4 or later. Earlier versions stop before upload if the bundle contains more than 65,534 files.
- **Prebuilt Node.js (`--no-bundle`):** 9.20.0 or later. Earlier versions stop before upload at 10 MiB compressed, 64 MiB extracted, or 4,096 files.

Neon rejects a ZIP over 256 MiB with HTTP 413 and the message `compressed ZIP exceeds the 256 MiB limit`, before it creates a deployment. `neon functions deploy` checks the size before it uploads, so you see a CLI error such as `Function "my-function" archive is 260.1 MiB compressed; the limit is 256.0 MiB` instead of the HTTP 413.

An archive that exceeds the extracted size, entry, or directory limits fails the build with an error code such as `too_many_entries` or `zip_bomb`. An archive close to the entry limit can also make the build time out.

A build fails with `image_too_large` when the compressed image doesn't fit the build's 256 MiB of scratch space. That's most likely for an archive near 256 MiB made mostly of large, highly compressible files. Remove files the function doesn't need, or split the code across functions.

## Request bodies

A request body up to 10 MiB is accepted. A larger body gets an HTTP 413 response. WebSocket and other upgrade requests aren't subject to this limit.

## Network controls

On a project with [IP Allow](/docs/introduction/ip-allow#ip-allow-and-other-neon-services) or [Private Networking](/docs/guides/neon-private-networking#private-networking-and-other-neon-services) enabled, a function can't connect to Postgres through `DATABASE_URL`. Functions don't have a fixed outbound IP range to add to an allowlist. These controls don't protect function URLs.

## Environment variables

See [Environment variables](/docs/compute/functions/environment-variables#constraints) for limits on variable count and total size.

<NeedHelp/>
