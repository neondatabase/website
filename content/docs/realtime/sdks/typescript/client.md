---
title: 'TypeScript SDK: Client'
subtitle: Subscribe to sealed queries from the browser with @neon/realtime/client
summary: Reference for the Realtime Client module, @neon/realtime/client, which subscribes to sealed live queries over one shared WebSocket, materializes their results and runs in browsers and React Native.
enableTableOfContents: true
updatedOn: '2026-12-31T18:01:37.640Z'
---

Import the Client module from `@neon/realtime/client`. It runs in the browser, where it subscribes to sealed queries over one shared WebSocket and keeps their results up to date. It's taught in the [Subscribing to queries](/docs/realtime/guides/subscribing) guide.

Create one client for your app, then subscribe to a sealed query from your backend:

```ts
import { createRealtimeClient } from "@neon/realtime/client"

const client = createRealtimeClient({ url: import.meta.env.VITE_NEON_REALTIME_URL })
const subscription = client.subscribe(sealedQuery)
subscription.onChange(({ data, status }) => render(data, status))
```

`url` is the `NEON_REALTIME_URL` endpoint, exposed to the browser under your bundler's public prefix, such as `VITE_NEON_REALTIME_URL` in Vite. [Setup](/docs/realtime/guides/queries#setup) shows where it comes from.

Pass a `logLevel` to see what the client is doing, as [Log client diagnostics](/docs/realtime/guides/subscribing#log-client-diagnostics) shows.

## React Native

The client also runs in React Native apps, with `@neon/realtime` 0.1.2 or later. Import it from `@neon/realtime/client` as usual.

React Native's WebSocket sends an `Origin` header derived from the Realtime endpoint. If your branch restricts Realtime to specific origins, pass a `webSocketFactory` that sends one of the allowed origins:

```ts
const client = createRealtimeClient({
  url: realtimeUrl,
  webSocketFactory: (url, protocols) =>
    new WebSocket(url, protocols, {
      headers: { origin: "https://app.example.com" },
    }),
})
```

The third `WebSocket` argument is a React Native extension and isn't available in browsers. An origin allowlist protects browser apps only. A native app can send any origin, so don't rely on it to authenticate native clients.

## Renewing sealed queries

With `@neon/realtime` 0.3.0 or later, raw and materialized subscriptions can renew automatically:

```ts
const subscription = client.subscribe(sealedQuery, {
  sealer: { seal: () => fetchSealedQuery() },
})
const stopRenewing = subscription.autoRenew()
```

`fetchSealedQuery` is your application function. It controls authentication and transport. Calling `stopRenewing()` pauses automatic renewal; `unsubscribe()` also stops it. Manual `renew()` remains available. See [Renew the sealed query](/docs/realtime/guides/subscribing#renew-the-sealed-query) for the full lifecycle.

The [React and TanStack DB bindings](/docs/realtime/guides/reactivity) retain their `refreshQuery` option and delegate renewal to the same subscription layer.

## API reference

This page covers the client's functions, classes and variables, plus [`RealtimeClient`](#client-realtimeclient) and its options. The interfaces and type aliases the module exports are on the [Client types](/docs/realtime/sdks/typescript/client-types) page.

<RealtimeSdkClient />
