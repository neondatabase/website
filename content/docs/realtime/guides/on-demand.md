---
title: 'Loading data on demand'
subtitle: 'Keep a live query in sync without downloading its whole result, and load rows as your app needs them.'
summary: >-
  Subscribe to a live query in on-demand mode so the client gets its change stream without the initial result, then load the rows you need with sealed subset reads. Covers sealing subsets on your backend, readSubset(), result-column metadata, cancellation, and reset handling.
enableTableOfContents: true
updatedOn: '2026-12-23T17:05:43.837Z'
---

By default, [subscribing](./subscribing) to a live query sends its whole result, then streams changes. With **query-driven sync**, you subscribe in on-demand mode instead. The client gets the query's changes but none of its rows up front, and loads the rows it needs in **subset reads**, when it needs them. One subscription keeps every row you've loaded live.

This page covers the on-demand primitives in `@neon/realtime`. Two higher-level APIs build on them and handle the subset reads for you:

- [Paginating live queries](./pagination): `subscribePaginated()` loads an ordered list one page at a time.
- [Query-driven sync with TanStack&nbsp;DB](./tanstack-on-demand): the queries in your components decide which rows load.

Use the primitives directly when neither fits, for example to load rows by a pattern of your own.

On-demand sync needs `@neon/realtime` 0.3.0 or later. The Drizzle, Kysely, and React packages need 0.3.0, and `@neon/realtime-tanstack` needs 0.4.0.

## How on-demand sync works

There are two kinds of query:

- **The parent query** is the live query you [define and seal](./queries) on your backend, as usual. It decides every row the client is allowed to see. It must be an unordered collection: no top-level `ORDER BY`, `LIMIT`, or `OFFSET`. A parent with a top-level `ORDER BY` or `LIMIT` puts an on-demand subscription into the `error` state.
- **A subset** is a read from the parent. It selects from a reserved relation named `__parent` and can add filtering, ordering, `LIMIT`, and `OFFSET`. A subset's filters apply on top of the parent's, so a subset can only return rows the parent already allows. Your backend seals each subset too.

The client first subscribes to the parent in on-demand mode. From then on, it receives every change to the parent, including changes to rows it hasn't loaded. To load rows, it calls `readSubset()` on that subscription with a sealed subset. You can call `readSubset()` right after subscribing: the read waits until the subscription is admitted.

<Admonition type="important" title="Put access restrictions in the parent query">
An on-demand subscription receives the parent's complete change stream, including changes to rows that no subset has loaded. Subsets can't narrow what the client receives, so every row access restriction belongs in the parent query.
</Admonition>

## Seal the parent and its subsets

On your backend, wrap the authorized parent in a query handle with `realtime.query()`. The handle seals the parent with `seal()` and seals subsets with `sealSubset()`:

```ts filename="server.ts"
import { createRealtime, rawSql } from '@neon/realtime/server';

const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  db: 'neondb',
});

interface Message {
  id: number;
  body: string;
}

// Inside an authenticated request handler:
const query = realtime.query(
  rawSql<Message>('SELECT id, body FROM messages WHERE channel_id = $1', [channelId])
);

const sealedQuery = await query.seal();
const sealedSubset = await query.sealSubset(
  rawSql('SELECT * FROM __parent WHERE id > $1 ORDER BY id LIMIT $2', [afterId, 50])
);
```

`query.seal()` works like calling `realtime.seal()` with the original query definition. Keep the handle on your backend. Both sealed values are JSON, so you return them to the client like any sealed query. Each call issues fresh credentials.

A few rules for subsets:

- A subset selects the parent's full output from `__parent`. Its placeholders start at `$1`, independently of the parent's.
- A sealed subset is bound to the exact parent it was sealed from. It can't be used to subscribe to or renew a query.
- Sealing doesn't parse the subset SQL. The service checks the subset's structure when the client reads it, and rejects reads of anything other than `__parent`.
- A sealed subset can be read again until it expires, including after the parent is renewed.

The [Drizzle](https://github.com/neondatabase/neon-pkgs/tree/main/packages/realtime-drizzle#subset-queries) and [Kysely](https://github.com/neondatabase/neon-pkgs/tree/main/packages/realtime-kysely#subset-queries) adapters also build subsets as typed queries over the parent.

### Serve the parent and subsets from one endpoint

`createQueryHandler()` lets one endpoint seal both. Authenticate the request and build the authorized parent first, then hand the request body to the handler:

```ts filename="app/api/messages/live/route.ts"
import { createQueryHandler, rawSql } from '@neon/realtime/server';

interface PageDemand {
  afterId: number | null;
  limit: number;
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  const query = realtime.query(messagesFor(user));

  const handle = createQueryHandler(query, {
    async sealSubset(input: PageDemand) {
      const { afterId, limit } = parsePageDemand(input);
      const subsetQuery =
        afterId === null
          ? rawSql('SELECT * FROM __parent ORDER BY id LIMIT $1', [limit])
          : rawSql('SELECT * FROM __parent WHERE id > $1 ORDER BY id LIMIT $2', [afterId, limit]);
      return [await query.sealSubset(subsetQuery)];
    },
  });

  return Response.json(await handle(await request.json()));
}
```

`requireUser`, `messagesFor`, and `parsePageDemand` are your own functions. The demand comes from the client, so treat it as untrusted: `parsePageDemand` must validate it and enforce your limits. The type annotation doesn't validate anything at runtime.

The handler accepts two request bodies:

| Request body                 | What it does                    |
| ---------------------------- | ------------------------------- |
| `{ type: "query" }`          | Seals the parent                |
| `{ type: "subset", demand }` | Calls your `sealSubset(demand)` |

`sealSubset` returns a non-empty array of sealed subsets. If you call `createQueryHandler(query)` without `sealSubset`, a subset request throws a `QueryRequestError` with code `SUBSETS_NOT_SUPPORTED`. An invalid body throws one with code `INVALID_QUERY_REQUEST`. Status codes and the response itself are up to your endpoint.

On the client, `createQuerySealer()` builds those request bodies and sends them through a function you provide:

```ts filename="client.ts"
import { createQuerySealer } from '@neon/realtime/client';

const sealer = createQuerySealer<Message, PageDemand>(async (body, { signal }) => {
  const response = await fetch('/api/messages/live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error('Could not seal request');
  return response.json();
});

const sealedQuery = await sealer.seal();
const [sealedSubset] = await sealer.sealSubset({ demand: { afterId: null, limit: 50 } });
```

Both helpers are optional. Separate endpoints or framework server functions work too.

## Subscribe in on-demand mode

Pass `mode: "on-demand"` when you subscribe. The subscription starts receiving the parent's changes without downloading its result:

```ts
const subscription = client.subscribe(sealedQuery, { mode: 'on-demand' });

subscription.onUpdate((update) => {
  if (update.type === 'reset') {
    clearRowsAndLoadedSubsets();
    return;
  }
  applyChanges(update.changes);
});
```

Your app owns the loaded rows, so an on-demand subscription doesn't keep a materialized result:

- `onUpdate` receives only `changes` and `reset` updates, never a `rows` update. Changes are only upserts and removals, never moves.
- `materialize: true` and `initialData` aren't allowed in this mode. TypeScript and the SDK both reject them.

The default mode, `"eager"`, keeps the behavior described in [Subscribing to queries](./subscribing).

## Load rows with readSubset()

Call `readSubset()` with a sealed subset to load its rows:

```ts
const { subsetId, snapshot } = await subscription.readSubset(sealedSubset);
// snapshot: { rowCount, lastRow }
```

The rows arrive through `onUpdate`, as one `changes` batch of upserts. Apply the whole batch at once: it holds the subset's rows followed by any newer changes that arrived during the read. For that update, `update.batch.source` is `"subset"` and `update.batch.subsetId` matches the `subsetId` that `readSubset()` returns. Ordinary changes have `update.batch.source` set to `"stream"`.

A subset only adds rows. A row that's missing from a subset stays in your cache until a change removes it.

`readSubset()` resolves once that batch has been delivered to your `onUpdate` listeners, even when the subset is empty. It doesn't wait for asynchronous work the listeners start. The `snapshot` describes the subset's own SQL result, before newer changes were applied:

- `rowCount` is the number of rows the subset returned.
- `lastRow` is the last row in SQL result order, or `null` for an empty result. With a deterministic `ORDER BY`, it's the row to continue from when you load the next chunk. An unordered subset has no reliable last row.

Each read gets a fresh `subsetId`, even when you read the same sealed subset again. Reads on one subscription run one at a time, in the order you call them.

## Inspect result columns

`subscription.getColumns()` returns the query's result columns without loading any rows. It works for eager and on-demand subscriptions:

```ts
const columns = subscription.getColumns();
// [{ name: 'id', type_oid: 23, typmod: -1, codec: 'pg_text' }, ...]
```

Each entry has a `name`, `type_oid`, `typmod`, and `codec`. The list covers the query's output columns, including aliases and computed outputs, so it can differ from the table's schema.

It returns `undefined` before the subscription is admitted, while it reconnects, during re-admission after its sealed query expires, and after it fails or closes. The columns are available once the status is `live`.

## Cancel a read

Pass an `AbortSignal` to stop waiting for a read:

```ts
const controller = new AbortController();
const read = subscription.readSubset(sealedSubset, { signal: controller.signal });

controller.abort(); // read rejects, and its rows are discarded
```

Aborting only cancels the read locally. The query keeps running on the backend, and later reads on that subscription wait until it ends. Subset reads have no separate timeout: they follow the Postgres `statement_timeout`, so if that's disabled, a stalled read can block later reads indefinitely.

To recover from a stalled read, replace the subscription:

```ts
subscription.unsubscribe();
const replacement = client.subscribe(sealedQuery, { mode: 'on-demand' });
```

The replacement is a new subscription. Attach your `onUpdate` listener and [renewal](./subscribing#renew-the-sealed-query) again, clear the rows and loaded-subset records you kept for the old one, and load the subsets you need.

## Handle errors, resets, and reconnects

- **A failed read** rejects only that read. The subscription stays live, and you can retry.
- **A reset or lost stream continuity** rejects any reads in progress and sends a `reset` update. Clear your cached rows and your record of loaded subsets, then load the subsets you need again.
- **Closing the subscription** rejects any reads in progress.

Renew an on-demand subscription the same way as an eager one, with a `sealer` and `autoRenew()`. See [Renew the sealed query](./subscribing#renew-the-sealed-query). For error details and debugging, see [Handle errors](./subscribing#handle-errors).

<Admonition type="note" title="Subset filters and parent computations">
Subset reads use PostgreSQL security-barrier semantics. When a subset uses a leakproof predicate on a computed column, PostgreSQL can evaluate that computation before the parent's access filter. Make sure the parent's functions, casts, and computed outputs can't reveal unauthorized values through errors or side effects.
</Admonition>

## Next steps

- [Paginating live queries](./pagination) loads an ordered list page by page on one on-demand subscription.
- [Query-driven sync with TanStack&nbsp;DB](./tanstack-on-demand) loads the rows your TanStack&nbsp;DB queries need.

## Examples

- [Infinite scroll with TanStack DB](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack-on-demand)
- [Live pagination](https://github.com/neondatabase/examples/tree/main/realtime/with-live-pagination)

<NeedHelp/>
