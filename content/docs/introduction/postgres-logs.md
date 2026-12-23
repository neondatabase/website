---
title: Postgres logs
subtitle: Turn on Postgres telemetry, see which Postgres and PgBouncer messages Neon collects, and use them to debug your database
summary: >-
  Postgres and PgBouncer logs appear on the branch Logs page (Observability >
  Logs) once Postgres telemetry is on for the project. Telemetry is in beta, on
  by default for new Free, Launch, and Scale projects, and turned on under
  Settings > Postgres, with the CLI, or with the API for any other project.
  Neon collects a fixed set of Postgres errors and warnings with names
  redacted, not the full server log. Covers what each message means, how to
  find the failing query or service, and debugging with a coding agent.
enableTableOfContents: true
tag: beta
updatedOn: '2026-12-23T16:40:09.945Z'
---

The [Logs page](/docs/introduction/monitor-logs) shows Postgres and PgBouncer logs from a branch's computes once Postgres telemetry is on for the project.

## Turn on Postgres telemetry

<Admonition type="note" title="Beta">
**Postgres telemetry** is in beta. Like all telemetry on the [Logs page](/docs/introduction/monitor-logs), it isn't billed during the beta. Neon plans to charge for telemetry after the beta and will announce pricing before charges start. Share your feedback on [Discord](https://neon.com/discord) or via the&nbsp;[Neon&nbsp;Console](https://console.neon.tech/app/projects?modal=feedback).
</Admonition>

Postgres telemetry is on by default for new projects on the Free, Launch, and Scale plans. On any other project, including existing projects and projects on the [Agent plan](/docs/introduction/agent-plan) and Enterprise plans, turn it on yourself:

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

1. In the Neon Console, select the project and go to **Settings** > **Postgres**.
2. Under **Postgres telemetry**, which is marked **Beta**, select **Enable**.
3. In the **Enable Postgres telemetry** dialog, select **Enable** to confirm. The dialog warns that this restarts all of the project's Postgres computes.

When it's on, the setting shows **Enabled**. To turn it off, select **Disable**.

When Postgres telemetry is off and no logs match, project Admins and Editors also see **Enable Postgres telemetry** at the bottom of the Logs page, which opens the setting.

</TabItem>

<TabItem>

The Neon CLI has no dedicated option for this setting, so send the update project request with [`neon api`](/docs/cli/api):

```bash shouldWrap
neon api /projects/<project_id> -X PATCH -F project.settings.postgres_telemetry_enabled=true
```

To turn it off, set the field to `false`.

</TabItem>

<TabItem>

Set `settings.postgres_telemetry_enabled` with the [Update project](https://api-docs.neon.tech/reference/updateproject) endpoint. Replace `<project_id>` with your project ID:

```bash shouldWrap
curl -X PATCH "https://console.neon.tech/api/v2/projects/<project_id>" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"project": {"settings": {"postgres_telemetry_enabled": true}}}'
```

To turn it off, set the field to `false`. Saving this field restarts the project's active computes, even when the value doesn't change.

</TabItem>

</Tabs>

You need permission to edit the project to change the setting. Viewers can read logs but can't turn telemetry on.

The setting applies to every branch in the project. Turning it on or off restarts all of the project's computes, which briefly interrupts database connections, so pick a quiet time. Logs start to appear after the computes restart.

## What Postgres logs include

Postgres logs on the Logs page aren't the full Postgres server log. To keep your data out of the logs, Neon collects only a fixed list of messages and checks each one before it's added:

- **Fixed text only.** Each message on the list has fixed wording in the Postgres or PgBouncer source code. Neon checks that the wording can't include your queries, values, or table contents before the message is allowed.
- **Names redacted on your compute.** A table name or SQL token inside quotes is replaced with `[REDACTED]` before the line leaves your compute.
- **No SQL statements.** The statement that caused an error isn't logged.
- **Everything else is dropped,** including any message with extra text.

Each line still shows connection details from the Postgres log prefix: the time, the SQLSTATE code, the role name (`user=`), the database OID, the application name (`app=`), and the process ID.

![Log details for a Postgres division by zero error, showing the message with its SQLSTATE, role, and application name](/docs/introduction/postgres-logs-details.png)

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

## When to check Postgres logs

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
- **Which compute:** in **Log details**, **Entity ID** is the compute's endpoint ID, such as `ep-cool-darkness-123456`. On a branch with [read replicas](/docs/introduction/read-replicas), it tells you which compute logged the line.
- **Which branch:** Postgres logs belong to the branch whose compute ran the query. If your app connects to a preview or development branch, look at that branch's logs, not your default branch's.

Because the Logs page shows every service on the branch in one table, you can also follow a failure across services. For example, if a function returns errors, select **Functions** and **Postgres** together: each failed request appears as a function log line next to the Postgres error it caused. If your function logs the error message, its line includes the names that Postgres logs redact.

## Debug Postgres errors with an agent

Your coding agent can read Postgres logs and match them to your code:

- On the Logs page, filter to the errors you care about, select **Ask your agent**, and copy a prompt such as **Find what's causing these errors**. Paste it into your coding agent. It names the project and branch and includes the `neon logs query` commands the agent runs to read the same logs. To ask about one error, open it, select **Ask your agent** in **Log details**, and copy **Find what's causing this log**.

  ![The Ask your agent menu in Log details for a Postgres error, with prompts such as Find what's causing this log](/docs/introduction/postgres-logs-ask-agent.png)

- If your agent has the [Neon CLI](/docs/cli/logs), it can query logs itself:

  ```bash
  neon logs query --source pg_endpoint --since 1h
  ```

- With the [Neon MCP server](/docs/ai/neon-mcp-server), it can use the `query_logs` tool with `source` set to `pg_endpoint`.

For example, ask: "On the `preview` branch, `GET /orders/count` fails. Check the branch's Postgres logs for the last hour and find the cause." From a `relation "[REDACTED]" does not exist at character 22` line with your service's `app` name, an agent can find the query in your code, see that `orders` starts at character 22, check that the table is missing from the branch, and point to the migration that creates it.

The logs don't record when or why a table went missing, so ask the agent to propose a fix before applying it, and to try schema changes on a [branch](/docs/introduction/branching) first.

## Logs page or export

The Logs page and export integrations are two separate ways to see Postgres logs, and you can use both:

|                  | Logs page                                 | Export integration                                                                                                                                                |
| ---------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where you see it | Neon Console, Neon CLI, and the Neon API  | Your observability platform, through [OpenTelemetry](/docs/guides/opentelemetry), [Datadog](/docs/guides/datadog), or [Grafana Cloud](/docs/guides/grafana-cloud) |
| Plans            | All plans                                 | Scale                                                                                                                                                             |
| Setup            | Postgres telemetry on for the project     | An integration on the project. Postgres telemetry isn't needed.                                                                                                   |
| Postgres content | The fixed list above, with names redacted | The full Postgres server log, as set by [logging parameters](/docs/reference/metrics-logs#postgres-logs)                                                          |
| Retention        | 30 days                                   | Set by your platform                                                                                                                                              |

<NeedHelp/>
