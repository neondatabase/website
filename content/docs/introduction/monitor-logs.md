---
title: Monitor logs
subtitle: View, search, and download logs for Postgres, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway
summary: >-
  The Logs page (Observability > Logs, in beta) shows a branch's Postgres,
  PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and AI
  Gateway logs in one table, with search, filters, Go live, export, and Ask your
  agent. Postgres logs need Postgres telemetry, which is on by default for new
  Free, Launch, and Scale projects; any other project can turn it on under
  Settings > Postgres. They
  include a reviewed set of Postgres errors and warnings with names redacted,
  not the full server log. Accounts without the Logs page see per-service log
  tabs on the Monitoring page.
enableTableOfContents: true
updatedOn: '2026-12-23T11:12:05.655Z'
---

The [Logs page](#logs-page) shows a branch's logs from every service in one table: Postgres and PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway. Open it from **Observability** > **Logs** in the Neon Console sidebar.

If your account doesn't have the Logs page yet, you'll see **Monitoring** in the sidebar instead of **Observability**, with a log tab for each service. See [View logs on the Monitoring page](#view-logs-on-the-monitoring-page).

<Admonition type="note" title="Turn on logs export for the Auth tab">
Managed Better Auth events appear on the Logs page and the **Auth** tab only while logs export is on for the branch. Export is on by default when you enable Managed Better Auth on a branch, but a branch that had Managed Better Auth before logs export was available may have it off, and shows no Managed Better Auth events. To turn it on, go to **Settings** > **Better Auth**, and under **Logs**, turn on **Enable logs**. You can also use the [Neon API or CLI](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs). Turning export off stops new events, but events already exported stay visible.
</Admonition>

## Logs page

<FeatureBetaProps feature_name="The Logs page" />

The Logs page shows a branch's logs in one table, newest first. Each row has a time, level, source, service, and message. The sources are:

- **Postgres**: Postgres and PgBouncer logs from the branch's computes. PgBouncer appears as the `PgBouncer` service. Postgres logs need Postgres telemetry turned on; see [Postgres logs](#postgres-logs).
- **Functions**, **Object storage**, **Realtime**, **Better Auth** ([Managed Better Auth](/docs/auth/overview)), and **AI Gateway**. Realtime and Better Auth logs appear only on branches that use those services.

To open the page, select a project and branch in the Neon Console, then go to **Observability** > **Logs** in the sidebar. **Observability** > **Postgres Metrics** opens the Postgres metrics charts, which no longer have per-service log tabs.

### Search and filter

- **Search:** type in the search field and press Enter. You can mix plain text with `key:value` filters for `source`, `level`, `service`, `scope`, and `trace`, for example `timeout source:postgres level:error`. Source values are `postgres`, `functions`, `storage`, `realtime`, `auth`, and `aigw` (or `ai_gateway`). Put `-` in front of a filter to exclude matches, as in `-service:pgbouncer`. Any other `key:value` pair filters on that log field, such as `http_status:500`.
- **Filters:** the **Filters** panel lists levels, sources, services, and scopes, with counts for the whole time range. Levels are grouped into **Error** (including `FATAL`), **Warning**, **Info** (including `NOTICE`), and **Debug**. Select values to narrow the results, or select **Exclude** to hide them.
- **Time range:** the page opens on the last 24 hours. Pick a preset from the last 15 minutes to the last 7 days. For other windows, choose **Custom range…** and set a start and end time within the last 7 days.
- **Chart:** the chart above the table shows log volume over the time range, with compute starts and suspends marked. Click a bar or drag across bars to zoom in, and select **Reset zoom** to step back out.

### Log details

Open a log to see **Log details**. It shows the message, as raw text or as fields, plus the log's time, level, source, service, scope, and trace and span IDs. From there you can copy the log as JSON, or filter for or filter out one of its values. Step to the next or previous log with the buttons or the arrow keys.

### Live, export, and agent prompts

- **Go live** checks for new log lines every 5 seconds. While your pointer is over the table or a log is open, new lines wait behind a button such as **Show 3 new logs**. Going live from a range longer than an hour switches the range to the last hour. Live isn't available for a custom range.
- **Export logs** downloads the loaded lines as a JSON file or copies them as JSON. It can also copy the matching CLI command or a link to the current view.
- **Ask your agent** copies a prompt for a coding agent about the current view or one log. Each prompt names the project and branch and includes the [`neon logs query`](/docs/cli/logs) commands the agent can run to read the logs. A prompt for the current view also includes its time range and filters.

## Postgres logs

The Logs page shows Postgres and PgBouncer logs from a branch's computes once Postgres telemetry is on for the project.

### Turn on Postgres telemetry

Postgres telemetry is on by default for new projects on the Free, Launch, and Scale plans. On any other project, including existing projects and projects on the [Agent plan](/docs/introduction/agent-plan) and Enterprise plans, turn it on yourself:

1. In the Neon Console, select the project and go to **Settings** > **Postgres**.
2. Under **Postgres telemetry**, select **Enable**, then confirm.

You need permission to edit the project to change the setting. When Postgres telemetry is off and no logs match, project Admins and Editors also see a link to the setting on the Logs page. Viewers can read logs but can't turn telemetry on.

The setting applies to every branch in the project. Turning it on or off restarts all of the project's computes, which briefly interrupts database connections, so pick a quiet time. Logs start to appear after the computes restart.

To change the setting with the [Neon API](https://api-docs.neon.tech/reference/updateproject), set `settings.postgres_telemetry_enabled` in an update project request. Saving this field restarts the project's active computes, even when the value doesn't change.

### What Postgres logs include

Postgres logs on the Logs page aren't the full Postgres server log. To keep your data private, Neon collects only Postgres and PgBouncer messages that it has reviewed and knows are free of query data, and replaces names in them with `[REDACTED]`. Today, that includes these Postgres messages:

| SQLSTATE | Level   | Message                                                                         |
| -------- | ------- | ------------------------------------------------------------------------------- |
| `22012`  | ERROR   | division by zero                                                                |
| `42P01`  | ERROR   | relation "[REDACTED]" does not exist                                            |
| `42601`  | ERROR   | syntax error at or near "[REDACTED]"                                            |
| `25P02`  | ERROR   | current transaction is aborted, commands ignored until end of transaction block |
| `25P01`  | WARNING | there is no transaction in progress                                             |
| `25001`  | WARNING | there is already a transaction in progress                                      |
| `57014`  | ERROR   | canceling statement due to statement timeout                                    |
| `57014`  | ERROR   | canceling statement due to user request                                         |

From PgBouncer, it includes the periodic `stats:` line and the client errors `password authentication failed` and `invalid SCRAM response (nonce does not match)`.

Everything else is left out, including errors whose text includes your data (such as duplicate-key and permission errors), messages from `RAISE`, statement and duration logs, connection logs, and multi-line details. An empty Postgres view doesn't mean your database had no errors. For the full Postgres server log, use an export integration; see [Logs page or export](#logs-page-or-export).

To read Postgres logs from the terminal, run [`neon logs query`](/docs/cli/logs) with `--source pg_endpoint`:

```bash
neon logs query --source pg_endpoint --since 1h
```

### When to check Postgres logs

Open the Logs page when your app reports a database error you can't explain, or when something breaks right after a deploy, a migration, or a new branch. Filter with `source:postgres`, set the time range to when the problem started, and match what you see to a likely cause:

| What you see                                                                          | What it usually means                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `relation "[REDACTED]" does not exist`                                                | Your code queries a table that isn't there for this connection. Either the migration that creates it hasn't run on this branch, for example on a [branch](/docs/introduction/branching) created before the migration ran on its parent, or the table is in a schema that's not on the `search_path`, such as `app.items` queried as `items`. |
| `canceling statement due to statement timeout`                                        | A query ran longer than `statement_timeout`. The log doesn't say why, so look for a slow query, a missing index, or another session holding a lock on the same table.                                                                                                                                                                        |
| `canceling statement due to user request`                                             | The client sent a cancel request, for example when someone stopped a running query in `psql`.                                                                                                                                                                                                                                                |
| `syntax error at or near "[REDACTED]"`                                                | Your app sent invalid SQL. Look for hand-written or generated SQL that changed recently.                                                                                                                                                                                                                                                     |
| `current transaction is aborted, commands ignored until end of transaction block`     | An earlier statement in the same transaction failed, and the app kept sending statements instead of rolling back. The first error just before these lines, from the same app, is the real cause.                                                                                                                                             |
| `there is no transaction in progress` or `there is already a transaction in progress` | Your app's transaction handling is out of step: a `COMMIT` or `ROLLBACK` without a `BEGIN`, or a `BEGIN` inside a transaction that's already open.                                                                                                                                                                                           |
| `division by zero`                                                                    | A query divides by a value that's zero for some rows, often in a report or an aggregate that works on most data.                                                                                                                                                                                                                             |

Names in these messages are redacted, but each line still tells you where to look:

- **Which part of your app:** the `app=[...]` field shows the connection's `application_name`. Set a different `application_name` for each service or job, for example in your driver's connection options, to see which one failed.
- **Which part of the query:** `at character N` is the position of the failing name or token in the statement. For example, in `select count(*) from orders`, character 22 is where `orders` starts.
- **Which branch:** Postgres logs belong to the branch whose compute ran the query. If your app connects to a preview or development branch, look at that branch's logs, not your default branch's.

Because the Logs page shows every service on the branch in one table, you can also follow a failure across services. For example, if a function returns errors, select **Functions** and **Postgres** together: each failed request appears as a function log line next to the Postgres error it caused. If your function logs the error message, its line includes the names that Postgres logs redact.

### Debug Postgres errors with an agent

Your coding agent can read Postgres logs and match them to your code:

- On the Logs page, filter to the errors you care about, then select **Ask your agent**. Paste the prompt into your coding agent. It names the project and branch and includes the `neon logs query` commands the agent runs to read the same logs. To ask about one error, open it and select **Ask your agent** from **Log details**.
- If your agent has the [Neon CLI](/docs/cli/logs), it can query logs itself, for example `neon logs query --source pg_endpoint --since 1h`. With the [Neon MCP server](/docs/ai/neon-mcp-server), it can use the `query_logs` tool with `source` set to `pg_endpoint`.

For example, ask: "On the `preview` branch, `GET /orders/count` fails. Check the branch's Postgres logs for the last hour and find the cause." From a `relation "[REDACTED]" does not exist at character 22` line with your service's `app` name, an agent can find the query in your code, see that `orders` starts at character 22, check that the table is missing from the branch, and point to the migration that creates it.

The logs don't record when or why a table went missing, so ask the agent to propose a fix before applying it, and to try schema changes on a [branch](/docs/introduction/branching) first.

### Logs page or export

The Logs page and export integrations are two separate ways to see Postgres logs, and you can use both:

|                  | Logs page                                        | Export integration                                                                                                                                                |
| ---------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where you see it | Neon Console, Neon CLI, and the Neon API         | Your observability platform, through [OpenTelemetry](/docs/guides/opentelemetry), [Datadog](/docs/guides/datadog), or [Grafana Cloud](/docs/guides/grafana-cloud) |
| Plans            | All plans                                        | Scale                                                                                                                                                             |
| Setup            | Postgres telemetry on for the project            | An integration on the project. Postgres telemetry isn't needed.                                                                                                   |
| Postgres content | The reviewed messages above, with names redacted | The full Postgres server log, as set by [logging parameters](/docs/reference/metrics-logs#postgres-logs)                                                          |
| Retention        | 30 days                                          | Set by your platform                                                                                                                                              |

## View logs on the Monitoring page

If your account doesn't have the Logs page yet, the Monitoring page shows service logs in tabs: **Functions**, **Storage**, **Realtime**, **Auth**, and **AI Gateway**. Each tab is a log viewer for that service on the current branch. The tabs share the same controls, described below, except that the **AI Gateway** tab has no service name field. The **Realtime** tab appears only on branches where [Realtime](/docs/realtime/overview) is available. The **Auth** tab shows [Managed Better Auth](/docs/auth/overview) events, such as sign-ups and sign-ins. The **AI Gateway** tab shows one line per [AI Gateway](/docs/ai-gateway/overview) request with a valid credential.

1. In the Neon Console, select a project and branch.
2. Go to **Monitoring**.
3. Open the **Functions**, **Storage**, **Realtime**, **Auth**, or **AI Gateway** tab.

The **Functions** and **Storage** tabs show logs from every function or bucket on the branch. Narrow to a single service with the service name field (see [Scope by service](#scope-by-service)). The **AI Gateway** tab skips this field, because all of its lines come from one service.

You can also jump straight to a service's tab without visiting Monitoring first:

- From the **Functions** list, open a function's menu and select **View logs**.
- From the Object Storage **bucket** list, open a bucket's menu and select **View logs**.

Both land you on the matching tab.

Each row shows a timestamp, a level, the entity type, the scope name, and the log message. Expand a row to see its full context: `timestamp`, `severity`, `entity_type`, `scope_name`, and `service_name`. `entity_type` identifies the kind of service a line came from (`function`, `storage`, or `ai_gateway`); `service_name` identifies the specific one (`neon-function/<slug>` or `neon-storage/<bucket>`). Managed Better Auth lines use the service name `neon-auth`, with scope names such as `neon.auth.sign_in` and `neon.auth.sign_up`. AI Gateway lines use the service name `neon-ai-gateway`, with scope names such as `neon.ai_gateway.chat_completions`.

For what these fields mean for a given service, and how each service maps its own output onto the shared level set, see [Function logs](/docs/compute/functions/logs), [Object Storage logs](/docs/storage/logs), [AI Gateway logs](/docs/ai-gateway/logs), or [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).

## Scope by service

Use the service name field to narrow the view to one function or bucket. It matches a substring by default; click the `~`/`=` toggle next to it to switch to an exact match on the full name.

## Log levels

Every service reports logs on the same shared level set: `DEBUG`, `INFO`, `NOTICE`, `WARN`, `ERROR`, `FATAL`. Not every service emits every level. See the service-specific pages linked above for what each one actually produces.

## Filter and search

Use the level chips to show only the levels you care about, and the search box to match a literal, case-insensitive substring in the log body. Use the time-range chips (`5m`, `15m`, `1h`, `6h`, `24h`, `7d`) to change the query window.

If a query matches more than 1,000 lines, the view shows only the most recent 1,000 and displays a banner telling you to narrow the time range or add a search to see the rest.

If no logs match the current filters, the empty state offers a **Widen time range** button that expands the query window in one click.

## Go live

**Go live** polls for new log lines every 5 seconds; it isn't a push-based live tail. Toggle it off to stop polling and inspect a static view.

## Download

**Download** saves the log lines currently loaded in the view, exactly as filtered, to a plain-text `.log` file, newest first. Downloading doesn't re-run the query: it's a snapshot of what's on screen, so narrow your search, levels, and time range first if you want a smaller or more targeted file.

## Log retention

Neon keeps the last 30 days of logs. Each query covers at most 7 days, which is the widest time range the chips offer. Logs older than 30 days are no longer available.

## Query logs from the CLI

The same branch logs are available from the terminal with [`neon logs query`](/docs/cli/logs), so you can filter and script against them without opening the Console:

```bash
neon logs query --since 30m
```

Combine filters like `--source`, `--service-name`, and `--severity-text`, or pass a raw `--logql` expression.

To read logs with a tool that speaks the Loki HTTP API, use the branch's [Loki-compatible read API](/docs/cli/logs#loki-read-api). [`neon logs loki`](/docs/cli/logs#loki) calls it from the terminal and prints its JSON response.

<NeedHelp/>
