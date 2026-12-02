---
title: 'TypeScript SDK: TanStack DB'
subtitle: Sync a sealed query into a TanStack DB collection with @neon/realtime-tanstack
summary: Reference for the Realtime TanStack DB adapter, @neon/realtime-tanstack, whose realtimeCollectionOptions turns a sealed live query into a TanStack DB collection.
enableTableOfContents: true
updatedOn: '2026-12-02T14:20:03.499Z'
---

Import the TanStack DB adapter from `@neon/realtime-tanstack`. It runs in the browser, where [`realtimeCollectionOptions`](#tanstack-db-realtimecollectionoptions) turns a sealed query into a [TanStack DB collection](https://tanstack.com/db/latest/docs/overview#defining-collections). It's taught in the [TanStack DB section](/docs/realtime/guides/reactivity#tanstack-db) of the reactivity guide. The mutations guide covers [optimistic writes](/docs/realtime/guides/mutations#with-tanstack-db-collections), and the SSR guide covers [hydration](/docs/realtime/guides/ssr#with-tanstack-db).

## Create the client

Import `createRealtimeClient` from `@neon/realtime-tanstack` when creating a client for TanStack DB collections. This export requires `@neon/realtime-tanstack` 0.4.0 or later.

```ts
import { createRealtimeClient, realtimeCollectionOptions } from "@neon/realtime-tanstack"

const client = createRealtimeClient({ url: NEON_REALTIME_URL })
```

The factory returns the standard Realtime client and applies `tanstackParsers` automatically. It decodes `int8` as `bigint` and preserves `date`, `timestamp`, and `timestamptz` as Postgres text, including microseconds. `numeric` and `decimal` remain strings. Match your row types and initial data to these values.

Pass `parsers` to override individual defaults, for example `parsers: { ...drizzleParsers }` when using the Drizzle representations in these guides. Your entries take precedence over `tanstackParsers`. You can also import `tanstackParsers` separately when configuring an existing core client.

## API reference

<RealtimeSdkTanstackDb />
