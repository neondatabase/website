---
title: "How do I migrate from Cloudflare D1 to Postgres?"
subtitle: "Export the D1 database with wrangler d1 export, load the file into a local SQLite database, and copy it into Lakebase Postgres on Neon with pgloader. Then point your Worker at Neon through Hyperdrive."
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-03T16:44:36.171Z'
isDraft: false
previousLink:
  title: 'What are MCP tool annotations, and which ones do ChatGPT and Claude require?'
  slug: mcp-tool-annotations-chatgpt-claude-requirements
nextLink:
  title: 'How do I migrate from Electric to Neon Realtime?'
  slug: migrate-from-electric-sql
---

Export the D1 database to a `.sql` file with `wrangler d1 export`, load it into a local SQLite database, and copy that into [Lakebase Postgres](/docs/postgres/overview) on Neon with `pgloader`, which maps SQLite types to Postgres types ([D1 import and export](https://developers.cloudflare.com/d1/best-practices/import-export-data/), [Migrate from SQLite](/docs/import/migrate-sqlite)). Then switch your Worker from the D1 binding to [Hyperdrive](/docs/guides/cloudflare-hyperdrive) or the Neon serverless driver. Your app can stay on Workers. If you're still deciding, [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1) compares the two.

## What should I check before exporting?

- **Full-text search tables.** D1 can't export virtual tables, including FTS5 full-text search tables, or databases that contain them. Cloudflare's workaround is to delete the virtual tables, export, and recreate them afterward ([D1 export limitations](https://developers.cloudflare.com/d1/best-practices/import-export-data/#known-limitations)). On Neon, rebuild search with Postgres [`tsvector`](/docs/data-types/tsvector) full-text search, or with [Lakebase Search](/docs/ai/lakebase-search), which adds BM25 keyword, vector, and hybrid search in SQL on Postgres 16 or later ([get started](/docs/ai/lakebase-search-get-started)).
- **Traffic during the export.** A running export blocks other requests to the database, so run it when traffic is low ([D1 export limitations](https://developers.cloudflare.com/d1/best-practices/import-export-data/#known-limitations)). Rows written to D1 after the export aren't in the file, so pause writes for the cutover or export again just before it.
- **Very large integers.** D1 values pass through JavaScript numbers, so an `int64` above 52 bits of precision can come back less precise than you stored it ([D1 export limitations](https://developers.cloudflare.com/d1/best-practices/import-export-data/#known-limitations)). Check columns that hold large IDs.
- **Size.** Neon's Free plan holds 1 GB of Postgres storage per project. For a larger database, use a paid plan, which has no hard storage limit ([plans](/docs/introduction/plans#storage)).

## How do I copy the data into Neon?

1. Export the whole database, schema and data, from D1 ([D1 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/#export-an-existing-d1-database)):

   ```shell
   npx wrangler d1 export <database_name> --remote --output=./database.sql
   ```

2. Build a local SQLite database from the export, the same way the [Migrate from SQLite](/docs/import/migrate-sqlite) guide does for a Turso dump:

   ```shell
   sqlite3 d1_export.db < database.sql
   ```

   If the export contains a `_cf_KV` table, drop it. It's reserved by D1's storage system ([D1 import](https://developers.cloudflare.com/d1/best-practices/import-export-data/#import-an-existing-database)).

3. Get your Neon connection string from **Connect** in the Neon Console, with **Connection pooling** turned off, or run [`neon connection-string`](/docs/cli/connection-string), which returns the direct string by default. Remove `&channel_binding=require`, which `pgloader` doesn't support, and pass your endpoint ID with the password ([Migrate from SQLite](/docs/import/migrate-sqlite#retrieve-your-neon-database-connection-string)).

4. Run `pgloader` ([Migrate from SQLite](/docs/import/migrate-sqlite#run-a-simple-migration)):

   ```shell shouldWrap
   pgloader sqlite://d1_export.db "postgresql://alex:endpoint=ep-cool-darkness-123456;AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require"
   ```

The simple run keeps SQLite's type affinities, so primary keys become `bigint` and dates stored as `TEXT` stay `text`. A `pgloader` load file with a `CAST` clause converts them to `serial` and `date`, and `reset sequences` makes auto-incrementing keys continue from the right value ([advanced migration](/docs/import/migrate-sqlite#advanced-migration-with-custom-casting), [verify sequences](/docs/import/migrate-sqlite#verify-sequences)).

## What changes in my Worker code?

The D1 binding (`env.DB.prepare(...)`) becomes a Postgres client. You can query through Hyperdrive with node-postgres or Postgres.js, or use the [Neon serverless driver](/docs/serverless/serverless-driver) over HTTP or WebSockets without Hyperdrive. With Hyperdrive, the Worker gets a connection string from its binding and queries with a driver such as node-postgres ([Cloudflare Workers guide](/docs/guides/cloudflare-workers)):

```ts
import { Client } from 'pg';

export default {
  async fetch(request, env, ctx) {
    const client = new Client({ connectionString: env.HYPERDRIVE.connectionString });
    await client.connect();
    const result = await client.query('SELECT * FROM books WHERE id = $1', [1]);
    ctx.waitUntil(client.end());
    return Response.json(result.rows);
  },
} satisfies ExportedHandler<Env>;
```

Three things usually need editing:

- **Parameters.** D1 uses SQLite's `?` and `?NNN` placeholders ([D1 prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/)). node-postgres uses `$1`, `$2`, and so on ([node-postgres queries](https://node-postgres.com/features/queries)).
- **SQLite-specific SQL.** Date functions, `INSERT OR REPLACE`, and other SQLite syntax need their Postgres equivalents, such as [`INSERT ... ON CONFLICT`](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT). SQLite's `LIKE` ignores case for ASCII characters and Postgres's doesn't, so use `ILIKE` where you relied on that ([Migrate from Turso](/docs/import/migrate-from-turso)).
- **Types your code reads back.** Columns `pgloader` cast to `boolean`, `date`, or `timestamptz` return those types instead of the integers or strings SQLite stored ([type mappings](/docs/import/migrate-sqlite#understanding-sqlite-and-postgres-data-types)).

If you use an ORM, switch its driver and dialect to Postgres and port the schema definitions, for example from SQLite tables to Postgres tables in Drizzle ([Drizzle with Neon](/docs/guides/drizzle)).

## How do I test the move before switching traffic?

Create a [branch](/docs/introduction/branching) of the migrated database in the Console, or with [`neon branches create`](/docs/cli/branches#create). The branch is a copy-on-write copy of your data, ready in under a second ([dev experience](/docs/get-started/dev-experience)), so you can run your test suite and fix SQL against real rows without touching the main branch. With Hyperdrive, the connection string lives in the Hyperdrive configuration, so create a second configuration with the branch's connection string and bind it to a preview Worker ([Cloudflare Workers guide](/docs/guides/cloudflare-workers)). When the tests pass, point production at the main branch and keep the D1 database until you've confirmed the switch.

## How other options compare

- **Staying on D1**: if the reason to move is the 10 GB limit and your data divides by customer, Cloudflare's suggested fix is to shard into more D1 databases, which keeps your SQL and the Workers binding unchanged ([D1 error list](https://developers.cloudflare.com/d1/observability/debug-d1/#error-list), [What can I do when a Cloudflare D1 database reaches the 10 GB limit?](/faqs/cloudflare-d1-10-gb-limit)).
- **Keeping D1 next to Postgres**: Cloudflare describes apps that combine its storage products, with Hyperdrive connecting to a hosted Postgres database ([storage options](https://developers.cloudflare.com/workers/platform/storage-options/)). You can move the tables that need Postgres first and keep the rest on D1 while you migrate.

Vendor details verified on 2026-12-03 against the linked pages.

<CTA title="Migrate SQLite to Neon" description="Map SQLite types to Postgres, run pgloader, and verify sequences." buttonText="Read the guide" buttonUrl="/docs/import/migrate-sqlite" />
