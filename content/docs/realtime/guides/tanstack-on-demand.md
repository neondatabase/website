---
title: 'Query-driven sync with TanStack DB'
subtitle: 'Load only the rows your TanStack DB queries need, and keep them live.'
summary: >-
  Configure an on-demand TanStack DB collection with @neon/realtime-tanstack. Seal TanStack's loading demand on your backend with createSubsetSealer, and query the collection with local live queries and useLiveInfiniteQuery. Covers caching, filter changes, errors, and resets.
enableTableOfContents: true
updatedOn: '2026-12-23T17:05:47.624Z'
---

A [TanStack DB collection](./reactivity#tanstack-db) syncs a whole live query by default. You seal a broad query, the collection downloads its result, and your local queries filter and sort those rows. That works until the query returns more rows than the client should hold.

An **on-demand collection** starts empty. TanStack DB works out which rows its local queries need. The collection asks your backend to seal a subset for that demand and loads only those rows. Loaded rows stay live: changes from the database keep updating them.

Query-driven sync needs `@neon/realtime-tanstack` 0.4.0 or later with `@neon/realtime` 0.3.0 or later.

## How it works

An on-demand collection subscribes to its sealed query in [on-demand mode](./on-demand). That query is the **parent**. It decides every row the client is allowed to see, and it must be unordered: no top-level `ORDER BY`, `LIMIT`, or `OFFSET`.

When a local query needs rows, TanStack DB plans a **demand**: the filter, ordering, and limit that query needs. The collection sends the demand to your backend, which turns it into a subset of the parent and seals it. The collection then reads the sealed subset and adds its rows. You don't write subset SQL.

<Admonition type="important" title="Put access restrictions in the parent query">
The collection's subscription receives the parent's changes, including changes to rows that no local query has loaded. A subset can't narrow what the client is allowed to see, so every access restriction belongs in the parent query.
</Admonition>

## Seal the parent and its subsets

On your backend, authenticate the request, build the parent query, and wrap it in a query handle with `realtime.query()`. `createSubsetSealer()` from `@neon/realtime-tanstack/server` turns the demand the collection sends into a sealed subset of that parent. `createQueryHandler()` serves the parent and its subsets from one endpoint:

```ts filename="server.ts"
import { createQueryHandler, createRealtime } from '@neon/realtime/server';
import { drizzleAdapter } from '@neon/realtime-drizzle';
import { createSubsetSealer } from '@neon/realtime-tanstack/server';
import { eq } from 'drizzle-orm';

import { db } from './db';
import { todos } from './schema';

const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  db: 'neondb',
  adapter: drizzleAdapter(),
});

export async function POST(request: Request) {
  const user = await requireUser(request);

  // The parent: every todo this user may see, with no ORDER BY or LIMIT
  const query = realtime.query(
    db
      .select({ id: todos.id, title: todos.title, completed: todos.completed })
      .from(todos)
      .where(eq(todos.ownerId, user.id))
  );

  const sealSubset = createSubsetSealer(query, {
    validate(demand) {
      if (demand.limit !== undefined && demand.limit > 500) {
        throw new Error('Expected a limit of at most 500');
      }
    },
  });

  const handle = createQueryHandler(query, { sealSubset });
  return Response.json(await handle(await request.json()));
}
```

`requireUser` is your own authentication function. The handler seals the parent for a `{ type: "query" }` request body and calls `sealSubset` for a `{ type: "subset", demand }` body. See [Serve the parent and subsets from one endpoint](./on-demand#serve-the-parent-and-subsets-from-one-endpoint) for the request bodies and errors.

`createSubsetSealer()` decodes and checks the demand, binds every literal as a query parameter, and keeps all of the parent's output columns. It works with raw SQL, Drizzle, and Kysely parents.

The demand comes from the client, so treat it as untrusted. A subset can only return rows from the parent, so the parent query is what bounds a read. Scope it to the rows this user may load.

The optional `validate` hook adds your own policy. It receives the decoded demand and rejects it by throwing, and it can't change what gets sealed. This example rejects a demand whose `limit` is over 500. That isn't a cap on total rows: a read with no `limit` still returns every matching row in the parent. Keep the rule loose enough for TanStack DB's normal loads:

- An ordered query with a limit also sends a read with no `limit`, for the rows that tie with the last row of its window.
- A window that grows, as with `useLiveInfiniteQuery()`, continues with cursor reads.

A rule that requires a `limit` or rejects `demand.cursor` blocks these reads, and the queries that need them never load.

## Create the collection

On the client, `createQuerySealer()` from `@neon/realtime/client` sends requests to that endpoint. It gives you a `seal()` function for the parent and a `sealSubset()` function for subsets:

```ts filename="sealer.ts"
import { createQuerySealer } from '@neon/realtime/client';

export interface Todo {
  id: number;
  title: string;
  completed: boolean;
}

export const sealer = createQuerySealer<Todo>(async (body, { signal }) => {
  const response = await fetch('/api/todos/live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error('Could not seal request');
  return response.json();
});
```

The sealer forwards the demand as JSON, unchanged. The abort signal stays on the client.

Then create the collection. Set `syncMode: "on-demand"` and pass the sealer's two functions:

```ts filename="collection.ts"
import { createRealtimeClient, realtimeCollectionOptions } from '@neon/realtime-tanstack';
import { BTreeIndex, createCollection } from '@tanstack/db';

import { sealer } from './sealer';

const client = createRealtimeClient({ url: import.meta.env.VITE_NEON_REALTIME_URL });

export const todosCollection = createCollection(
  realtimeCollectionOptions({
    id: 'todos',
    client,
    query: await sealer.seal(),
    syncMode: 'on-demand',
    refreshQuery: sealer.seal,
    sealSubset: sealer.sealSubset,
    getKey: (todo) => todo.id,
    autoIndex: 'eager',
    defaultIndexType: BTreeIndex,
  })
);
```

- `refreshQuery` renews the parent when its sealed query expires, as it does for an [eager collection](./reactivity#create-the-collection).
- `sealSubset` receives `{ demand, signal }` and returns a non-empty array of sealed subsets. You can write it yourself to call a separate route or a server function instead of the shared endpoint.
- `autoIndex` and `defaultIndexType` are TanStack DB options. TanStack DB recommends an index for ordered on-demand windows.

`createRealtimeClient` from `@neon/realtime-tanstack` creates a standard Realtime client with parsers suited to TanStack DB. See [Match row values to Postgres](#match-row-values-to-postgres).

The collection is `ready` once the service admits its subscription, before any rows load.

## Query the collection

Query the collection with TanStack DB's live queries, as you would an eager collection. Each query's filter, ordering, and limit become its demand. This component shows the 50 most recent open todos:

```tsx filename="OpenTodos.tsx"
import { eq, useLiveQuery } from '@tanstack/react-db';

import { todosCollection } from './collection';

export function OpenTodos() {
  const { data } = useLiveQuery((q) =>
    q
      .from({ todo: todosCollection })
      .where(({ todo }) => eq(todo.completed, false))
      .orderBy(({ todo }) => todo.id, 'desc')
      .limit(50)
  );

  return (
    <ul>
      {data.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  );
}
```

TanStack DB evaluates the query locally, and Postgres evaluates the subset it loads. For a query with `orderBy` and `limit`, the two must order rows the same way, or the local window can differ from the rows loaded. Numeric and boolean columns order the same way in both. Text, `numeric`, and floating-point columns can differ. See [Match row values to Postgres](#match-row-values-to-postgres).

## Load more as the user scrolls

`useLiveInfiniteQuery()` from `@tanstack/react-db` shows a growing window of an ordered query. Each call to `fetchNextPage()` extends the window by `pageSize` rows, and the collection loads the rows the larger window needs:

```tsx filename="TodoList.tsx"
import { eq, useLiveInfiniteQuery } from '@tanstack/react-db';

import { todosCollection } from './collection';

export function TodoList({ completed }: { completed: boolean }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useLiveInfiniteQuery(
    (q) =>
      q
        .from({ todo: todosCollection })
        .where(({ todo }) => eq(todo.completed, completed))
        .orderBy(({ todo }) => todo.id, 'desc'),
    { pageSize: 20 }
  );

  return (
    <>
      <ul>
        {data.map((todo) => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
      {hasNextPage && (
        <button disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? 'Loading' : 'Load more'}
        </button>
      )}
    </>
  );
}
```

The query needs an `orderBy`. `hasNextPage` is `false` when no matching rows remain past the current window. For infinite scroll, call `fetchNextPage()` from an `IntersectionObserver` near the end of the list, as the [infinite scroll example](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack-on-demand) does.

If a load fails, `fetchNextPage()` still resolves. See [Handle errors and resets](#handle-errors-and-resets).

## Caching and filter changes

The collection is a cache of every row it has loaded:

- **Rows stay cached** when a query stops needing them, for example when a component unmounts. The collection doesn't evict them yet.
- **Changing a filter starts a new query.** In the example above, a new `completed` value gives the query a new filter. TanStack DB plans a new demand, and the collection loads the rows that filter needs. The window starts again at the first page.
- **Identical demand is reused.** If a query asks for a filter, ordering, and limit the collection has already loaded, the collection doesn't seal or read that subset again.
- **Loaded rows stay live.** Changes to rows the collection has loaded update them, and deletes remove them. A new row that matches an active query shows up in it. Once the collection has started its first subset load, a live insert or update to any row in the parent also adds that row, even one no query loaded. Your local queries filter it like any other row.

## Match row values to Postgres

`createRealtimeClient` from `@neon/realtime-tanstack` applies the `tanstackParsers` preset:

| Postgres type              | Value in the collection             |
| -------------------------- | ----------------------------------- |
| `int8`                     | `bigint`                            |
| `timestamp`, `timestamptz` | Postgres text, with microseconds    |
| `date`                     | Postgres text, such as `2026-12-21` |
| `numeric`, `decimal`       | string                              |

Other types keep the core client's defaults. Pass `parsers` to override individual types. If you create the client with `@neon/realtime/client` instead, pass `parsers: tanstackParsers` yourself.

The preset doesn't change the sealed query's TypeScript row type. Declare row types, optimistic values, and initial data with the same values. With Drizzle, declare `bigint` columns with `mode: "bigint"` and date and time columns with `mode: "string"`.

These values also keep local ordering close to Postgres ordering, with some exceptions:

- `numeric` values are strings, so TanStack DB sorts them as text while Postgres sorts them as numbers.
- Text ordering and string functions can differ from your database's collation. Set `stringSort: "lexical"` in the `orderBy` options for text columns. It doesn't change the database collation.
- Timestamps sort correctly as text only when they use the same format and offset. Realtime sends them in UTC.

For an ordered, limited query, order by a column that sorts the same way in both, such as an integer key.

## Handle errors and resets

- **A failed subset load** fails the query that needed it. Cached rows stay in the collection, and the subscription stays live. To retry, create the query again, for example by remounting the component that runs it. In this release, `fetchNextPage()` resolves even when its load fails, so you can't catch the error from it.
- **A dropped connection** keeps the collection `ready` with its rows while it reconnects, and reports the interruption in `collection.health.failureReason`. If the stream picks up where it left off, the loaded rows stay.
- **A reset** clears the loaded rows and their records. TanStack DB then requests the rows that active queries still need.
- **A terminal error** before the collection is ready puts it in the `error` state. After it's ready, the collection keeps its last rows and reports the error in `collection.health.error`.

## Write optimistically

Mutations work the same as on an eager collection. Have your write endpoint return the Postgres transaction ID and wait for it with `collection.utils.awaitTxId()`. It also confirms transactions for rows no query has loaded. See [Optimistic mutations](./mutations#with-tanstack-db-collections).

## Examples

- [Infinite scroll with TanStack DB](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack-on-demand): a shared todo list that loads 20 todos at a time, with filters and live updates.

<NeedHelp/>
