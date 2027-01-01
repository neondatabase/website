# Reading Postgres diagnostics on Neon

For `neon inspect db <check>` and the MCP tool `inspect_database`. The two run the same checks.

## Run a check

- **CLI:** it uses the project and branch from `.neon`. Override them with `--project-id`, `--branch`, and `--database-name`. Without a database name, it inspects every database on the branch. Use `--db-url` only for a database you reach directly instead of through the Neon API.
- **MCP:** pass `projectId` and one `check`, and `branchId`, `databaseName`, or `computeId` only when needed. Raise `limit` only when the result says it was truncated.
- **Queries by average time:** neither `outliers` nor `calls` ranks by that. Use the MCP tool `list_slow_queries`, which takes a threshold and a limit.

## Checks that are easy to confuse

- `long-running-queries` reports statements running **right now** for more than five minutes.
- `outliers` ranks queries by total execution time since statistics were reset.
- `calls` ranks by execution count over the same history.

`outliers` and `calls` need `pg_stat_statements`. `lfc-hit-rate` and `working-set` need the `neon` extension. If one is missing, ask before you run the suggested `CREATE EXTENSION`, because it changes the database.

## Before you act on a result

- **`unused-indexes` is a list of candidates**, not permission to drop them. Confirm how long statistics have been collected, the constraints, and the workload first.
- **A sequential scan can be correct** for a small table or a query that reads much of a table. Check the table size, selectivity, and plan before you add an index.
- **`bloat` is an estimate.** Confirm the impact, and plan for locks before `VACUUM FULL` or `REINDEX`.
- **Statistics reset when the compute restarts**, including after a suspension. Run a representative workload before you read fresh `lfc-hit-rate`, `working-set`, `vacuum-stats`, or `pg_stat_statements` results.
- **`lfc-hit-rate`, `working-set`, and `replication-slots` cover the whole compute**, so they run once even when you inspect every database.
- **One failing database can fail a run over all databases.** Retry with a database name to find it.

## Cache behavior of one query

`EXPLAIN (ANALYZE, BUFFERS)` doesn't show Neon's Local File Cache (LFC) or page prefetching. For a read-only query, add both options. They don't need the `neon` extension:

```sql
EXPLAIN (ANALYZE, BUFFERS, PREFETCH, FILECACHE)
SELECT ...;
```

- `File cache: hits` are pages found in the compute's LFC. `misses` came from storage.
- `Prefetch: hits`, `misses`, `expired`, and `duplicates` show how well Neon fetched pages before the query asked for them.

The MCP tool `explain_sql_statement` doesn't have these options, so send the statement above through `run_sql`. `ANALYZE` executes the statement: never run it on your own for SQL that changes data. The first run fills the cache, so compare cold and warm runs with care.

## Metrics

Query Postgres and PgBouncer metrics with PromQL through the API, using the branch ID rather than its name:

```bash
neon api /projects/<project-id>/branches/<branch-id>/prometheus/api/v1/query_range \
  --api-host https://console.neon.tech/telemetry/v1 \
  -Q query=<promql> -Q start=<rfc3339> -Q end=<rfc3339> -Q step=<seconds>
```

The same base's `label/__name__/values` lists the metric names.

Docs: [inspect](https://neon.com/docs/cli/inspect.md), [query performance](https://neon.com/docs/postgresql/query-performance.md), [`pg_stat_statements`](https://neon.com/docs/extensions/pg_stat_statements.md), [the `neon` extension](https://neon.com/docs/extensions/neon.md)
