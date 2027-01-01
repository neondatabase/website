---
title: Monitor logs
subtitle: View, search, and download logs for Postgres, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway
summary: >-
  The Logs page (Observability > Logs) shows a branch's Postgres,
  PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and AI
  Gateway logs in one table, with search, filters, Go live, export, and Ask your
  agent. Postgres and PgBouncer logs, including how to turn on Postgres telemetry, are covered on the Postgres logs page.
enableTableOfContents: true
tag: beta
updatedOn: '2026-12-23T16:40:09.945Z'
---

The [Logs page](#logs-page) shows a branch's logs from every service in one table: Postgres and PgBouncer, Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway. Open it from **Observability** > **Logs** in the Neon Console sidebar.

<Admonition type="note" title="Managed Better Auth logs">
Managed Better Auth events appear only while logs export is on for the branch. Export turns on by default when you enable Managed Better Auth, but older branches may have it off. To check or turn it on, see [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).
</Admonition>

## Logs page

<Admonition type="note" title="Beta">
**The Logs page** is in beta. Telemetry data isn't billed during the beta. Neon plans to charge for it after the beta and will announce pricing before charges start. Share your feedback on [Discord](https://neon.com/discord) or via the&nbsp;[Neon&nbsp;Console](https://console.neon.tech/app/projects?modal=feedback).
</Admonition>

The Logs page shows a branch's logs in one table, newest first. Each row has a time, level, source, service, and message. Times are shown in your local time zone, named in the column header, such as **Time (AST)**. The CLI prints them in UTC. The table shows 50 lines per page by default; change **Items per page** or use the arrows below the table to move between pages.

![The Logs page with the Filters panel, the log volume chart, and the log table](/docs/introduction/logs-page.png)

The sources are **Postgres** (including PgBouncer), **Functions**, **Object storage**, **Realtime**, **Better Auth** ([Managed Better Auth](/docs/auth/overview)), and **AI Gateway**. Postgres lines need [Postgres telemetry](/docs/introduction/postgres-logs#turn-on-postgres-telemetry), and Realtime and Better Auth lines appear only on branches that use those services. For what each source logs, see [What each source logs](#what-each-source-logs).

To open the page, select a project and branch in the Neon Console, then go to **Observability** > **Logs** in the sidebar. **Observability** > **Postgres Metrics** opens the Postgres metrics charts. You can also open the Logs page filtered to one service: select **View logs** on a function's card on the **Functions** page, or from a bucket's menu. The Logs page opens on the last hour, with that source and service already selected.

The **Service** column names the specific function or bucket a line came from, such as `neonrealtimesocket`. **Log details**, the CLI, and the logs API show the full service name, with a prefix such as `neon-function/<slug>` or `neon-storage/<bucket>`. Managed Better Auth lines use `neon-auth`, and AI Gateway lines use `neon-ai-gateway`. A `service:` search accepts either form. For what each service logs and how it maps its output onto the shared levels, see [Function logs](/docs/compute/functions/logs), [Object Storage logs](/docs/storage/logs), [AI Gateway logs](/docs/ai-gateway/logs), and [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).

### What each source logs

| Source             | What it logs                                                                                                            | Use it to                                                               | More                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **Postgres**       | A fixed set of Postgres errors and warnings, and PgBouncer stats and auth errors                                        | Find which query or service hit a database error                        | [Postgres logs](/docs/introduction/postgres-logs)                                       |
| **Functions**      | Your handler's `console.*` output, plus an `invoke begin` and `invoke end` line around each request                     | Trace a request through your code and see whether it finished           | [Function logs](/docs/compute/functions/logs)                                           |
| **Object storage** | Each S3 request to a bucket, and bucket and object changes made in the Console or API, with levels from the HTTP status | See which requests failed and why, such as access errors or rate limits | [Object Storage logs](/docs/storage/logs)                                               |
| **Realtime**       | Realtime service events, such as sessions closing                                                                       | Check what the Realtime service did on the branch                       | [Check the service logs](/docs/realtime/guides/subscribing#check-the-service-logs)      |
| **Better Auth**    | Authentication events, such as sign-ups and sign-ins                                                                    | Confirm whether a sign-up or sign-in happened                           | [Managed Better Auth log entries](/docs/auth/guides/manage-auth-api#common-log-entries) |
| **AI Gateway**     | One line per inference request with a valid credential: method, path, model, status, and latency                        | See which model calls failed or ran slowly                              | [AI Gateway log entries](/docs/ai-gateway/logs#common-log-entries)                      |

Each service's page covers its levels and the entries that look like problems but aren't. Because all sources share one table, you can also follow a request across them, for example from a function error to the Postgres error it caused. See [When to check Postgres logs](/docs/introduction/postgres-logs#when-to-check-postgres-logs).

### Search and filter

- **Search:** type plain text, `key:value` filters, or both, and press Enter. For example, `timeout source:postgres level:error` finds Postgres errors that contain "timeout". See [Search filters](#search-filters).
- **Filters:** the **Filters** panel lists levels, sources, services, and scopes, with counts for the time range.
  - Levels are grouped into **Error** (including `FATAL`), **Warning**, **Info** (including `NOTICE`), and **Debug**.
  - **Service** and **Scope** list only the values that appear in the range.
  - Select values to narrow the results, or select **Exclude** to hide them.
  - Each active filter appears as a chip in the toolbar. To remove filters, select a chip's **×**, select **Clear** in a panel section, or select **Reset filters** to clear them all.
- **Time range:** the page opens on the last 24 hours.
  - Presets: **Last 15 minutes**, **Last hour**, **Last 6 hours**, **Last 24 hours**, and **Last 7 days**.
  - For other windows, choose **Custom range…** and set a start and end time within the last 7 days.
  - If nothing matches, the page offers to widen the range one step at a time: the last hour, 6 hours, day, and 7 days. The button names the next step, such as **Widen to the last 7 days**. When your filters cause the empty result, it also offers **Clear filters**.
- **Chart:** the chart above the table shows log volume over the time range, with compute starts and suspends marked. Hover over a bar to see its time window and log count. Click a bar or drag across bars to zoom in, and select **Reset zoom** to step back out.

![Logs filtered by the search text "division" and the Error level, showing one Postgres error](/docs/introduction/logs-page-filters.png)

#### Search filters

| Filter              | Example                | Matches                                                                                           |
| ------------------- | ---------------------- | ------------------------------------------------------------------------------------------------- |
| `source:`           | `source:postgres`      | One source: `postgres`, `functions`, `storage`, `realtime`, `auth`, or `aigw` (also `ai_gateway`) |
| `level:`            | `level:error`          | One level                                                                                         |
| `service:`          | `service:pgbouncer`    | One service, by its short or full name                                                            |
| `scope:`            | `scope:realtime-proxy` | One scope                                                                                         |
| `trace:`            | `trace:<trace-id>`     | Lines from one trace                                                                              |
| Any other field     | `http_status:500`      | Lines where that field has that value                                                             |
| `-` before a filter | `-service:pgbouncer`   | Excludes matching lines (not available for `trace:`)                                              |

These filters work in the Logs page search. The CLI uses its own options, such as `--source`, `--severity-text`, and `--service-name`; see [`neon logs query`](/docs/cli/logs). Write each filter as one word, with no space after the colon. `source: realtime` searches for the text "source:" and "realtime" instead. A typed filter adds to what's selected in the **Filters** panel for the same field, so with **Postgres** selected, `source:realtime` shows Postgres and Realtime lines.

### Log details

Open a log to see **Log details**:

- **Message:** the log text, on the **Raw** or **Fields** tab.
- **Details:** time, level, source, full service name (such as `neon-function/neonrealtimesocket`), scope, entity ID, and trace and span IDs when the log has them.
- **Actions:** copy the log as JSON, filter for or filter out one of its values, or select **Ask your agent**. Use the arrow keys to step to the next or previous log.

### Live, export, and agent prompts

- **Go live**, the ▶ button next to the time range, checks for new log lines every 5 seconds. While the view is live, the button shows a pulsing lightning-bolt icon. Select it again to stop. While your pointer is over the table or a log is open, new lines wait behind a button such as **Show 3 new logs**. Going live from a range longer than an hour switches the range to the last hour. Live isn't available for a custom range.
- **Refresh logs**, the button next to **Export logs**, runs the current view's query again to load new lines. While **Go live** is on, the view already updates, so you don't need it.
- **Export logs** opens a menu: **Download logs** saves the loaded lines as a JSON file, and **Copy logs as JSON** copies them. Both show how many lines they cover. **Copy CLI command** copies the matching `neon logs query` command, and **Copy link** copies a link to the current view. The link keeps the view's exact start and end times, so it opens the same window later.
- **Ask your agent** opens a menu of prompts to copy into a coding agent. It shows the view the prompts cover, such as `mydatabase / production` with its time range, filters, and search, and offers **Find what's causing these errors**, **Explain what happened in this time range**, and **Check if this is a one-off or a pattern**. Each prompt includes a link to the view, the project, branch, time range, and filters, and the [`neon logs query`](/docs/cli/logs) commands the agent can run to read the same logs, up to 1,000 lines each, newest first. If a command needs a sign-in, the prompt tells the agent to ask you to run `neon login`. The menu also has a prompt that installs [Neon's agent skills](/docs/ai/agent-skills), so your agent can pull logs and query your database in fewer steps. To ask about one log, open it and select **Ask your agent** from **Log details**. Its prompts, **Find what's causing this log**, **Explain what happened around it**, and **Check if this is a one-off or a pattern**, include the log's details and commands for the same service from 5 minutes before to 5 minutes after it.

![The Ask your agent menu, showing the current view's filters and three prompts to copy](/docs/introduction/logs-page-ask-agent.png)

## Postgres logs

Postgres and PgBouncer lines appear once Postgres telemetry is on for the project, and they include a fixed set of messages with names redacted. To turn it on, see what's collected, and use the logs to debug, see [Postgres logs](/docs/introduction/postgres-logs).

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
