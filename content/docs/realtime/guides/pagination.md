---
title: 'Paginating live queries'
subtitle: 'Load a live, ordered list one page at a time, and keep every loaded row in sync.'
summary: >-
  Use subscribePaginated() and loadNextPage() to load a live query page by page. Covers sealing pages on your backend, declarative and custom ordering, the snapshot, live updates, the end of the list, error recovery, and resets.
enableTableOfContents: true
updatedOn: '2026-12-23T17:05:45.843Z'
---

`client.subscribePaginated()` keeps one ordered, live list and loads it a page at a time. It opens a single subscription, and each call to `loadNextPage()` extends the loaded range by one page. When a row is inserted or deleted above a page, the rows shift across page boundaries in the same update, so a row never shows on two pages or on none. You'd get those glitches with a separate live query per page, since each page would update on its own.

Pagination needs `@neon/realtime` 0.3.0 or later. It's built on [query-driven sync](./on-demand): the paginated subscription subscribes to the parent query in on-demand mode, and each page is a sealed subset of that parent. Every rule for parent queries and subsets applies here too, including putting all access restrictions in the parent. If you use TanStack&nbsp;DB, use [query-driven sync with TanStack&nbsp;DB](./tanstack-on-demand) instead.

## Seal pages on your backend

Your backend seals the parent query and each page. `createPaginationSubsetSealer()` turns a page request from the client into subset SQL over the parent, and `createQueryHandler()` serves the parent and its pages from one endpoint:

```ts filename="lib/tasks.ts"
export interface Task {
  id: number;
  title: string;
  priority: number | null;
}
```

```ts filename="app/api/tasks/live/route.ts"
import {
  createPaginationSubsetSealer,
  createQueryHandler,
  createRealtime,
  rawSql,
} from '@neon/realtime/server';
import type { Task } from '@/lib/tasks';

const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  db: 'neondb',
});

export async function POST(request: Request) {
  const user = await requireUser(request);
  const query = realtime.query(
    rawSql<Task>('SELECT id, title, priority FROM tasks WHERE owner_id = $1', [user.id])
  );

  const sealSubset = createPaginationSubsetSealer(query, {
    validate(demand) {
      if (demand.limit > 100) throw new Error('Requested limit exceeds 100');
    },
  });
  const handle = createQueryHandler(query, { sealSubset });

  return Response.json(await handle(await request.json()));
}
```

`requireUser` is your own function. Authentication, transport, and status codes are up to your endpoint.

The page request comes from the client, so the helper treats it as untrusted. It checks the request's structure, that each ordering column uses a supported type, and that each cursor value matches its type. It binds the cursor values as parameters and keeps every column of the parent's output. The client's page size is only a request: the helper has no maximum of its own, so enforce yours in `validate`. `validate` receives the checked request and rejects it by throwing. It can be `async`.

## Subscribe and load pages

On the client, `createQuerySealer()` sends the sealing requests to your endpoint, and `createPaginationOrdering()` describes the order of the list:

```ts filename="tasks.ts"
import {
  createPaginationOrdering,
  createQuerySealer,
  createRealtimeClient,
  type PaginationDemand,
} from '@neon/realtime/client';
import type { Task } from '@/lib/tasks';

const client = createRealtimeClient({ url: import.meta.env.VITE_NEON_REALTIME_URL });

const sealer = createQuerySealer<Task, PaginationDemand>(async (body, { signal }) => {
  const response = await fetch('/api/tasks/live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error('Could not seal request');
  return response.json();
});

const ordering = createPaginationOrdering<Task>([
  { column: 'priority', direction: 'desc', nulls: 'last' },
  { column: 'id' },
]);

const tasks = client.subscribePaginated({ pageSize: 50, ordering, sealer });

const stopObserving = tasks.onChange((snapshot) => {
  renderTasks(snapshot.data);
  renderLoading(snapshot.isLoadingNextPage, snapshot.nextPageError);
});
const stopRenewing = tasks.autoRenew();

await tasks.loadNextPage(); // loads the first page

// When the user wants more. A failed page rejects, and the
// onChange listener above also shows it through nextPageError.
await tasks.loadNextPage().catch(() => {});

// When you're done:
stopObserving();
stopRenewing();
tasks.unsubscribe();
```

`renderTasks` and `renderLoading` are your own UI code.

`subscribePaginated()` returns right away, in the `connecting` state, and seals the parent through `sealer.seal`. No rows load until you call `loadNextPage()`. Each call loads the page after the last one, and two calls at the same time share one load. `loadNextPage()` resolves once the page is in the snapshot and your `onChange` listeners have run. It doesn't wait for asynchronous work your listeners start. If the page fails, the promise rejects with the error.

`autoRenew()` keeps the parent's sealed query fresh, the same way it does for other subscriptions. You can call it right away. See [Renew the sealed query](./subscribing#renew-the-sealed-query).

## Read the snapshot

`onChange` and `getSnapshot()` give you the same snapshot object. It's stable between changes, so it works with React's `useSyncExternalStore` and similar stores.

| Field               | What it holds                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `data`              | The loaded rows, in your ordering. Empty until the first page loads.                       |
| `status`            | The subscription status, such as `connecting` or `live`.                                   |
| `error`             | The subscription's error, if it failed.                                                    |
| `isLoadingNextPage` | `true` while a page is loading.                                                            |
| `hasNextPage`       | `undefined` until a page loads, `true` while more rows may follow, and `false` at the end. |
| `nextPageError`     | The error from the last failed page load, if any.                                          |

## How live changes affect loaded rows

Loaded rows stay live. Inserts, updates, and deletes inside the loaded range show up in `data` as they happen, in the right position. A row can move, and the range can shrink when rows are deleted. A row that sorts after the last loaded row doesn't appear until a page loads it.

A page shorter than `pageSize` marks the end of the list. `hasNextPage` turns `false`, the whole list is loaded, and new rows appear in `data` wherever they sort, without another `loadNextPage()`.

The next page always continues after the last row of the previous page as it was loaded, even if that row has since changed or been deleted. Changes that arrive before the first page loads are discarded.

## Recover from errors and resets

- **A failed page** rejects that `loadNextPage()` call and keeps the rows you already loaded, which stay live. `nextPageError` holds the same error. Call `loadNextPage()` again to retry from the same place.
- **A reset** clears the loaded rows and the saved position, cancels any page in progress, and sets `hasNextPage` back to `undefined`. Call `loadNextPage()` to load the list again from the start.

## Choose an ordering

The ordering must give every row a unique position. End it with a unique column, such as the primary key, to break ties. If two rows can tie on every ordering column, pagination can skip rows at a page boundary. The SDK can't check uniqueness for you.

With `createPaginationOrdering()`:

- Each column must be in the parent's output. Aliases and computed outputs work, and TypeScript checks the names against your row type.
- `direction` defaults to `asc`. `nulls` defaults to `last` for ascending columns and `first` for descending ones.
- Ordering columns can be Postgres `bool`, `int2`, `int4`, `text`, `varchar`, or `uuid`, with the SDK's default decoding. The SDK reads each column's type from the query's result columns and sends it with the page request, so you don't declare types twice.
- Text sorts with the `C` collation (Unicode code-point order), whatever your database's locale is. UUIDs use native Postgres UUID ordering.

Pass the page request from the client to `createPaginationSubsetSealer()` unchanged. The helper and the client have to agree on the comparison for pages to line up.

### Use a custom ordering

For other column types, locale-aware sorting, custom result parsers, or a page request of your own, pass `compare` and `createDemand` instead of the helper:

```ts
const tasks = client.subscribePaginated({
  pageSize: 50,
  ordering: {
    compare: (a, b) => a.id - b.id,
    createDemand: ({ after, limit }) => ({
      afterId: after?.id ?? null,
      limit,
    }),
  },
  sealer: pageSealer,
});
```

`createDemand` receives the last row of the previous page (`null` for the first page) and the page size. Its result is the demand your backend's `sealSubset` receives, so `pageSealer` here is a `createQuerySealer<Task, PageDemand>()` sealer, where `PageDemand` is `{ afterId: number | null; limit: number }`. Your backend must seal SQL with the same total order as `compare`. For this ordering, that's `SELECT * FROM __parent WHERE id > $1 ORDER BY id LIMIT $2`, without the `WHERE` clause for the first page. The [shared endpoint example](./on-demand#serve-the-parent-and-subsets-from-one-endpoint) in Loading data on demand seals exactly this demand. Each page should return `limit` rows unless no more rows remain, since a short page means the end of the list.

### Start from a sealed query

If you already have a sealed parent query, for example one your server sealed for [server-side rendering](./ssr), pass it first:

```ts
const tasks = client.subscribePaginated(sealedQuery, {
  pageSize: 50,
  ordering,
  sealer: { sealSubset: sealer.sealSubset },
});
```

In this form, the sealer needs only `sealSubset`, unless you also call `autoRenew()`.

## What the paginated subscription doesn't do

Loading is forward-only, one page after another. There's no jump to an arbitrary page, no unloading of old pages, and no automatic loading on scroll. Build those in your app, for example by calling `loadNextPage()` from an intersection observer.

## Examples

- [Live pagination](https://github.com/neondatabase/examples/tree/main/realtime/with-live-pagination)

<NeedHelp/>
