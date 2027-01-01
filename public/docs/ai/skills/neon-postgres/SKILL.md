---
name: neon-postgres
description: >-
  Lakebase Postgres on Neon: connections, pooled vs direct, schema migrations,
  branching (reset-from-parent), autoscaling, scale-to-zero, instant restore,
  read replicas, IP allow lists, logical replication, egress optimization,
  Postgres roles, and Lakebase Search. Use when the work is an existing
  DATABASE_URL, SQL, schema, inspect, or search. New backends, Auth, files,
  Functions, and LLM calls go to the parent `neon` skill. Live queries,
  reactive UIs, and realtime data go to `neon-realtime`. Also use for
  "@neondatabase/serverless", "@neon/neon-js", "slow queries", "neon inspect db", "neon
  postgres computes", "Neon branch", "schema-only branch", "reset branch",
  "branch per PR", "least-privilege role", "CREATE ROLE", high database bills,
  network transfer or egress, Free plan limits or compute suspended over quota
  (SQLSTATE 53000, HTTP 402), SELECT * optimization, query overfetching,
  "semantic search", "vector search", "full-text search", "BM25", or "hybrid
  search". Don't use for SQLite or MySQL.
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-postgres
---

**Read the `neon` skill first.** It covers where code runs and how to link a project. If it's missing, ask the user, then run `neon skills -s neon -y`, or read https://neon.com/docs/ai/skills/neon/SKILL.md.

# Lakebase Postgres

Lakebase Postgres is the database at the core of Neon. It works with any language, framework, or ORM that supports Postgres.

Login, users, sessions, and `@neon/auth` belong in `neon-auth`. Live queries, reactive UIs, and realtime data belong in `neon-realtime`.

## Setup Flow

### 1. Select the organization and project

If a `DATABASE_URL` is already supplied (prompt, environment, or repo) or a `.neon` file points at a project, use it. Do not list organizations or create a second project for schema work.

Otherwise use the CLI (default) or MCP server to list organizations and projects. Let the user select an existing project or create a new one.

### 2. Get the connection string

If a `DATABASE_URL` is already supplied, use it. Otherwise run `neon env pull`, which writes both strings to the env file without printing them:

- **Pooled (`DATABASE_URL`, hostname with `-pooler`):** the app's normal queries, especially from serverless functions. It runs through PgBouncer in transaction mode, which doesn't support session state.
- **Direct (`DATABASE_URL_UNPOOLED`):** schema migrations, `pg_dump` and `pg_restore`, logical replication, `LISTEN`/`NOTIFY`, temp tables, and anything that relies on `SET`.

Using the pooled string for the second group fails with errors that never mention pooling:

- `prepared statement "s0" already exists` from Prisma Migrate
- `relation "mytable" does not exist`, because `SET search_path` didn't last past its transaction
- `SQLSTATE 25006` on some writes, because an earlier client left the connection read-only

Give a migration tool the direct string as a second setting, such as Prisma's `directUrl`, and keep `DATABASE_URL` pooled for the app. See [connection pooling](https://neon.com/docs/connect/connection-pooling.md).

### 3. Pick the connection method and driver

Preserve the existing ORM and driver. For new TypeScript schema work with no established choice, Drizzle is a suggestion: https://neon.com/docs/guides/drizzle.md. Refer to the connection methods guide to pick the correct driver based on how the runtime treats your code: https://neon.com/docs/connect/choose-connection.md.

Driver notes:

- On Vercel, use `node-postgres` (`npm install pg`) with Vercel Fluid compute and `import { attachDatabasePool } from "@vercel/functions";`
- On Cloudflare, use `node-postgres` with Cloudflare Hyperdrive
- On Neon Functions, use `node-postgres` as the `neon-functions` skill shows
- For other serverless and edge environments (such as Netlify), use the [`@neondatabase/serverless` driver](https://neon.com/docs/serverless/serverless-driver.md) with HTTP for one-shot queries or WebSocket for transactions.

### 4. Set up the schema

Change the schema only through the app's migration tool, with no ad hoc changes. Test a migration on a branch of production before you apply it to production.

## Branching

For normal and schema-only branches, reset from parent, and one branch per PR or CI run, read [branching.md](references/branching.md).

## Egress Optimization

For a [network transfer spike](https://neon.com/docs/introduction/network-transfer.md), identify the source first. Postgres, Neon Functions, and Object Storage share the project's public transfer allowance.

For query traffic, read [Egress optimization](references/egress-optimization.md). Audit all five patterns: unused columns, missing pagination, repeated static reads, application-side aggregation, and JOIN duplication. Do not stop after fixing `SELECT *`.

## Free Plan Limits

When a Free plan project runs out of CU-hours or public network transfer, its compute is suspended until the next monthly billing period or an upgrade. No data is deleted, but nothing can connect: Postgres connections, including `pg_dump`, fail with SQLSTATE `53000` ("Your account or project has exceeded the quota"), and the serverless driver's HTTP queries return `402`. See the [plan limits](https://neon.com/docs/introduction/plans.md).

To restore service now and stay on Free, upgrade the organization to Launch (**Billing** > **Change plan** in the Neon Console), run any `pg_dump` export, then downgrade to Free. The plan change resets the Free allowances. Offer this even when the user says they can't pay: Launch has no minimum monthly fee, and invoices under $0.50 aren't collected ([Price](https://neon.com/docs/introduction/plans.md#price)), so it usually costs nothing. It's also faster than asking Neon for a temporary increase, which rarely lands before the reset.

If network transfer ran out, [find the source](#egress-optimization) before the next reset.

## Troubleshooting and Performance

Use `neon inspect db <check>` or the MCP tool `inspect_database` before you write catalog queries. Both are read-only.

| Symptom or question                            | Checks                               |
| ---------------------------------------------- | ------------------------------------ |
| Which relations consume storage?               | `table-sizes`, `index-sizes`         |
| Is an index unused or a table scanned heavily? | `unused-indexes`, `seq-scans`        |
| What has run for 5+ minutes or holds locks?    | `long-running-queries`, `locks`      |
| Which queries consume the most total time?     | `outliers`                           |
| Which queries run most often?                  | `calls`                              |
| Does the active data fit in compute cache?     | `lfc-hit-rate`, `working-set`        |
| Is autovacuum behind or is space wasted?       | `vacuum-stats`, `bloat`              |
| Is logical replication healthy?                | `replication-slots`, `subscriptions` |

1. Reproduce the symptom and note its time window.
2. Run the smallest check that fits on the branch with the problem, usually production: `neon inspect db outliers --branch <branch>`. Without `--branch`, it checks the branch you're working on.
3. Find the specific query before you change the schema or the compute.
4. For rewriting queries, choosing indexes, or changing the schema, use the [`postgres-best-practices`](https://github.com/neondatabase/postgres-skills/tree/main/skills/postgres-best-practices) skill and bring the results along.
5. Run the same check and workload again to confirm the change.

**Before you act on a result, read [diagnostics.md](references/diagnostics.md).** `unused-indexes` isn't permission to drop an index, and statistics reset when the compute restarts.

### Postgres logs

`neon logs query --source pg_endpoint` returns Postgres and PgBouncer logs. An empty result doesn't mean there were no errors: Postgres telemetry has to be on for the project. Turning it on or off restarts all of the project's computes, so ask first. Setup, filters, and slow-query logging are in the `neon` skill's [logs reference](https://neon.com/docs/ai/skills/neon/references/logs-loki.md).

## Compute Size, Scaling, and Suspension

```bash
neon postgres computes list                                       # the branch in .neon; --all-branches for the project
neon postgres computes update <compute-id> --cu 0.25-2            # autoscaling range; --cu 2 for a fixed size
neon postgres computes update <compute-id> --suspend-timeout 300  # seconds; 0 is the plan default, -1 never suspends
neon postgres computes restart <compute-id>                       # also get, start, suspend, delete
```

An idle compute suspends after 5 minutes by default, and the next query waits a few hundred milliseconds while it starts. Storage is still billed. Free can't change the timeout, Launch can only turn suspension on or off, and Scale can set 60 to 604800 seconds.

See [autoscaling](https://neon.com/docs/introduction/autoscaling.md) and [scale to zero](https://neon.com/docs/introduction/scale-to-zero.md).

## More Neon Features

| Feature | When to use it | Before you start |
| --- | --- | --- |
| [Instant restore](https://neon.com/docs/introduction/branch-restore.md) | Recover data from a point in time, or query the past with Time Travel | How far back you can go depends on the plan |
| [Read replicas](https://neon.com/docs/introduction/read-replicas.md) | Analytics, reporting, and read-heavy APIs | Add one with `neon branches add-compute <branch>`. It shares the storage of the primary |
| [IP Allow](https://neon.com/docs/introduction/ip-allow.md) | Restrict who can connect to Postgres | It breaks Functions, Neon Auth, and Realtime on the branches it covers. Read `references/network-controls.md` in the `neon` skill and tell the user first |
| [Logical replication](https://neon.com/docs/guides/logical-replication-guide.md) | CDC, or syncing with another Postgres | Use the direct connection string |

## Lakebase Search

For vector search on Neon, use `lakebase_vector` with a `USING lakebase_ann` index instead of pgvector's `hnsw` or `ivfflat`, unless the user asks for pgvector, the code must run outside Neon, or the project is on Postgres 15 or older.

- Semantic search, including embeddings from the Neon AI Gateway: [Vector search](references/vector-search.md)
- Full-text search with BM25 ranking: [Full-text search](references/full-text-search.md)
- Semantic and full-text results combined, with fusion or reranking: [Hybrid search](references/hybrid-search.md)
- Any of these with Drizzle ORM: [Managing Lakebase Search with Drizzle](references/lakebase-search-drizzle.md)

## Roles and Privileges

Create an app role with `neon roles create --name app_user --access read_write` or `read_only`. Roles from the Console and API get `neon_superuser`, and so do roles from an old CLI, which ignores `--access` without a warning. Run `npm i -g neon@latest` first.

Before you write custom grants, revoke privileges, delete another role's Large Objects, manage roles on a branch without a compute, or touch `neon_auth`, read [roles.md](references/roles.md).
