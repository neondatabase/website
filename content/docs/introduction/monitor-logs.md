---
title: Monitor logs
subtitle: View, search, and download logs for Functions, Object Storage, Realtime, Managed Better Auth, and the AI Gateway
summary: >-
  Logs for Functions, Object Storage, Realtime, Managed Better Auth, and the AI
  Gateway live on the Monitoring page, split across the Functions, Storage,
  Realtime, Auth, and AI Gateway tabs (one viewer per service). An early-access
  branch Logs page shows logs from several services in one view. Filter by level (DEBUG, INFO, NOTICE, WARN, ERROR, FATAL) or service
  name, search log bodies, poll for new lines with Go live, and download the
  current view as a .log file.
enableTableOfContents: true
updatedOn: '2026-12-22T14:54:32.210Z'
---

The Monitoring page shows service logs in tabs: **Functions**, **Storage**, **Realtime**, **Auth**, and **AI Gateway**. Each tab is a log viewer for that service on the current branch. To search logs from several services in one place, use the [branch Logs page](#branch-logs-page), which is in early access. The tabs share the same controls, described below, except that the **AI Gateway** tab has no service name field. The **Realtime** tab appears only on branches where [Realtime](/docs/realtime/overview) is available. The **Auth** tab shows [Managed Better Auth](/docs/auth/overview) events, such as sign-ups and sign-ins. The **AI Gateway** tab shows one line per [AI Gateway](/docs/ai-gateway/overview) request with a valid credential.

<Admonition type="note" title="Turn on logs export for the Auth tab">
Managed Better Auth events appear on the **Auth** tab only while logs export is on for the branch. Export is on by default when you enable Managed Better Auth on a branch, but a branch that had Managed Better Auth before logs export was available may have it off, and its **Auth** tab stays empty. To turn it on, go to **Settings** > **Better Auth**, and under **Logs**, turn on **Enable logs**. You can also use the [Neon API or CLI](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs). Turning export off stops new events, but events already exported stay visible.
</Admonition>

## Branch Logs page

<EarlyAccessProps feature_name="The branch Logs page" />

The branch Logs page shows logs from several services on a branch in one table, newest first: Postgres, Functions, Object Storage, Realtime, and Managed Better Auth (labeled **Better Auth**). Realtime and Managed Better Auth logs appear only where their own Monitoring tabs do. AI Gateway request logs aren't on this page; use the **AI Gateway** tab.

To open it, select a project and branch in the Neon Console, then go to **Observability** > **Logs** in the sidebar. Where the page is available, **Observability** replaces the **Monitoring** item, and **Observability** > **Postgres** opens the Monitoring page.

### Search and filter

- **Search:** type in the search field and press Enter. You can mix plain text with `key:value` filters for `source`, `level`, `service`, `scope`, and `trace`, for example `timeout source:postgres level:warn`. Put `-` in front of a filter to exclude matches, as in `-scope:neon.http`. Any other `key:value` pair filters on that log field, such as `http_status:500`.
- **Filters:** the **Filters** panel lists levels, sources, services, and scopes, with counts for the whole time range. Select values to narrow the results, or select **Exclude** to hide them.
- **Time range:** pick a preset from the last 15 minutes to the last 7 days. For other windows, choose **Custom range…** and set a start and end time within the last 7 days.
- **Chart:** the chart above the table shows log volume over the time range, with compute starts and suspends marked. Click a bar or drag across bars to zoom in, and select **Reset zoom** to step back out.

### Log details

Open a log to see **Log details**. It shows the message, as raw text or as fields, plus the log's time, level, source, service, scope, and trace and span IDs. From there you can copy the log as JSON, or filter for or filter out one of its values. Step to the next or previous log with the buttons or the arrow keys.

### Live, export, and agent prompts

- **Go live** checks for new log lines every 5 seconds. While your pointer is over the table or a log is open, new lines wait behind a button such as **Show 3 new logs**. Going live from a range longer than an hour switches the range to the last hour. Live isn't available for a custom range.
- **Export logs** downloads the loaded lines as a JSON file or copies them as JSON. It can also copy the matching CLI command or a link to the current view.
- **Ask your agent** copies a prompt for a coding agent about the current view or one log. Each prompt names the project and branch and includes the [`neon logs query`](/docs/cli/logs) commands the agent can run to read the logs. A prompt for the current view also includes its time range and filters.

## View logs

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
