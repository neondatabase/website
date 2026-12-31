---
title: 'Live SQL queries'
subtitle: 'Subscribe to data in realtime with live SQL queries.'
summary: >-
  A live SQL query is a query you subscribe to instead of running once. Realtime makes any SQL query live on standard Postgres, including joins, aggregates, functions and extensions.
enableTableOfContents: true
updatedOn: '2026-12-23T20:30:51.089Z'
---

A live SQL query is a query you subscribe to, instead of running it once. You get the current results straight away, then the changes as writes land, so your app always has the latest answer without polling.

[Realtime](/docs/realtime/overview) makes any SQL query live on standard Lakebase Postgres. That includes joins, aggregates, functions and extensions, at high throughput, with no second database or bespoke sync system to run.

## Seal and subscribe

Define the query in your backend and seal it. A sealed query is a short-lived capability for one exact query, so you can pass it safely to a browser or an agent:

```ts filename="your-server.ts"
import { createRealtime, rawSql } from "@neon/realtime/server"

const realtime = createRealtime({
  secret: process.env.NEON_REALTIME_SECRET!,
  db: "neondb"
})

// Any SQL query, including joins, aggregates, functions and extensions
const query = rawSql("select id, body from messages where channel_id = $1", [channelId])
const sealedQuery = await realtime.query(query).seal()
```

`NEON_REALTIME_SECRET` is the branch's Realtime secret. Keep it on the server. `db` is the name of the database your queries run against, such as `neondb`. Use the database name from your `DATABASE_URL`, because the SDK doesn't read that variable.

Then subscribe to the sealed query from the client:

```ts filename="your-client.ts"
import { createRealtimeClient } from "@neon/realtime/client"

const client = createRealtimeClient({ url: import.meta.env.VITE_NEON_REALTIME_URL })

const subscription = client.subscribe(sealedQuery)
subscription.onChange(({ data, status }) => {
  console.log(status, data)
})
```

`NEON_REALTIME_URL` is your branch's Realtime endpoint, an `https://` URL. Run `neon env pull --service realtime` to write it and `NEON_REALTIME_SECRET` to your env file, or copy the URL from the Realtime page in the Neon Console. The URL isn't secret, so your bundler can expose it to the browser, such as `VITE_NEON_REALTIME_URL` in Vite. The [setup guide](/docs/realtime/guides/queries#setup) shows how.

Layer on [reactive client primitives](/docs/introduction/reactivity), like type-safe live queries and optimistic mutations, to build fast, reactive apps directly on Lakebase Postgres.

## Next steps

- [Realtime overview](/docs/realtime/overview): what Realtime is and how to get started
- [Quickstart](/docs/realtime/quickstart): enable Realtime and run your first live queries
- [Defining queries](/docs/realtime/guides/queries): define and seal live queries in your backend
- [Subscribing to queries](/docs/realtime/guides/subscribing): subscribe to sealed queries from your app or agent
- [Live SQL API](/docs/realtime/reference/api): the API that serves live queries to clients
