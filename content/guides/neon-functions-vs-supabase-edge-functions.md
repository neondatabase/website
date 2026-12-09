---
title: 'Neon Functions vs Supabase Edge Functions (2026)'
subtitle: A Supabase Edge Functions alternative for long-running work. Neon Functions run next to your data for up to 15 minutes, and Supabase Edge Functions stop after 400 seconds. Compare run time, cron jobs, database latency, and pricing.
author: rishi-raj-jain
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2026-12-09T00:00:00.000Z'
updatedOn: '2026-12-09T17:02:28.182Z'
---

Pick **Neon Functions** for work that runs longer than 400 seconds or needs more than 256 MB of memory or 2 seconds of CPU, for cron jobs that don't run on your database, for functions that run when a file is uploaded, and for functions that branch with your data. Pick **Supabase Edge Functions** if your backend already runs on Supabase, if you need to run code when a Postgres row changes or run cron jobs more often than once a minute, or if you serve millions of requests a month that each take longer than about 150 ms, where Supabase costs less.

<Admonition type="note">
Limits and prices in this guide were checked against the Neon and Supabase documentation and pricing pages on December 9, 2026. Confirm the current rates on the [Neon pricing](/pricing) page and on <a href="https://supabase.com/pricing" target="_blank" rel="nofollow noopener noreferrer">Supabase's pricing page</a> before you decide.
</Admonition>

Both are serverless functions that come with a Postgres backend, for teams that want their APIs, webhooks, and background jobs next to their database. This guide compares the two across limits, cron jobs, event triggers, branching, pricing, and real-world use cases, so you can get back to building instead of splitting a 12-minute job into 400-second pieces. For a comparison of the whole backend, read [Neon vs Supabase](/guides/neon-vs-supabase).

## How is Neon unique?

### 1. Functions that run for up to 15 minutes

A Neon Function has 15 minutes to start its response. Once it's streaming a response over HTTP or a WebSocket, it can stay open for as long as it sends data, and Neon only closes it after 15 minutes without a byte ([source](/docs/compute/functions/reference/runtime-limits#timeouts)). You can also pass a task to `waitUntil` to let it keep working for up to 15 minutes after sending a response, to send analytics data or fan out a webhook without delaying the response.

A Supabase Edge Function returns a `504 Gateway Timeout` if it doesn't respond within 150 seconds. **A worker also stops after 150 seconds on Free and 400 seconds on paid plans**, including any background tasks that you start with `EdgeRuntime.waitUntil` (<a href="https://supabase.com/docs/guides/functions/limits" target="_blank" rel="nofollow noopener noreferrer">source</a>, <a href="https://supabase.com/docs/guides/functions/background-tasks" target="_blank" rel="nofollow noopener noreferrer">background tasks</a>). An AI agent with a few model calls, or a report that scans a large table, has to run in that time or be broken up into smaller tasks.

### 2. 2,048 MiB of memory and no per-request CPU limit

A Neon Function has 2,048 MiB of memory, and Neon doesn't list a CPU time limit per request. CPU time is billed as active compute instead ([source](/docs/introduction/plans#functions)).

An Edge Function has **256 MB of memory and 2 seconds of CPU time per worker** on Supabase. A function doesn't use CPU time while it waits for I/O, so a function that mostly waits for the database can stay within that limit. But heavy work, like parsing a large CSV, resizing images, or generating a PDF, can hit it. Supabase also doesn't support Node libraries that use multithreading, like `sharp` and `libvips` (<a href="https://supabase.com/docs/guides/functions/limits" target="_blank" rel="nofollow noopener noreferrer">source</a>).

### 3. Functions that run in the same region as your data

You deploy Neon Functions to a branch. They run in the same region as the database on the branch, with `DATABASE_URL` set for you ([source](/docs/compute/functions/overview)). So a function that runs 20 queries per request makes 20 round trips to the database, all inside one region.

A Supabase Edge Function runs in the region closest to the user by default. If you have a function that does a lot of round trips with the database, large file uploads, or a lot of writes, Supabase recommends pinning it to a region, since "executing in the same region as your database often provides better performance". You can pin a function to a region with the `x-region` header, a `region` option on the Supabase client, or a `forceFunctionRegion` query parameter. **A request that's pinned to a region won't be rerouted if that region has an outage** (<a href="https://supabase.com/docs/guides/functions/regional-invocation" target="_blank" rel="nofollow noopener noreferrer">source</a>).

### 4. Cron jobs without SQL, with retries for up to 72 hours

You create a schedule trigger with a CLI command on Neon, and it'll run your function on a schedule, without using your database. A schedule trigger runs even when your Postgres compute is scaled to zero, and if a run fails, Neon will try to run it again for up to 72 hours ([source](/docs/compute/functions/triggers/overview)).

Supabase runs cron jobs in SQL. You store the secret key and project URL in Vault, and schedule a `pg_cron` job to use `pg_net` to call the function (<a href="https://supabase.com/docs/guides/functions/schedule-functions" target="_blank" rel="nofollow noopener noreferrer">source</a>). **The cron job runs on your database**, consuming memory and CPU along with your app. And your cron jobs stop whenever your database does. A compute resize usually means up to 2 minutes of downtime (<a href="https://supabase.com/docs/guides/platform/compute-and-disk" target="_blank" rel="nofollow noopener noreferrer">source</a>), and a Postgres upgrade will take your project offline for a period that increases with your database size (<a href="https://supabase.com/docs/guides/platform/upgrading" target="_blank" rel="nofollow noopener noreferrer">source</a>). **If a scheduled run happens during that window, it's skipped**, since `pg_cron` doesn't run any missed runs after a restart (<a href="https://github.com/citusdata/pg_cron/blob/main/src/pg_cron.c" target="_blank" rel="nofollow noopener noreferrer">source</a>). For how compute resizes differ on paid plans, read [Neon Launch vs Supabase Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#3-database-compute-and-idle-behavior).

### 5. Functions that branch with your production data

Every branch on Neon has its own version of your functions, with branch-specific URLs, and its own copy-on-write copy of your data ([source](/docs/compute/functions/overview)). You can test a change to a function against production data on a preview branch without affecting production. Any triggers that a branch inherits from its parent are initially disabled, so you don't run your production schedules twice ([source](/docs/compute/functions/triggers/overview#triggers-and-branching)).

Supabase also deploys Edge Functions to preview branches. **A preview branch starts without your production data or files.** You can seed it, or include data, which copies the database but not the storage objects (<a href="https://supabase.com/docs/guides/deployment/branching" target="_blank" rel="nofollow noopener noreferrer">source</a>). So a function that reads user uploads has no files to read on a new branch.

## How do they compare in capabilities?

### 1. Runtime and limits

| Feature                                                 | Neon Functions                                                                      | Supabase Edge Functions                                                                   |
| :------------------------------------------------------ | :---------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| **Runtime**                                             | Node.js 24, with one microVM per isolate                                            | Deno-compatible TypeScript, with npm support                                              |
| **Time to first byte**<br/>Before the request times out | 15 minutes                                                                          | 150 seconds, then a `504`                                                                 |
| **Maximum run time**                                    | Streams stay open while data flows, and close after 15 silent minutes               | **150 seconds on Free, 400 seconds on paid plans**                                        |
| **CPU time**                                            | No per-request limit listed, billed as active compute                               | **2 seconds per worker**                                                                  |
| **Memory**                                              | 2,048 MiB                                                                           | **256 MB**                                                                                |
| **Work after the response**                             | `waitUntil`, for up to 15 minutes                                                   | `EdgeRuntime.waitUntil`, inside the same 150 or 400 seconds                               |
| **When it stops**<br/>Memory is lost either way         | When it's idle or for operational reasons, after a `SIGINT` and 5 seconds to finish | **After 150 or 400 seconds, or at its CPU or memory limit**, after a `beforeunload` event |
| **Concurrency**                                         | 100 concurrent invocations per account by default                                   | Not listed as a limit                                                                     |
| **Regions**                                             | 4 AWS regions today                                                                 | Regions across Asia Pacific, North America, Europe, and South America                     |

Neon Functions are long-running, but they're also serverless. Neon can stop a function that's not in use, and it can restart it for operational reasons, too ([source](/docs/compute/functions/reference/runtime-limits#lifecycle)).

### 2. Distance to the database

| Feature                                          | Neon Functions                                                            | Supabase Edge Functions                                                                                       |
| :----------------------------------------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------ |
| **Default placement**                            | The same region as the branch's database                                  | The region closest to the user                                                                                |
| **Run next to the database**<br/>What you change | Nothing                                                                   | Pin a region on every request with `x-region` or `forceFunctionRegion`                                        |
| **Failover**                                     | None across regions, since the function and its database share one region | Unpinned requests can run in another region, but **a pinned request isn't rerouted during a regional outage** |
| **Database credentials**                         | `DATABASE_URL` injected on every branch, for that branch's database       | `SUPABASE_DB_URL` injected as a default secret, for the project's database                                    |

Every query that a function runs is a round trip to the database over the network. A Neon Function runs in the same region as the database, so that round trip is short, even if your function runs a lot of queries per request. Create a `pg` pool at the module level, and keep the `max` low, like 5, since the total number of connections is `max` times the number of isolates that are running ([source](/docs/compute/functions/reference/runtime-limits#concurrency)).

If your Supabase Edge Function runs in a different region from the database, every query has to wait for the distance between them, unless you pin a region. Pinning a region can make queries faster, but you give up failover, and Supabase recommends testing with and without it (<a href="https://supabase.com/docs/guides/functions/regional-invocation" target="_blank" rel="nofollow noopener noreferrer">source</a>). For a function that queries the database, the failover is less helpful than it seems, since writes still go to the database in one region.

To see which serverless functions can run next to your database, read [Which serverless functions run in the same region as my Postgres database?](/faqs/serverless-functions-same-region-as-postgres)

### 3. Cron jobs (#cron-jobs)

| Feature                                               | Neon schedule triggers                                                                           | Supabase Cron with `pg_net`                                                                 |
| :---------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| **Setup**                                             | The Console, the `neon triggers` CLI, the API, or `neon.ts`                                      | SQL, with your project URL and secret key stored in Vault                                   |
| **Where the scheduler runs**                          | Outside your database                                                                            | **On your database**, with a recommended limit of 8 concurrent jobs and 10 minutes per job  |
| **During database downtime**<br/>Resizes and upgrades | Fires on schedule, and a run whose queries fail is retried for up to 72 hours                    | **Missed runs are skipped**, and a run in progress is marked failed                         |
| **Request timeout**                                   | 15 minutes to the first byte                                                                     | **2 seconds by default** for the `pg_net` request, configurable with `timeout_milliseconds` |
| **Retries**<br/>When a run fails                      | For up to 72 hours, and a `503` with `Retry-After` asks for a later retry                        | **No retries documented**                                                                   |
| **Failure history**                                   | Each retry includes up to the latest 16 failed attempts, with status codes and response previews | Responses kept for 6 hours in a table                                                       |
| **Duplicate handling**                                | A stable `invocation_id` for every occurrence                                                    | Up to your function                                                                         |
| **Shortest interval**                                 | 1 minute                                                                                         | 1 second                                                                                    |

A schedule trigger on Neon sends a `POST` request to your function with the scheduled occurrence in the body. Here's a [Hono](https://hono.dev) function that pings a website every 5 minutes and writes the result to Postgres ([source](/docs/compute/functions/triggers/schedule)):

```ts filename="functions/uptime.ts"
import { Hono } from 'hono';
import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const app = new Hono();

app.post('/', async (c) => {
  // Neon strips client-set X-Neon-* headers, so this header proves the call came from a trigger.
  if (!c.req.header('x-neon-trigger-invocation-id')) {
    return c.json({ error: 'not a trigger call' }, 401);
  }

  const { data } = await c.req.json<{ data: { scheduled_at: string } }>();
  const res = await fetch('https://example.com', { signal: AbortSignal.timeout(10_000) });

  await pool.query(
    `INSERT INTO checks (scheduled_at, status_code)
     VALUES ($1, $2)
     ON CONFLICT (scheduled_at) DO NOTHING`,
    [data.scheduled_at, res.status]
  );

  return c.json({ ok: true });
});

export default app;
```

Create the table that it writes to. `scheduled_at` is the primary key, so the `ON CONFLICT` clause has a unique key to check:

```sql
CREATE TABLE IF NOT EXISTS checks (
  scheduled_at timestamptz PRIMARY KEY,
  status_code  int
);
```

Deploy the function, and create a trigger to run it on a schedule:

```bash
neon functions deploy uptime --src functions/uptime.ts
neon triggers create --function-slug uptime --name uptime-check --cron '*/5 * * * *'
```

You don't have to store a secret or schedule it in SQL. The `ON CONFLICT` clause makes it idempotent. Every retry of a schedule occurrence has the same `scheduled_at` and `invocation_id`, so a retried run doesn't add a second row ([source](/docs/compute/functions/triggers/overview#delivery-and-retries)).

On Supabase, you'd create a `pg_cron` job that sends the same request from your database (adapted from <a href="https://supabase.com/docs/guides/functions/schedule-functions" target="_blank" rel="nofollow noopener noreferrer">Supabase's docs</a>). Supabase recommends running no more than 8 jobs at once, each for no more than 10 minutes (<a href="https://supabase.com/docs/guides/cron" target="_blank" rel="nofollow noopener noreferrer">source</a>), and `pg_net` requests time out after 2 seconds unless you set `timeout_milliseconds` (<a href="https://supabase.com/docs/guides/database/extensions/pg_net" target="_blank" rel="nofollow noopener noreferrer">source</a>):

```sql
select cron.schedule(
  'invoke-uptime-every-five-minutes',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/uptime',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'secret_key')
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);
```

You'd also have to disable `verify_jwt` on the function to make it accept the key in the `apikey` header (<a href="https://supabase.com/docs/guides/functions/auth" target="_blank" rel="nofollow noopener noreferrer">source</a>). `pg_net` stores the decrypted secret in the `net.http_request_queue` table until it makes the request, so **any role that can log in to the database can see the secret key while the request is pending** (<a href="https://supabase.com/docs/guides/database/webhooks" target="_blank" rel="nofollow noopener noreferrer">source</a>).

For more on scheduling without a server, read [How do I run cron jobs for a Postgres app without running a server?](/faqs/best-way-run-cron-jobs-postgres-scale-to-zero)

### 4. Event triggers

| Feature                                                         | Neon Functions                                             | Supabase Edge Functions                                                                                  |
| :-------------------------------------------------------------- | :--------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- |
| **File uploads**<br/>Run a function when a file arrives         | Native `storage_object_created` trigger, with a key prefix | **No native Storage trigger**, but a Database Webhook on the `storage.objects` table can call a function |
| **Row changes**<br/>Run a function on INSERT, UPDATE, or DELETE | Not available                                              | Database Webhooks, through `pg_net`                                                                      |

You can also trigger a Neon Function when a file is uploaded to an [Object Storage](/docs/storage/overview) bucket, optionally with a key prefix ([source](/docs/compute/functions/triggers/object-storage)):

```bash
neon triggers create --function-slug onupload --name tag-uploads --bucket my-bucket --prefix 'uploads/'
```

That function could use a vision model from [AI Gateway](/docs/ai-gateway/overview) to tag images as they're uploaded, and save the tags to Postgres. Neon injects the credentials for all three services ([source](/docs/compute/functions/overview#use-your-other-neon-services-from-a-function)).

For other ways to process uploads, read [What is the best way to run code automatically when a file is uploaded?](/faqs/run-code-when-file-uploaded)

With Database Webhooks, you can trigger a Supabase Edge Function when a row is inserted, updated, or deleted (<a href="https://supabase.com/docs/guides/database/webhooks" target="_blank" rel="nofollow noopener noreferrer">source</a>). Neon doesn't have a trigger for row changes.

### 5. Multi-step workflows

You can run a step of a multi-step workflow for up to 15 minutes on Neon, so a long-running workflow has fewer steps than it would with the 400-second limit on Supabase. A Neon Function also runs next to Postgres, so each step can save its progress to a table in the same region, and pick up from the last completed step if the run is retried or restarted ([source](/docs/compute/functions/reference/runtime-limits#timeouts)).

You can also chain steps that depend on each other. A step can write its output to the table and call the function for the next step from `waitUntil`, so the next step can start on that output right away ([source](/docs/compute/functions/environment-variables#call-another-function)). A schedule trigger can also call a function every minute that checks the table and runs any step whose earlier steps have finished, even if your compute is scaled to zero ([source](/docs/compute/functions/triggers/overview)). Use its stable `invocation_id` to make sure that a step isn't run again when the run is retried.

<InlineSvg src="/docs/guides/neon-functions-vs-supabase-edge-functions-workflow.svg" title="A multi-step workflow on Neon Functions. Each step is a Neon Function that starts the next one with waitUntil, and saves its output and status to a workflow table in Postgres. A schedule trigger calls a function every minute that checks the table and resumes any step that's due. The trigger fires even when the compute is scaled to zero, and retries reuse the same invocation_id." />

### 6. AI agents, WebSockets, and streaming

| Feature                                               | Neon Functions                                                | Supabase Edge Functions                                                                                                       |
| :---------------------------------------------------- | :------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------- |
| **Agent runs**<br/>Several model calls and tool calls | Streams back for as long as it keeps sending data             | **Stops at 400 seconds on paid plans**                                                                                        |
| **WebSocket and SSE servers**                         | Stay open while data flows, and close after 15 silent minutes | Held open with an unresolved `EdgeRuntime.waitUntil()` promise, until the worker reaches its wall-clock, CPU, or memory limit |
| **Model access**                                      | AI Gateway credentials injected                               | Built-in `gte-small` embeddings through `Supabase.ai`, and a separate API key for each LLM provider                           |

An AI agent that makes tool calls and a few model calls, with database queries in between, can run for more than 400 seconds. A Neon Function can stream the response for as long as it keeps sending data, and the tools can query the database in the same region ([source](/docs/compute/functions/agents)). That's also true of [MCP servers](/docs/compute/functions/mcp-server) that give AI clients tools backed by your database.

**On Supabase, a WebSocket or SSE connection is closed when the worker hits a limit** on CPU, memory, or wall clock time, so a chat or presence server has to handle clients reconnecting every few minutes (<a href="https://supabase.com/docs/guides/functions/websockets" target="_blank" rel="nofollow noopener noreferrer">source</a>). On Neon, a connection stays open while there's traffic on it. It closes after 15 minutes without any, or when the function restarts, so clients still need to handle reconnecting ([source](/docs/compute/functions/websockets)). For AI Gateway and the rest of the AI features on each side, read [AI in Neon vs Supabase](/guides/neon-vs-supabase#ai).

For a broader comparison of backends for agents, read [What is the best backend for AI agents that stream responses and call tools for minutes at a time?](/faqs/best-backend-ai-agents-long-running-streaming)

### 7. Branches (#preview-environments)

| Feature                        | Neon Functions                                                   | Supabase Edge Functions                                           |
| :----------------------------- | :--------------------------------------------------------------- | :---------------------------------------------------------------- |
| **Functions on a branch**      | Each branch runs its own deployment at branch-specific URLs      | Deployed to each preview branch                                   |
| **Data on a branch**           | A copy-on-write copy of the parent's data, files, and auth users | **No data unless you seed or include it, and no storage objects** |
| **Scheduled jobs on a branch** | Inherited triggers start disabled until you turn them on         | `pg_cron` jobs come from your migrations                          |

For how the rest of the backend branches, read [Branching in Neon vs Supabase](/guides/neon-vs-supabase#branching), and for preview environments on paid plans, read [Neon Launch vs Supabase Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#preview-environments).

To test scheduled jobs on a branch without running them twice, read [How do I test cron jobs in staging or a preview environment without running them twice against production?](/faqs/test-scheduled-jobs-preview-branch-without-double-running)

### 8. Pricing

| Metric              | Neon Free                      | Neon Launch          | Neon Scale          | Supabase Free         | Supabase Pro and Team    |
| :------------------ | :----------------------------- | :------------------- | :------------------ | :-------------------- | :----------------------- |
| **Invocations**     | 1M per project                 | $0.60/M              | $0.60/M             | 500K per organization | 2M included, then $2/M   |
| **Active compute**  | 10 Capacity-Hours per project  | $0.10/Capacity-Hour  | $0.12/Capacity-Hour | Not billed separately | Not billed separately    |
| **Waiting compute** | 400 Capacity-Hours per project | $0.025/Capacity-Hour | $0.03/Capacity-Hour | Not billed separately | Not billed separately    |
| **Plan fee**        | None                           | None                 | None                | None                  | $25 on Pro, $599 on Team |

Neon only bills for a function while it's working on a request, and it has two rates: active compute when your code is using the CPU, and a lower rate for waiting on the database, a timer, or the network ([source](/docs/introduction/plans#functions)). If your function spends most of its time waiting for a model or an API, it'll be billed mostly at the lower rate.

Past the 2M invocations included on Pro and Team, Supabase charges a flat $2 per million (<a href="https://supabase.com/docs/guides/functions/pricing" target="_blank" rel="nofollow noopener noreferrer">source</a>), while on Neon each extra million costs $0.60 plus the time those requests run. In total cost, counting the database and Supabase's $25 plan fee, Supabase gets cheaper once each request takes longer than about 150 ms and volume grows: around 4M requests a month at 200 ms, 1.2M at 300 ms, and 400K at 1 second. Below those volumes, or for requests under about 150 ms, Neon usually costs less. These thresholds assume each request spends 10% of its time on the CPU and the database never sits idle. If your database scales to zero part of the day, they move higher. For Functions on each plan, read [Neon Free vs Supabase Free](/guides/neon-vs-supabase-free-plan#6-functions), [Neon Launch vs Supabase Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#7-functions), and [Neon Scale vs Supabase Team](/guides/neon-scale-plan-vs-supabase-team-plan#12-functions).

## How much do Neon Functions cost compared to Supabase Edge Functions? (#cost-examples)

First, the free plans differ:

| Free usage per month | Neon Free                                            | Supabase Free                                                          |
| :------------------- | :--------------------------------------------------- | :--------------------------------------------------------------------- |
| Function invocations | 1M per project                                       | 500K per organization                                                  |
| Function compute     | 10 active and 400 waiting Capacity-Hours per project | Not billed separately                                                  |
| Maximum run time     | 15 minutes to the first byte                         | 150 seconds                                                            |
| Database compute     | 100 CU-hours per project, and it scales to zero      | Shared CPU with up to 500 MB of RAM, paused after a week of inactivity |
| Database storage     | 1 GB per project                                     | 500 MB per project                                                     |
| Projects             | 100                                                  | 2 active                                                               |

Beyond the free plans, Neon Launch has no monthly minimum and bills only for what you use ([source](/docs/introduction/plans)). Supabase Pro costs $25 a month, which includes 2M invocations and $10 of compute credit for one project. For monthly cost examples that include auth, storage, and egress, read [Neon Launch vs Supabase Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#cost-scenarios) and [Neon Scale vs Supabase Team](/guides/neon-scale-plan-vs-supabase-team-plan#modeling-a-month).

Here are four real-world use cases to show the difference. Each one uses the cheapest plan that can run it on each side, and the same database: the Micro instance (1 GB of RAM) on Supabase Pro, and 0.25 CU (1 GB of RAM) on Neon.

| Use case, stage                                              | Neon               | Supabase    | What decides it                                                                                        |
| :----------------------------------------------------------- | :----------------- | :---------- | :----------------------------------------------------------------------------------------------------- |
| File upload and media pipelines, Series A marketplace        | Launch, **$29.60** | Doesn't fit | Under 400 MB of memory and 6 seconds of CPU per job, and `sharp` needs a multithreaded Node.js runtime |
| AI agents, AI research startup                               | Launch, **$15.69** | Doesn't fit | 12-minute streamed runs                                                                                |
| Transactional emails and notifications, growing online store | Launch, **$20.97** | Pro, $25    | On Supabase, a new order row runs the function. On Neon, your app calls it                             |
| Scheduled background jobs, small online store                | Free, **$0**       | Pro, $25    | 800 MB of Postgres and a 12-minute sync                                                                |

**File upload and media pipelines, Series A marketplace:** 100K seller photo uploads a month, resized to 4 sizes with `sharp`, under 400 MB of memory and 6 seconds of CPU each, 3 GB of Postgres

|           | Neon Launch | Supabase (any plan)                                                                                                                                                  |
| :-------- | :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Functions | $17.42      | Doesn't fit: on every plan, a worker has 256 MB of memory and 2 seconds of CPU, and the Deno-based runtime doesn't support multithreaded Node libraries like `sharp` |
| Database  | $12.18      | Not priced                                                                                                                                                           |
| Plan fee  | $0          | Not priced                                                                                                                                                           |
| **Total** | **$29.60**  | **Doesn't fit**                                                                                                                                                      |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** when a seller uploads a photo to Object Storage, a function resizes it to 4 sizes and adds a watermark using `sharp`. The job uses less than 400 MB of memory and 6 seconds of CPU, and spends about 1 second waiting on storage. (Measured on Neon Functions: `sharp` 0.35 took 6.3 seconds of CPU and under 400 MB of memory to resize a 4000×4000 photo to 4 sizes with a watermark.) The database is 3 GB of listings, active about 14 hours a day.
- **Why not Neon Free:** 167 active Capacity-Hours is more than 10, 3 GB is more than 1 GB, and the database needs 105 CU-hours.
- **Neon Launch:** 100K invocations × $0.60/M = $0.06. Active compute is 166.7 hours × $0.10 = $16.67, and waiting compute is 27.8 hours × $0.025 = $0.69, for $17.42. The database runs 420 hours × 0.25 CU = 105 CU-hours × $0.106 = $11.13, plus 3 GB × $0.35 = $1.05 of storage, for $12.18. Because esbuild can't bundle `sharp`'s native binaries, install it for the Functions runtime with `npm install sharp --os=linux --cpu=arm64 --libc=glibc` and deploy with `neon functions deploy --no-bundle`.
- **Supabase:** Storage image transformations on Pro can resize an image when it's requested, but they don't add a watermark, and 100K new images a month would cost 99.9K × $5 per 1K = $499.50 beyond the 100 included (<a href="https://supabase.com/docs/guides/storage/serving/image-transformations" target="_blank" rel="nofollow noopener noreferrer">source</a>).

</details>

**AI agents, AI research startup:** 1,500 runs a month, 12 minutes each and streamed, 2 GB of Postgres

|           | Neon Launch | Supabase (any plan)                                         |
| :-------- | :---------- | :---------------------------------------------------------- |
| Functions | $8.63       | Doesn't fit: a worker stops after 400 seconds on every plan |
| Database  | $7.06       | Not priced                                                  |
| Plan fee  | $0          | Not priced                                                  |
| **Total** | **$15.69**  | **Doesn't fit**                                             |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** each run does a web search, calls a model a few times, and streams its progress back to the user for 12 minutes, waiting on those calls 95% of the time. The database has 2 GB of reports and embeddings, and is active about 8 hours a day.
- **Why not Neon Free:** 15 active Capacity-Hours is more than 10, and 2 GB is more than 1 GB.
- **Neon Launch:** 1,500 runs × 12 minutes = 300 hours: 15 hours × $0.10 = $1.50 active and 285 hours × $0.025 = $7.13 waiting, with invocations under a cent, for $8.63. The database runs 240 hours × 0.25 CU = 60 CU-hours × $0.106 = $6.36, plus 2 GB × $0.35 = $0.70 of storage, for $7.06.

</details>

**Transactional emails and notifications, growing online store:** 200K order confirmations and delivery updates a month, one for each new order row, 250 ms each, 3 GB of Postgres

|           | Neon Launch | Supabase Pro |
| :-------- | :---------- | :----------- |
| Functions | $0.57       | $0           |
| Database  | $20.40      | $0           |
| Plan fee  | $0          | $25          |
| **Total** | **$20.97**  | **$25**      |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** a store sends 200K order confirmations and delivery updates a month, one for each new row in its `orders` table. It takes 250 ms to send one, 10% of which is CPU time and the rest is waiting on the email API. Orders come in around the clock, so the database is never idle. It holds 3 GB.
- **Why not the free plans:** 3 GB is more than Neon Free's 1 GB and Supabase Free's 500 MB.
- **Neon Launch:** Neon doesn't have a trigger for row changes, so the checkout code calls the email function right after it inserts the order. 200K invocations × $0.60/M = $0.12. Active compute is 1.4 hours × $0.10 = $0.14, and waiting compute is 12.5 hours × $0.025 = $0.31, for $0.57. The database runs 730 hours × 0.25 CU = 182.5 CU-hours × $0.106 = $19.35, plus 3 GB × $0.35 = $1.05 of storage, for $20.40.
- **Supabase Pro:** a Database Webhook on the `orders` table calls the function after each insert, with no change to the checkout code. 200K invocations fit inside 2M, the $10 compute credit covers the Micro instance, and 3 GB fits inside 8 GB of included disk.

</details>

**Scheduled background jobs, small online store:** a 12-minute nightly inventory sync and hourly cart reminders, 800 MB of Postgres

|           | Neon Free | Supabase Pro                        |
| :-------- | :-------- | :---------------------------------- |
| Functions | $0        | $0, with the sync split into 2 jobs |
| Database  | $0        | $0                                  |
| Plan fee  | $0        | $25                                 |
| **Total** | **$0**    | **$25**                             |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** a nightly job takes 12 minutes to sync inventory from a supplier API, and an hourly job takes 2 minutes to send abandoned-cart reminders. They spend 90% of their time waiting on APIs and Postgres. The database is 800 MB, and the storefront reads from it about 10 hours a day.
- **Neon Free:** 750 invocations a month, with 3 active and 27 waiting Capacity-Hours, inside 10 and 400. The database runs about 358 hours, counting the storefront, the jobs, and 5 minutes before each scale to zero: 89 CU-hours, inside 100. 800 MB fits inside 1 GB. Both jobs run as schedule triggers, with retries.
- **Why not Supabase Free:** 800 MB is more than its 500 MB database limit, and a run stops after 150 seconds.
- **Supabase Pro:** the invocations fit inside 2M. A worker stops after 400 seconds, so you'd split the 12-minute sync into at least 2 jobs that save their progress, and schedule both jobs with `pg_cron` on your database.

</details>

Every Neon figure above assumes requests don't overlap, so it's an upper bound.

## When to choose Neon Functions vs Supabase Edge Functions

Choose **Neon Functions** if:

- You have functions for AI agents, reports, or batch jobs that can take longer than 400 seconds.
- Your functions make a lot of database queries per request, and you want them to run in the same region as your data, without pinning a region.
- You want cron jobs that you can create with one command, that retry for up to 72 hours, and that don't run on your database.
- You want to run a function when a file is uploaded to Object Storage.
- Your functions need more than 256 MB of memory or 2 seconds of CPU time.
- You want to try out changes to your functions on a branch with production data.
- Your functions keep WebSocket or SSE connections open for longer than a few minutes.

Choose **Supabase Edge Functions** if:

- You're already using Supabase for your backend.
- You handle millions of requests a month that each take longer than about 150 ms, or hundreds of thousands that each take a second or more.
- You need to run cron jobs more often than once a minute.
- You want to run code when a Postgres row is changed, with Database Webhooks.
- You need to run your functions in a region where [Neon Functions aren't available](/docs/introduction/regions#product-availability) yet.
- Your functions don't use the database a lot, and you want them to run close to your users.

### Recommendations by use case

- **For preview environments:** Neon Functions. You can run a different version of your functions on a branch, with a copy of your production data.
- **For high-volume requests that each take longer than about 150 ms:** Supabase Edge Functions. At 200 ms a request, Supabase costs less in total above about 4M requests a month, and at 1 second, above about 400K.
- **For AI agents and MCP servers:** Neon Functions. Your function can stream a response for as long as it sends data. It runs near the data that its tools query.
- **For processing uploads:** Neon Functions, since you can trigger a function when an object is uploaded, without glue code.
- **For durable, multi-step workflows:** Neon Functions. Each step can run for up to 15 minutes and store its progress in Postgres in the same region. A schedule trigger can run any step that's due.
- **For reacting to Postgres row changes:** Supabase Edge Functions, since Database Webhooks call your function after a row is inserted, updated, or deleted.
- **For batch jobs and nightly syncs:** Neon Functions, since they can run for up to 15 minutes and failed runs are retried for up to 72 hours.
- **For jobs that run every few seconds:** Supabase Cron, since you can run a job every second.
- **For chat and presence servers:** Neon Functions, since your connections can stay open as long as they have traffic.

## Frequently asked questions

<Faq>

<FaqItem question="How long can a Neon Function run compared to a Supabase Edge Function?">

A Neon Function can take up to 15 minutes to send the first byte of a response, and then a WebSocket or stream can stay open for as long as it sends data ([source](/docs/compute/functions/reference/runtime-limits#timeouts)). A Supabase Edge Function stops after 400 seconds on paid plans, and 150 seconds on Free.

</FaqItem>

<FaqItem question="Do Neon Functions have a CPU time limit?">

Neon doesn't list a CPU time limit per request. CPU time is billed as active compute, within the 15-minute timeouts. Supabase Edge Functions have a 2-second limit on CPU time per worker.

</FaqItem>

<FaqItem question="Can I run a cron job with Neon Functions?">

Yes. You can create a schedule trigger in `neon.ts`, the Neon API, the `neon triggers create --cron` command, or from the Neon Console ([source](/docs/compute/functions/triggers/schedule)). Cron schedules are five-field cron expressions in UTC, and failed runs are retried for up to 72 hours.

</FaqItem>

<FaqItem question="Does a Neon schedule trigger wake up my database?">

Not on its own. A schedule trigger can run even when your Postgres compute is scaled to zero. If the function queries the database, the query will wake up the compute, which can add a short delay to the first query ([source](/docs/compute/functions/triggers/overview)).

</FaqItem>

<FaqItem question="Why is a function slower when it runs far from the database?">

Every query from a function is a network round trip to the database. If your function runs in a different region from your database, it has to wait on that distance for every query, which makes a function that runs a lot of queries slower. Neon Functions run in the same region as your database by default, and Supabase Edge Functions only if you pin a region.

</FaqItem>

<FaqItem question="Do Neon Functions work with preview branches?">

Yes. Every branch has its own version of your functions, and its own copy of your data. Triggers that a child branch inherits start disabled, so you don't run production schedules twice on a test branch ([source](/docs/compute/functions/triggers/overview#triggers-and-branching)).

</FaqItem>

<FaqItem question="Can Neon Functions replace a job queue?">

No. A function always runs in response to a request, from a trigger or from a client. For multi-step work, you can store the progress of each step in Postgres, and run the next step with a schedule trigger.

</FaqItem>

<FaqItem question="Which is cheaper, Neon Functions or Supabase Edge Functions?">

It depends on your workload. Counting the database and Supabase's $25 plan fee, Supabase gets cheaper once each request takes longer than about 150 ms and volume grows: around 4M requests a month at 200 ms, 1.2M at 300 ms, and 400K at 1 second. Below those volumes, or for requests under about 150 ms, Neon usually costs less. Neon charges $0.60/M for invocations, plus compute, at a lower rate when your function is waiting on I/O, so functions that mostly wait cost less to run. They also aren't stopped at 400 seconds. See the [cost examples](#cost-examples).

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-supabase" title="Backend comparison" description="Compare the two backends service by service" icon="database">Neon vs Supabase overview</a>
<a href="/guides/neon-vs-supabase-free-plan" title="Prototyping and vibe coding" description="Compare the free plans for prototypes, side projects, and AI-assisted development" icon="code">Stage 1: Prototyping</a>
<a href="/guides/neon-launch-plan-vs-supabase-pro-plan" title="MVP and startup" description="Compare the Neon Launch and Supabase Pro plans for an app with real users" icon="wallet">Stage 2: MVP and startup</a>
<a href="/guides/neon-scale-plan-vs-supabase-team-plan" title="Scaling a business" description="Compare capacity, compliance, recovery, and read scaling" icon="scale-up">Stage 3: Scaling</a>
</DetailIconCards>

<NeedHelp/>
