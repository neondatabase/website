---
title: Scale to Zero
subtitle: Minimize costs by automatically scaling inactive databases to zero
summary: >-
  Scale to Zero suspends inactive Lakebase Postgres computes after 5 minutes by default and
  reactivates them within a few hundred milliseconds on the next query, so you pay only for active
  compute time. Use this feature for development, test, or intermittently active
  production databases where always-on compute is unnecessary. Free plan users
  cannot disable it, but paid plan users can. Very large computes remain always
  active and are not eligible for scale to zero.
enableTableOfContents: true
redirectFrom:
  - /docs/introduction/auto-suspend
  - /docs/introduction/autosuspend
  - /docs/guides/scale-to-zero
updatedOn: '2027-01-01T16:03:07.457Z'
---

Neon's _Scale to Zero_ feature suspends the Neon compute that runs your Postgres database after a period of inactivity, which minimizes costs for databases that aren’t always active, such as development or test environment databases, and even production databases that aren't used 24/7.

- When your database is inactive, it automatically scales to zero, after 5 minutes by default. This means you pay only for active time instead of 24/7 compute usage. No manual intervention is required.
- Once you query the database again, it reactivates automatically within a few hundred milliseconds.

The diagram below illustrates the _Scale to Zero_ behavior alongside Neon's _Autoscaling_ feature. The compute usage line highlights an _inactive_ period, followed by a period where the compute is automatically suspended until it's accessed again.

![Compute metrics graph](/docs/introduction/compute-usage-graph.jpg)

How long a compute waits before scaling to zero depends on your plan:

- **Free:** 5 minutes. You can't change it or turn it off.
- **Launch:** 5 minutes. You can turn scale to zero off to keep the compute always active.
- **Scale:** any delay from 1 minute to 1 week, or always active.
- **Agent:** configurable. See [Configuring scale to zero](/docs/guides/scale-to-zero-guide) for the range.

<Admonition type="note">
Scale to zero is only available for computes up to 16 CU in size. Computes larger than 16 CU remain always active to ensure best performance.
</Admonition>

You can enable or disable the scale-to-zero setting by editing your compute settings. For detailed instructions, see [Configuring scale to zero for Neon computes](/docs/guides/scale-to-zero-guide).

## What keeps a compute active

A compute scales to zero only when the delay for your plan passes with no activity. Each of these counts as activity and restarts the timer:

- **Queries and new connections.** This includes queries from scheduled jobs, monitoring tools, dashboards, and uptime monitors that call a health route backed by the database. A job that runs more often than the delay, such as every 5 minutes on the Free plan, keeps the compute active around the clock.
- **Keepalive queries.** An idle connection on its own doesn't keep the compute active. A connection pool or driver that sends a test query to keep its connections alive does.
- **Open transactions.** A session that ran `BEGIN` and never committed or rolled back (state `idle in transaction`) keeps the compute active until the transaction ends.
- **MCP servers and AI agents.** If your app runs an MCP server that queries the database, each AI client session that calls it opens a connection and runs queries, and those count as activity.
- **[Logical replication](/docs/guides/logical-replication-guide) from Neon,** while subscribers are connected. See [Logical replication in Neon](/docs/guides/logical-replication-neon#important-notices).
- **Autovacuum,** while a worker is running.

To find what's keeping it active, use two checks. Both are standard Postgres views, and running them counts as activity too.

For clients that hold a connection open, such as connection pools and open transactions, list the connections in every database, leaving out Neon's own monitoring role:

```sql
SELECT datname, application_name, client_addr, state, backend_start, state_change
FROM pg_stat_activity
WHERE backend_type = 'client backend'
  AND usename <> 'cloud_admin'
  AND pid <> pg_backend_pid();
```

`application_name` and `client_addr` identify the client. A connection that has been open for hours (`backend_start`) but was last active a few seconds ago (`state_change`) is probably sending keepalive queries. A session in the `idle in transaction` state points to code that opens a transaction without closing it.

For clients that connect, run a query, and disconnect, such as scheduled jobs, uptime monitors, and MCP servers, the connection is usually gone before you look. [`pg_stat_statements`](/docs/extensions/pg_stat_statements) still counts their queries. With the extension installed (`CREATE EXTENSION pg_stat_statements;`), list your most frequent queries:

```sql
SELECT s.calls, s.query
FROM pg_stat_statements s
JOIN pg_roles r ON r.oid = s.userid
WHERE r.rolname <> 'cloud_admin'
ORDER BY s.calls DESC
LIMIT 10;
```

Statements such as `DISCARD SEQUENCES`, `RESET ALL`, and `DEALLOCATE ALL` can appear near the top. They come from connection handling, not from your app, so skip them. A health check or keepalive query with a high call count is a likely culprit. Scaling to zero clears these statistics, so the counts cover the time since the compute last started.

For ways to stop a scheduled job or another client from keeping your compute awake, see [Why your cron job keeps Neon awake](/guides/why-cron-job-keeps-neon-awake).
