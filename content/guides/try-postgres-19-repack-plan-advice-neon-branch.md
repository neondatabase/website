---
title: "Try Postgres 19's REPACK and plan advice on a Neon branch"
subtitle: 'Bloat a table, shrink it with REPACK, and pin a better query plan with pg_plan_advice on a throwaway Neon branch'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-20T00:00:00.000Z'
updatedOn: '2026-12-21T11:34:35.460Z'
---

If you've run Postgres in production for a while, you've probably hit at least one of these two problems.

You delete most of the rows in a large table and run `VACUUM`, but the table takes up the same space on disk. The rows are gone, the space is empty, and the file still won't shrink. Or a query slows down for a specific customer because the planner picked the wrong index. The only fix seems to be rewriting the SQL in your application and redeploying.

Until now, shrinking a bloated table meant blocking all reads and writes with `VACUUM FULL`, or setting up the [`pg_repack` extension](/docs/extensions/pg_repack). Fixing a bad query plan meant changing application SQL or hoping fresh statistics would change the planner's mind.

Postgres 19 ships with tools for both problems. `REPACK` rewrites a table and its indexes in core Postgres, with a `CONCURRENTLY` option that keeps the table readable and writable while it runs. `pg_plan_advice` lets you pin a better plan when the planner's cost estimates miss, and `pg_stash_advice` applies that advice to new sessions automatically, without touching your application code.

These tools act directly on your tables and on the planner, so you don't want to try them on production first. A [Neon branch](/docs/introduction/branching) gives you an isolated, copy-on-write copy of your database running on its own compute. When you're done, delete the branch, and your default branch stays untouched.

In this guide, you'll:

- Create a Postgres 19 project and build two test scenarios on its default branch: a bloated `events` table, and a skewed `customers` and `orders` dataset that tricks the planner into a slow query plan.
- Create a throwaway branch that inherits both scenarios, so the experiments run on their own compute.
- Shrink the bloated table online with `REPACK (CONCURRENTLY, ANALYZE)`.
- Inspect the slow plan, pin a better one with `pg_plan_advice`, and apply it to every new session with `pg_stash_advice`.

## How it works

Both problems follow the same shape in this guide: reproduce them on your project's default branch, then fix them on a throwaway branch. The default branch keeps the "before" state so you can compare it at the end.

### Why tables bloat, and how REPACK shrinks them

Postgres uses multiversion concurrency control (MVCC) so many transactions can read and write the same table at once. The tradeoff is that an `UPDATE` writes a new version of the row instead of changing it in place, and a `DELETE` marks the row as deleted instead of removing it. In both cases, the old row version stays in the table as a dead tuple until `VACUUM` cleans it up.

Regular `VACUUM` removes dead tuples and marks their space as reusable for future writes inside the table. It doesn't rewrite the table or compact space in the middle of the file, and it can only trim completely empty pages at the very end. When live rows are scattered across the table, the file keeps its high-water mark, so a table that has seen heavy churn stays large on disk long after most of its rows are gone.

`REPACK`, new in Postgres 19, adds an online table rewrite to core Postgres. It reclaims space the way `VACUUM FULL` does, but with the `CONCURRENTLY` option it rewrites the table and its indexes while normal reads and writes continue, then swaps the new table in after a brief final lock.

### Why plans go wrong, and how advice fixes them

The Postgres planner picks a query plan using per-table statistics and a cost model. It doesn't know about correlations between columns, such as one column's values depending on another's. When reality doesn't match its assumptions, the planner can pick a plan that's much slower than an alternative.

`pg_plan_advice` lets you record and override the planner's own decisions using short advice strings such as `INDEX_SCAN(alias index_name)`, where the first argument is the table alias in your query and the second is an index. `EXPLAIN` can print the current plan as advice strings, so you can see exactly which decision to change.

Advice set with `pg_plan_advice` only affects the session where you run `SET`. `pg_stash_advice` takes it further: it stores advice strings keyed by query ID, so every new connection can pick up the same advice without any change to your application's SQL. The [pg_stash_advice and pg_plan_advice guide](/docs/extensions/pg_stash_advice) covers the same workflow on a single database; this guide pairs it with `REPACK` on a branch.

## Prerequisites

Before you begin, make sure you have the following:

1. **A Neon account:** Sign up for a free account at [console.neon.tech](https://console.neon.tech/signup).
2. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Create a Postgres 19 project

Create a directory for the guide and move into it:

```bash filename="Terminal"
mkdir pg19-repack-advice && cd pg19-repack-advice
```

Create a Neon project with the Neon CLI. New Neon projects default to Postgres 18, so pass `--pg-version 19` (see [`neon projects create`](/docs/cli/projects#create)):

```bash filename="Terminal"
neon projects create --name pg19-repack-advice --pg-version 19 --set-context
```

`--set-context` saves the new project as the current context, so later `neon` commands use it without asking which project you mean (see [setting context when creating a new project](/docs/cli/set-context#setting-context-when-creating-a-new-project)). Projects created with the CLI get a default branch named `main` (Console-created projects use `production`).

Open a SQL session on the default branch with [`neon psql`](/docs/cli/psql). You can also run the SQL blocks below in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) with the default branch selected:

```bash filename="Terminal"
neon psql main
```

Confirm that your compute is running Postgres 19:

```sql
SELECT version();
```

You should see output similar to this:

```text
PostgreSQL 19.0 (d8408e8d) on aarch64-unknown-linux-gnu, compiled by gcc (Ubuntu 15.2.0-16ubuntu1) 15.2.0, 64-bit
```

## Build a bloated table

The first scenario reproduces table bloat. You'll create an `events` table, fill it with 500,000 rows, delete 90% of them, and watch `VACUUM` clean up the dead tuples without shrinking the file.

First, create the `events` table with a primary key. `REPACK (CONCURRENTLY)` requires a primary key or a suitable replica identity, which Postgres uses to identify rows while it tracks concurrent changes during the rewrite:

```sql
CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payload text NOT NULL
);
```

Insert 500,000 rows with a fixed 64-character payload so the table occupies noticeable space on disk. `generate_series` produces the row numbers, and `repeat(md5(g::text), 2)` turns each one into a 64-character string:

```sql
INSERT INTO events (payload)
SELECT repeat(md5(g::text), 2)
FROM generate_series(1, 500000) AS g;
```

Next, delete 90% of the rows. The condition `id % 10 <> 0` keeps only rows whose `id` is a multiple of 10, so 50,000 rows survive, scattered across the table's pages. The 450,000 deleted rows become dead tuples. Then run `VACUUM` to clean them up:

```sql
DELETE FROM events WHERE id % 10 <> 0;

VACUUM events;
```

Now measure the result. `pg_relation_size` reports the table heap on its own, and `pg_total_relation_size` also includes the primary key index:

```sql
SELECT
  count(*) AS live_rows,
  pg_size_pretty(pg_relation_size('events')) AS table_size,
  pg_size_pretty(pg_total_relation_size('events')) AS total_size
FROM events;
```

You should see output similar to this:

```text
 live_rows | table_size | total_size
-----------+------------+------------
     50000 | 52 MB      | 63 MB
(1 row)
```

This is the bloat problem in one query. Only 50,000 live rows remain, but the heap still occupies 52 MB, and 63 MB total with the index. `VACUUM` did its job: the space left by the dead tuples is marked reusable for future inserts and updates. But the empty pages stay inside the table file instead of going back to the operating system. You'll reclaim that space with `REPACK` later, on the branch.

## Build a dataset with a bad query plan

The second scenario reproduces a bad query plan. You'll create a `customers` and `orders` dataset where two columns are correlated, watch the planner miss the correlation, and capture the slow plan as advice strings you can override later.

The skew is the key to this scenario, so here's the design first:

- There are 100,000 customers. The first 100 (0.1%) are `enterprise`, the rest are `self-serve`.
- There are 1,000,000 orders. The first 300,000 of them (30% of all orders) belong to the 100 enterprise customers, 3,000 orders each. The remaining 700,000 belong to self-serve customers.
- Because `order_id` is an identity column, all 300,000 enterprise orders end up with low `order_id` values.

The planner's statistics on `orders` describe each column separately. Nothing tells it that `customer_id` and `order_id` are correlated: low `order_id` means enterprise customer. When that assumption fails for a specific customer, the plan fails with it.

Create the two tables, insert the skewed data, add an index on `orders(customer_id)`, and run `ANALYZE` so the planner starts with fresh statistics. In the `orders` insert, `g` is the order number: `(g % 100) + 1` assigns the first 300,000 orders to enterprise customers 1 to 100, and `(g % 99900) + 101` assigns the rest to self-serve customers 101 to 100,000:

```sql
CREATE TABLE customers (
  customer_id int PRIMARY KEY,
  segment     text NOT NULL
);

INSERT INTO customers
SELECT g, CASE WHEN g <= 100 THEN 'enterprise' ELSE 'self-serve' END
FROM generate_series(1, 100000) AS g;

CREATE TABLE orders (
  order_id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers (customer_id),
  total       numeric(10,2) NOT NULL
);

INSERT INTO orders (customer_id, total)
SELECT CASE WHEN g <= 300000 THEN (g % 100) + 1 ELSE (g % 99900) + 101 END,
       (g % 2000)::numeric
FROM generate_series(1, 1000000) AS g;

CREATE INDEX orders_customer_id_idx ON orders (customer_id);
ANALYZE customers, orders;
```

Now run `EXPLAIN ANALYZE` on a query that fetches one enterprise customer's 10 most recent orders. `EXPLAIN ANALYZE` runs the query and reports the plan Postgres chose along with actual row counts and timings; `COSTS OFF` and `BUFFERS OFF` hide the cost estimates and buffer counts to keep the output short:

```sql
EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT o.order_id, o.total
FROM orders o
WHERE o.customer_id = 50
ORDER BY o.order_id DESC
LIMIT 10;
```

You should see output similar to this:

```text
Limit (actual time=105.542..105.677 rows=10.00 loops=1)
  ->  Index Scan Backward using orders_pkey on orders o (actual time=105.541..105.674 rows=10.00 loops=1)
        Filter: (customer_id = 50)
        Rows Removed by Filter: 700942
        Index Searches: 1
Planning Time: 0.169 ms
Execution Time: 105.700 ms
```

Read the plan from the bottom up. The planner chose an `Index Scan Backward` on `orders_pkey`, which walks the primary key index from the newest `order_id` to the oldest, checking each row against the filter `customer_id = 50`, and stops as soon as it collects 10 rows.

That plan is reasonable if customer 50's orders are spread evenly across the table. In that case, matches appear every few pages and the scan stops almost immediately. But in this dataset, customer 50 is an enterprise customer whose 3,000 orders all have low `order_id` values. Walking backward from the newest order, the scan has to read and discard 700,942 rows before it collects the 10 matching rows, which you can see in `Rows Removed by Filter`. That's about 106 ms spent mostly on rows the query never returns. Your timings will differ with compute size and cache state, but the plan shape and filtered row count should match.

Before overriding anything, ask Postgres to print its current planner decisions as advice strings. `PLAN_ADVICE` is a new `EXPLAIN` option in Postgres 19, and it shows you exactly which decision produced the slow plan, in the format `pg_plan_advice` accepts:

```sql
EXPLAIN (COSTS OFF, PLAN_ADVICE)
SELECT o.order_id, o.total
FROM orders o
WHERE o.customer_id = 50
ORDER BY o.order_id DESC
LIMIT 10;
```

You should see output similar to this:

```text
Limit
  ->  Index Scan Backward using orders_pkey on orders o
        Filter: (customer_id = 50)
Generated Plan Advice:
  INDEX_SCAN(o public.orders_pkey)
  NO_GATHER(o)
```

Each line under `Generated Plan Advice` is one planner decision, written as `DECISION(alias target)` or `DECISION(alias)`:

- `INDEX_SCAN(o public.orders_pkey)`: scan the table with alias `o` using the `orders_pkey` index. This is the decision to override.
- `NO_GATHER(o)`: run the scan without parallel workers.

Both scenarios now exist on the default branch: the bloated `events` table and the skewed `orders` data with a known-slow query. Exit the `psql` session with `\q` before moving on.

## Create a branch for the experiments

The default branch now holds the "before" state of both scenarios. `REPACK` rewrites entire tables and stashed advice changes what every new connection executes, so create a throwaway branch from `main` where a mistake costs nothing:

```bash filename="Terminal"
neon branches create --name repack-advice-lab --parent main
```

The new branch starts with the same tables, indexes, and statistics as `main` and runs on its own compute. Anything you do on this branch, a full table rewrite or a stash of planner advice, stays on this branch.

Connect to the new branch with [`neon psql`](/docs/cli/psql). You can also select `repack-advice-lab` in the Neon SQL Editor:

```bash filename="Terminal"
neon psql repack-advice-lab
```

## Shrink the bloated table with REPACK

On the `repack-advice-lab` branch, run `REPACK` with the `CONCURRENTLY` and `ANALYZE` options. It's safe to run here on a throwaway branch; check the caveats below before pointing it at a production table:

```sql
REPACK (CONCURRENTLY, ANALYZE) events;
```

- `REPACK` rewrites the table into a fresh file that contains only the live rows, then swaps it in, reclaiming the space `VACUUM` couldn't.
- `CONCURRENTLY` keeps the original table readable and writable during the rewrite. Postgres captures concurrent changes through logical decoding, the same change-capture mechanism replication uses, and applies them to the new copy before a brief final swap.
- `ANALYZE` refreshes the table's statistics as soon as the rewrite finishes, so the planner immediately sees accurate numbers.

Run the size query again to see the result:

```sql
SELECT
  count(*) AS live_rows,
  pg_size_pretty(pg_relation_size('events')) AS table_size,
  pg_size_pretty(pg_total_relation_size('events')) AS total_size
FROM events;
```

You should see output similar to this:

```text
 live_rows | table_size | total_size
-----------+------------+------------
     50000 | 5360 kB    | 6512 kB
(1 row)
```

The heap dropped from 52 MB to 5360 kB, and the total size including the primary key index dropped from 63 MB to 6512 kB. All 50,000 live rows stayed intact, so this is a rewrite, not a truncate.

`REPACK` can also physically order rows during the rewrite, like `CLUSTER`. To order rows by an index, add `USING INDEX`. For example, `REPACK (CONCURRENTLY, ANALYZE) events USING INDEX events_pkey;` rewrites `events` with rows ordered by `id`. On earlier Postgres versions, the [`pg_repack` extension](/docs/extensions/pg_repack) gives you similar online rewrites.

Besides the primary key requirement you met earlier, `REPACK (CONCURRENTLY)` has a few constraints worth knowing before you point it at a real table:

- It needs temporary disk space for a full copy of the table and its indexes.
- It can't run inside a transaction block.
- On a busy table, long-running transactions can delay the brief final swap lock.

See [Postgres 19 REPACK command](/postgresql/postgresql-19/repack-command) for the full syntax and constraints.

<Admonition type="warning" title="Check these before running REPACK on production">
- `REPACK (CONCURRENTLY)` is not MVCC-safe. After it commits, transactions using snapshots taken before the repack began can see the table as empty.
- It creates a replication slot for the duration of the operation, so it needs free capacity under `max_repack_replication_slots`.
- Upstream Postgres 19 fails the repack if more than about 104 million tuples in the target table are updated or deleted while it runs. This counts changes made during the repack, not rows already in the table.
- Unlogged tables, partitioned parent tables (repack individual partitions instead), and system catalogs aren't eligible.
</Admonition>

## Fix the slow plan with pg_plan_advice

Now fix the slow query from the second scenario, still on the `repack-advice-lab` branch.

On Postgres 19 projects on Neon, the `pg_stash_advice` library is preloaded, and it loads `pg_plan_advice` with it. That's why `EXPLAIN (PLAN_ADVICE)` and the `pg_plan_advice.*` settings work right away, with no extension to create. The stash functions you'll use in a later step do require `CREATE EXTENSION pg_stash_advice`.

To fix the plan, take the advice string from the `EXPLAIN (PLAN_ADVICE)` output earlier and change one thing: swap `orders_pkey` for `orders_customer_id_idx`, the index on `customer_id`. The schema prefix from the generated output is optional, so the index name alone is enough. That tells the planner to use the index that finds customer 50's rows directly, instead of walking the primary key and filtering. Set it for your current session:

```sql
SET pg_plan_advice.advice = 'INDEX_SCAN(o orders_customer_id_idx)';
```

Run `EXPLAIN ANALYZE` again with the same query:

```sql
EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT o.order_id, o.total
FROM orders o
WHERE o.customer_id = 50
ORDER BY o.order_id DESC
LIMIT 10;
```

You should see output similar to this:

```text
Limit (actual time=2.257..2.258 rows=10.00 loops=1)
  ->  Sort (actual time=2.256..2.257 rows=10.00 loops=1)
        Sort Key: order_id DESC
        Sort Method: top-N heapsort  Memory: 25kB
        ->  Index Scan using orders_customer_id_idx on orders o (actual time=0.010..1.946 rows=3000.00 loops=1)
              Index Cond: (customer_id = 50)
              Index Searches: 1
Planning Time: 0.244 ms
Supplied Plan Advice:
  INDEX_SCAN(o orders_customer_id_idx) /* matched */
Execution Time: 2.315 ms
```

The plan is completely different. The scan now uses `orders_customer_id_idx` with the index condition `customer_id = 50`, so it reads only customer 50's 3,000 rows instead of filtering through 700,942. The index on `customer_id` doesn't provide `order_id` ordering, so Postgres adds a tiny top-N heapsort (25 kB of memory) to pick the 10 newest. With a warm cache, execution time dropped from about 106 ms to about 2 ms. If your branch compute just started, the first run reads the index from disk and takes noticeably longer, so run the query a second time before comparing timings.

Two lines in the output are specific to advice. `Supplied Plan Advice` echoes the advice you set, and `/* matched */` confirms the planner followed it. `matched` only tells you the plan obeyed your constraint, not that it's faster, so always compare `EXPLAIN ANALYZE` timings on your own data. Advice overrides the planner, so use it sparingly and revisit it when your data changes. See [Use advice sparingly](/docs/extensions/pg_stash_advice#use-advice-sparingly).

Clear the session advice before continuing. In the next step, you'll verify that stashed advice, not this session setting, is what controls the plan for new connections:

```sql
RESET pg_plan_advice.advice;
```

<Admonition type="note" title="Advice never makes a query fail">
If Postgres can't follow an advice item, it still plans the query, and the resulting plan can be worse than no advice. Check the feedback `EXPLAIN` reports for each item before you keep it. See [Test advice in a session](/docs/extensions/pg_stash_advice#test-advice-in-a-session) for examples of unmatched advice.
</Admonition>

## Apply the advice to new sessions with pg_stash_advice

`SET pg_plan_advice.advice` only affects the connection where you ran it. Your application opens new connections all the time, and you can't run `SET` in each one without changing code. `pg_stash_advice` solves this: it stores advice strings in the database, keyed by query ID, and new sessions look up their queries' IDs in the stash automatically.

The stash management functions come from the extension, so create it in your database. For the full reference, see [The pg_stash_advice and pg_plan_advice extensions](/docs/extensions/pg_stash_advice).

Creating stashes and updating their contents requires a role that's a member of `neon_superuser`, such as the default `neondb_owner` role created with your project. For more about these roles, see [Manage roles](/docs/manage/roles).

Start by getting the query ID. A query ID is a hash of the query's structure that Postgres computes and prints in `EXPLAIN` output. It ignores constant values, so `customer_id = 50` and `customer_id = 77` produce the same ID. Change the query's structure, such as adding a column or removing `LIMIT`, and the ID changes. Query IDs also differ between databases, so use the value from your own output.

Get the ID with `EXPLAIN (VERBOSE, COSTS OFF)`, which adds a `Query Identifier` line to the plan:

```sql
EXPLAIN (VERBOSE, COSTS OFF)
SELECT o.order_id, o.total
FROM orders o
WHERE o.customer_id = 50
ORDER BY o.order_id DESC
LIMIT 10;
```

You should see output similar to this:

```text
Limit
  Output: order_id, total
  ->  Index Scan Backward using orders_pkey on public.orders o
        Output: order_id, total
        Filter: (o.customer_id = 50)
Query Identifier: 2413612393237116133
```

Install the extension, create a stash named `order_reporting`, and store your advice string for that query ID. A stash is a named collection of query ID to advice mappings, so later you can attach one stash to a database, swap it out, or drop it. `pg_create_advice_stash` creates the empty stash, and `pg_set_stashed_advice` adds one query ID to advice mapping to it.

Replace `2413612393237116133` in the second function call with the `Query Identifier` from your own output:

```sql
CREATE EXTENSION IF NOT EXISTS pg_stash_advice;

SELECT pg_create_advice_stash('order_reporting');

SELECT pg_set_stashed_advice(
  'order_reporting',
  2413612393237116133,
  'INDEX_SCAN(o orders_customer_id_idx)'
);
```

Confirm that the stash exists and holds your entry:

```sql
SELECT * FROM pg_get_advice_stashes();

SELECT * FROM pg_get_advice_stash_contents('order_reporting');
```

You should see output similar to this:

```text
   stash_name    | num_entries
-----------------+-------------
 order_reporting |           1
(1 row)

   stash_name    |      query_id       |            advice_string
-----------------+---------------------+--------------------------------------
 order_reporting | 2413612393237116133 | INDEX_SCAN(o orders_customer_id_idx)
(1 row)
```

A stash that nothing reads doesn't change any plans. Attach it to the database's new sessions:

```sql
ALTER DATABASE neondb SET pg_stash_advice.stash_name = 'order_reporting';
```

If your database has a different name, replace `neondb`.

`ALTER DATABASE` applies to new connections, not the one you're in. Exit `psql` with `\q` and open a fresh connection to the branch. If the compute scales to zero before you reconnect, the stash is lost; after reconnecting, rerun the `pg_create_advice_stash` and `pg_set_stashed_advice` calls above before testing the query:

```bash filename="Terminal"
neon psql repack-advice-lab
```

In the fresh session, run `EXPLAIN ANALYZE` for a different enterprise customer, `customer_id = 77`, without setting any session variables:

```sql
EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT o.order_id, o.total
FROM orders o
WHERE o.customer_id = 77
ORDER BY o.order_id DESC
LIMIT 10;
```

You should see output similar to this:

```text
Limit (actual time=2.279..2.280 rows=10.00 loops=1)
  ->  Sort (actual time=2.278..2.278 rows=10.00 loops=1)
        Sort Key: order_id DESC
        Sort Method: top-N heapsort  Memory: 25kB
        ->  Index Scan using orders_customer_id_idx on orders o (actual time=0.064..1.962 rows=3000.00 loops=1)
              Index Cond: (customer_id = 77)
              Index Searches: 1
Planning Time: 0.333 ms
Supplied Plan Advice:
  INDEX_SCAN(o orders_customer_id_idx) /* matched */
Execution Time: 2.339 ms
```

The stashed advice applied automatically. The session has no advice set, the customer ID is different, and the query still uses `orders_customer_id_idx` and finishes in about 2 ms. This works because the query ID ignores the constant, so the stash matched the query by structure. The advice string itself is constant-free too: it names the alias and the index, not the customer.

<Admonition type="note" title="Cached plans ignore stash changes">
Stashed advice applies only when a query is planned, so prepared statements and queries in PL/pgSQL functions can keep an old plan until they're replanned. See [Check that the advice applies](/docs/extensions/pg_stash_advice#check-that-the-advice-applies) for how to force replanning.
</Admonition>

<Admonition type="important" title="Parameterized queries have their own query ID">
Most application drivers send values as bind parameters, and a parameterized query gets a different query ID from the same query with literal values. Stashed advice for the literal version won't apply to your application's query. Use the `queryid` from the row your application created in `pg_stat_statements`, usually the one with the most `calls`. See [Find the query ID](/docs/extensions/pg_stash_advice#find-the-query-id) for details.
</Admonition>

<Admonition type="note" title="Stashes are lost on compute restart">
On Neon, stashes don't survive a compute restart yet. `ALTER DATABASE` and `ALTER ROLE` settings are kept, but they point to a stash that no longer exists, so queries quietly go back to the planner's own plans. Keep the stash setup calls in a script so you can rerun them after a restart. New branches start with no stashes because Neon doesn't copy stash contents to child branches. See [Limitations on Neon](/docs/extensions/pg_stash_advice#limitations-on-neon).
</Admonition>

## Verify the default branch and clean up

Both experiments ran on `repack-advice-lab`. To confirm the default branch stayed untouched, exit `psql` with `\q` and check the size of `events` on `main`:

```bash filename="Terminal"
neon psql main -- -c "SELECT count(*) AS live_rows, pg_size_pretty(pg_relation_size('events')) AS table_size FROM events;"
```

Everything after `--` is passed to `psql`, so this runs a single query on `main` and exits. You should see output similar to this:

```text
 live_rows | table_size
-----------+------------
     50000 | 52 MB
(1 row)
```

`events` on `main` is still 52 MB, because both the `REPACK` rewrite and the advice stash only existed on `repack-advice-lab`.

If you ever run this workflow on a branch you want to keep instead of delete, roll the advice back. `ALTER DATABASE ... RESET` stops new sessions from reading the stash, `pg_set_stashed_advice(..., NULL)` removes a single query's entry, and `pg_drop_advice_stash` removes the whole stash and its entries. Drop the extension only if nothing else in that database uses it. Replace the query ID and `neondb` with your own values:

```sql
ALTER DATABASE neondb RESET pg_stash_advice.stash_name;

SELECT pg_set_stashed_advice('order_reporting', 2413612393237116133, NULL);

SELECT pg_drop_advice_stash('order_reporting');

DROP EXTENSION pg_stash_advice;
```

Delete the throwaway branch and, if you created this project only for the guide, the project itself:

```bash filename="Terminal"
neon branches delete repack-advice-lab
neon projects delete <project-id>
```

Replace `<project-id>` with the ID from the create output, or run `neon projects list` to find it. Delete the local `pg19-repack-advice` directory too.

</Steps>

## Next steps

When you're ready to run this workflow against a real Postgres 19 project on Neon:

- **Branch from production with a matching compute size.** A branch inherits your real tables, indexes, and statistics, and matching production's compute size keeps `EXPLAIN ANALYZE` timings realistic.
- **Rehearse `REPACK (CONCURRENTLY)` before running it live.** Measure space savings, confirm temporary disk requirements, and check for long-running transactions that could delay the final swap lock.
- **Pull production query IDs from `pg_stat_statements`.** Application drivers usually send parameterized queries whose query IDs differ from literal SQL run in `psql`.
- **Keep stash creation in a script.** Store your `pg_create_advice_stash` and `pg_set_stashed_advice` calls in a repeatable script so you can restore the stash after a compute restart or scale-to-zero cycle.

## Resources

- [Postgres 19 is out: try it on Neon](/blog/postgres-19-is-out-try-it-on-neon)
- [Postgres 19 REPACK command](/postgresql/postgresql-19/repack-command)
- [Postgres 19 pg_plan_advice](/postgresql/postgresql-19/pg-plan-advice)
- [The pg_stash_advice and pg_plan_advice extensions](/docs/extensions/pg_stash_advice)
- [REPACK](https://www.postgresql.org/docs/19/sql-repack.html) in the PostgreSQL documentation
- [pg_plan_advice](https://www.postgresql.org/docs/19/pgplanadvice.html) in the PostgreSQL documentation
- [pg_stash_advice](https://www.postgresql.org/docs/19/pgstashadvice.html) in the PostgreSQL documentation

<NeedHelp/>
