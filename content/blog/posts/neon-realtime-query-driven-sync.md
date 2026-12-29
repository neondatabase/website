---
title: 'Let your queries decide what to load: Neon Realtime now supports query-driven sync'
description: >-
  Your queries determine which rows to load as you switch views, change filters,
  or scroll, and Neon Realtime keeps them in sync
excerpt: >-
  With query-driven sync, the queries you write for your UI also decide which
  rows get loaded from Postgres. One Neon Realtime subscription keeps everything
  you've loaded live, so you can build live pagination, filters, and infinite
  scroll over large datasets without downloading them upfront.
date: '2026-12-23T12:00:00'
category: product
categories:
  - product
authors:
  - sam-willis
  - kevin-de-porre
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/cover.jpg
  alt: 'Neon Realtime now supports query-driven sync: loading the full result upfront sends 100,000 rows, while an on-demand load sends 20 live rows'
isFeatured: false
seo:
  title: Query-driven sync in Neon Realtime - Neon
  description: >-
    Neon Realtime query-driven sync loads only the Postgres rows your queries
    need and keeps them live. See how live pagination works in two demos.
  keywords: []
  noindex: false
  ogTitle: 'Let your queries decide what to load: Neon Realtime now supports query-driven sync'
  ogDescription: >-
    Neon Realtime query-driven sync loads only the Postgres rows your queries
    need and keeps them live. See how live pagination works in two demos.
  image: https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/social.jpg
---

![Neon Realtime now supports query-driven sync: loading the full result upfront sends 100,000 rows, while an on-demand load sends 20 live rows](https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/cover.jpg)

With query-driven sync, the queries you write for your UI also decide which rows get loaded from Postgres. One Neon Realtime subscription keeps everything you've loaded live, so you can build live pagination, filters, and infinite scroll over large datasets without downloading them upfront.

Picture an app with live data, like a project management tool. The data on screen is always changing, and there are two things behind that:

- You asked to see something else, e.g. you went to the next page of tasks
- Someone on your team updated a task, e.g. they marked it as done while you were looking at it

The first scenario is a regular fetch: someone opens a page of tasks or picks a filter, and your app runs a query like `WHERE project_id = 7 ORDER BY id DESC LIMIT 20` against Postgres. You might also cache the result with something like [TanStack Query](https://tanstack.com/query/latest), so going back to the previous page of tasks doesn't mean waiting again.

The second one is what makes the app live: when a teammate updates a task, it should change on your screen without you refreshing. You can do this with [Neon Realtime](https://neon.com/docs/realtime/overview), which allows you to subscribe to a SQL query. Realtime sends you the full result, and then it streams changes to that result as they're committed to Postgres.

The hardest part is handling both scenarios at once.

## Build live views over large Postgres datasets without downloading everything upfront

What we mean is this:

- A fetch gives you a snapshot: you run a query and Postgres returns the 20 tasks, but these won't update on their own
- Subscribing to a query via Realtime will make it stay up to date, but since this is tied to one specific query, as soon as someone changes the filter or goes to the next page of tasks, we have a problem: that'll be a different query with a different set of rows to load and keep live

To make things worse, say that instead of a fresh project management tool with a few tasks, you now have five years of project history to load and 100,000 tasks. You have two ways to approach this:

1. You could open a new Realtime query subscription for every page of tasks, filter and view. Every query would load the rows it needs, but they would quickly add up, and many of them overlap. For example, the same task might be in "my overdue tasks" and in the task list for its project, so it's now part of two separate results. But each result updates independently. So for a moment, one view can show the task as done while the other still shows it as open, and it's up to your app to reconcile them.
2. You could open a single Realtime subscription to every task in the workspace. This is lovely to build with - there's one copy of each task in the browser, and a new view is just another query over local data. But a subscription starts by sending the full result, so you'd be downloading 100,000 tasks to show someone the six they have due today.

We wanted the simplicity of the second approach without the giant download, so we've built [query-driven sync](https://neon.com/docs/realtime/guides/on-demand) into Neon Realtime. With query-driven sync, the queries you write for your UI also decide which rows get loaded from Postgres, without having to write separate code to fetch them. Continuing with the project management app example, here's how it would work:

- **One subscription now covers every task in the workspace:** whenever someone adds, edits or deletes a task, Neon Realtime sends that change to the browser through this subscription. The 100,000 tasks that already exist aren't sent upfront
- **Your queries only load the rows they need:** when someone opens "my overdue tasks", the filter, sort order and limit in that query become a small read against Postgres. Only the matching tasks are sent to the browser
- **When the query changes, more rows get loaded:** if someone picks another filter or scrolls down, the new query runs against the tasks already in the browser. If it needs more, they're fetched from Postgres.
- **Everything you've loaded stays live:** there's one copy of each task in the browser, and the subscription keeps it up to date. When a teammate marks a task as done, every view showing it updates together.

We've made query-driven sync available via the [Neon Realtime SDK](https://neon.com/docs/realtime/sdks/typescript). We've also built it into [TanStack DB](https://neon.com/docs/realtime/sdks/typescript/tanstack-db), so if you're using it, this happens directly from the queries in your components.

## A query-driven sync example: live pagination

Live pagination is a good example of where query-driven sync helps. As we hinted earlier, every new page of tasks is a different query, and all of them need to stay live. So to illustrate this in more detail, let's go back to our project management app and build it for the task list.

## Why live pagination is tricky

Imagine our app shows 10 tasks per page (newest first). Page one would be the result of this query:

```sql
SELECT id, title, completed
FROM tasks
WHERE workspace_id = $1
ORDER BY id DESC
LIMIT 10;
```

Say it returns tasks 100 down to 91. You click Next, and page two shows tasks 90 down to 81.

You're halfway down page two when a teammate creates task 101. Since the list is sorted newest first, 101 goes to the top of page one. Everything else moves down by one spot:

- Page one now shows tasks 101 to 92
- Task 91 drops off the bottom of page one and becomes the first task on page two
- Page two now shows tasks 91 to 82
- Task 81 moves to page three

<video autoPlay muted loop playsInline width="708" height="562" aria-label="Inserting task 101 moves task 91 from page one to page two">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/live-pagination-insert.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/live-pagination-insert.mp4" type="video/mp4" />
</video>

No one edited task 91 in Postgres. It moved to page two only because of a task added above it. To keep your screen correct, the app has to notice that change and move task 91 too.

Now imagine each page is its own live query. Page one has `LIMIT 10`, and page two has `LIMIT 10 OFFSET 10`. Both results change when task 101 arrives, but each query updates independently. Your app might get the two updates at slightly different times:

- If page two updates first, task 91 shows up at the top of page two while page one still has it at the bottom. You see it twice.
- If page one updates first, task 91 is gone from page one but hasn't appeared on page two yet. For a moment, it's missing from both.

These glitches are brief, but you have to handle them. For infinite scrolling, you also need to add a subscription every time someone reaches the bottom of the list.

<video autoPlay muted loop playsInline width="708" height="712" aria-label="Independent page updates duplicate or hide task 91, while a single sorted list keeps both pages consistent">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/page-boundary-glitches.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/page-boundary-glitches.mp4" type="video/mp4" />
</video>

Ideally, we'd work with one ordered set of tasks in the browser, so both pages update together. But we'd still like to load just 10 tasks when someone opens the app. That's where query-driven sync comes in.

<video autoPlay muted loop playsInline width="708" height="250" aria-label="Live pagination loads the first 10 tasks instead of all 500">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/loading-first-10-of-500.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/loading-first-10-of-500.mp4" type="video/mp4" />
</video>

## Building live pagination with Neon Realtime and query-driven sync

Let's start with what happens when you subscribe to a query in Neon Realtime. If you're already familiar with live queries, you can skip ahead to how we load one page at a time.

### A quick intro to Neon Realtime

If you missed [the beta launch](https://neon.com/blog/neon-now-has-realtime), Neon Realtime turns SQL queries into live queries. You subscribe to the result of a `SELECT`; as people write to Postgres, Realtime figures out what changed in that result and sends the changes to your app.

Go back to the task tracker. Say you subscribe to every task in your workspace:

```sql
SELECT id, title, completed
FROM tasks
WHERE workspace_id = $1;
```

When your teammate creates task 101, Realtime sends your app one insert. When someone completes task 95, you get an update for that row. When someone in another workspace adds a task, you get nothing, because that row was never in your result. You don't have to listen to every write to the `tasks` table and work out in JavaScript which ones matter to you. The same goes for the count next to Active: subscribe to a `COUNT(*)` of open tasks, and the count goes down when someone completes a task, but stays put if they just edit the title. Live queries also work with [joins, aggregates and window functions](https://neon.com/docs/realtime/guides/queries).

The [live query engine runs inside Lakebase Postgres](https://neon.com/docs/realtime/how-it-works) on Neon. It reads committed changes through logical replication and matches them to active queries. The Live SQL API sends the changes to subscribed clients over WebSockets. You don't need a second database to keep in sync.

You define the query on your backend in [SQL or your ORM](https://neon.com/docs/realtime/guides/queries) and [seal it](https://neon.com/docs/realtime/guides/queries#sealing-queries). Sealing gives the browser a short-lived token. The browser can use it to subscribe, but it can't change the SQL or its parameters.

By default, a subscription starts by sending the complete result of your query. After that, you get changes as transactions commit. For the Active counter, the complete result is one row. For the task list, it's every task in the workspace, even though page one only needs 10 of them.

### Loading one page at a time, keeping the whole range live

Back to the task tracker. To keep page two up to date without downloading the whole workspace, we need three things:

1. One stream of changes for the whole workspace, so we know about inserts even on pages we're not looking at
2. A way to load a range of tasks and extend it one page at a time
3. Pages that stay consistent while they load, even when rows change mid-read

A live query on the workspace already gives us the first one. The problem is that initial download. Adding `LIMIT 10` would keep the first page live, but then how would we load the next 10 on the same subscription?

Query-driven sync lets us separate loading rows from keeping them up to date. For [live pagination](https://neon.com/docs/realtime/guides/pagination), the Realtime SDK opens one subscription with `subscribePaginated()` and skips the initial download. Each call to `loadNextPage()` extends the range. As tasks move into or out of that range, it can grow or shrink.

Here's how each part works.

<video autoPlay muted loop playsInline width="708" height="472" aria-label="The Realtime SDK uses a single subscription and reads each page on demand">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/query-driven-sync.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/query-driven-sync.mp4" type="video/mp4" />
</video>

#### One subscription for the whole query

The workspace query from earlier is what we call the parent query. It defines which rows the user can subscribe to. The [SDK demo](https://github.com/neondatabase/examples/tree/main/realtime/with-live-pagination) is a shared task list with three filters: All, Active and Completed. With All selected, the parent query looks like this:

```sql
SELECT id, title, category, completed
FROM pagination_demo_tasks
WHERE workspace_id = $1;
```

The demo uses a fixed workspace. In your app, your backend checks which workspace the signed-in user can access and supplies its ID before sealing the query.

The SDK subscribes to the parent in [on-demand mode](https://neon.com/docs/realtime/guides/on-demand). Realtime sends back the column names and types and starts streaming changes, without sending the initial rows.

Say you've loaded the first two pages. The SDK keeps one ordered range of tasks live, from the newest task down to the last one you've loaded. In our example, that's tasks 100 through 81.

When your teammate creates task 101, the insert comes through that one subscription. The range grows to 21 tasks. Page two still shows rows 11 to 20, and task 91 is now row 11. It moves to page two in the same update that puts 101 at the top of page one.

There's a tradeoff here. The change stream still covers the entire parent query, including rows you haven't loaded. Each browser keeps track of which range it's loaded. We could do that on the server and send you fewer changes, but then the server would have to track a different range for every subscriber as they scroll.

We made the same tradeoff when we worked on [ElectricSQL](https://neon.com/blog/electric-joins-neon). We saw apps with years of history where most changes were to recent rows, often the ones you'd load on the first page anyway. Think about how often you edit a task you closed two years ago.

Keeping that state on the client makes it easier to serve more subscribers. It can cost you bandwidth if a lot of rows change across the workspace, so it's worth keeping the parent as narrow as your app allows.

For example, when you switch to Active in this demo, the app adds `completed = false` to the parent and starts a new subscription. You'll get an update when someone reopens a task because it now matches the query. You won't get updates every time someone edits the title of a task that's still closed.

#### A short read for each page

Back on All, the first call to `loadNextPage()` asks for the 10 tasks with the highest IDs. Your backend validates the request and seals a second query against the parent. We call this a subset read. Here's the SQL equivalent:

```sql
SELECT * FROM __parent
ORDER BY id DESC
LIMIT 10;
```

`__parent` refers to the parent query your backend already authorized. The parent defines which rows you're allowed to see. Subscribing in on-demand mode doesn't load them. A subset read loads a specific range from that set.

Realtime ties the read to that exact query and its parameter values. The browser can ask for the next 10 tasks, but it can't swap in another workspace ID.

This is why we took `ORDER BY` and `LIMIT` out of the original query. On-demand sync needs a parent that Realtime can update incrementally, with no top-level `ORDER BY`, `LIMIT` or `OFFSET`. The order and page size belong on the read. When you click Next, the read changes and the subscription stays put.

### The case of the reappearing task

Loading a page and listening for changes independently introduces a race. It's easiest to see with a delete.

You click Next, and Postgres starts reading page two. Task 88 is on it. While the page is on its way to your browser, a teammate deletes task 88. The delete gets to you before the batch of rows containing 88 does.

If you apply everything in arrival order, the delete has nothing to delete. A moment later the page arrives, and there's task 88, back from the dead. You could sit there with a perfectly healthy WebSocket connection and a task that no longer exists in Postgres. There won't be another delete to fix it.

We gave each page a precise starting point in the live change stream. Here's what happens on the wire:

1. Postgres reads the page at a point in time. Each read gets a fresh snapshot. Realtime sends a `subset_start` message. Its `first_sequence` field tells the SDK which change to start applying after the snapshot.
2. The SDK collects the rows and buffers changes. The page can arrive in several batches, interleaved with live updates on the same WebSocket. The SDK holds on to changes from that sequence number onward, including the delete.
3. The SDK publishes one update. When `subset_end` arrives, the SDK merges the rows by key and applies the buffered changes in order. By the time your app sees the new page, task 88 is gone.

<video autoPlay muted loop playsInline width="708" height="342" aria-label="The SDK buffers the deletion of task 88 while loading the page and removes it before updating React">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/delete-during-page-load.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/delete-during-page-load.mp4" type="video/mp4" />
</video>

An empty page gets a `subset_end` too. Otherwise the client couldn't tell the difference between "you've reached the end of the list" and "the rest of the rows haven't arrived yet."

If a read fails halfway through, the SDK discards the partial page and applies the buffered changes to the rows it already has. You can retry page five while the first four stay live.

### Where the next page starts

There's one more detail to get right. What if the row your teammate deleted was the last row on the page?

Say the first read returned IDs 100 through 91. This time, someone deletes 91 before you click Next. There are now only nine of the original tasks ahead of 90. If you ask Postgres to skip 10 rows with `OFFSET 10`, you'll skip 90 too.

<video autoPlay muted loop playsInline width="708" height="280" aria-label="After task 91 is deleted, OFFSET skips task 90 while a cursor returns it">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/next-page-start.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/next-page-start.mp4" type="video/mp4" />
</video>

The SDK records where the original read ended before applying any buffered changes. The next read asks for `id < 91` and picks up at 90.

If you're sorting by something several tasks might share, like priority, add a unique ID as the last sort key. Otherwise, when a page ends halfway through the high-priority tasks, "after high priority" skips the rest of them.

## Try it in a demo

To show live pagination in action, we built a [shared task list](https://github.com/neondatabase/examples/tree/main/realtime/with-live-pagination): the task tracker from the start of this post, as a React app with 500 todos and Previous and Next buttons. Open it in two windows and go to page two in one of them. Add a todo in the other, and watch the first task on your page move down one spot as the last task from page one takes its place.

<video autoPlay muted loop playsInline width="708" height="398" aria-label="Two windows show a shared task list updating across pages when a new task is added">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/live-demo.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/live-demo.mp4" type="video/mp4" />
</video>

The client opens one subscription and asks for 10 rows at a time:

```ts
const subscription = client.subscribePaginated({
  pageSize: 10,
  ordering: createPaginationOrdering([{ column: 'id', direction: 'desc' }]),
  sealer: taskSealer(status),
});
```

To show a page, the app takes a slice of the live range:

```ts
const todos = state.data.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize);
```

The app never has to move a task from page one to page two. It just shows the same slice of the updated range. The [README](https://github.com/neondatabase/examples/tree/main/realtime/with-live-pagination) has the setup steps, and you can use the same API without React.

## Query-driven sync with TanStack DB

Live pagination is just one application of query-driven sync. For example, if you're using [TanStack DB](https://tanstack.com/db/latest/docs/overview), you can go a step further and let the queries in your components determine which rows to load from Postgres.

Take the Completed filter. Filtering the 20 tasks already in the browser might give you four matches. What you want is the 20 newest tasks that are complete, however far back they go.

With [query-driven sync](https://tanstack.com/blog/tanstack-db-0.5-query-driven-sync), changing `filter` to `'done'` changes the component's query. If the collection needs more rows, our adapter passes the filter, ordering and limit to a [helper on your backend](https://github.com/neondatabase/examples/blob/main/realtime/with-tanstack-on-demand/src/queries.ts). It turns them into a subset read, so Postgres filters for completed tasks before taking the first 20. That's predicate pushdown. You write the filter once, in the component.

The [TanStack version of the demo](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack-on-demand) is the same task list with infinite scroll instead of pages. When you get within 800 pixels of the bottom, the app calls `fetchNextPage()` to load another 20 todos. Here's the query:

```tsx
const { data: todos, fetchNextPage } = useLiveInfiniteQuery(
  (q) =>
    q
      .from({ task: tasks })
      .where(({ task }) =>
        filter === 'all' ? eq(1, 1) : eq(task.completed, filter === 'done')
      )
      .orderBy(({ task }) => task.id, { direction: 'desc', stringSort: 'lexical' }),
  { pageSize: 20 },
);
```

<video autoPlay muted loop playsInline width="708" height="398" aria-label="Two windows show live updates with TanStack DB filters and infinite scrolling">
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/tanstack-demo.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/neon-realtime-query-driven-sync/tanstack-demo.mp4" type="video/mp4" />
</video>

There's one difference from the SDK demo. There, switching to Active changes the parent query and starts a new subscription. Here, switching filters changes what the collection reads without replacing the workspace subscription. Open the app in two windows, select Active in one and Completed in the other, then add a task and check it off. You'll see it leave one list and land at the top of the other.

To opt in, set `syncMode: 'on-demand'` and provide `sealSubset` in your [collection configuration](https://github.com/neondatabase/examples/blob/main/realtime/with-tanstack-on-demand/web/src/collection.ts). Existing collections still sync eagerly by default. The [README](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack-on-demand) covers setup, and the [TanStack DB query-driven sync guide](https://neon.com/docs/realtime/guides/tanstack-on-demand) covers the details.

## Try it and help us get Realtime to GA

Query-driven sync is in [public beta](https://neon.com/docs/realtime/overview), like the rest of Neon Realtime, and we're working to bring it all to GA soon. If you try it, please tell us what worked and what broke on [Discord](https://neon.com/discord) or [X](https://x.com/neondatabase).
