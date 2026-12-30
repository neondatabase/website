---
title: Scale to Zero
subtitle: Minimize costs by automatically scaling inactive databases to zero
summary: >-
  Scale to Zero suspends inactive Lakebase Postgres computes after 5 minutes and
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
updatedOn: '2026-12-30T16:02:48.660Z'
---

Neon's _Scale to Zero_ feature suspends the Neon compute that runs your Postgres database after a period of inactivity, which minimizes costs for databases that aren’t always active, such as development or test environment databases, and even production databases that aren't used 24/7.

- When your database is inactive, it automatically scales to zero after 5 minutes. This means you pay only for active time instead of 24/7 compute usage. No manual intervention is required.
- Once you query the database again, it reactivates automatically within a few hundred milliseconds.

The diagram below illustrates the _Scale to Zero_ behavior alongside Neon's _Autoscaling_ feature. The compute usage line highlights an _inactive_ period, followed by a period where the compute is automatically suspended until it's accessed again.

![Compute metrics graph](/docs/introduction/compute-usage-graph.jpg)

Neon compute scales to zero after an _inactive_ period of 5 minutes. For Neon Free plan users, this setting is fixed. Paid plan users can disable the scale-to-zero setting to maintain an always-active compute.

<Admonition type="note">
Scale to zero is only available for computes up to 16 CU in size. Computes larger than 16 CU remain always active to ensure best performance.
</Admonition>

You can enable or disable the scale-to-zero setting by editing your compute settings. For detailed instructions, see [Configuring scale to zero for Neon computes](/docs/guides/scale-to-zero-guide).

[Logical replication](/docs/guides/logical-replication-guide) **from** Neon keeps compute active while subscribers are connected, so the database does not scale to zero. See [Logical replication in Neon](/docs/guides/logical-replication-neon#important-notices) for details.

## What keeps a compute active

A compute scales to zero only after its scale-to-zero delay passes with no activity. The delay is 5 minutes on the Free plan, where it can't be changed. On paid plans you can change it or turn scale to zero off (see [Configuring scale to zero](/docs/guides/scale-to-zero-guide)). Each of these counts as activity and restarts the timer:

- **Queries and new connections.** This includes queries from scheduled jobs, monitoring tools, dashboards, and uptime monitors that call a health route backed by the database. A job that runs more often than the delay, such as every 5 minutes on the Free plan, keeps the compute active around the clock.
- **Keepalive queries.** An idle connection on its own doesn't keep the compute active. A connection pool or driver that sends a test query to keep its connections alive does.
- **Open transactions.** A session that ran `BEGIN` and never committed or rolled back (state `idle in transaction`) keeps the compute active until the transaction ends.
- **MCP servers and AI agents.** If your app runs an MCP server that queries the database, an AI client such as Claude connects to it each time you start a session, and that connection wakes the compute.
- **Logical replication from Neon,** while subscribers are connected.
- **Autovacuum,** while a worker is running.

To see what's connected, run this while the compute should be idle, or right after it wakes:

```sql
SELECT pid, usename, application_name, client_addr, state, state_change
FROM pg_stat_activity
WHERE backend_type = 'client backend';
```

`application_name` and `client_addr` identify the client. A session in the `idle in transaction` state points to code that opens a transaction without closing it.

For ways to stop a scheduled job or another client from keeping your compute awake, see [Why your cron job keeps Neon awake](/guides/why-cron-job-keeps-neon-awake).
