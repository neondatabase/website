---
title: Monitor active queries
subtitle: View and analyze running queries in your database
summary: >-
  The Active Queries view in the Neon Console displays up to 100 currently
  running queries for a selected branch, compute, and database. It is backed by
  the `pg_stat_activity` Postgres system view. Inspect live query activity
  without writing SQL, or query `pg_stat_activity` directly via the Neon SQL
  Editor or psql for custom analysis. Completed queries do not persist in the
  view, and no active queries appear while a compute is scaled to zero.
enableTableOfContents: true
updatedOn: '2026-12-10T00:38:04.740Z'
---

You can monitor active queries for your Neon project from the **Monitoring** page in the Neon Console.

1. In the Neon Console, select a project.
2. Go to **Monitoring**.
3. Select the **Active queries** tab.

The **Active queries** view displays up to 100 currently running queries for the selected **Branch**, **Compute**, and **Database**. Use the **Refresh** button to update the list with the latest active queries.

![Neon active queries tab](/docs/introduction/active_queries.png)

The **Active queries** view is powered by the `pg_stat_activity` Postgres system view, which is available in Neon by default. To run custom queries against the data collected by `pg_stat_activity`, you can use the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or any SQL client, such as [psql](/docs/connect/query-with-psql-editor).

For details on `pg_stat_activity`, see [pg_stat_activity](https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-ACTIVITY-VIEW) in the PostgreSQL documentation.

<Admonition type="note" title="active queries retention">
In Neon, the `pg_stat_activity` system view only holds data on currently running queries. Once a query completes, it no longer appears in the **Active queries** view. If your Neon compute scales down to zero due to inactivity, there will be no active queries until a new connection is established and a query is run. While the compute isn't running, the view shows **Compute is not running** and **Refresh** is disabled.
</Admonition>

## Sessions from Neon processes

When you query `pg_stat_activity` directly, you also see sessions that Neon runs on every compute as the Neon system role `cloud_admin`. Three of them are client connections to the `postgres` database from a loopback address (`127.0.0.1` or `::1`), and they stay `idle` with no open transaction:

- `compute_ctl:compute_activity_monitor` and `compute_ctl:compute_liveness_monitor`, opened by `compute_ctl`, the Neon process that manages Postgres on the compute
- `vm-monitor`, opened by the [vm-monitor](/docs/reference/glossary#vm-monitor), which watches Postgres memory for autoscaling

Background workers, such as the `logical replication launcher`, also show `cloud_admin` as their user. These sessions are expected on every compute. To list only your own sessions, filter them out:

```sql
SELECT pid, usename, application_name, state, query
FROM pg_stat_activity
WHERE usename <> 'cloud_admin';
```

The same processes appear in exported Postgres logs. See [Internal log lines](/docs/reference/metrics-logs#internal-log-lines).
