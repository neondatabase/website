---
title: Neon Functions runtime limits
subtitle: Hard constraints for Neon Functions.
summary: >-
  Hard limits for Neon Functions: lifecycle and eviction behavior, 15-minute
  timeouts, slug constraints, the Node.js 24 runtime, and deploy limits (256 MiB
  ZIPs, 1 GiB extracted, 262,144 files). Functions are long-running but still
  serverless.
enableTableOfContents: true
redirectFrom:
  - /docs/compute/functions/runtime-limits
  - /docs/compute/functions/limits
  - /docs/functions/runtime-limits
  - /docs/functions/limits
updatedOn: '2026-12-18T06:57:52.166Z'
---

Neon Functions run on Node.js 24.

## Lifecycle

Neon Functions are long-running: you can host WebSocket servers, SSE endpoints, and agents that stream over HTTP without hitting a short execution timeout. They're still serverless. The platform shuts a function down when it's idle, with no open connections or pending `waitUntil` work, and can also evict and restart it for operational reasons. Treat eviction like a process restart: clients should reconnect when a connection drops.

When the platform stops a function, it sends `SIGINT`. If the process is still running 5 seconds later, the platform forcibly stops the function. Handle `SIGINT` with `process.on('SIGINT', ...)` to flush in-flight work within that window. You don't need to drain a `pg` pool: when the process exits, the OS closes its sockets and Neon's pooler reclaims those connections, so dropped connections are detected without extra handling.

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

Pass `waitUntil` a promise and the invocation stays alive until the promise settles, up to the 15-minute cap. The API follows the same shape as `waitUntil` on [Vercel](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#waituntil) and other serverless platforms. Off the Neon runtime (local dev, tests) it's a no-op: the promise still runs but isn't tracked, so the same code is safe to call in `neon dev`.

## Concurrency

Each isolate is a Node.js process. Because work runs on the event loop, a single isolate can handle several requests at once, interleaving them. Under load the platform starts more isolates on demand: a request that doesn't fit on an existing isolate goes to a freshly booted one or waits briefly in a queue.

Because each isolate is its own process and handles concurrent requests, module-scope state behaves as follows:

- **Shared within an isolate**: module-scope objects (a `pg` pool, an in-memory cache) are shared across all requests on the same isolate. Create connection pools once at module scope and reuse them.
- **Not shared across isolates**: every isolate holds its own module state. Keep `max` small on `pg` pools (for example, 5). The effective connection count is `max` × the number of live isolates. Any module-scope setup (seeding, migrations) runs once per isolate, so make it safe to repeat or guard it with a Postgres advisory lock.
- **Lost on eviction**: in-memory state disappears when an isolate is evicted. Persist anything that matters in Postgres.

To prevent abusive use, Neon also enforces an account-wide limit of **100 concurrent invocations** across all your functions. This is a default, not a hard ceiling tied to your plan; due to internal load balancing, the effective ceiling can run modestly higher. Exceeding it returns a `429 Too Many Requests` with the plain-text body `per-account concurrency limit reached` and a `Retry-After` header (in seconds). A slot frees up as soon as one of your in-flight requests completes, so a near-term retry is usually enough.

## Slug constraints

Slugs must match `^[a-z0-9]{1,20}$` and are immutable after the first deployment. See [Slugs](/docs/compute/functions/deploy#slugs) for the full rules.

## Runtime

| Property          | Value                                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime           | Node.js 24                                                                                                                                      |
| Isolation         | microVM per isolate                                                                                                                             |
| Concurrency       | Multiple requests in flight per isolate (interleaved on the event loop), scaling out with additional isolates. See [Concurrency](#concurrency). |
| Concurrency limit | 100 concurrent invocations per account (default). See [Concurrency](#concurrency).                                                              |
| Memory            | 2048 MiB (fixed, not configurable)                                                                                                              |

## Deploy limits

| Limit                 | Value                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Compressed ZIP        | 256 MiB                                                                                      |
| Extracted size        | 1 GiB. A single file can be as large as the whole 1 GiB.                                     |
| Files and directories | 262,144 entries in the ZIP, and 262,144 directories, counting the ones that file paths imply |
| Upload time           | 5 minutes                                                                                    |
| Build time            | 5 minutes from the time the deploy is accepted                                               |
| Large deploys         | 2 deploys of 32 MiB or more at once per account                                              |

What happens past each limit:

- **ZIP size:** a ZIP over 256 MiB is refused with `413 Payload Too Large` before a deployment is created.
- **Extracted size, entries and directories:** these are checked during the build, after the upload is accepted. A deployment that exceeds them fails its build. A ZIP with more than 65,535 entries must use ZIP64, which standard zip tools write automatically.
- **Image size:** the build repackages the files into a compressed image that must fit in 256 MiB of scratch space. The image is usually no larger than the ZIP, but large, highly compressible files (such as big source maps or generated JavaScript) can make it a few percent larger. A ZIP close to 256 MiB made mostly of such files can fail its build with an `image_too_large` error. Remove files the function doesn't need, or split the code across several functions.
- **Upload time:** an upload that takes longer than 5 minutes fails, whatever its size. A 256 MiB archive needs about 7 Mbit/s of upload bandwidth.
- **Build time:** a build that doesn't complete within 5 minutes fails the deployment.
- **Large deploys:** a third deploy of 32 MiB or more from the same account, while 2 are still in progress, gets a `429 Too Many Requests` with a `Retry-After: 30` header before its body is read. A large deploy can also get this `429` when the service is handling many large deploys at once. Retry after the number of seconds in `Retry-After`.

The CLI bundles your source with esbuild by default, which keeps most functions far below these limits. Cold starts read the whole bundle, so a large bundle starts more slowly than a small one.

The Neon CLI checks an archive's compressed size, extracted size, and file count against these limits before it uploads it. Requires the Neon CLI 9.20.0 or later. Earlier versions refuse some archives over 10 MiB compressed, 64 MiB extracted, or 4,096 files, and cut off an upload after 60 seconds.

## Network controls

On a project with [IP Allow](/docs/introduction/ip-allow#ip-allow-and-other-neon-services) or [Private Networking](/docs/guides/neon-private-networking#private-networking-and-other-neon-services) enabled, a function can't connect to Postgres through `DATABASE_URL`. Functions don't have a fixed outbound IP range to add to an allowlist. These controls don't protect function URLs.

## Environment variables

See [Environment variables](/docs/compute/functions/environment-variables#constraints) for limits on variable count and total size.

<NeedHelp/>
