**Import specifier** `@neon/realtime/client`

### Symbols (#client-symbols)

| Symbol                                                         | Kind      | Summary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`createPaginationOrdering`](#client-createpaginationordering) | Function  | Compare booleans, integer numbers, UUIDs and C-collated text in PostgreSQL order. The fields must include a unique tie-breaker and retain default row decoding.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| [`createQuerySealer`](#client-createquerysealer)               | Function  | Build shared-endpoint envelopes and delegate each request to application code. The callback owns transport and authentication; no HTTP client is installed. Demand is forwarded unchanged. Supply a typed transport to infer its format and the parent's row type, including through framework RPC clients.                                                                                                                                                                                                                                                                                                                    |
| [`createRealtimeClient`](#client-createrealtimeclient)         | Function  | Create a reusable client that lazily opens and multiplexes a Realtime WebSocket connection that is bound by its first accepted query capability. The connection carries no user session credential; each subscription sends its own short-lived sealed query. Idle connections are heartbeat-probed, and recoverable disconnects retry with capped jittered backoff until the connection recovers or the client is closed.                                                                                                                                                                                                     |
| [`defineParsers`](#client-defineparsers)                       | Function  | Define an OID-keyed parser preset with contextual input types. OID `pgTypeOids.bytea` receives `Uint8Array`; every other OID receives PostgreSQL text. The returned object is a frozen snapshot of the input.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [`QueryRefreshController`](#client-queryrefreshcontroller)     | Class     | Schedules capability refreshes for subscriptions and framework integrations. Most applications should use subscription `autoRenew()` or supply `refreshQuery` to their React or TanStack DB integration. This class remains available for existing integrations. It refreshes before expiry, when a third of the capability's lifetime or 10 seconds remain, whichever comes first, and retries across capability expiry or an arbitrarily long transport outage. Refreshes stop once the associated subscription is in error or closed. A successful manual renewal can recover `QUERY_REFRESH_FAILED` and resume scheduling. |
| [`RealtimeClient`](#client-realtimeclient)                     | Interface | A client that multiplexes independently disposable subscriptions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`RealtimeClientOptions`](#client-realtimeclientoptions)       | Interface | Configuration for a reusable Realtime browser client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| [`nodePostgresParsers`](#client-nodepostgresparsers)           | Variable  | Core result parsers matching familiar node-postgres/Neon Serverless values. Less-common and unknown OIDs are intentionally absent and fall back to their exact PostgreSQL text. Known built-in array OIDs are decoded recursively by the client using the active parser for their element OID.                                                                                                                                                                                                                                                                                                                                 |
| [`pgTypeOids`](#client-pgtypeoids)                             | Variable  | Stable PostgreSQL type OIDs used by the built-in Realtime parsers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| [`postgresJsParsers`](#client-postgresjsparsers)               | Variable  | Parsers that differ from the core defaults when matching Postgres.js. Spread this partial preset into the client's `parsers` option.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### createPaginationOrdering (#client-createpaginationordering)

```ts
function createPaginationOrdering<Row>(columns: readonly PaginationColumn<NoInferCompat<Extract<keyof Row, string>>>[]): PaginationOrdering<Row, PaginationDemand>
```

Compare booleans, integer numbers, UUIDs and C-collated text in PostgreSQL order.
The fields must include a unique tie-breaker and retain default row decoding.

#### Type parameters (#client-createpaginationordering-1-type-parameters)

| Name  | Default | Description |
| ----- | ------- | ----------- |
| `Row` |         |             |

#### Parameters (#client-createpaginationordering-1-parameters)

| Name      | Type                                                                     | Description |
| --------- | ------------------------------------------------------------------------ | ----------- |
| `columns` | `readonly PaginationColumn<NoInferCompat<Extract<keyof Row, string>>>[]` |             |

#### Returns (#client-createpaginationordering-1-returns)

`PaginationOrdering<Row, PaginationDemand>`

```ts
function createPaginationOrdering<Column extends string>(columns: readonly PaginationColumn<Column>[]): PaginationOrdering<Record<Column, unknown>, PaginationDemand>
```

Infer required output fields when the enclosing subscription is still inferring its row.

#### Type parameters (#client-createpaginationordering-2-type-parameters)

| Name     | Default | Description |
| -------- | ------- | ----------- |
| `Column` |         |             |

#### Parameters (#client-createpaginationordering-2-parameters)

| Name      | Type                                  | Description |
| --------- | ------------------------------------- | ----------- |
| `columns` | `readonly PaginationColumn<Column>[]` |             |

#### Returns (#client-createpaginationordering-2-returns)

`PaginationOrdering<Record<Column, unknown>, PaginationDemand>`

### createQuerySealer (#client-createquerysealer)

```ts
function createQuerySealer<Row, Demand = unknown>(transport: QuerySealingTransport<Row, Demand>): Required<QuerySealer<Row, Demand>>
```

Build shared-endpoint envelopes and delegate each request to application code.
The callback owns transport and authentication; no HTTP client is installed.
Demand is forwarded unchanged. Supply a typed transport to infer its format
and the parent's row type, including through framework RPC clients.

#### Type parameters (#client-createquerysealer-1-type-parameters)

| Name     | Default   | Description |
| -------- | --------- | ----------- |
| `Row`    |           |             |
| `Demand` | `unknown` |             |

#### Parameters (#client-createquerysealer-1-parameters)

| Name        | Type                                 | Description |
| ----------- | ------------------------------------ | ----------- |
| `transport` | `QuerySealingTransport<Row, Demand>` |             |

#### Returns (#client-createquerysealer-1-returns)

`Required<QuerySealer<Row, Demand>>`

```ts
function createQuerySealer<Row>(transport: QuerySealingTransport<Row, never>): Required<QuerySealer<Row, never>>
```

Build shared-endpoint envelopes and delegate each request to application code.
The callback owns transport and authentication; no HTTP client is installed.
Demand is forwarded unchanged. Supply a typed transport to infer its format
and the parent's row type, including through framework RPC clients.

#### Type parameters (#client-createquerysealer-2-type-parameters)

| Name  | Default | Description |
| ----- | ------- | ----------- |
| `Row` |         |             |

#### Parameters (#client-createquerysealer-2-parameters)

| Name        | Type                                | Description |
| ----------- | ----------------------------------- | ----------- |
| `transport` | `QuerySealingTransport<Row, never>` |             |

#### Returns (#client-createquerysealer-2-returns)

`Required<QuerySealer<Row, never>>`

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

| Name      | Type                    | Description                                                        |
| --------- | ----------------------- | ------------------------------------------------------------------ |
| `options` | `RealtimeClientOptions` | Browser client configuration, including the Realtime endpoint URL. |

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
available for existing integrations. It refreshes before expiry, when a
third of the capability's lifetime or 10 seconds remain, whichever comes
first, and retries across capability expiry or an arbitrarily long transport
outage. Refreshes stop once the associated subscription is in error or
closed. A successful manual renewal can recover `QUERY_REFRESH_FAILED` and
resume scheduling.

#### Members (#client-queryrefreshcontroller-members)

| Name                                                                     | Type                                                                                    | Description                                                                                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `constructor`                                                            | `new <Row>(options: QueryRefreshControllerOptions<Row>) => QueryRefreshController<Row>` |                                                                                                                                           |
| `currentQuery`                                                           | `() => SealedLiveQuery<Row>`                                                            | Return the capability currently managed by this controller.                                                                               |
| [`replaceSealedQuery`](#client-queryrefreshcontrollerreplacesealedquery) | `(query: SealedLiveQuery<Row>) => Promise<void>`                                        | Apply a replacement capability immediately and schedule its next refresh.                                                                 |
| `setRefreshCallback`                                                     | `(refreshQuery: (() => Promise<SealedLiveQuery<Row>>) \| undefined) => void`            | Replace the callback used to obtain a fresh capability. Passing `undefined` disables scheduled refreshes without stopping the controller. |
| `setSubscription`                                                        | `(subscription: RefreshSubscription<Row> \| undefined) => void`                         | Associate the active subscription managed by this controller. Refreshes stop once it is in error or closed.                               |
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

### RealtimeClient (#client-realtimeclient)

```ts
interface RealtimeClient
```

A client that multiplexes independently disposable subscriptions.

#### Members (#client-realtimeclient-members)

| Name                                           | Type                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Description                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `close`                                        | `() => void`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Permanently close all subscriptions and the underlying WebSocket.              |
| [`subscribe`](#client-realtimeclientsubscribe) | `<Row>(options: AutoRenewOptions<Row> & OnDemandLiveQueryOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<OnDemandLiveQuerySubscription<Row>> & <Row>(options: AutoRenewOptions<Row> & MaterializedLiveQueryOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<MaterializedLiveQuerySubscription<Row>> & <Row>(options: AutoRenewOptions<Row> & RawLiveQueryOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<RawLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options: OnDemandLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<OnDemandLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options: OnDemandLiveQueryOptions<NoInferCompat<Row>>) => OnDemandLiveQuerySubscription<Row> & <Row>(query: SealedLiveQuery<Row>, options: MaterializedLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<MaterializedLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options?: MaterializedLiveQueryOptions<NoInferCompat<Row>>) => MaterializedLiveQuerySubscription<Row> & <Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<RawLiveQuerySubscription<Row>> & <Row>(query: SealedLiveQuery<Row>, options: RawLiveQueryOptions<NoInferCompat<Row>>) => RawLiveQuerySubscription<Row>` | Seal and start an on-demand subscription; return immediately while connecting. |
| `subscribePaginated`                           | `<Row, Demand>(options: AutoRenewOptions<Row> & PaginatedLiveQueryOptions<NoInferCompat<Row>, Demand>) => AutoRenewingSubscription<PaginatedLiveQuerySubscription<Row>> & <Row, Demand>(query: SealedLiveQuery<Row>, options: PaginatedLiveQueryOptions<NoInferCompat<Row>, Demand> & AutoRenewOptions<NoInferCompat<Row>>) => AutoRenewingSubscription<PaginatedLiveQuerySubscription<Row>> & <Row, Demand>(query: SealedLiveQuery<Row>, options: PaginatedLiveQueryOptions<NoInferCompat<Row>, Demand>) => PaginatedLiveQuerySubscription<Row>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Seal the parent automatically and load pages on request; return immediately.   |

#### RealtimeClient.subscribe (#client-realtimeclientsubscribe)

```ts
subscribe<Row>(options: AutoRenewOptions<Row> & OnDemandLiveQueryOptions<NoInferCompat<Row>>): AutoRenewingSubscription<OnDemandLiveQuerySubscription<Row>>
```

Seal and start an on-demand subscription; return immediately while connecting.

**Parameters**

| Name      | Type                                                                   | Description |
| --------- | ---------------------------------------------------------------------- | ----------- |
| `options` | `AutoRenewOptions<Row> & OnDemandLiveQueryOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(options: AutoRenewOptions<Row> & MaterializedLiveQueryOptions<NoInferCompat<Row>>): AutoRenewingSubscription<MaterializedLiveQuerySubscription<Row>>
```

Seal and start a materialized subscription, optionally with preloaded rows.

**Parameters**

| Name      | Type                                                                       | Description |
| --------- | -------------------------------------------------------------------------- | ----------- |
| `options` | `AutoRenewOptions<Row> & MaterializedLiveQueryOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(options: AutoRenewOptions<Row> & RawLiveQueryOptions<NoInferCompat<Row>>): AutoRenewingSubscription<RawLiveQuerySubscription<Row>>
```

Seal and start a raw subscription without retaining rows in the SDK.

**Parameters**

| Name      | Type                                                              | Description |
| --------- | ----------------------------------------------------------------- | ----------- |
| `options` | `AutoRenewOptions<Row> & RawLiveQueryOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options: OnDemandLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>): AutoRenewingSubscription<OnDemandLiveQuerySubscription<Row>>
```

Start an on-demand subscription with automatic parent renewal available.

**Parameters**

| Name      | Type                                                                                  | Description |
| --------- | ------------------------------------------------------------------------------------- | ----------- |
| `query`   | `SealedLiveQuery<Row>`                                                                |             |
| `options` | `OnDemandLiveQueryOptions<NoInferCompat<Row>> & AutoRenewOptions<NoInferCompat<Row>>` |             |

```ts
subscribe<Row>(query: SealedLiveQuery<Row>, options: OnDemandLiveQueryOptions<NoInferCompat<Row>>): OnDemandLiveQuerySubscription<Row>
```

Subscribe to changes without downloading the parent result.

**Parameters**

| Name      | Type                                           | Description |
| --------- | ---------------------------------------------- | ----------- |
| `query`   | `SealedLiveQuery<Row>`                         |             |
| `options` | `OnDemandLiveQueryOptions<NoInferCompat<Row>>` |             |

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
| `url`               | `readonly string`                                                                                                     | Realtime endpoint URL, such as `NEON_REALTIME_URL`. Accepts `https:` and `wss:`; the client opens an `https:` URL as `wss:`. Use `http:` or `ws:` only for local development.                                                                                |
| `webSocketFactory?` | `readonly WebSocketFactory`                                                                                           | Override how the client creates its WebSocket. This is primarily useful in runtimes such as React Native, whose WebSocket constructor accepts platform-specific connection options. In browsers, omit this option to use the built-in WebSocket constructor. |
| `wrapper?`          | `readonly RealtimeWrapper`                                                                                            | Optional integration identity for usage telemetry. Unsupported values are ignored.                                                                                                                                                                           |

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
