---
title: How to debug your entire Neon backend with your agent
description: >-
  Postgres logs now sit next to Functions, Object Storage, Auth, Realtime and AI
  Gateway, so your coding agent can follow a failure all the way down to the
  database
excerpt: >-
  Postgres and PgBouncer logs now share one log stream with Functions, Object
  Storage, Managed Better Auth, Realtime and AI Gateway, so one query covers your
  whole backend on a branch. Describe the error to your agent, and it follows
  the failure through every service involved.
date: '2026-12-29T12:00:00'
category: product
categories:
  - product
authors:
  - carlota-soto
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/cover.jpg
  alt: An agent traces a failed avatar update to a Postgres statement timeout in Neon logs
isFeatured: false
seo:
  title: Debug your Neon backend with Postgres logs - Neon
  description: >-
    Neon Postgres logs (beta) share one stream with Functions, Object Storage,
    Auth, Realtime and AI Gateway, so your agent can trace failures to the database.
  keywords: []
  noindex: false
  ogTitle: How to debug your entire Neon backend with your agent
  ogDescription: >-
    Neon Postgres logs (beta) share one stream with Functions, Object Storage,
    Auth, Realtime and AI Gateway, so your agent can trace failures to the database.
  image: https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/social.jpg
---

<video autoPlay muted loop playsInline width="708" height="358" aria-label="An agent queries one log stream across all Neon backend services">
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/one-log-stream-agent.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/one-log-stream-agent.mp4" type="video/mp4" />
</video>

In August, we [made backend logs queryable outside the Console](https://neon.com/blog/query-neon-backend-logs): you could pull Functions and Object Storage logs from the CLI (`neon logs`), the MCP server or the Logs API. The same stream now also carries Managed Better Auth, Realtime and AI Gateway logs, and with this launch, [Postgres joins it too](https://neon.com/docs/introduction/postgres-logs) (in beta): Postgres and PgBouncer logs sit next to every other service, so one query covers your whole backend on a branch.

This makes debugging much easier. When something breaks, you describe the error to your agent, and it follows the failure through every service involved, from the first request down to the database error behind it.

## Your whole backend lives on one branch

[Neon](https://neon.com/) gives you access to a complete set of backend primitives for your apps:

- [Lakebase Postgres](https://neon.com/lakebase) stores your app's data - it's serverless Postgres that branches with your app
- [Managed Better Auth](https://neon.com/auth) signs users in, with users and sessions stored in your database
- [Object Storage](https://neon.com/object-storage) holds files behind an S3-compatible API
- [Functions](https://neon.com/functions) run your API, background jobs and agents next to your data, and [Function Triggers](https://neon.com/docs/compute/functions/triggers/overview) run them when something happens, like a file landing in a bucket
- [AI Gateway](https://neon.com/ai-gateway) routes LLM calls through one OpenAI-compatible endpoint
- [Realtime](https://neon.com/docs/realtime/overview) syncs browser state with your database (public beta)

What ties these together is the [branch](https://neon.com/docs/concepts/branch-your-backend). If you haven't used Neon before, a branch is a full, isolated copy of your backend. Your live app runs on one branch, e.g. `production`. When you want to test, develop or preview, you create a new branch from it, and it's ready in seconds, with a perfect "copy" of your entire backend (the Neon services you have deployed in production + all your data in them).

**[ADD clip creating a branch with a full copy of the backend]**

<video autoPlay muted loop playsInline width="708" height="253" aria-label="A test branch starts with the same services and data as production and keeps changes isolated">
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/test-branch-isolated.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/test-branch-isolated.mp4" type="video/mp4" />
</video>

The key is that this isn't a full copy. Neon storage is copy-on-write: the branch doesn't duplicate your data up front, and its compute scales to zero when it's not being used, so creating one costs almost nothing. Your test branches look exactly like prod, but changes you make on a branch stay there - they're completely isolated.

Of course, these days you want your agent handling all these workflows. Neon is built with agents as a first-class interface - you can deploy and manage entire branch environments via the API, [CLI](https://neon.com/docs/cli), SDK and [MCP server](https://neon.com/docs/ai/neon-mcp-server). And debugging should work the same way - now that your whole backend is on one branch, your agent should be able to debug failures on its own by reading logs from every service. That's what you can do on Neon now.

## Your agent can read metrics and logs from every Neon service on a branch

Every service on a branch reports what it does in two ways: metrics and logs. Both are scoped to the branch, so you always know which copy of the backend you're looking at.

<Admonition type="note" title="Reminder">
On Neon, [creating an environment that's a full copy of production takes seconds](https://neon.com/docs/concepts/branch-your-backend), so you'll often move between branches, like `production`, `dev` or a `test` branch for each pull request.
</Admonition>

### Metrics

Metrics answer "how much" and "how fast." There are two kinds:

- **Postgres metrics:** the [Monitoring dashboard](https://neon.com/docs/introduction/monitoring-page) graphs RAM, CPU, connections, database size, deadlocks, row changes, replication delay and cache hit rate. [Query performance](https://neon.com/docs/introduction/monitor-query-performance) shows which statements take the most time.
- **Usage metrics across services:** the [consumption API](https://neon.com/docs/guides/consumption-metrics) reports Functions, Object Storage and AI Gateway usage per project and per branch.

<Admonition type="tip" title="Observability tools">
You can also [export Neon metrics and Postgres logs](https://neon.com/docs/reference/metrics-logs) to Datadog, Grafana Cloud or any OpenTelemetry backend.
</Admonition>

### Logs

Logs answer "what happened, in what order." Every service on a branch writes to the same log stream, and every record has the same shape:

- a timestamp
- a severity
- the kind of service it came from
- the specific service

Here's what that looks like. These are two records from the demo we'll be using later in this post, one from a Function and one from Postgres, as `neon logs query --output json` returns them (trimmed):

```json
[
  {
    "timestamp": "2026-12-19T15:15:32.665Z",
    "severity_text": "ERROR",
    "source": "function",
    "service_name": "neon-function/onupload",
    "message": "avatar update failed for profile ada"
  },
  {
    "timestamp": "2026-12-19T15:15:32.856Z",
    "severity_text": "ERROR",
    "source": "pg_endpoint",
    "service_name": "neon-postgres-compute",
    "message": "sqlstate=[57014] user=[neondb_owner] app=[onupload] ERROR: canceling statement due to statement timeout"
  }
]
```

## Skip the dashboards and ask your agent

You'll look at metrics and logs for two reasons: to keep an eye on things, like how busy your database is or how many uploads came in today, and to debug when something breaks. You can do both in the [Neon Console](https://neon.com/docs/introduction/monitoring-page), which has a Monitoring page for every branch. You can also [export them](https://neon.com/docs/reference/metrics-logs) to the observability tool you already use, such as Datadog, Grafana Cloud or any OpenTelemetry backend.

But there's an easier way: give your agent access and ask in plain language. This is how we now debug on the Neon team. Setting it up takes two quick steps:

1. Connect the [Neon MCP server](https://neon.com/docs/ai/neon-mcp-server) to your coding agent
2. Add the [Neon agent skills](https://github.com/neondatabase/agent-skills), which teach it which tool to reach for

Then you can start asking things like

```text
Which queries are slowing down production?
How many uploads came in today?
How many uploads failed since this morning?
Why are uploads succeeding but avatars not updating?
```

Behind each answer, the agent uses the same tools you could use yourself:

- [CLI](https://neon.com/docs/cli): `neon logs query` reads a branch's logs over a time window, filtered by source, service, severity or text. `neon logs loki` speaks LogQL for counts over time
- [MCP server](https://neon.com/docs/ai/neon-mcp-server): `query_logs`, `query_loki_logs`, `list_log_fields` and `list_log_field_values` read logs. `list_slow_queries` and `explain_sql_statement` dig into Postgres performance, and `get_branch_consumption` reads usage
- [API](https://neon.com/docs/reference/api) and [SDK](https://neon.com/docs/reference/typescript-sdk): the Logs API and `@neon/sdk` cover the same queries from code

## Example: watch our agent trace a failed upload down to a Postgres timeout

[We built a small app to demo what this debugging experience looks like](https://github.com/carlotas19/backend-logs-demo).

<video autoPlay muted loop playsInline width="708" height="390" aria-label="An agent traces a failed avatar upload to a Postgres timeout and tests a fix on a branch">
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/debugging-backend-v2.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/debugging-backend-v2.mp4" type="video/mp4" />
</video>

### The demo app

The example app is called "Profiles". It is a team directory that allows you to drop a photo on someone's card. It runs on three Neon services:

- Neon Object Storage: the app writes the photo to a `media` bucket under `uploads/`
- Neon Functions: an [upload trigger](https://neon.com/docs/compute/functions/triggers/object-storage) runs the `onupload` Function, which resizes the photo to 256x256 and saves it under `avatars/`.
- Lakebase Postgres: `onupload` saves the new avatar on the profile's row.

**[ADD diagram Profiles demo app: upload to Object Storage, onupload Function, Postgres update]**

Now, imagine there's a bug in this app. Users are reporting that the upload works, but the avatar sits on "processing" forever.

### The debugging prompt

To investigate what's behind this, we give our coding agent (which is all set with the Neon MCP server and agent skills) this prompt:

```text shouldWrap
Users say uploading a profile picture succeeds but their avatar never updates. Check the logs on the production branch and find out why. Test any fix on a branch before touching production.
```

### The agent goes through metrics and logs for the entire branch

Our agent then starts looking for the problem within the whole branch, not one service. Behind the scenes, our agent runs this query:

```bash
neon logs query --branch production --since 15m
```

The return looks like this (trimmed to the fields that matter):

```text
15:15:31.382  storage   PUT uploads/ada/34ba6467….png                      200  88 ms
15:15:31.470  function  app       uploaded uploads/ada/34ba6467….png (5535 bytes)
15:15:31.532  function  onupload  processing avatar uploads/ada/34ba6467….png
15:15:31.663  storage   GET uploads/ada/34ba6467….png                      200  38 ms
15:15:32.051  storage   PUT avatars/ada/34ba6467…-256.png                  200  129 ms
15:15:32.090  function  onupload  resized to 256x256: avatars/ada/34ba6467…-256.png
15:15:32.665  function  onupload  ERROR avatar update failed for profile ada
15:15:32.856  postgres  sqlstate=[57014] user=[neondb_owner] app=[onupload] ERROR: canceling statement due to statement timeout
```

The agent reads these lines top to bottom, the same order the upload traveled through the backend:

- The first line is Object Storage accepting the photo: a `PUT` into the `uploads/` folder, answered with `200`, meaning success
- The next line is the `app` Function confirming it stored the file
- A third of a second later, `onupload` logs `processing avatar`. That Function only runs when a new file lands in `uploads/`, so the trigger did its job
- `onupload` reads the photo back from storage (the `GET`), writes a 256x256 copy into `avatars/` (the second `PUT`, also `200`), and logs `resized to 256x256`.
- The last step is saving the new avatar on the profile's row in Postgres. The last two lines are both errors, one from the Function and one from Postgres.

Storage, the trigger and the resize all worked. The problem is in the one step that touches the database.

<video autoPlay muted loop playsInline width="708" height="427" aria-label="The avatar upload succeeds in Object Storage, but the onupload Function times out updating Postgres">
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/logs-failed-upload.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/logs-failed-upload.mp4" type="video/mp4" />
</video>

### The Function knows something failed, Postgres says why

The Function's error is `avatar update failed for profile ada`. The handler caught the database error and logged a generic message, which is what most handlers do. From the Function's side, that's a dead end.

The Postgres line right after it names the error and the caller:

- `sqlstate=[57014]` is a statement timeout. Postgres canceled the query because it ran past the limit.
- `app=[onupload]` is the client's `application_name`. The Function's connection pool sets it, so the agent ties the error to `onupload` without guessing.

`onupload` caps its database work at 500 ms with `SET LOCAL statement_timeout`. A single-row update shouldn't come close.

<Admonition type="note" title="What's in a Postgres log?">
In a Postgres log line, you can see the error, its `SQLSTATE` code, the role and database it came from, and the `application_name` of the client that sent the query. You won't see the SQL that caused the error or the row values behind it. The one exception is slow-query logging. If you turn on `log_min_duration_statement` through the [endpoint API](https://neon.com/docs/reference/metrics-logs#log-slow-queries), Postgres logs every statement over your threshold, values included.
</Admonition>

### Finding the cause

Now the agent knows what failed: a database update that ran past its 500 ms limit. Next, it works out why. Saving one avatar should take a few milliseconds.

- The agent reads the `profiles` table on the branch and finds a trigger, added in an earlier migration. Every time an avatar changes, the trigger counts how many times that profile has changed its avatar:

```sql
NEW.avatar_changes := (
  SELECT count(*) FROM profile_events
   WHERE profile_id = NEW.id AND kind = 'avatar_changed'
);
```

- The agent next checks the table being counted. `profile_events` has 16 million rows, and there's no index on `profile_id`. Without an index, Postgres can't jump to one profile's rows. It has to read the whole table to find them.
- And it measures the count. `EXPLAIN ANALYZE` shows Postgres doing exactly that: a sequential scan over all 16 million rows, taking about 860 ms. That's on every avatar update, and the Function only allows 500 ms.

The update isn't slow: the problem is in the trigger.

### Testing the fix on a branch

The fix is an index on `profile_events`, so the trigger's count can jump straight to one profile's rows. The agent could add it to `production` directly, but an index on a 16-million-row table isn't something to try out on live traffic.

So the agent creates a branch from `production` and gets a full copy of the backend: the same data, the same Functions, the same bucket.

```bash
neon branches create --name fix-avatar-timeout --parent production
```

Then, it adds the index on the branch,

```sql
CREATE INDEX CONCURRENTLY profile_events_profile_id_kind_idx
ON profile_events (profile_id, kind);
```

And it measures again. The same avatar update now takes 19 ms, down from about 860 ms, comfortably under the 500 ms limit.

To be sure, the agent then runs the real flow in the test branch. It deploys the whole app to the test branch, uploads the same photo, and queries the branch's logs. This time the run ends with `avatar ready for profile ada`, and Postgres has nothing to report.

With the fix proven on the branch, the agent gives you the migration to apply to `production`.

<video autoPlay muted loop playsInline width="708" height="392" aria-label="The avatar update succeeds on the fix-avatar-timeout branch before the fix goes to production">
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/logs-fixed-upload.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/debug-your-neon-backend-with-your-agent/logs-fixed-upload.mp4" type="video/mp4" />
</video>

## Debug your Neon backend from your agent

This was just one example of the kind of debugging you can do across the Neon backend. To do it on your own projects, there are only a few things to set up:

**1. Turn on Postgres logs**

Postgres logs are in beta and on by default for new projects on the Free, Launch and Scale plans. For any other project, go to Settings > Postgres, or set `postgres_telemetry_enabled` in a project update.

**2. Add the agent skills**

The [Neon agent skills](https://github.com/neondatabase/agent-skills) will teach your agent how to read the logs:

```bash
npx neon@latest skills -y
```

**3. Ask your agent**

Once you have the [Neon MCP server](https://neon.com/docs/ai/neon-mcp-server) connected, simply describe what's broken. If you have questions, find us on [Discord](https://neon.com/discord).
