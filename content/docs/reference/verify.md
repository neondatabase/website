---
title: '@neon/verify'
subtitle: Postgres test helpers for races, statement counts, migration locks, and buffers read.
summary: >-
  @neon/verify is a set of helpers for your own tests against any Postgres
  database. race runs two or more calls against the same lock, countQueries
  counts the SQL statements a call sends, rehearseMigration measures how long a
  migration blocks writes and what deployed code can't use afterward, and
  buffersRead counts the buffers a query touches as a table grows. Use this page
  to pick a helper, install the package, and check each helper's options and
  return values.
tag: new
enableTableOfContents: true
updatedOn: '2027-01-01T14:06:48.888Z'
---

`@neon/verify` gives your tests a way to check things that ordinary assertions miss: a race between two writes, a query that sends one statement too many, a migration that locks a busy table, or a query that slows down as the table grows. The helpers run inside your tests and go through a [node-postgres](https://node-postgres.com) pool, so they work with any Postgres database. On Neon, give the tests a branch of their own, because the helpers write rows and, in one case, commit migrations.

<Admonition type="note">
The API can change before 1.0, so pin the version in your `package.json` and read the release notes before you upgrade.
</Admonition>

## When to use each helper

| Helper                                    | Use it to check                                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [`race`](#race)                           | Two calls that need the same lock can't both succeed. For example, two users can't take the last seat.                     |
| [`countQueries`](#countqueries)           | A call sends the same number of statements no matter how much data it returns, so there's no N+1 query.                    |
| [`rehearseMigration`](#rehearsemigration) | A migration doesn't block writes for long on a busy table, and the code that's already deployed still works after it runs. |
| [`buffersRead`](#buffersread)             | A query reads about the same number of buffers as its table grows, so it stays fast.                                       |

A helper that can't measure what it promises throws an [`InconclusiveError`](#inconclusiveerror). Its message says what to change in your test setup.

## Install

`@neon/verify` needs Node.js 20.19 or later, or Bun, and `pg` `^8.16.3`.

```sh
npm install pg
npm install --save-dev @neon/verify
```

## Set up a test database

The helpers write rows, so run them against a database that you can throw away. On Neon, create a branch. A new branch starts with the tables and rows of its parent. Run [`neon link`](/docs/cli/link) in your project directory first, or add `--project-id` to each command. Then run:

```sh
neon branches create --name test --no-secrets
neon env pull --branch test --file .env.test.local
```

`.env.test.local` holds credentials, so keep it out of Git. For other Postgres databases, set `DATABASE_URL` to a test database instead.

## Example

This example tests a workshop booking function. `book` takes a seat only when one is left. The test gives the last seat to two people at once and checks that only one of them gets it.

```ts
// book.ts
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/** Returns whether there was a seat left. */
export async function book(workshopId: number) {
  const { rowCount } = await pool.query(
    "UPDATE workshops SET seats = seats - 1 WHERE id = $1 AND seats > 0",
    [workshopId],
  );
  return rowCount === 1;
}
```

The test needs this table:

```sql
CREATE TABLE workshops (id serial PRIMARY KEY, seats int NOT NULL);
```

Create it on the `test` branch:

```sh
neon psql test -- -c "CREATE TABLE workshops (id serial PRIMARY KEY, seats int NOT NULL);"
```

Set up Vitest to load the test environment and allow 30 seconds per test. A race against a remote database can take longer than Vitest's default 5 seconds. This example uses Vitest 4, because Vitest 5 needs Node.js 22.12 or later. Set the package to ES modules so Vitest loads the config without a warning.

```sh
npm install --save-dev vitest@4
npm pkg set type=module
```

```ts
// vitest.config.ts
import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

if (existsSync(".env.test.local")) process.loadEnvFile(".env.test.local");

export default defineConfig({ test: { testTimeout: 30_000 } });
```

```ts
// book.test.ts
import { race } from "@neon/verify";
import { expect, test } from "vitest";
import { book, pool } from "./book";

test("the last seat goes to one person", async () => {
  const { rows } = await pool.query("INSERT INTO workshops (seats) VALUES (1) RETURNING id");
  const { id } = rows[0];
  const booked = await race(pool, {
    hold: (client) => client.query("SELECT 1 FROM workshops WHERE id = $1 FOR UPDATE", [id]),
    calls: [() => book(id), () => book(id)],
  });
  expect(booked.sort()).toEqual([false, true]);
});
```

Run the test with `npx vitest run`.

With Bun, run `bun add pg` and `bun add --dev @neon/verify @types/bun`. Bun loads `.env.test.local` on its own. Set the timeout with `setDefaultTimeout(30_000)` from `bun:test`, and run the test with `bun test`.

## `race`

```ts
race(pool, { hold, calls, timeoutMs? }): Promise<T[]>
```

`race` runs `calls` while `hold` keeps a lock that every call needs. It starts each call once the previous one is waiting on the lock, then releases the lock. The calls run at the same time, so a call that reads stale data before it reaches the lock fails the test.

| Option      | Type                                       | Description                                                                                  |
| ----------- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `hold`      | `(client: PoolClient) => Promise<unknown>` | Takes the locks that the calls contend on. Runs inside a transaction that `race` rolls back. |
| `calls`     | `(() => Promise<T>)[]`                     | Two or more functions to run at the same time. Each must wait on a lock that `hold` took.    |
| `timeoutMs` | `number`                                   | How long to wait for each call to reach the lock. Default `5000`.                            |

**Returns:** an array with the value that each call returned, in the same order as `calls`. If a call throws after the lock is released, `race` rejects with that error.

The calls can use another pool, or go through a server in another process, as long as they reach the same database. Each call must wait on its own connection, because Postgres doesn't say which call a waiting session belongs to. If the calls share `pool`, the pool needs one connection per call plus one for `hold`. If the pool is too small, `race` throws after half a second and names the connection count it needs.

## `countQueries`

```ts
countQueries(pool, call): Promise<number>
```

`countQueries` runs `call` and returns the number of SQL statements that it sent through `pool`. `BEGIN` and `COMMIT` count, and so does a statement that fails.

| Argument | Type                     | Description                              |
| -------- | ------------------------ | ---------------------------------------- |
| `pool`   | `Pool`                   | The node-postgres pool that `call` uses. |
| `call`   | `() => Promise<unknown>` | The code to measure.                     |

**Returns:** the statement count as a number.

Only statements that go through `pool` are counted. Statements sent by another pool or client aren't counted.

```ts
import { countQueries } from "@neon/verify";
import { expect, test } from "vitest";
import { pool } from "./book";
import { listTasks } from "./tasks"; // your own function that reads tasks through `pool`

test("listing tasks takes the same queries for 5 or 50", async () => {
  const small = await countQueries(pool, () => listTasks({ limit: 5 }));
  const large = await countQueries(pool, () => listTasks({ limit: 50 }));
  expect(large).toBe(small);
});
```

## `rehearseMigration`

```ts
rehearseMigration(pool, { migrations, transaction?, deployed? }): Promise<MigrationReport[]>
```

`rehearseMigration` runs your pending migrations and reports two things for each one: the tables whose writes the migration blocked, and the changes that the code deployed now can't handle.

<Admonition type="warning">
`rehearseMigration` commits the migrations. Point `pool` at a disposable copy of your database that holds realistic data, such as a new Neon branch, and connect directly, not through a pooler. The pool needs at least two connections.
</Admonition>

On Neon, `neon env pull` writes a `DATABASE_URL_UNPOOLED` variable for the direct connection, next to the pooled `DATABASE_URL`. The script below connects through it.

| Option        | Type                                       | Description                                                                                                         |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `migrations`  | `{ name: string; statements: string[] }[]` | The pending migrations, in the order they run.                                                                      |
| `transaction` | `"all" \| "each" \| "none"`                | How your migration tool wraps the migrations in transactions. Default `"all"`.                                      |
| `deployed`    | `Schema`                                   | The schema that the deployed code expects, from `readSchema(pool)`. Default: the schema before the first migration. |

A lock lasts until its transaction ends, so set `transaction` to match your tool:

| `transaction` | Meaning                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------- |
| `"all"`       | One transaction around every pending migration. Drizzle works this way. This is the default. |
| `"each"`      | One transaction per migration.                                                               |
| `"none"`      | No transaction. Use this for `CREATE INDEX CONCURRENTLY`, which can't run in a transaction.  |

**Returns:** one report per migration, in order:

| Field                   | Description                                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                  | The migration name.                                                                                                                                                           |
| `blocked`               | The write-blocking table locks that the migration took on tables that existed before the run. Each entry has `statement`, `table`, and `ms`, the time the lock was held.      |
| `blocked[].prolongedBy` | Present when later statements in the same transaction held the lock longer than the statement that took it. It holds the slowest of them: `migration`, `statement`, and `ms`. |
| `breaking`              | The changes that code written for the `deployed` schema can't use after the migration.                                                                                        |

Each `breaking` entry has a `change` and a `table`, and sometimes a `column`:

| `change`     | Meaning                                                       | Other fields           |
| ------------ | ------------------------------------------------------------- | ---------------------- |
| `"removed"`  | The table or column is gone.                                  | `column?`              |
| `"renamed"`  | The table or column has another name or schema.               | `column?`, `to`        |
| `"retyped"`  | The new type doesn't take or return every value the same way. | `column`, `from`, `to` |
| `"required"` | The column is `NOT NULL` with no default, and wasn't before.  | `column`               |

An entry without `column` is about the table. Names are the old ones, and a table outside `public` includes its schema. A new table, an optional column, a wider `varchar` or `numeric`, and a new enum value aren't reported. Changing `integer` to `bigint` is reported, because node-postgres returns a `bigint` as a string. Constraints, triggers, functions, and views aren't compared.

The example needs a `tasks` table on the `test` branch. The migration casts `status` to `int`, so its values must be numeric strings:

```sql
CREATE TABLE tasks (
  id serial PRIMARY KEY,
  workspace_id int NOT NULL,
  title text NOT NULL,
  status text NOT NULL
);
INSERT INTO tasks (workspace_id, title, status)
SELECT n % 50, 'Task ' || n, (n % 3)::text FROM generate_series(1, 1000) AS n;
```

```sh
neon psql test -- -c "CREATE TABLE tasks (id serial PRIMARY KEY, workspace_id int NOT NULL, title text NOT NULL, status text NOT NULL); INSERT INTO tasks (workspace_id, title, status) SELECT n % 50, 'Task ' || n, (n % 3)::text FROM generate_series(1, 1000) AS n;"
```

Save this as `rehearse.mjs` and run it with `node --env-file=.env.test.local rehearse.mjs`. It commits the migration, so run it once per test branch.

```js
// rehearse.mjs
import { Pool } from "pg";
import { rehearseMigration } from "@neon/verify";

const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED, max: 2 });

try {
  const reports = await rehearseMigration(pool, {
    migrations: [
      {
        name: "0008_task_status",
        statements: ["ALTER TABLE tasks ALTER COLUMN status TYPE int USING status::int"],
      },
    ],
  });
  console.dir(reports, { depth: null });
} finally {
  await pool.end();
}
```

It prints one report per migration, similar to this:

```text
[{
  name: "0008_task_status",
  blocked: [{ statement: "ALTER TABLE tasks …", table: "tasks", ms: 14012 }],
  breaking: [{ change: "retyped", table: "tasks", column: "status", from: "text", to: "integer" }],
}]
```

Some of these locks also block reads. The lock that `ALTER COLUMN ... TYPE` takes is one of them.

To rehearse pending migrations one call at a time, read the deployed schema once and pass it to each call. Otherwise, each call compares against the schema before its own migration, and a column that one migration adds and the next one renames isn't reported.

Replace the `rehearseMigration` call in `rehearse.mjs` with this loop. `pending` is an array of `{ name, statements }` objects, one for each migration that your tool hasn't applied yet.

```js
import { readSchema, rehearseMigration } from "@neon/verify";

const deployed = await readSchema(pool);
for (const migration of pending) {
  const reports = await rehearseMigration(pool, { migrations: [migration], deployed });
  console.dir(reports, { depth: null });
}
```

`rehearseMigration` doesn't report row locks that an `UPDATE` takes, because Postgres keeps those outside `pg_locks`. The `ms` values count only the time the server spent on each statement. A migration tool that runs far from the database holds its locks for each round trip too, so the real lock time can be longer. With `"none"`, the package wraps each statement that can run in a transaction in its own transaction, so its locks stay visible until the `COMMIT`. Only `CALL`, `DO`, and statements that can't run in a transaction, such as `CREATE INDEX CONCURRENTLY`, run outside one. Those are sampled about every 10 ms plus one round trip to the server, so a lock held for less than that can be missed.

If a statement fails, `rehearseMigration` throws `MigrationStatementError`. Its `migration` and `statement` properties name the failing statement, and `cause` holds the Postgres error.

## `buffersRead`

```ts
buffersRead(pool, { query, sizes, seed }): Promise<BuffersReadResult[]>
```

`buffersRead` seeds a table to each row count in `sizes` and reports how many buffers `query` touches at each size. Everything runs in one transaction that is rolled back.

| Option  | Type                                                                    | Description                                                                                |
| ------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `query` | `{ text: string; values?: unknown[] }`                                  | The query to measure. It runs under `EXPLAIN ANALYZE`, so a write in it is executed too.   |
| `sizes` | `number[]`                                                              | Row counts to measure at. Use at least two, as positive whole numbers in increasing order. |
| `seed`  | `(client: PoolClient, first: number, last: number) => Promise<unknown>` | Inserts rows `first` to `last`, both included.                                             |

**Returns:** one result per size, in order, each with `size` and `buffers`. `buffers` counts the 8 kB pages that the query touched, whether they were in cache or read from disk.

```ts
import { buffersRead } from "@neon/verify";
import { expect, test } from "vitest";
import { pool } from "./book";

test("the newest tasks stay cheap to read", async () => {
  const results = await buffersRead(pool, {
    query: { text: "SELECT * FROM tasks WHERE workspace_id = $1 ORDER BY id DESC LIMIT 10", values: [1] },
    sizes: [1_000, 10_000, 100_000],
    seed: (client, first, last) =>
      client.query(
        "INSERT INTO tasks (workspace_id, title, status) SELECT n % 50, 'Task', '0' FROM generate_series($1::int, $2::int) AS n",
        [first, last],
      ),
  });
  for (const { buffers } of results) expect(buffers).toBeLessThan(20);
});
```

The rows are rolled back, but Postgres keeps the space they used until the next vacuum. Run `buffersRead` against a test database, not one that other work depends on.

## `InconclusiveError`

`InconclusiveError` is thrown when a helper can't measure what it promises. The check didn't pass or fail. The test setup needs a change, and the error message says which one. For example, `race` throws it when the calls never wait on the lock that `hold` took.

Don't treat an `InconclusiveError` as a pass. Fix the setup and run the test again. Other errors, such as `MigrationStatementError` or a `TypeError` for invalid options, are thrown separately.

<NeedHelp/>
