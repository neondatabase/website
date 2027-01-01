---
title: Neon Functions logs
subtitle: View, search, and download logs for a deployed function.
summary: >-
  View a deployed function's logs in the Neon Console: console.* output from
  your Node.js handler, stdout, stderr, and Python logging output from your
  Python handler, plus a platform-emitted invoke begin / invoke end line around
  each request. Covers the console-method-to-level mapping, common log entries
  that look like a problem but aren't, and wiring up application instrumentation
  like Sentry or OpenTelemetry.
enableTableOfContents: true
updatedOn: '2027-01-01T15:59:51.758Z'
---

Every deployed function streams its logs to the Neon Console: everything your handler and its dependencies write with `console.log`, `console.info`, `console.warn`, `console.error`, or `console.debug` in Node.js, or to stdout, stderr, and the `logging` module in Python, plus a platform-emitted `invoke begin` / `invoke end` line around each request:

```text
2026-07-09T19:31:43.902476000Z    INFO    invoke end
2026-07-09T19:31:43.831541000Z    INFO    invoke begin
```

## View logs

Function logs appear on the branch's [Logs page](/docs/introduction/monitor-logs#logs-page), under **Observability** > **Logs**. To see one function's logs, go to the **Functions** page and select **View logs** on that function's card. To see every function's logs together, select the **Functions** source on the Logs page. An entry can take several seconds to appear after a request.

Expand a row to see its full context: `timestamp`, `severity`, `entity_type`, `scope_name`, and `service_name`.

`scope_name` distinguishes platform-emitted lines from your own output:

- `neon.function.request`: the `invoke begin` / `invoke end` line the platform emits around each request.
- Your own output is scoped to the function's app logs, alongside output from your dependencies.

## Log levels

In a Node.js function, a log's level comes from the `console` method used to emit it:

| Level   | Emitted by                    |
| ------- | ----------------------------- |
| `DEBUG` | `console.debug`               |
| `INFO`  | `console.log`, `console.info` |
| `WARN`  | `console.warn`                |
| `ERROR` | `console.error`               |

`NOTICE` and `FATAL` also appear as filters in the log viewer but aren't currently emitted by Functions; they're part of the console's shared log-level set.

In a Node.js function, only those `console` methods reach your logs. Output written straight to `process.stdout` or `process.stderr`, including from a logger configured to write to a stream, is discarded. Point your logger at `console`, or use a [monitoring SDK](#application-instrumentation).

In a Python function, stdout, stderr, and the `logging` module all reach your logs. See [Python functions](/docs/compute/functions/python#logs) for how their levels map.

## Common log entries

Most of what shows up in your logs is your own output. A few entries look like something's wrong when it isn't, or point you somewhere other than the log itself. Here's what to do when you see them.

**Seeing this SSL warning on cold start? Ignore it, or set `sslmode=verify-full` to silence it.**

```text
(node:95) Warning: SECURITY WARNING: The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'.
```

It's a `pg` (node-postgres) deprecation warning, not a connection problem: the injected `DATABASE_URL` uses `sslmode=require`, and `pg` warns on that mode regardless of whether anything is wrong. It logs at `ERROR` because Node prints process warnings through `console.error`, not because the severity was assessed. If you'd rather not see it, connect with `sslmode=verify-full` explicitly instead of relying on the default.

**Seeing an `ERROR` `invoke end` with no other detail? It's not your code, don't debug your handler for it.** The platform never puts internal failure detail (no execution node reachable, a launch or scheduler failure) into customer-facing logs, so this line won't tell you more than "the platform failed to complete this request." Retry; if it keeps happening, contact support rather than searching your own code for the cause. (Your own handler returning an error response is a different case and logs as `INFO`, since the platform still successfully invoked your function.)

**Requests not showing up in your logs at all? Check the invocation URL and branch, not the logs.** A wrong branch, a typo'd slug, or a momentary control-plane hiccup returns a 404 or 503 straight to the caller and never reaches your function's log stream, because the platform hasn't resolved which function to attribute logs to yet. If you expect traffic and see nothing, the request likely never reached your function.

**Function not starting after a deploy? Read the response body, not the logs.** A missing entry point, an import that throws at load time, a default export of the wrong shape, or a Python `entrypoint` that doesn't name your app returns a `function_load_failed` error with your actual error message in the response body of the failed request, not as a log line. Check the response you got back from calling the function, not the Functions tab.

## Application instrumentation

A Node.js function is a long-lived Node.js process, so standard Node monitoring SDKs like [Sentry](https://sentry.io) and [OpenTelemetry](https://opentelemetry.io) work unchanged. Initialize the SDK once at module load, before your handler starts serving requests, so the whole isolate is instrumented. Gate it on an environment variable (the SDK's DSN or endpoint) so local `neon dev` runs and branches without the secret configured stay a no-op, then pass the SDK's secret at deploy time as a [user-defined variable](/docs/compute/functions/environment-variables#user-defined-variables).

Neon sends `SIGINT`/`SIGTERM` before evicting an idle isolate, so flush buffered telemetry in a shutdown handler or the last events are lost:

```ts
process.on('SIGINT', () => void Sentry.flush(2000));
```

To send unexpected database pool errors to your monitoring SDK, pass `onUnexpectedError` when you call [`attachDatabasePool`](/docs/compute/functions/get-started#connect-to-postgres). Expected idle disconnects are still swallowed; only unexpected errors reach the handler:

```ts
import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';
import { Sentry } from './instrument';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool, {
  onUnexpectedError: (err) => Sentry.captureException(err),
});
```

`neon deploy` bundles Node.js code with esbuild, which defeats auto-instrumentation that patches modules at import time. If a library's spans are missing from a deployed function, that's the first thing to check.

## Filter and search

For details on filtering by level or service name, searching log bodies, live tail, and downloading logs, see [Monitor logs](/docs/introduction/monitor-logs).

You can also read function logs from the terminal with [`neon logs query`](/docs/cli/logs). `--source function` returns every function on the branch, and `--service-name neon-function/<slug>` narrows it to one:

```bash
neon logs query --source function --service-name neon-function/hello --since 1h
```

<NeedHelp/>
