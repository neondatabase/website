---
title: "Try Postgres 19's REPACK and plan advice on a Neon branch"
subtitle: 'Bloat a table, shrink it with REPACK, and pin a better query plan with pg_plan_advice on a throwaway Neon branch'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2027-01-01T15:57:40.163Z'
---

If you've run Postgres in production for a while, you've probably hit at least one of these two problems.

You delete most of the rows in a large table and run `VACUUM`, but the table takes up the same space on disk. The rows are gone, the space is empty, and the file still won't shrink. Or a query slows down for a specific customer because the planner picked the wrong index.

Until now, shrinking a bloated table meant blocking all reads and writes with `VACUUM FULL`, or setting up the [`pg_repack` extension](/docs/extensions/pg_repack). Fixing a bad query plan meant changing application SQL or hoping fresh statistics would change the planner's mind.

Postgres 19 ships with tools for both problems. `REPACK` rewrites a table and its indexes in core Postgres, with a `CONCURRENTLY` option that keeps the table readable and writable while it runs. `pg_plan_advice` lets you pin a better plan when the planner's cost estimates miss. `pg_stash_advice` applies that advice to new sessions automatically, without touching your application code.

Because these tools act directly on your database, test them before you run them in production. `REPACK (CONCURRENTLY)` isn't MVCC-safe: after it commits, transactions using snapshots taken before the repack began can see the table as empty. Stashed plan advice attached to a database or role also changes how every new connection plans matching queries. Advice that helps today can hurt later when your data changes. A [Neon branch](/docs/introduction/branching) gives you an isolated copy of your production data and its own compute, so you can rehearse both fixes without touching the default branch.

In this guide, you'll:

- Create a Postgres 19 project and build two test scenarios on its default branch. One creates a bloated `events` table, and the other creates a skewed dataset with a slow query plan.
- Create a throwaway branch to rehearse the fixes on the same data and its own compute.
- Shrink the bloated table online with `REPACK (CONCURRENTLY, ANALYZE)`.
- Inspect the slow plan, pin a better one with `pg_plan_advice`, and apply it to every new session with `pg_stash_advice`.

## Why tables bloat, and how REPACK shrinks them

Postgres uses multiversion concurrency control (MVCC) so many transactions can read and write the same table at once. The tradeoff is that an `UPDATE` writes a new version of the row instead of changing it in place. A `DELETE` marks the row as deleted instead of removing it. In both cases, the old row version stays in the table as a dead tuple until `VACUUM` cleans it up.

Regular `VACUUM` removes dead tuples and marks their space as reusable for future writes inside the table. It doesn't rewrite the table or compact space in the middle of the file, and it can only trim completely empty pages at the very end. When live rows are scattered across the table after heavy churn, the file doesn't shrink back.

Postgres 19 ships with `REPACK`, a built-in command for shrinking a bloated table. It reclaims space the way `VACUUM FULL` does. With `CONCURRENTLY`, it rewrites the table and its indexes while reads and writes continue, then swaps in the new table after a brief final lock.

## Why plans go wrong, and how advice fixes them

The Postgres planner chooses a query plan from per-table statistics and a cost model. Those statistics describe each column on its own, so they miss correlations between columns. When the estimates don't match the data, the planner can choose a plan far slower than the alternatives.

`pg_plan_advice` lets you override the planner's decisions with short advice strings such as `INDEX_SCAN(alias index_name)`. The first argument is the table alias in your query; the second is an index name.

`pg_plan_advice` advice only applies to the session where you set it. You can use `pg_stash_advice` to apply the same advice to every new connection.

## Prerequisites

Before you begin, make sure you have the following:

1. **A Neon account:** Sign up for the Free plan at [console.neon.tech](https://console.neon.tech/signup).
2. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Create a Postgres 19 project

Create a directory for your project and navigate into it:

```bash filename="Terminal"
mkdir pg19-repack-advice && cd pg19-repack-advice
```

Create a Neon project with the Neon CLI. New Neon projects default to Postgres 18, so pass `--pg-version 19` (see [`neon projects create`](/docs/cli/projects#create)):

```bash filename="Terminal"
neon projects create --name pg19-repack-advice --pg-version 19 --set-context
```

`--set-context` saves the new project as the current context, so later `neon` commands use it without asking which project you mean. See [setting context when creating a new project](/docs/cli/set-context#setting-context-when-creating-a-new-project). Projects created with the CLI get a default branch named `main` (projects created in the Neon Console use `production`).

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

First, create the `events` table with a primary key. `REPACK (CONCURRENTLY)` requires a non-deferrable primary key or a suitable index-based replica identity, which Postgres uses to identify rows while it tracks concurrent changes during the rewrite:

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

Measure the table size and live row count with `pg_relation_size` and `pg_total_relation_size`. The first function returns the size of the heap, and the second includes indexes:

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
    500000 | 52 MB      | 63 MB
(1 row)
```

Next, delete 90% of the rows. The condition `id % 10 <> 0` keeps only rows whose `id` is a multiple of 10, so 50,000 rows survive, scattered across the table's pages. The 450,000 deleted rows become dead tuples. Then run `VACUUM` to clean them up:

```sql
DELETE FROM events WHERE id % 10 <> 0;

VACUUM events;
```

Measure the table again:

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

Deleting 90% of the rows and running `VACUUM` didn't shrink the file. Only 50,000 live rows remain, but the heap still occupies 52 MB, or 63 MB with the index. `VACUUM` did its job: it marks the space left by dead tuples as reusable for future inserts and updates. But the freed space stays inside the table file instead of going back to the operating system. You'll need `REPACK` to reclaim it.

## Build a dataset with a bad query plan

The second scenario reproduces a bad query plan. You'll create a `customers` and `orders` dataset where two columns are correlated and watch the planner miss the correlation. Then you'll capture the slow plan as advice strings you can override later.

The skew is what tricks the planner. The dataset has two segments of customers, `enterprise` and `self-serve`, and their orders are distributed unevenly:

- There are 100,000 customers. The first 100 (0.1%) are `enterprise`, the rest are `self-serve`.
- There are 1,000,000 orders. The first 300,000 of them (30% of all orders) belong to the 100 enterprise customers, 3,000 orders each. The remaining 700,000 belong to self-serve customers.
- Because `order_id` is an identity column, all 300,000 enterprise orders end up with low `order_id` values.

The planner's statistics on `orders` describe each column separately. They don't capture the correlation between `customer_id` and `order_id`: low `order_id` values belong to enterprise customers. When that assumption doesn't hold for a specific customer, the plan it picks is slow.

Create the two tables, insert the skewed data, add an index on `orders(customer_id)`, and run `ANALYZE` so the planner starts with fresh statistics. In the `orders` insert, `g` is the order number. `(g % 100) + 1` assigns the first 300,000 orders to enterprise customers 1 to 100. `(g % 99900) + 101` assigns the rest to self-serve customers 101 to 100,000:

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

Now run `EXPLAIN ANALYZE` on a query that fetches one enterprise customer's 10 most recent orders. `EXPLAIN ANALYZE` runs the query and reports the plan Postgres chose along with actual row counts and timing:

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

The planner chose an `Index Scan Backward` on `orders_pkey`, which walks the primary key index from the newest `order_id` to the oldest. It checks each row against `customer_id = 50` and stops as soon as it collects 10 rows.

That plan is reasonable if customer 50's orders are spread evenly across the table. In that case, matches appear every few pages and the scan stops almost immediately. But in this dataset, customer 50 is an enterprise customer whose 3,000 orders all have low `order_id` values. Walking backward from the newest order, the scan has to read and discard 700,942 rows before it collects the 10 matching rows. You can see this in `Rows Removed by Filter`. That's about 106 ms spent mostly on rows the query never returns. Your timings will differ with compute size and cache state, but the plan shape and filtered row count should match.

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

Each line under `Generated Plan Advice` names one planner decision, in the format `DECISION(alias target)` or `DECISION(alias)`:

- `INDEX_SCAN(o public.orders_pkey)`: scan the table with alias `o` using the `orders_pkey` index. This is the decision to override.
- `NO_GATHER(o)`: run the scan without parallel workers.

Exit the SQL session by typing `\q` and return to the terminal.

## Create a branch to rehearse the fixes

The default branch now holds the "before" state of both scenarios. In a real project, this is where your production data would live, so rehearse the fixes on a branch where a mistake costs nothing.

Create a new branch named `repack-advice-lab` from `main` by running the following command in the terminal:

```bash filename="Terminal"
neon branches create --name repack-advice-lab --parent main
```

The new branch starts with the same tables, indexes, and statistics as `main` and runs on its own compute.

Connect to the new branch with `neon psql`:

```bash filename="Terminal"
neon psql repack-advice-lab
```

## Shrink the bloated table with REPACK

First, confirm the branch matches `main` by running the size query:

```sql
SELECT
  count(*) AS live_rows,
  pg_size_pretty(pg_relation_size('events')) AS table_size,
  pg_size_pretty(pg_total_relation_size('events')) AS total_size
FROM events;
```

You should see the same numbers as on `main`:

```text
 live_rows | table_size | total_size
-----------+------------+------------
     50000 | 52 MB      | 63 MB
(1 row)
```

Now run `REPACK` with the `CONCURRENTLY` and `ANALYZE` options:

```sql
REPACK (CONCURRENTLY, ANALYZE) events;
```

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

The heap dropped from 52 MB to 5360 kB, and the total size including the primary key index dropped from 63 MB to 6512 kB. The live row count stayed at 50,000.

<Admonition type="warning" title="REPACK (CONCURRENTLY) isn't MVCC-safe">
After `REPACK (CONCURRENTLY)` commits, transactions using snapshots taken before the repack began can see the table as empty. Test the rewrite on a branch and check for long-running transactions before running it on production.
</Admonition>

## Fix the slow plan with pg_plan_advice

Now fix the slow query from the second scenario.

Neon preloads `pg_stash_advice` on Postgres 19 projects, which also loads `pg_plan_advice`. `EXPLAIN (PLAN_ADVICE)` and the `pg_plan_advice.*` settings work right away, with no extension to create.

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

The scan now uses `orders_customer_id_idx` with the index condition `customer_id = 50`, so it reads only customer 50's 3,000 rows instead of filtering through 700,942. The index on `customer_id` doesn't provide `order_id` ordering, so Postgres adds a tiny top-N heapsort (25 kB of memory) to pick the 10 newest. Execution time dropped from about 106 ms to about 2 ms. Your timings will differ with compute size and cache state, but the plan shape and filtered row count should match.

<details>
<summary>Before vs. after: what the advice changed</summary>

|                   | Before advice                                                            | After advice                               |
| :---------------- | :----------------------------------------------------------------------- | :----------------------------------------- |
| Index used        | `orders_pkey` on `order_id`                                              | `orders_customer_id_idx` on `customer_id`  |
| How it finds rows | Walks from the newest `order_id` backward and filters `customer_id = 50` | Looks up customer 50's 3,000 rows directly |
| Rows filtered     | 700,942                                                                  | 0                                          |
| Sorting           | None, the index is already in `order_id` order                           | Top-N heapsort on `order_id DESC`          |

Postgres knew both indexes existed before the advice. It chose `orders_pkey` because its per-column statistics don't capture the correlation between `customer_id` and `order_id`, so it expected matches to appear early in the backward scan. The advice doesn't change the query's `WHERE`, `ORDER BY`, or `LIMIT` clauses. It only forces the index choice.

</details>

`Supplied Plan Advice` echoes the advice you set, and `/* matched */` confirms the planner followed it. `matched` only tells you the plan obeyed your constraint, not that it's faster, so always compare `EXPLAIN ANALYZE` timings on your own data. See [Use advice sparingly](/docs/extensions/pg_stash_advice#use-advice-sparingly).

<Admonition type="note" title="Advice never makes a query fail">
If Postgres can't follow an advice item, it still plans the query, and the resulting plan can be worse than no advice. Check the feedback `EXPLAIN` reports for each item before you keep it. See [Test advice in a session](/docs/extensions/pg_stash_advice#test-advice-in-a-session) for examples of unmatched advice.
</Admonition>

Clear the session advice before you exit, so it doesn't affect any other queries in this session:

```sql
RESET pg_plan_advice.advice;
```

## Apply the advice to new sessions with pg_stash_advice

`SET pg_plan_advice.advice` only affects the connection where you ran it. Your application opens new connections all the time, and you can't run `SET` in each one without changing code. `pg_stash_advice` solves this by storing advice strings in a named stash, keyed by query ID. New sessions look up their queries' IDs in the stash automatically.

The stash management functions come from the extension, so create it in your database. For the full reference, see [The pg_stash_advice and pg_plan_advice extensions](/docs/extensions/pg_stash_advice).

Creating stashes and updating their contents requires a role that's a member of `neon_superuser`, such as the default `neondb_owner` role created with your project. For more about these roles, see [Manage roles](/docs/manage/roles).

Start by getting the query ID. A query ID is a hash of the query's structure that Postgres computes and prints in `EXPLAIN` output. It ignores constant values, so `customer_id = 50` and `customer_id = 77` produce the same ID. Changing the query's structure, such as adding a column or removing `LIMIT`, produces a different ID.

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

<Admonition type="important" title="Parameterized queries have their own query ID">
Most application drivers send values as bind parameters, and a parameterized query gets a different query ID from the same query with literal values. Stashed advice for the literal version won't apply to your application's query. Use the `queryid` from the row your application created in `pg_stat_statements`, usually the one with the most `calls`. See [Find the query ID](/docs/extensions/pg_stash_advice#find-the-query-id) for details.
</Admonition>

Install the extension, create a stash named `order_reporting`, and store your advice string for that query ID. A stash is a named collection of query ID to advice mappings. Later, you can attach one stash to a database, swap it out, or drop it. `pg_create_advice_stash` creates the empty stash, and `pg_set_stashed_advice` adds a mapping to it.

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

<Admonition type="note" title="Stash persistence on Neon">
Neon saves stashes so they survive Scale to Zero. Changes are saved every 30 seconds and whenever the compute suspends, so a suspend keeps changes made right before it. A compute restart or an unexpected stop can lose changes made in the last 30 seconds. See [Limitations on Neon](/docs/extensions/pg_stash_advice#limitations-on-neon).
</Admonition>

A stash on its own doesn't change any plans. Attach it to the database so new sessions use it:

```sql
ALTER DATABASE neondb SET pg_stash_advice.stash_name = 'order_reporting';
```

If your database has a different name, replace `neondb`.

`ALTER DATABASE` applies the stash to new sessions only. Exit `psql` with `\q` and start a fresh session on the same branch:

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

The stashed advice applied automatically. The session has no advice set, the customer ID is different, and the query still uses `orders_customer_id_idx` and finishes in about 2 ms. This works because the query ID ignores the constant and the advice string names only the alias and index.

<Admonition type="note" title="Cached plans ignore stash changes">
Stashed advice applies only when a query is planned, so prepared statements and queries in PL/pgSQL functions can keep an old plan until they're replanned. See [Check that the advice applies](/docs/extensions/pg_stash_advice#check-that-the-advice-applies) for how to force replanning.
</Admonition>

## Verify the default branch and clean up

Both experiments ran on `repack-advice-lab`. To confirm the default branch stayed untouched, exit `psql` with `\q` and check the size of `events` on `main`:

```bash filename="Terminal"
neon psql main -- -c "SELECT count(*) AS live_rows, pg_size_pretty(pg_relation_size('events')) AS table_size FROM events;"
```

You should see output similar to this:

```text
 live_rows | table_size
-----------+------------
     50000 | 52 MB
(1 row)
```

`events` on `main` is still 52 MB, because both the `REPACK` rewrite and the advice stash only existed on `repack-advice-lab`.

Now that you've rehearsed both fixes on a branch, you can apply the same steps to `main` or your production branch. If you ever need to undo the advice changes, use these commands. `ALTER DATABASE ... RESET` stops new sessions from using the stash. `pg_set_stashed_advice(..., NULL)` removes one query's advice, and `pg_drop_advice_stash` deletes the stash and all its entries. Replace the query ID and `neondb` with your own values:

```sql
ALTER DATABASE neondb RESET pg_stash_advice.stash_name;

SELECT pg_set_stashed_advice('order_reporting', 2413612393237116133, NULL);

SELECT pg_drop_advice_stash('order_reporting');
```

When you're done experimenting, delete the throwaway branch from the terminal:

```bash filename="Terminal"
neon branches delete repack-advice-lab
```

</Steps>

## Next steps

When you're ready to run this workflow against a real Postgres 19 project on Neon:

- **Branch from the branch that holds your production data, with a matching compute size.** A branch inherits your real tables, indexes, and statistics, and matching production's compute size keeps `EXPLAIN ANALYZE` timings realistic.
- **Rehearse `REPACK (CONCURRENTLY)` before running it live.** Measure the space savings on a branch first so you know what the rewrite buys you.
- **Pull production query IDs from `pg_stat_statements`.** Application drivers usually send parameterized queries whose query IDs differ from literal SQL run in `psql`.
- **Recreate stashes on new branches.** New branches don't inherit stash contents from their parent, so keep your `pg_create_advice_stash` and `pg_set_stashed_advice` calls in a script.

## Resources

- [Postgres 19 is out: try it on Neon](/blog/postgres-19-is-out-try-it-on-neon)
- [Postgres 19 REPACK command](/postgresql/postgresql-19/repack-command)
- [Postgres 19 pg_plan_advice](/postgresql/postgresql-19/pg-plan-advice)

<NeedHelp/>
