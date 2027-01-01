**Import specifier** `@neon/realtime/client`

### Symbols (#client-types-symbols)

| Symbol                                                                           | Kind       | Summary                                                                                                                                                                                              |
| -------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`AutoRenewOptions`](#client-autorenewoptions)                                   | Interface  | Parent sealing required for initial sealing or optional automatic renewal.                                                                                                                           |
| [`LiveQueryBatchInfo`](#client-livequerybatchinfo)                               | Interface  | Metadata for one atomically published batch of PostgreSQL transactions.                                                                                                                              |
| [`LiveQueryError`](#client-livequeryerror)                                       | Interface  | An error reported by a live-query subscription.                                                                                                                                                      |
| [`MaterializedLiveQueryOptions`](#client-materializedlivequeryoptions)           | Interface  | Options for the default materialized subscription.                                                                                                                                                   |
| [`MaterializedLiveQuerySubscription`](#client-materializedlivequerysubscription) | Interface  | A live-query subscription that also retains and publishes the current rows.                                                                                                                          |
| [`OnDemandLiveQueryOptions`](#client-ondemandlivequeryoptions)                   | Interface  | On-demand always uses application-owned materialization.                                                                                                                                             |
| [`OnDemandLiveQuerySubscription`](#client-ondemandlivequerysubscription)         | Interface  | A changes-only subscription whose consumer owns its loaded rows.                                                                                                                                     |
| [`PaginatedLiveQueryOptions`](#client-paginatedlivequeryoptions)                 | Interface  | A forward-only page loader over one raw on-demand subscription.                                                                                                                                      |
| [`PaginatedLiveQuerySubscription`](#client-paginatedlivequerysubscription)       | Interface  | Accumulates one live range; loadNextPage also requests the first page.                                                                                                                               |
| [`PaginationOrdering`](#client-paginationordering)                               | Interface  | Matching local comparison and application-defined page demand.                                                                                                                                       |
| [`QuerySealer`](#client-querysealer)                                             | Interface  | Application-owned transport for obtaining initial and replacement sealed queries.                                                                                                                    |
| [`QuerySealingOptions`](#client-querysealingoptions)                             | Interface  | Cancellation travels alongside the envelope, rather than inside it.                                                                                                                                  |
| [`RawLiveQueryOptions`](#client-rawlivequeryoptions)                             | Interface  | Options for a raw, non-materializing subscription.                                                                                                                                                   |
| [`RawLiveQueryRow`](#client-rawlivequeryrow)                                     | Interface  | A row in a complete raw result, paired with its opaque Realtime identity.                                                                                                                            |
| [`RawLiveQuerySubscription`](#client-rawlivequerysubscription)                   | Interface  |                                                                                                                                                                                                      |
| [`SubsetReadResult`](#client-subsetreadresult)                                   | Interface  | Summary of the original ordered rows, captured before live replay.                                                                                                                                   |
| [`WebSocketLike`](#client-websocketlike)                                         | Interface  | Minimal WebSocket contract used by the Realtime client.                                                                                                                                              |
| [`AutoRenewingSubscription`](#client-autorenewingsubscription)                   | Type alias | A subscription configured with a parent-sealing callback.                                                                                                                                            |
| [`LiveQueryChange`](#client-livequerychange)                                     | Type alias | A row upsert, removal, or sequential move in an atomic publication batch.                                                                                                                            |
| [`LiveQueryColumn`](#client-livequerycolumn)                                     | Type alias | Metadata for one exposed result field; this is not a database schema.                                                                                                                                |
| [`LiveQuerySnapshot`](#client-livequerysnapshot)                                 | Type alias | Materialized query rows paired with their atomic lifecycle state.                                                                                                                                    |
| [`LiveQueryState`](#client-livequerystate)                                       | Type alias | Atomic lifecycle state for a live-query subscription.                                                                                                                                                |
| [`OnDemandBatchInfo`](#client-ondemandbatchinfo)                                 | Type alias | A stream publication or an additive, reconciled subset result.                                                                                                                                       |
| [`OnDemandLiveQueryChange`](#client-ondemandlivequerychange)                     | Type alias | Keyed content changes for an incomplete, application-owned result.                                                                                                                                   |
| [`OnDemandLiveQueryUpdate`](#client-ondemandlivequeryupdate)                     | Type alias | On-demand subscriptions never emit complete replacement rows or moves.                                                                                                                               |
| [`PaginatedLiveQuerySnapshot`](#client-paginatedlivequerysnapshot)               | Type alias | Stable snapshot suitable for useSyncExternalStore and other framework adapters.                                                                                                                      |
| [`PostgreSQLBytesParser`](#client-postgresqlbytesparser)                         | Type alias | A parser for PostgreSQL `bytea`, transported as decoded bytes.                                                                                                                                       |
| [`PostgreSQLParserForOid`](#client-postgresqlparserforoid)                       | Type alias | Parser input selected by the fixed Realtime OID/codec mapping.                                                                                                                                       |
| [`PostgreSQLParsers`](#client-postgresqlparsers)                                 | Type alias | A sparse collection of result parsers keyed by PostgreSQL type OID.                                                                                                                                  |
| [`PostgreSQLTextParser`](#client-postgresqltextparser)                           | Type alias | A parser for a PostgreSQL value transported with the `pg_text` codec.                                                                                                                                |
| [`QuerySealingTransport`](#client-querysealingtransport)                         | Type alias | Application transport: handles authentication, serialization and errors.                                                                                                                             |
| [`RawLiveQueryUpdate`](#client-rawlivequeryupdate)                               | Type alias | One authoritative raw query-result update. `rows` replaces the complete preceding result and invalidates its row-ID namespace. `changes` applies incrementally to the current result.                |
| [`RealtimeLogEntry`](#client-realtimelogentry)                                   | Type alias | Structured client diagnostic passed to a configured logger. Narrowing on `event` also narrows the metadata available on the entry.                                                                   |
| [`RealtimeLogEvent`](#client-realtimelogevent)                                   | Type alias | Stable name for one client diagnostic event.                                                                                                                                                         |
| [`RealtimeLogger`](#client-realtimelogger)                                       | Type alias | Receives structured Realtime client diagnostics.                                                                                                                                                     |
| [`RealtimeLogLevel`](#client-realtimeloglevel)                                   | Type alias | Client-side diagnostic verbosity.                                                                                                                                                                    |
| [`WebSocketFactory`](#client-websocketfactory)                                   | Type alias | Create a WebSocket-compatible transport for the Realtime client.                                                                                                                                     |
| [`NonEmptyArray`](#client-nonemptyarray)                                         | Re-export  | One or more values, without a mutable array requirement.                                                                                                                                             |
| [`PaginationColumn`](#client-paginationcolumn)                                   | Re-export  | Ordering interpreted identically by the client and pagination subset sealer.                                                                                                                         |
| [`PaginationDemand`](#client-paginationdemand)                                   | Re-export  | JSON-safe loading demand generated by createPaginationOrdering.                                                                                                                                      |
| [`PaginationValue`](#client-paginationvalue)                                     | Re-export  | Values supported by the initial declarative comparison contract.                                                                                                                                     |
| [`QuerySealingRequest`](#client-querysealingrequest)                             | Re-export  | The shared endpoint envelope. Its demand format belongs to the application.                                                                                                                          |
| [`QuerySealingResponse`](#client-querysealingresponse)                           | Re-export  | JSON-compatible data returned by a shared sealing endpoint.                                                                                                                                          |
| [`RealtimeWrapper`](#client-realtimewrapper)                                     | Re-export  | Client integrations recognized by Realtime usage telemetry.                                                                                                                                          |
| [`SealedLiveQuery`](#client-sealedlivequery)                                     | Re-export  | JSON-compatible sealed representation of one exact live query. The query is a short-lived bearer credential. Transport it over HTTPS and do not put it in URLs, logs, or persistent browser storage. |
| [`SealedSubset`](#client-sealedsubset)                                           | Re-export  | JSON-compatible authorization to read a subset of one exact parent query. Each execution obtains fresh rows. The grant can be reused until expiry, including after renewal of the same parent query. |

### AutoRenewOptions (#client-autorenewoptions)

```ts
interface AutoRenewOptions<Row>
```

Parent sealing required for initial sealing or optional automatic renewal.

#### Members (#client-autorenewoptions-members)

| Name     | Type                                                                                                                                   | Description |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `sealer` | `readonly QuerySealer<Row, never> & { readonly seal: (options?: { readonly signal?: AbortSignal }) => Promise<SealedLiveQuery<Row>> }` |             |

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
| `cause?`    | `unknown`          | Inherited from `Error`.                                                |
| `code`      | `readonly string`  | Stable machine-readable error code.                                    |
| `message`   | `string`           | Inherited from `Error`.                                                |
| `name`      | `string`           | Inherited from `Error`.                                                |
| `retryable` | `readonly boolean` | Whether reconnecting or obtaining a fresh sealed query may recover it. |
| `sqlState?` | `readonly string`  | PostgreSQL SQLSTATE supplied for an authenticated debug query failure. |
| `stack?`    | `string`           | Inherited from `Error`.                                                |

### MaterializedLiveQueryOptions (#client-materializedlivequeryoptions)

```ts
interface MaterializedLiveQueryOptions<Row>
```

Options for the default materialized subscription.

#### Members (#client-materializedlivequeryoptions-members)

| Name           | Type                               | Description                                                                                                                                                                                                             |
| -------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialData?` | `readonly Row[]`                   | Preloaded rows exposed while connecting to the authoritative result. Supply decoded rows matching the live result, restoring any values changed by transport serialization (for example, JSON date strings) beforehand. |
| `materialize?` | `readonly true`                    | Select materialization; omitted and `true` are equivalent.                                                                                                                                                              |
| `mode?`        | `readonly "eager"`                 | Eager is the default and loads a complete initial result.                                                                                                                                                               |
| `sealer?`      | `readonly QuerySealer<Row, never>` | Application callback used when automatic renewal is enabled.                                                                                                                                                            |

### MaterializedLiveQuerySubscription (#client-materializedlivequerysubscription)

```ts
interface MaterializedLiveQuerySubscription<Row> extends RawLiveQuerySubscription<Row>
```

A live-query subscription that also retains and publishes the current rows.

#### Members (#client-materializedlivequerysubscription-members)

| Name                                                                      | Type                                                                              | Description                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitRows`](#client-materializedlivequerysubscriptionawaitrows)         | `(matches: (rows: readonly Row[]) => boolean, timeout?: number) => Promise<void>` | Wait until the materialized rows satisfy a predicate. The current snapshot is inspected before waiting for later changes, so this also succeeds when matching rows arrived before the call.                                                                                                                     |
| [`awaitTxId`](#client-materializedlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                               | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                                 |
| `getColumns`                                                              | `() => readonly Readonly<Column>[] \| undefined`                                  | Result columns for the current admission, including aliases/computed outputs. Undefined before admission, during reconnect/expired-query re-admission, and after closure/failure. A reset within the same admission retains them. No rows or extra schema request are needed. Available by the live transition. |
| `getSnapshot`                                                             | `() => LiveQuerySnapshot<Row>`                                                    | Return the current rows and lifecycle state atomically.                                                                                                                                                                                                                                                         |
| `getState`                                                                | `() => LiveQueryState`                                                            | Return the complete current lifecycle state.                                                                                                                                                                                                                                                                    |
| [`onChange`](#client-materializedlivequerysubscriptiononchange)           | `(listener: (snapshot: LiveQuerySnapshot<Row>) => void) => () => void`            | Observe row or lifecycle changes as complete snapshots. The listener runs after complete-row replacements, incremental changes, and state transitions.                                                                                                                                                          |
| [`onStateChange`](#client-materializedlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`                       | Observe lifecycle transitions.                                                                                                                                                                                                                                                                                  |
| [`onUpdate`](#client-materializedlivequerysubscriptiononupdate)           | `(listener: (update: RawLiveQueryUpdate<Row>) => void) => () => void`             | Observe complete-row replacements and incremental changes through one ordered update stream. Every affected materialized subscription has already applied an update before its listener runs.                                                                                                                   |
| [`renew`](#client-materializedlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                                  | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result.                 |
| `unsubscribe`                                                             | `() => void`                                                                      | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                                   |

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

### OnDemandLiveQueryOptions (#client-ondemandlivequeryoptions)

```ts
interface OnDemandLiveQueryOptions<Row = never>
```

On-demand always uses application-owned materialization.

#### Members (#client-ondemandlivequeryoptions-members)

| Name           | Type                               | Description |
| -------------- | ---------------------------------- | ----------- |
| `initialData?` | `readonly undefined`               |             |
| `materialize?` | `readonly false`                   |             |
| `mode`         | `readonly "on-demand"`             |             |
| `sealer?`      | `readonly QuerySealer<Row, never>` |             |

### OnDemandLiveQuerySubscription (#client-ondemandlivequerysubscription)

```ts
interface OnDemandLiveQuerySubscription<Row> extends Omit<RawLiveQuerySubscription<Row>, "onUpdate">
```

A changes-only subscription whose consumer owns its loaded rows.

#### Members (#client-ondemandlivequerysubscription-members)

| Name                                                                  | Type                                                                                                         | Description                                                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitTxId`](#client-ondemandlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                                                          | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                                 |
| `getColumns`                                                          | `() => readonly Readonly<Column>[] \| undefined`                                                             | Result columns for the current admission, including aliases/computed outputs. Undefined before admission, during reconnect/expired-query re-admission, and after closure/failure. A reset within the same admission retains them. No rows or extra schema request are needed. Available by the live transition. |
| `getState`                                                            | `() => LiveQueryState`                                                                                       | Return the complete current lifecycle state.                                                                                                                                                                                                                                                                    |
| [`onStateChange`](#client-ondemandlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`                                                  | Observe lifecycle transitions.                                                                                                                                                                                                                                                                                  |
| `onUpdate`                                                            | `(listener: (update: OnDemandLiveQueryUpdate<Row>) => void) => () => void`                                   |                                                                                                                                                                                                                                                                                                                 |
| `readSubset`                                                          | `(subset: SealedSubset<Row>, options?: { readonly signal?: AbortSignal }) => Promise<SubsetReadResult<Row>>` | Resolve after additive delivery; asynchronous listener work is not awaited.                                                                                                                                                                                                                                     |
| [`renew`](#client-ondemandlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                                                             | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result.                 |
| `unsubscribe`                                                         | `() => void`                                                                                                 | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                                   |

#### OnDemandLiveQuerySubscription.awaitTxId (#client-ondemandlivequerysubscriptionawaittxid)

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

#### OnDemandLiveQuerySubscription.onStateChange (#client-ondemandlivequerysubscriptiononstatechange)

```ts
onStateChange(listener: (state: LiveQueryState) => void): () => void
```

Observe lifecycle transitions.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                              | Description |
| ---------- | --------------------------------- | ----------- |
| `listener` | `(state: LiveQueryState) => void` |             |

#### OnDemandLiveQuerySubscription.renew (#client-ondemandlivequerysubscriptionrenew)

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

### PaginatedLiveQueryOptions (#client-paginatedlivequeryoptions)

```ts
interface PaginatedLiveQueryOptions<Row, Demand>
```

A forward-only page loader over one raw on-demand subscription.

#### Members (#client-paginatedlivequeryoptions-members)

| Name       | Type                                                                                                                                                                              | Description                                                                                                                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ordering` | `readonly PaginationOrdering<Row, Demand>`                                                                                                                                        |                                                                                                                                                                                                                                         |
| `pageSize` | `readonly number`                                                                                                                                                                 |                                                                                                                                                                                                                                         |
| `sealer`   | `readonly QuerySealer<Row, Demand> & { readonly sealSubset: (options: { readonly demand: Demand; readonly signal?: AbortSignal }) => Promise<NonEmptyArray<SealedSubset<Row>>> }` | Seal one logical page in nondecreasing ordering.compare order. Return exactly pageSize original rows unless no later rows remain: a short page signals the end. Multiple grants must describe disjoint parts of that same ordered page. |

### PaginatedLiveQuerySubscription (#client-paginatedlivequerysubscription)

```ts
interface PaginatedLiveQuerySubscription<Row> extends Omit<RawLiveQuerySubscription<Row>, "onUpdate">
```

Accumulates one live range; loadNextPage also requests the first page.

#### Members (#client-paginatedlivequerysubscription-members)

| Name                                                                   | Type                                                                            | Description                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitTxId`](#client-paginatedlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                             | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                                 |
| `getColumns`                                                           | `() => readonly Readonly<Column>[] \| undefined`                                | Result columns for the current admission, including aliases/computed outputs. Undefined before admission, during reconnect/expired-query re-admission, and after closure/failure. A reset within the same admission retains them. No rows or extra schema request are needed. Available by the live transition. |
| `getSnapshot`                                                          | `() => PaginatedLiveQuerySnapshot<Row>`                                         |                                                                                                                                                                                                                                                                                                                 |
| `getState`                                                             | `() => LiveQueryState`                                                          | Return the complete current lifecycle state.                                                                                                                                                                                                                                                                    |
| `loadNextPage`                                                         | `() => Promise<void>`                                                           | Concurrent calls share one load. Reset returns the loader to its initial state.                                                                                                                                                                                                                                 |
| `onChange`                                                             | `(listener: (snapshot: PaginatedLiveQuerySnapshot<Row>) => void) => () => void` |                                                                                                                                                                                                                                                                                                                 |
| [`onStateChange`](#client-paginatedlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`                     | Observe lifecycle transitions.                                                                                                                                                                                                                                                                                  |
| [`renew`](#client-paginatedlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                                | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result.                 |
| `unsubscribe`                                                          | `() => void`                                                                    | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                                   |

#### PaginatedLiveQuerySubscription.awaitTxId (#client-paginatedlivequerysubscriptionawaittxid)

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

#### PaginatedLiveQuerySubscription.onStateChange (#client-paginatedlivequerysubscriptiononstatechange)

```ts
onStateChange(listener: (state: LiveQueryState) => void): () => void
```

Observe lifecycle transitions.

**Returns:** A function that removes this listener.

**Parameters**

| Name       | Type                              | Description |
| ---------- | --------------------------------- | ----------- |
| `listener` | `(state: LiveQueryState) => void` |             |

#### PaginatedLiveQuerySubscription.renew (#client-paginatedlivequerysubscriptionrenew)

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

### PaginationOrdering (#client-paginationordering)

```ts
interface PaginationOrdering<Row, Demand>
```

Matching local comparison and application-defined page demand.

#### Members (#client-paginationordering-members)

| Name           | Type                                                                                    | Description                                                               |
| -------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `compare`      | `readonly (a: Row, b: Row) => number`                                                   | A deterministic total order, including a unique tie-breaker.              |
| `createDemand` | `readonly (options: { readonly after: Row \| null; readonly limit: number }) => Demand` | Continue after the original saved boundary; null requests the first page. |

### QuerySealer (#client-querysealer)

```ts
interface QuerySealer<Row, Demand = never>
```

Application-owned transport for obtaining initial and replacement sealed queries.

#### Members (#client-querysealer-members)

| Name          | Type                                                                                                                          | Description                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `seal?`       | `readonly (options?: { readonly signal?: AbortSignal }) => Promise<SealedLiveQuery<Row>>`                                     | Obtain authorization for the same exact query; the SDK schedules retries. |
| `sealSubset?` | `readonly (options: { readonly demand: Demand; readonly signal?: AbortSignal }) => Promise<NonEmptyArray<SealedSubset<Row>>>` | Obtain one or more subset grants using an application-defined demand.     |

### QuerySealingOptions (#client-querysealingoptions)

```ts
interface QuerySealingOptions
```

Cancellation travels alongside the envelope, rather than inside it.

#### Members (#client-querysealingoptions-members)

| Name      | Type                   | Description |
| --------- | ---------------------- | ----------- |
| `signal?` | `readonly AbortSignal` |             |

### RawLiveQueryOptions (#client-rawlivequeryoptions)

```ts
interface RawLiveQueryOptions<Row = never>
```

Options for a raw, non-materializing subscription.

#### Members (#client-rawlivequeryoptions-members)

| Name          | Type                               | Description                                                          |
| ------------- | ---------------------------------- | -------------------------------------------------------------------- |
| `materialize` | `readonly false`                   | Disable SDK materialization and consume raw result updates directly. |
| `mode?`       | `readonly "eager"`                 |                                                                      |
| `sealer?`     | `readonly QuerySealer<Row, never>` | Application callback used when automatic renewal is enabled.         |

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

#### Members (#client-rawlivequerysubscription-members)

| Name                                                             | Type                                                                  | Description                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitTxId`](#client-rawlivequerysubscriptionawaittxid)         | `(txid: string, timeout?: number) => Promise<void>`                   | Wait until this subscription has applied a PostgreSQL transaction. Recently applied transaction IDs are retained so this also succeeds when the batch arrives before the caller receives the mutation response.                                                                                                 |
| `getColumns`                                                     | `() => readonly Readonly<Column>[] \| undefined`                      | Result columns for the current admission, including aliases/computed outputs. Undefined before admission, during reconnect/expired-query re-admission, and after closure/failure. A reset within the same admission retains them. No rows or extra schema request are needed. Available by the live transition. |
| `getState`                                                       | `() => LiveQueryState`                                                | Return the complete current lifecycle state.                                                                                                                                                                                                                                                                    |
| [`onStateChange`](#client-rawlivequerysubscriptiononstatechange) | `(listener: (state: LiveQueryState) => void) => () => void`           | Observe lifecycle transitions.                                                                                                                                                                                                                                                                                  |
| [`onUpdate`](#client-rawlivequerysubscriptiononupdate)           | `(listener: (update: RawLiveQueryUpdate<Row>) => void) => () => void` | Observe complete-row replacements and incremental changes through one ordered update stream. Every affected materialized subscription has already applied an update before its listener runs.                                                                                                                   |
| [`renew`](#client-rawlivequerysubscriptionrenew)                 | `(query: SealedLiveQuery<Row>) => Promise<void>`                      | Renew this logical subscription with a capability for the same exact query. If the preceding subscription has expired, the client creates a new wire subscription while preserving this object, its listeners, and any retained rows. The replacement then produces a new authoritative result.                 |
| `unsubscribe`                                                    | `() => void`                                                          | Permanently close this subscription and remove its listeners.                                                                                                                                                                                                                                                   |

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

### SubsetReadResult (#client-subsetreadresult)

```ts
interface SubsetReadResult<Row>
```

Summary of the original ordered rows, captured before live replay.

#### Members (#client-subsetreadresult-members)

| Name       | Type                                                                    | Description |
| ---------- | ----------------------------------------------------------------------- | ----------- |
| `snapshot` | `readonly { readonly lastRow: Row \| null; readonly rowCount: number }` |             |
| `subsetId` | `readonly string`                                                       |             |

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

### LiveQueryColumn (#client-livequerycolumn)

```ts
type LiveQueryColumn = Readonly<WireColumn>
```

Metadata for one exposed result field; this is not a database schema.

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

### OnDemandBatchInfo (#client-ondemandbatchinfo)

```ts
type OnDemandBatchInfo = LiveQueryBatchInfo & { readonly source: "stream" } | { readonly source: "subset"; readonly subsetId: string }
```

A stream publication or an additive, reconciled subset result.

### OnDemandLiveQueryChange (#client-ondemandlivequerychange)

```ts
type OnDemandLiveQueryChange<Row> = Exclude<LiveQueryChange<Row>, { readonly type: "move" }>
```

Keyed content changes for an incomplete, application-owned result.

### OnDemandLiveQueryUpdate (#client-ondemandlivequeryupdate)

```ts
type OnDemandLiveQueryUpdate<Row> = { readonly batch: OnDemandBatchInfo; changes: readonly OnDemandLiveQueryChange<Row>[]; readonly type: "changes" } | { readonly type: "reset" }
```

On-demand subscriptions never emit complete replacement rows or moves.

### PaginatedLiveQuerySnapshot (#client-paginatedlivequerysnapshot)

```ts
type PaginatedLiveQuerySnapshot<Row> = LiveQueryState & { data: readonly Row[]; readonly hasNextPage: boolean | undefined; readonly isLoadingNextPage: boolean; readonly nextPageError: unknown }
```

Stable snapshot suitable for useSyncExternalStore and other framework adapters.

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

### QuerySealingTransport (#client-querysealingtransport)

```ts
type QuerySealingTransport<Row, Demand = unknown> = (body: QuerySealingRequest<Demand>, options: QuerySealingOptions) => Promise<QuerySealingResponse<Row>>
```

Application transport: handles authentication, serialization and errors.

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

### NonEmptyArray (#client-nonemptyarray)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-nonemptyarray).

### PaginationColumn (#client-paginationcolumn)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-paginationcolumn).

### PaginationDemand (#client-paginationdemand)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-paginationdemand).

### PaginationValue (#client-paginationvalue)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-paginationvalue).

### QuerySealingRequest (#client-querysealingrequest)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-querysealingrequest).

### QuerySealingResponse (#client-querysealingresponse)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-querysealingresponse).

### RealtimeWrapper (#client-realtimewrapper)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-realtimewrapper).

### SealedLiveQuery (#client-sealedlivequery)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-sealedlivequery).

### SealedSubset (#client-sealedsubset)

Re-exported from [Backend](/docs/realtime/sdks/typescript/backend#backend-sealedsubset).
