**Import specifier** `@neon/realtime/client`

### Symbols (#client-symbols)

| Symbol                                                                           | Kind       | Summary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`createRealtimeClient`](#client-createrealtimeclient)                           | Function   | Create a reusable client that lazily opens and multiplexes a Realtime WebSocket connection that is bound by its first accepted query capability. The connection carries no user session credential; each subscription sends its own short-lived sealed query. Idle connections are heartbeat-probed, and recoverable disconnects retry with capped jittered backoff until the connection recovers or the client is closed.                                                                                                             |
| [`defineParsers`](#client-defineparsers)                                         | Function   | Define an OID-keyed parser preset with contextual input types. OID `pgTypeOids.bytea` receives `Uint8Array`; every other OID receives PostgreSQL text. The returned object is a frozen snapshot of the input.                                                                                                                                                                                                                                                                                                                          |
| [`QueryRefreshController`](#client-queryrefreshcontroller)                       | Class      | Schedules capability refreshes for subscriptions and framework integrations. Most applications should use subscription `autoRenew()` or supply `refreshQuery` to their React or TanStack DB integration. This class remains available for existing integrations. It refreshes before expiry and retries across capability expiry or an arbitrarily long transport outage. Refreshes stop once the associated subscription is in error or closed. A successful manual renewal can recover `QUERY_REFRESH_FAILED` and resume scheduling. |
| [`AutoRenewOptions`](#client-autorenewoptions)                                   | Interface  | Subscription options that enable automatic renewal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`LiveQueryBatchInfo`](#client-livequerybatchinfo)                               | Interface  | Metadata for one atomically published batch of PostgreSQL transactions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| [`LiveQueryError`](#client-livequeryerror)                                       | Interface  | An error reported by a live-query subscription.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [`MaterializedLiveQueryOptions`](#client-materializedlivequeryoptions)           | Interface  | Options for the default materialized subscription.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [`MaterializedLiveQuerySubscription`](#client-materializedlivequerysubscription) | Interface  | A live-query subscription that also retains and publishes the current rows.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [`QuerySealer`](#client-querysealer)                                             | Interface  | Application-owned transport for obtaining a replacement sealed query.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [`RawLiveQueryOptions`](#client-rawlivequeryoptions)                             | Interface  | Options for a raw, non-materializing subscription.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [`RawLiveQueryRow`](#client-rawlivequeryrow)                                     | Interface  | A row in a complete raw result, paired with its opaque Realtime identity.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`RawLiveQuerySubscription`](#client-rawlivequerysubscription)                   | Interface  | A live-query subscription that exposes ordered raw result updates.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [`RealtimeClient`](#client-realtimeclient)                                       | Interface  | A client that multiplexes independently disposable subscriptions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [`RealtimeClientOptions`](#client-realtimeclientoptions)                         | Interface  | Configuration for a reusable Realtime browser client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [`WebSocketLike`](#client-websocketlike)                                         | Interface  | Minimal WebSocket contract used by the Realtime client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| [`AutoRenewingSubscription`](#client-autorenewingsubscription)                   | Type alias | A subscription configured with a parent-sealing callback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`LiveQueryChange`](#client-livequerychange)                                     | Type alias | A row upsert, removal, or sequential move in an atomic publication batch.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`LiveQuerySnapshot`](#client-livequerysnapshot)                                 | Type alias | Materialized query rows paired with their atomic lifecycle state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [`LiveQueryState`](#client-livequerystate)                                       | Type alias | Atomic lifecycle state for a live-query subscription.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [`PostgreSQLBytesParser`](#client-postgresqlbytesparser)                         | Type alias | A parser for PostgreSQL `bytea`, transported as decoded bytes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`PostgreSQLParserForOid`](#client-postgresqlparserforoid)                       | Type alias | Parser input selected by the fixed Realtime OID/codec mapping.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`PostgreSQLParsers`](#client-postgresqlparsers)                                 | Type alias | A sparse collection of result parsers keyed by PostgreSQL type OID.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`PostgreSQLTextParser`](#client-postgresqltextparser)                           | Type alias | A parser for a PostgreSQL value transported with the `pg_text` codec.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [`RawLiveQueryUpdate`](#client-rawlivequeryupdate)                               | Type alias | One authoritative raw query-result update. `rows` replaces the complete preceding result and invalidates its row-ID namespace. `changes` applies incrementally to the current result.                                                                                                                                                                                                                                                                                                                                                  |
| [`RealtimeLogEntry`](#client-realtimelogentry)                                   | Type alias | Structured client diagnostic passed to a configured logger. Narrowing on `event` also narrows the metadata available on the entry.                                                                                                                                                                                                                                                                                                                                                                                                     |
| [`RealtimeLogEvent`](#client-realtimelogevent)                                   | Type alias | Stable name for one client diagnostic event.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [`RealtimeLogger`](#client-realtimelogger)                                       | Type alias | Receives structured Realtime client diagnostics.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [`RealtimeLogLevel`](#client-realtimeloglevel)                                   | Type alias | Client-side diagnostic verbosity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [`WebSocketFactory`](#client-websocketfactory)                                   | Type alias | Create a WebSocket-compatible transport for the Realtime client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [`nodePostgresParsers`](#client-nodepostgresparsers)                             | Variable   | Core result parsers matching familiar node-postgres/Neon Serverless values. Less-common and unknown OIDs are intentionally absent and fall back to their exact PostgreSQL text. Known built-in array OIDs are decoded recursively by the client using the active parser for their element OID.                                                                                                                                                                                                                                         |
| [`pgTypeOids`](#client-pgtypeoids)                                               | Variable   | Stable PostgreSQL type OIDs used by the built-in Realtime parsers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [`postgresJsParsers`](#client-postgresjsparsers)                                 | Variable   | Parsers that differ from the core defaults when matching Postgres.js. Spread this partial preset into the client's `parsers` option.                                                                                                                                                                                                                                                                                                                                                                                                   |
| [`RealtimeWrapper`](#client-realtimewrapper)                                     | Re-export  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [`SealedLiveQuery`](#client-sealedlivequery)                                     | Re-export  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### createRealtimeClient (#client-createrealtimeclient)

```ts
function createRealtimeClient(options: RealtimeClientOptions): RealtimeClient
```

Create a reusable client that lazily opens and multiplexes a Realtime
WebSocket connection that is bound by its first accepted query capability.

The connection carries no user session credential; each subscription sends
its own short-lived sealed query. Idle connections are heartbeat-probed,
and recoverable disconnects retry with capped jittered backoff until the
connection recovers or the client is closed.

**Returns:** A client that opens its connection when the first query subscribes.

#### Parameters (#client-createrealtimeclient-parameters)

| Name      | Type                    | Description                                                      |
| --------- | ----------------------- | ---------------------------------------------------------------- |
| `options` | `RealtimeClientOptions` | Browser client configuration, including the proxy WebSocket URL. |

#### Returns (#client-createrealtimeclient-returns)

`RealtimeClient`

### defineParsers (#client-defineparsers)

```ts
function defineParsers(parsers: BuiltInParsers): PostgreSQLParsers
```

Define an OID-keyed parser preset with contextual input types.

OID `pgTypeOids.bytea` receives `Uint8Array`; every other OID receives
PostgreSQL text. The returned object is a frozen snapshot of the input.

#### Parameters (#client-defineparsers-1-parameters)

| Name      | Type             | Description |
| --------- | ---------------- | ----------- |
| `parsers` | `BuiltInParsers` |             |

#### Returns (#client-defineparsers-1-returns)

`PostgreSQLParsers`

```ts
function defineParsers(parsers: Readonly<Record<number, PostgreSQLTextParser>>): PostgreSQLParsers
```

Define an OID-keyed parser preset with contextual input types.

OID `pgTypeOids.bytea` receives `Uint8Array`; every other OID receives
PostgreSQL text. The returned object is a frozen snapshot of the input.

#### Parameters (#client-defineparsers-2-parameters)

| Name      | Type                                             | Description |
| --------- | ------------------------------------------------ | ----------- |
| `parsers` | `Readonly<Record<number, PostgreSQLTextParser>>` |             |

#### Returns (#client-defineparsers-2-returns)

`PostgreSQLParsers`

### QueryRefreshController (#client-queryrefreshcontroller)

```ts
class QueryRefreshController<Row>
```

Schedules capability refreshes for subscriptions and framework integrations.

Most applications should use subscription `autoRenew()` or supply
`refreshQuery` to their React or TanStack DB integration. This class remains
available for existing integrations. It refreshes before expiry and retries across
capability expiry or an arbitrarily long transport outage. Refreshes stop
once the associated subscription is in error or closed. A successful manual
renewal can recover `QUERY_REFRESH_FAILED` and resume scheduling.

#### Members (#client-queryrefreshcontroller-members)

| Name                                                                     | Type                                                                                    | Description                                                                                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `constructor`                                                            | `new <Row>(options: QueryRefreshControllerOptions<Row>) => QueryRefreshController<Row>` |                                                                                                                                           |
| `currentQuery`                                                           | `() => SealedLiveQuery<Row>`                                                            | Return the capability currently managed by this controller.                                                                               |
| [`replaceSealedQuery`](#client-queryrefreshcontrollerreplacesealedquery) | `(query: SealedLiveQuery<Row>) => Promise<void>`                                        | Apply a replacement capability immediately and schedule its next refresh.                                                                 |
| `setRefreshCallback`                                                     | `(refreshQuery: (() => Promise<SealedLiveQuery<Row>>) \| undefined) => void`            | Replace the callback used to obtain a fresh capability. Passing `undefined` disables scheduled refreshes without stopping the controller. |
| `setSubscription`                                                        | `(subscription: RawLiveQuerySubscription<Row> \| undefined) => void`                    | Associate the active subscription managed by this controller. Refreshes stop once it is in error or closed.                               |
| `start`                                                                  | `() => void`                                                                            | Start scheduling refreshes. Calling this more than once has no effect.                                                                    |
| `stop`                                                                   | `() => void`                                                                            | Stop scheduling refreshes and ignore any refresh already in flight.                                                                       |

#### QueryRefreshController.replaceSealedQuery (#client-queryrefreshcontrollerreplacesealedquery)

```ts
replaceSealedQuery(query: SealedLiveQuery<Row>): Promise<void>
```

Apply a replacement capability immediately and schedule its next refresh.

**Throws:** If the replacement capability belongs to a different query, or if
applying it to the active subscription fails.

**Parameters**

| Name    | Type                   | Description |
| ------- | ---------------------- | ----------- |
| `query` | `SealedLiveQuery<Row>` |             |

### AutoRenewOptions (#client-autorenewoptions)

```ts
interface AutoRenewOptions<Row>
```

Subscription options that enable automatic renewal.

#### Members (#client-autorenewoptions-members)

| Name     | Type                                                                                                                            | Description |
| -------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `sealer` | `readonly QuerySealer<Row> & { readonly seal: (options?: { readonly signal?: AbortSignal }) => Promise<SealedLiveQuery<Row>> }` |             |

### LiveQueryBatchInfo (#client-livequerybatchinfo)

```ts
interface LiveQueryBatchInfo
```

Metadata for one atomically published batch of PostgreSQL transactions.

#### Members (#client-livequerybatchinfo-members)

| Name    | Type                | Description                                                      |
| ------- | ------------------- | ---------------------------------------------------------------- |
| `txids` | `readonly string[]` | Exact PostgreSQL transaction IDs represented as decimal strings. |

### LiveQueryError (#client-livequeryerror)

```ts
interface LiveQueryError extends Error
```

An error reported by a live-query subscription.

#### Members (#client-livequeryerror-members)

| Name        | Type               | Description                                                            |
| ----------- | ------------------ | ---------------------------------------------------------------------- |
| `cause?`    | `unknown`          |                                                                        |
| `code`      | `readonly string`  | Stable machine-readable error code.                                    |
| `message`   | `string`           |                                                                        |
| `name`      | `string`           |                                                                        |
| `retryable` | `readonly boolean` | Whether reconnecting or obtaining a fresh sealed query may recover it. |
| `sqlState?` | `readonly string`  | PostgreSQL SQLSTATE supplied for an authenticated debug query failure. |
| `stack?`    | `string`           |                                                                        |

### MaterializedLiveQueryOptions (#client-materializedlivequeryoptions)

```ts
interface MaterializedLiveQueryOptions<Row>
```

Options for the default materialized subscription.

#### Members (#client-materializedlivequeryoptions-members)

| Name           | Type                        | Description                                                                                                                                                                                                             |
| -------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialData?` | `readonly Row[]`            | Preloaded rows exposed while connecting to the authoritative result. Supply decoded rows matching the live result, restoring any values changed by transport serialization (for example, JSON date strings) beforehand. |
| `materialize?` | `readonly true`             | Select materialization; omitted and `true` are equivalent.                                                                                                                                                              |
| `sealer?`      | `readonly QuerySealer<Row>` | Application callback used when automatic renewal is enabled.                                                                                                                                                            |

### MaterializedLiveQuerySubscription (#client-materializedlivequerysubscription)

```ts
interface MaterializedLiveQuerySubscription<Row> extends RawLiveQuerySubscription<Row>
```

A live-query subscription that also retains and publishes the current rows.

#### Members (#client-materializedlivequerysubscription-members)

| Name                                                                      | Type                                                                              | Description                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitRows`](#client-materializedlivequerysubscriptionawaitrows)         | `(matches: (rows: readonly Row[]) => boolean, timeout?: number) => Promise<void>` | Wait until the materialized rows satisfy a predicate. The current snapshot is inspected before waiting for later changes, so this also succeeds when matching rows arrived before the call.                                                                                                     |
| [`awaitTxId`](#client-materializedlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                               | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                 |
| `getSnapshot`                                                             | `() => LiveQuerySnapshot<Row>`                                                    | Return the current rows and lifecycle state atomically.                                                                                                                                                                                                                                         |
| `getState`                                                                | `() => LiveQueryState`                                                            | Return the complete current lifecycle state.                                                                                                                                                                                                                                                    |
| [`onChange`](#client-materializedlivequerysubscriptiononchange)           | `(listener: (snapshot: LiveQuerySnapshot<Row>) => void) => () => void`            | Observe row or lifecycle changes as complete snapshots. The listener runs after complete-row replacements, incremental changes, and state transitions.                                                                                                                                          |
| [`onStateChange`](#client-materializedlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`                       | Observe lifecycle transitions.                                                                                                                                                                                                                                                                  |
| [`onUpdate`](#client-materializedlivequerysubscriptiononupdate)           | `(listener: (update: RawLiveQueryUpdate<Row>) => void) => () => void`             | Observe complete-row replacements and incremental changes through one ordered update stream. Every affected materialized subscription has already applied an update before its listener runs.                                                                                                   |
| [`renew`](#client-materializedlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                                  | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result. |
| `unsubscribe`                                                             | `() => void`                                                                      | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                   |

#### MaterializedLiveQuerySubscription.awaitRows (#client-materializedlivequerysubscriptionawaitrows)

```ts
awaitRows(matches: (rows: readonly Row[]) => boolean, timeout?: number): Promise<void>
```

Wait until the materialized rows satisfy a predicate.

The current snapshot is inspected before waiting for later changes, so
this also succeeds when matching rows arrived before the call.

**Throws:** If a supplied timeout elapses, the predicate throws, or the
subscription closes or enters a terminal error before the rows match.

**Parameters**

| Name       | Type                                | Description                                                                                                                    |
| ---------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `matches`  | `(rows: readonly Row[]) => boolean` | Predicate evaluated against each complete row snapshot.                                                                        |
| `timeout?` | `number`                            | Optional maximum wait in milliseconds. By default the promise remains pending until the rows match or the subscription closes. |

#### MaterializedLiveQuerySubscription.awaitTxId (#client-materializedlivequerysubscriptionawaittxid)

```ts
awaitTxId(txid: string, timeout?: number): Promise<void>
```

Wait until this subscription has applied a PostgreSQL transaction.

Recently applied transaction IDs are retained so this also succeeds when
the batch arrives before the caller receives the mutation response.

**Remarks:** This does not determine whether a transaction committed, so pass only IDs
from transactions known to have committed.

**Throws:** If the timeout elapses, the transaction ID is invalid, or the
subscription fails or closes before applying the transaction.

**Parameters**

| Name       | Type     | Description                                                                                                                                                      |
| ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `txid`     | `string` | PostgreSQL transaction ID as a decimal string.                                                                                                                   |
| `timeout?` | `number` | Optional maximum wait in milliseconds. By default the promise remains pending until the transaction arrives, the subscription fails, or the subscription closes. |

#### MaterializedLiveQuerySubscription.onChange (#client-materializedlivequerysubscriptiononchange)

```ts
onChange(listener: (snapshot: LiveQuerySnapshot<Row>) => void): () => void
```

Observe row or lifecycle changes as complete snapshots.
The listener runs after complete-row replacements, incremental changes,
and state transitions.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                                         | Description |
| ---------- | -------------------------------------------- | ----------- |
| `listener` | `(snapshot: LiveQuerySnapshot<Row>) => void` |             |

#### MaterializedLiveQuerySubscription.onStateChange (#client-materializedlivequerysubscriptiononstatechange)

```ts
onStateChange(listener: (state: LiveQueryState) => void): () => void
```

Observe lifecycle transitions.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                              | Description |
| ---------- | --------------------------------- | ----------- |
| `listener` | `(state: LiveQueryState) => void` |             |

#### MaterializedLiveQuerySubscription.onUpdate (#client-materializedlivequerysubscriptiononupdate)

```ts
onUpdate(listener: (update: RawLiveQueryUpdate<Row>) => void): () => void
```

Observe complete-row replacements and incremental changes through one
ordered update stream. Every affected materialized subscription has
already applied an update before its listener runs.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                                        | Description |
| ---------- | ------------------------------------------- | ----------- |
| `listener` | `(update: RawLiveQueryUpdate<Row>) => void` |             |

#### MaterializedLiveQuerySubscription.renew (#client-materializedlivequerysubscriptionrenew)

```ts
renew(query: SealedLiveQuery<Row>): Promise<void>
```

Renew this logical subscription with a capability for the same exact query.
If the preceding subscription has expired, the client creates a new
wire subscription while preserving this object, its listeners, and any
retained rows. The replacement then produces a new authoritative result.

**Returns:** A promise that resolves after the proxy accepts the replacement.
Calling this while `stale` moves the subscription to `connecting`; a
subsequent authoritative result returns it to `live`.

**Throws:** If the replacement query fingerprint differs or renewal is rejected.

**Parameters**

| Name    | Type                   | Description |
| ------- | ---------------------- | ----------- |
| `query` | `SealedLiveQuery<Row>` |             |

### QuerySealer (#client-querysealer)

```ts
interface QuerySealer<Row>
```

Application-owned transport for obtaining a replacement sealed query.

#### Members (#client-querysealer-members)

| Name    | Type                                                                                      | Description                                                               |
| ------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `seal?` | `readonly (options?: { readonly signal?: AbortSignal }) => Promise<SealedLiveQuery<Row>>` | Obtain authorization for the same exact query; the SDK schedules retries. |

### RawLiveQueryOptions (#client-rawlivequeryoptions)

```ts
interface RawLiveQueryOptions<Row = never>
```

Options for a raw, non-materializing subscription.

#### Members (#client-rawlivequeryoptions-members)

| Name          | Type                        | Description                                                          |
| ------------- | --------------------------- | -------------------------------------------------------------------- |
| `materialize` | `readonly false`            | Disable SDK materialization and consume raw result updates directly. |
| `sealer?`     | `readonly QuerySealer<Row>` | Application callback used when automatic renewal is enabled.         |

### RawLiveQueryRow (#client-rawlivequeryrow)

```ts
interface RawLiveQueryRow<Row>
```

A row in a complete raw result, paired with its opaque Realtime identity.

#### Members (#client-rawlivequeryrow-members)

| Name    | Type              | Description                                                     |
| ------- | ----------------- | --------------------------------------------------------------- |
| `row`   | `readonly Row`    | Decoded query row.                                              |
| `rowId` | `readonly string` | Opaque identity invalidated by the next complete `rows` update. |

### RawLiveQuerySubscription (#client-rawlivequerysubscription)

```ts
interface RawLiveQuerySubscription<Row>
```

A live-query subscription that exposes ordered raw result updates.

#### Members (#client-rawlivequerysubscription-members)

| Name                                                             | Type                                                                  | Description                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitTxId`](#client-rawlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                   | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                 |
| `getState`                                                       | `() => LiveQueryState`                                                | Return the complete current lifecycle state.                                                                                                                                                                                                                                                    |
| [`onStateChange`](#client-rawlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`           | Observe lifecycle transitions.                                                                                                                                                                                                                                                                  |
| [`onUpdate`](#client-rawlivequerysubscriptiononupdate)           | `(listener: (update: RawLiveQueryUpdate<Row>) => void) => () => void` | Observe complete-row replacements and incremental changes through one ordered update stream. Every affected materialized subscription has already applied an update before its listener runs.                                                                                                   |
| [`renew`](#client-rawlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                      | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result. |
| `unsubscribe`                                                    | `() => void`                                                          | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                   |

#### RawLiveQuerySubscription.awaitTxId (#client-rawlivequerysubscriptionawaittxid)

```ts
awaitTxId(txid: string, timeout?: number): Promise<void>
```

Wait until this subscription has applied a PostgreSQL transaction.

Recently applied transaction IDs are retained so this also succeeds when
the batch arrives before the caller receives the mutation response.

**Remarks:** This does not determine whether a transaction committed, so pass only IDs
from transactions known to have committed.

**Throws:** If the timeout elapses, the transaction ID is invalid, or the
subscription fails or closes before applying the transaction.

**Parameters**

| Name       | Type     | Description                                                                                                                                                      |
| ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `txid`     | `string` | PostgreSQL transaction ID as a decimal string.                                                                                                                   |
| `timeout?` | `number` | Optional maximum wait in milliseconds. By default the promise remains pending until the transaction arrives, the subscription fails, or the subscription closes. |

#### RawLiveQuerySubscription.onStateChange (#client-rawlivequerysubscriptiononstatechange)

```ts
onStateChange(listener: (state: LiveQueryState) => void): () => void
```

Observe lifecycle transitions.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                              | Description |
| ---------- | --------------------------------- | ----------- |
| `listener` | `(state: LiveQueryState) => void` |             |

#### RawLiveQuerySubscription.onUpdate (#client-rawlivequerysubscriptiononupdate)

```ts
onUpdate(listener: (update: RawLiveQueryUpdate<Row>) => void): () => void
```

Observe complete-row replacements and incremental changes through one
ordered update stream. Every affected materialized subscription has
already applied an update before its listener runs.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                                        | Description |
| ---------- | ------------------------------------------- | ----------- |
| `listener` | `(update: RawLiveQueryUpdate<Row>) => void` |             |

#### RawLiveQuerySubscription.renew (#client-rawlivequerysubscriptionrenew)

```ts
renew(query: SealedLiveQuery<Row>): Promise<void>
```

Renew this logical subscription with a capability for the same exact query.
If the preceding subscription has expired, the client creates a new
wire subscription while preserving this object, its listeners, and any
retained rows. The replacement then produces a new authoritative result.

**Returns:** A promise that resolves after the proxy accepts the replacement.
Calling this while `stale` moves the subscription to `connecting`; a
subsequent authoritative result returns it to `live`.

**Throws:** If the replacement query fingerprint differs or renewal is rejected.

**Parameters**

| Name    | Type                   | Description |
| ------- | ---------------------- | ----------- |
| `query` | `SealedLiveQuery<Row>` |             |

### RealtimeClient (#client-realtimeclient)

```ts
interface RealtimeClient
```

A client that multiplexes independently disposable subscriptions.

#### Members (#client-realtimeclient-members)

| Name                                           | Type                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Description                                                        |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `close`                                        | `() => void`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Permanently close all subscriptions and the underlying WebSocket.  |
| [`subscribe`](#client-realtimeclientsubscribe) | `<Row>(query: SealedLiveQuery<Row>, options: MaterializedLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<MaterializedLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options?: MaterializedLiveQueryOptions<NoInferCompat<Row>>) => MaterializedLiveQuerySubscription<Row> & <Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<RawLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>>) => RawLiveQuerySubscription<Row>` | Start a materialized subscription with optional automatic renewal. |

#### RealtimeClient.subscribe (#client-realtimeclientsubscribe)

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options: MaterializedLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>): AutoRenewingSubscription<MaterializedLiveQuerySubscription<Row>>
```

Start a materialized subscription with optional automatic renewal.

**Parameters**

| Name      | Type                                                                                      | Description |
| --------- | ----------------------------------------------------------------------------------------- | ----------- |
| `query`   | `SealedLiveQuery<Row>`                                                                    |             |
| `options` | `MaterializedLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options?: MaterializedLiveQueryOptions<NoInferCompat<Row>>): MaterializedLiveQuerySubscription<Row>
```

Start a materialized subscription, optionally with preloaded rows.

**Returns:** An independently disposable materialized subscription.

**Throws:** If the query is malformed or the client is closed.

**Parameters**

| Name       | Type                                               | Description                                                 |
| ---------- | -------------------------------------------------- | ----------------------------------------------------------- |
| `query`    | `SealedLiveQuery<Row>`                             | Short-lived capability returned by the application backend. |
| `options?` | `MaterializedLiveQueryOptions<NoInferCompat<Row>>` | Materialization and optional preloaded-row settings.        |

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>): AutoRenewingSubscription<RawLiveQuerySubscription<Row>>
```

Start a raw subscription with optional automatic renewal.

**Parameters**

| Name      | Type                                                                             | Description |
| --------- | -------------------------------------------------------------------------------- | ----------- |
| `query`   | `SealedLiveQuery<Row>`                                                           |             |
| `options` | `RawLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>>): RawLiveQuerySubscription<Row>
```

Start a raw subscription without retaining query rows in the SDK.

**Returns:** An independently disposable raw subscription.

**Throws:** If the query is malformed or the client is closed.

**Parameters**

| Name      | Type                                      | Description                                                 |
| --------- | ----------------------------------------- | ----------------------------------------------------------- |
| `query`   | `SealedLiveQuery<Row>`                    | Short-lived capability returned by the application backend. |
| `options` | `RawLiveQueryOptions<NoInferCompat<Row>>` | Set `materialize` to `false` to consume raw events.         |

### RealtimeClientOptions (#client-realtimeclientoptions)

```ts
interface RealtimeClientOptions
```

Configuration for a reusable Realtime browser client.

#### Members (#client-realtimeclientoptions-members)

| Name                | Type                                                                                                                  | Description                                                                                                                                                                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `logger?`           | `readonly RealtimeLogger`                                                                                             | Structured diagnostic sink. It is called only for events enabled by `logLevel`; exceptions from the sink are ignored. Server-issued client warnings do not use this sink.                                                                                    |
| `logLevel?`         | `readonly RealtimeLogLevel`                                                                                           | Minimum client diagnostic level. The default, `silent`, emits no structured diagnostics. Server-issued client warnings are always written to `console.error` independently of this setting. When enabled without `logger`, entries are written to `console`. |
| `parsers?`          | `readonly Readonly<Record<number, PostgreSQLBytesParser<unknown> \| PostgreSQLTextParser<unknown>> & BuiltInParsers>` | PostgreSQL result parsers keyed by type OID. These entries override [`nodePostgresParsers`](/docs/realtime/sdks/typescript/client#client-nodepostgresparsers). The client snapshots the object when it is created, so later mutations have no effect.        |
| `url`               | `readonly string`                                                                                                     | Realtime proxy WebSocket URL, using `wss:` outside local development.                                                                                                                                                                                        |
| `webSocketFactory?` | `readonly WebSocketFactory`                                                                                           | Override how the client creates its WebSocket. This is primarily useful in runtimes such as React Native, whose WebSocket constructor accepts platform-specific connection options. In browsers, omit this option to use the built-in WebSocket constructor. |
| `wrapper?`          | `readonly RealtimeWrapper`                                                                                            | Optional integration identity for usage telemetry. Unsupported values are ignored.                                                                                                                                                                           |

### WebSocketLike (#client-websocketlike)

```ts
interface WebSocketLike
```

Minimal WebSocket contract used by the Realtime client.

#### Members (#client-websocketlike-members)

| Name               | Type                                                                                                                                                                                                                              | Description                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `readyState`       | `readonly number`                                                                                                                                                                                                                 |                                                                        |
| `addEventListener` | `(type: "open", listener: () => void) => void & (type: "message", listener: (event: { readonly data: unknown }) => void) => void & (type: "close", listener: () => void) => void & (type: "error", listener: () => void) => void` |                                                                        |
| `close`            | `(code?: number, reason?: string) => void`                                                                                                                                                                                        |                                                                        |
| `send`             | `(data: string) => void`                                                                                                                                                                                                          |                                                                        |
| `terminate?`       | `() => void`                                                                                                                                                                                                                      | Immediately destroy the transport when the implementation supports it. |

### AutoRenewingSubscription (#client-autorenewingsubscription)

```ts
type AutoRenewingSubscription<Subscription> = Subscription & { autoRenew: () => () => void }
```

A subscription configured with a parent-sealing callback.

### LiveQueryChange (#client-livequerychange)

```ts
type LiveQueryChange<Row> = { readonly row: Row; readonly rowId: string; readonly type: "upsert" } | { readonly rowId: string; readonly type: "remove" } | { readonly afterRowId: string | null; readonly rowId: string; readonly type: "move" }
```

A row upsert, removal, or sequential move in an atomic publication batch.

### LiveQuerySnapshot (#client-livequerysnapshot)

```ts
type LiveQuerySnapshot<Row> = LiveQueryState & { data: readonly Row[] | undefined }
```

Materialized query rows paired with their atomic lifecycle state.

### LiveQueryState (#client-livequerystate)

```ts
type LiveQueryState = { readonly error: undefined; readonly status: "connecting" | "live" | "stale" | "closed" } | { readonly error: LiveQueryError; readonly status: "error" }
```

Atomic lifecycle state for a live-query subscription.

### PostgreSQLBytesParser (#client-postgresqlbytesparser)

```ts
type PostgreSQLBytesParser<Value = unknown> = (value: Uint8Array) => Value
```

A parser for PostgreSQL `bytea`, transported as decoded bytes.

### PostgreSQLParserForOid (#client-postgresqlparserforoid)

```ts
type PostgreSQLParserForOid<Oid extends number> = Oid extends typeof pgTypeOids.bytea ? PostgreSQLBytesParser : PostgreSQLTextParser
```

Parser input selected by the fixed Realtime OID/codec mapping.

### PostgreSQLParsers (#client-postgresqlparsers)

```ts
type PostgreSQLParsers = Readonly<Record<number, PostgreSQLTextParser | PostgreSQLBytesParser> & BuiltInParsers>
```

A sparse collection of result parsers keyed by PostgreSQL type OID.

### PostgreSQLTextParser (#client-postgresqltextparser)

```ts
type PostgreSQLTextParser<Value = unknown> = (value: string) => Value
```

A parser for a PostgreSQL value transported with the `pg_text` codec.

### RawLiveQueryUpdate (#client-rawlivequeryupdate)

```ts
type RawLiveQueryUpdate<Row> = { rows: readonly RawLiveQueryRow<Row>[]; readonly type: "rows" } | { readonly batch: LiveQueryBatchInfo; changes: readonly LiveQueryChange<Row>[]; readonly type: "changes" }
```

One authoritative raw query-result update.

`rows` replaces the complete preceding result and invalidates its row-ID
namespace. `changes` applies incrementally to the current result.

### RealtimeLogEntry (#client-realtimelogentry)

```ts
type RealtimeLogEntry = { [Event in RealtimeLogEvent]: RealtimeLogEntryFor<Event> }[RealtimeLogEvent]
```

Structured client diagnostic passed to a configured logger.

Narrowing on `event` also narrows the metadata available on the entry.

### RealtimeLogEvent (#client-realtimelogevent)

```ts
type RealtimeLogEvent = keyof RealtimeLogEventDefinition
```

Stable name for one client diagnostic event.

### RealtimeLogger (#client-realtimelogger)

```ts
type RealtimeLogger = (entry: RealtimeLogEntry) => void
```

Receives structured Realtime client diagnostics.

### RealtimeLogLevel (#client-realtimeloglevel)

```ts
type RealtimeLogLevel = "silent" | "error" | "warn" | "info" | "debug"
```

Client-side diagnostic verbosity.

### WebSocketFactory (#client-websocketfactory)

```ts
type WebSocketFactory = (url: string, protocols: string | string[]) => WebSocketLike
```

Create a WebSocket-compatible transport for the Realtime client.

### nodePostgresParsers (#client-nodepostgresparsers)

```ts
const nodePostgresParsers: PostgreSQLParsers
```

Core result parsers matching familiar node-postgres/Neon Serverless values.

Less-common and unknown OIDs are intentionally absent and fall back to their
exact PostgreSQL text. Known built-in array OIDs are decoded recursively by
the client using the active parser for their element OID.

### pgTypeOids (#client-pgtypeoids)

```ts
const pgTypeOids: Readonly<{ readonly bit: 1560; readonly bitArray: 1561; readonly bool: 16; readonly boolArray: 1000; readonly box: 603; readonly boxArray: 1020; readonly bpchar: 1042; readonly bpcharArray: 1014; readonly bytea: 17; readonly byteaArray: 1001; readonly char: 18; readonly charArray: 1002; readonly cidr: 650; readonly cidrArray: 651; readonly circle: 718; readonly circleArray: 719; readonly cstring: 2275; readonly cstringArray: 1263; readonly date: 1082; readonly dateArray: 1182; readonly float4: 700; readonly float4Array: 1021; readonly float8: 701; readonly float8Array: 1022; readonly inet: 869; readonly inetArray: 1041; readonly int2: 21; readonly int2Array: 1005; readonly int4: 23; readonly int4Array: 1007; readonly int8: 20; readonly int8Array: 1016; readonly interval: 1186; readonly intervalArray: 1187; readonly json: 114; readonly jsonArray: 199; readonly jsonb: 3802; readonly jsonbArray: 3807; readonly line: 628; readonly lineArray: 629; readonly lseg: 601; readonly lsegArray: 1018; readonly macaddr: 829; readonly macaddr8: 774; readonly macaddr8Array: 775; readonly macaddrArray: 1040; readonly money: 790; readonly moneyArray: 791; readonly name: 19; readonly nameArray: 1003; readonly numeric: 1700; readonly numericArray: 1231; readonly oid: 26; readonly oidArray: 1028; readonly path: 602; readonly pathArray: 1019; readonly pgLsn: 3220; readonly pgLsnArray: 3221; readonly point: 600; readonly pointArray: 1017; readonly polygon: 604; readonly polygonArray: 1027; readonly text: 25; readonly textArray: 1009; readonly time: 1083; readonly timeArray: 1183; readonly timestamp: 1114; readonly timestampArray: 1115; readonly timestamptz: 1184; readonly timestamptzArray: 1185; readonly timetz: 1266; readonly timetzArray: 1270; readonly uuid: 2950; readonly uuidArray: 2951; readonly varbit: 1562; readonly varbitArray: 1563; readonly varchar: 1043; readonly varcharArray: 1015; readonly xml: 142; readonly xmlArray: 143 }>
```

Stable PostgreSQL type OIDs used by the built-in Realtime parsers.

### postgresJsParsers (#client-postgresjsparsers)

```ts
const postgresJsParsers: PostgreSQLParsers
```

Parsers that differ from the core defaults when matching Postgres.js.
Spread this partial preset into the client's `parsers` option.

### RealtimeWrapper (#client-realtimewrapper)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-realtimewrapper).

### SealedLiveQuery (#client-sealedlivequery)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-sealedlivequery).
