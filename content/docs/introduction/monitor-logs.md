---
title: Monitor logs
subtitle: View, search, and download logs for Postgres, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway
summary: >-
  The Logs page (Observability > Logs) shows a branch's Postgres,
  PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and AI
  Gateway logs in one table, with search, filters, Go live, export, and Ask your
  agent. Postgres logs need Postgres telemetry (in beta), which is on by default for new
  Free, Launch, and Scale projects; any other project can turn it on under
  Settings > Postgres. They
  include a fixed set of Postgres errors and warnings with names redacted,
  not the full server log.
enableTableOfContents: true
updatedOn: '2026-12-23T14:16:00.079Z'
---

The [Logs page](#logs-page) shows a branch's logs from every service in one table: Postgres and PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway. Open it from **Observability** > **Logs** in the Neon Console sidebar.

<Admonition type="note" title="Managed Better Auth logs">
Managed Better Auth events appear only while logs export is on for the branch. Export turns on by default when you enable Managed Better Auth, but older branches may have it off. To check or turn it on, see [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).
</Admonition>

## Logs page

The Logs page shows a branch's logs in one table, newest first. Each row has a time, level, source, service, and message. Times are shown in your local time zone, named in the column header, such as **Time (AST)**. The CLI prints them in UTC. The sources are:

- **Postgres**: Postgres and PgBouncer logs from the branch's computes. PgBouncer appears as the `PgBouncer` service. Postgres logs need Postgres telemetry turned on; see [Postgres logs](#postgres-logs).
- **Functions**, **Object storage**, **Realtime**, **Better Auth** ([Managed Better Auth](/docs/auth/overview)), and **AI Gateway**. Realtime and Better Auth logs appear only on branches that use those services.

To open the page, select a project and branch in the Neon Console, then go to **Observability** > **Logs** in the sidebar. **Observability** > **Postgres Metrics** opens the Postgres metrics charts. You can also open the Logs page filtered to one service: select **View logs** on a function's card on the **Functions** page, or from a bucket's menu. The Logs page opens on the last hour, with that source and service already selected.

The **Service** column names the specific function or bucket a line came from, such as `neonrealtimesocket`. **Log details**, the CLI, and the logs API show the full service name, with a prefix such as `neon-function/<slug>` or `neon-storage/<bucket>`. Managed Better Auth lines use `neon-auth`, and AI Gateway lines use `neon-ai-gateway`. A `service:` search accepts either form. For what each service logs and how it maps its output onto the shared levels, see [Function logs](/docs/compute/functions/logs), [Object Storage logs](/docs/storage/logs), [AI Gateway logs](/docs/ai-gateway/logs), and [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).

### What each source logs

| Source             | What it logs                                                                                                            | Use it to                                                               | More                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **Postgres**       | A fixed set of Postgres errors and warnings, and PgBouncer stats and auth errors                                        | Find which query or service hit a database error                        | [Postgres logs](#postgres-logs)                                                         |
| **Functions**      | Your handler's `console.*` output, plus an `invoke begin` and `invoke end` line around each request                     | Trace a request through your code and see whether it finished           | [Function logs](/docs/compute/functions/logs)                                           |
| **Object storage** | Each S3 request to a bucket, and bucket and object changes made in the Console or API, with levels from the HTTP status | See which requests failed and why, such as access errors or rate limits | [Object Storage logs](/docs/storage/logs)                                               |
| **Realtime**       | Realtime service events, such as sessions closing                                                                       | Check what the Realtime service did on the branch                       | [Check the service logs](/docs/realtime/guides/subscribing#check-the-service-logs)      |
| **Better Auth**    | Authentication events, such as sign-ups and sign-ins                                                                    | Confirm whether a sign-up or sign-in happened                           | [Managed Better Auth log entries](/docs/auth/guides/manage-auth-api#common-log-entries) |
| **AI Gateway**     | One line per inference request with a valid credential: method, path, model, status, and latency                        | See which model calls failed or ran slowly                              | [AI Gateway log entries](/docs/ai-gateway/logs#common-log-entries)                      |

Each service's page covers its levels and the entries that look like problems but aren't. Because all sources share one table, you can also follow a request across them, for example from a function error to the Postgres error it caused. See [When to check Postgres logs](#when-to-check-postgres-logs).

### Search and filter

- **Search:** type in the search field and press Enter. You can mix plain text with `key:value` filters for `source`, `level`, `service`, `scope`, and `trace`, for example `timeout source:postgres level:error`. Write each filter as one word, with no space after the colon: `source: realtime` searches for the text "source:" and "realtime" instead of filtering. A typed filter adds to what's selected in the **Filters** panel for the same field: with **Postgres** selected, `source:realtime` shows Postgres and Realtime lines. Source values are `postgres`, `functions`, `storage`, `realtime`, `auth`, and `aigw` (or `ai_gateway`). Put `-` in front of a filter to exclude matches, as in `-service:pgbouncer`. Any other `key:value` pair filters on that log field, such as `http_status:500`.
- **Filters:** the **Filters** panel lists levels, sources, services, and scopes, with counts for the whole time range. **Service** and **Scope** list only the values that appear in that range. Levels are grouped into **Error** (including `FATAL`), **Warning**, **Info** (including `NOTICE`), and **Debug**. Select values to narrow the results, or select **Exclude** to hide them. Each active filter also appears as a chip in the toolbar: select its **×** to remove it, **Clear** in a panel section to clear that section, or **Reset filters** to clear them all.
- **Time range:** the page opens on the last 24 hours. Pick a preset: **Last 15 minutes**, **Last hour**, **Last 6 hours**, **Last 24 hours**, or **Last 7 days**. For other windows, choose **Custom range…** and set a start and end time within the last 7 days. If nothing matches, the page offers to widen the range one step at a time, from the last 15 minutes to the last hour, 6 hours, day, and 7 days. The button names the next step, such as **Widen to the last 7 days**. When your filters cause the empty result, the page also offers **Clear filters**.
- **Chart:** the chart above the table shows log volume over the time range, with compute starts and suspends marked. Hover over a bar to see its time window and log count. Click a bar or drag across bars to zoom in, and select **Reset zoom** to step back out.

### Log details

Open a log to see **Log details**. It shows the message, on the **Raw** or **Fields** tab, plus the log's time, level, source, full service name (such as `neon-function/neonrealtimesocket`), scope, entity ID, and trace and span IDs when the log has them. From there you can copy the log as JSON, or filter for or filter out one of its values. Step to the next or previous log with the buttons or the arrow keys.

### Live, export, and agent prompts

- **Go live**, the ▶ button next to the time range, checks for new log lines every 5 seconds. While the view is live, the button shows a pulsing lightning-bolt icon. Select it again to stop. While your pointer is over the table or a log is open, new lines wait behind a button such as **Show 3 new logs**. Going live from a range longer than an hour switches the range to the last hour. Live isn't available for a custom range.
- **Refresh logs**, the button next to **Export logs**, runs the current view's query again to load new lines. While **Go live** is on, the view already updates, so you don't need it.
- **Export logs** opens a menu: **Download logs** saves the loaded lines as a JSON file, and **Copy logs as JSON** copies them. Both show how many lines they cover. **Copy CLI command** copies the matching `neon logs query` command, and **Copy link** copies a link to the current view. The link keeps the view's exact start and end times, so it opens the same window later.
- **Ask your agent** opens a menu of prompts to copy into a coding agent. It shows the view the prompts cover, such as `mydatabase / production` with **Last 7 days · No filters**, and offers **Find what's causing these errors**, **Explain what happened in this time range**, and **Check if this is a one-off or a pattern**. Each prompt includes a link to the view, the project, branch, time range, and filters, and the [`neon logs query`](/docs/cli/logs) commands the agent can run to read the same logs, up to 1,000 lines each, newest first. If a command needs a sign-in, the prompt tells the agent to ask you to run `neon login`. The menu also has a prompt that installs [Neon's agent skills](/docs/ai/agent-skills), so your agent can pull logs and query your database in fewer steps. To ask about one log, open it and select **Ask your agent** from **Log details**. Its prompts, **Find what's causing this log** and **Explain what happened around it**, include the log's details and commands for the same service from 5 minutes before to 5 minutes after it.

## Postgres logs

The Logs page shows Postgres and PgBouncer logs from a branch's computes once Postgres telemetry is on for the project.

### Turn on Postgres telemetry

<FeatureBetaProps feature_name="Postgres telemetry" />

Postgres telemetry is on by default for new projects on the Free, Launch, and Scale plans. On any other project, including existing projects and projects on the [Agent plan](/docs/introduction/agent-plan) and Enterprise plans, turn it on yourself:

1. In the Neon Console, select the project and go to **Settings** > **Postgres**.
2. Under **Postgres telemetry**, which is marked **Beta**, select **Enable**.
3. In the **Enable Postgres telemetry** dialog, select **Enable** to confirm. The dialog warns that this restarts all of the project's Postgres computes.

When it's on, the setting shows **Enabled**. To turn it off, select **Disable**, which also restarts the computes.

You need permission to edit the project to change the setting. When Postgres telemetry is off and no logs match, project Admins and Editors also see **Enable Postgres telemetry** at the bottom of the Logs page, which opens the setting. Viewers can read logs but can't turn telemetry on.

The setting applies to every branch in the project. Turning it on or off restarts all of the project's computes, which briefly interrupts database connections, so pick a quiet time. Logs start to appear after the computes restart.

To change the setting with the [Neon API](https://api-docs.neon.tech/reference/updateproject), set `settings.postgres_telemetry_enabled` in an update project request. Saving this field restarts the project's active computes, even when the value doesn't change.

### What Postgres logs include

Postgres logs on the Logs page aren't the full Postgres server log. To keep your data out of the logs, Neon collects only a fixed list of messages and checks each one before it's added:

- **Fixed text only.** Each message on the list has fixed wording in the Postgres or PgBouncer source code. Neon checks that the wording can't include your queries, values, or table contents before the message is allowed.
- **Names redacted on your compute.** A table name or SQL token inside quotes is replaced with `[REDACTED]` before the line leaves your compute.
- **No SQL statements.** The statement that caused an error isn't logged.
- **Everything else is dropped,** including any message with extra text.

Each line still shows connection details from the Postgres log prefix: the time, the SQLSTATE code, the role name (`user=`), the database OID, the application name (`app=`), and the process ID.

Today, the list includes these Postgres messages:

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

- **Which part of your app:** the `app=[...]` field shows the connection's `application_name`. Set a different `application_name` for each service or job, for example in your driver's connection options, to see which one failed. Queries you run in the Neon Console's SQL Editor show `app=[neon-internal-sql-editor]`.
- **Which part of the query:** `at character N` is the position of the failing name or token in the statement. For example, in `select count(*) from orders`, character 22 is where `orders` starts.
- **Which role:** the `user=[...]` field shows the Postgres role that ran the query.
- **Which compute:** in **Log details**, **Entity ID** is the compute's endpoint ID, such as `ep-green-dust-be2z2zbu`. On a branch with [read replicas](/docs/introduction/read-replicas), it tells you which compute logged the line.
- **Which branch:** Postgres logs belong to the branch whose compute ran the query. If your app connects to a preview or development branch, look at that branch's logs, not your default branch's.

Because the Logs page shows every service on the branch in one table, you can also follow a failure across services. For example, if a function returns errors, select **Functions** and **Postgres** together: each failed request appears as a function log line next to the Postgres error it caused. If your function logs the error message, its line includes the names that Postgres logs redact.

### Debug Postgres errors with an agent

Your coding agent can read Postgres logs and match them to your code:

- On the Logs page, filter to the errors you care about, select **Ask your agent**, and copy a prompt such as **Find what's causing these errors**. Paste it into your coding agent. It names the project and branch and includes the `neon logs query` commands the agent runs to read the same logs. To ask about one error, open it and select **Ask your agent** from **Log details**.
- If your agent has the [Neon CLI](/docs/cli/logs), it can query logs itself, for example `neon logs query --source pg_endpoint --since 1h`. With the [Neon MCP server](/docs/ai/neon-mcp-server), it can use the `query_logs` tool with `source` set to `pg_endpoint`.

For example, ask: "On the `preview` branch, `GET /orders/count` fails. Check the branch's Postgres logs for the last hour and find the cause." From a `relation "[REDACTED]" does not exist at character 22` line with your service's `app` name, an agent can find the query in your code, see that `orders` starts at character 22, check that the table is missing from the branch, and point to the migration that creates it.

The logs don't record when or why a table went missing, so ask the agent to propose a fix before applying it, and to try schema changes on a [branch](/docs/introduction/branching) first.

### Logs page or export

The Logs page and export integrations are two separate ways to see Postgres logs, and you can use both:

|                  | Logs page                                 | Export integration                                                                                                                                                |
| ---------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where you see it | Neon Console, Neon CLI, and the Neon API  | Your observability platform, through [OpenTelemetry](/docs/guides/opentelemetry), [Datadog](/docs/guides/datadog), or [Grafana Cloud](/docs/guides/grafana-cloud) |
| Plans            | All plans                                 | Scale                                                                                                                                                             |
| Setup            | Postgres telemetry on for the project     | An integration on the project. Postgres telemetry isn't needed.                                                                                                   |
| Postgres content | The fixed list above, with names redacted | The full Postgres server log, as set by [logging parameters](/docs/reference/metrics-logs#postgres-logs)                                                          |
| Retention        | 30 days                                   | Set by your platform                                                                                                                                              |

## Log retention

Neon keeps the last 30 days of logs. Each query covers at most 7 days, the widest time range the Logs page offers. Logs older than 30 days are no longer available.

## Query logs from the CLI

The same branch logs are available from the terminal with [`neon logs query`](/docs/cli/logs), so you can filter and script against them without opening the Console:

```bash
neon logs query --since 30m
```

Combine filters like `--source`, `--service-name`, and `--severity-text`, or pass a raw `--logql` expression.

To read logs with a tool that speaks the Loki HTTP API, use the branch's [Loki-compatible read API](/docs/cli/logs#loki-read-api). [`neon logs loki`](/docs/cli/logs#loki) calls it from the terminal and prints its JSON response.

<NeedHelp/>
