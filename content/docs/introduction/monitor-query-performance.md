---
title: Monitor query performance
subtitle: View and analyze query performance for your Neon database
summary: >-
  The Query performance tab in the Neon Console Monitoring page displays the
  top previously run queries for a branch, compute, and database, grouped by
  normalized form and sortable by frequency or average execution time. Use it
  to identify slow or high-frequency queries without installing any extensions,
  since the view is built on the `pg_stat_statements` extension installed on a
  system-managed database. Query history resets whenever the Neon compute
  suspends or restarts, including after scaling to zero due to inactivity.
enableTableOfContents: true
updatedOn: '2026-12-16T21:36:00.274Z'
redirectFrom:
  - /docs/introduction/monitor-query-history
---

You can monitor query history for your Neon project from the **Monitoring** page in the Neon Console.

1. In the Neon Console, select a project.
2. Go to **Monitoring**.
3. Select the **Query performance** tab.

The **Query performance** view shows the top 100 previously run queries for the selected **Branch**, **Compute**, and **Database**. Queries are grouped by their normalized form, with identical queries shown as a single row with a **Frequency** column indicating the number of times that query has been executed. Queries can be sorted by **Frequency** or **Average time**. Use the **Refresh** button to load the latest queries.

![Neon query performance tab](/docs/introduction/query_performance.png)

The **Query performance** view is powered by the `pg_stat_statements` Postgres extension, installed on a system managed database in your Postgres instance. Query history includes all queries run against your database, regardless of where they were issued from (Neon SQL Editor, external clients, or applications).

<Admonition type="note" title="Query history when compute restarts">
In Neon, data collected by the `pg_stat_statements` extension is not retained when your Neon compute (where Postgres runs) is suspended or restarted. For example, if your compute scales down to zero due to inactivity, your query history is lost. New data will be gathered once your compute restarts. Opening the **Query performance** view wakes a suspended compute so it can read the latest data. While the compute starts, the view shows **Starting compute…**.
</Admonition>

## Who can see query text

`pg_stat_statements` replaces the values in queries such as `SELECT` and `INSERT` with placeholders like `$1`, but it stores statements such as `ALTER ROLE ... PASSWORD` with their literal text, password included. The **Query performance** view shows that text.

In SQL, what a role sees depends on its privileges:

- Roles with [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) privileges, such as your project's default role and roles created in the Console, CLI, or API, see the text of every role's statements. So does any role you grant `pg_monitor` to.
- Other roles see only the text of their own statements. Other roles' statements show as `<insufficient privilege>`.

## Which statements are recorded

`pg_stat_statements` records a statement once it runs, so what ends up in it isn't always what you'd expect. A statement that stops with an error while it runs isn't recorded, and neither is one canceled by `statement_timeout`. For `ALTER ROLE ... PASSWORD`:

- `ALTER ROLE ... PASSWORD` for a role that doesn't exist fails with an error, so it isn't recorded.
- `ALTER ROLE ... PASSWORD` inside a transaction you roll back is recorded.
- A password that Neon rejects as too weak is recorded, password included. Neon checks the password when the transaction commits, after the statement has run.

To keep passwords out of statement text, [reset passwords](/docs/manage/roles#reset-a-password) from the Console, CLI, or API instead of with SQL.

## Remove a recorded password

When you set a password with SQL, such as `ALTER ROLE app_user WITH PASSWORD '...'`, `pg_stat_statements` keeps the statement with the password in it. It tracks commands like `ALTER ROLE` as well as queries (`pg_stat_statements.track_utility` is on), and it replaces values with placeholders only in queries such as `SELECT` and `INSERT`. Neon accepts passwords only in plain text, not as hashes, so the password can't be hidden in the statement. Until the compute restarts and clears the history, anyone who can read other roles' statements, including in the **Query performance** view, can see it (see [Who can see query text](#who-can-see-query-text)).

To remove that one statement now, without restarting the compute, connect to the `postgres` database, where Neon keeps this data, as a role with [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) privileges. Find the statement's `userid`, `dbid`, and `queryid`:

```sql
SELECT userid, dbid, queryid, query
FROM pg_stat_statements
WHERE query ILIKE 'ALTER ROLE%PASSWORD%';
```

Then pass those values to `pg_stat_statements_reset()`, replacing the example values with yours:

```sql
SELECT pg_stat_statements_reset(16390, 16386, -7532410958304276215);
```

The statement no longer appears in `pg_stat_statements` or the **Query performance** view. If you ran it in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor), it's still in the editor's query history. Because the password was visible, [reset it](/docs/manage/roles#reset-a-password) from the Console, CLI, or API, which sets a new password without it appearing in SQL.

## Running your own queries

To run your own queries on `pg_stat_statements` data, you can install the `pg_stat_statements` extension to your database and run your queries from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or any SQL client, such as [psql](/docs/connect/query-with-psql-editor). For details on `pg_stat_statements`, including how to install it, what data it collects, and queries you can run, refer to our [pg_stat_statements](/docs/extensions/pg_stat_statements) extension guide.

You can also get this data from the terminal with [`neon inspect db outliers`](/docs/cli/inspect#db-outliers) and [`neon inspect db calls`](/docs/cli/inspect#db-calls).
