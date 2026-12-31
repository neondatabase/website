**Import specifier** `@neon/realtime-tanstack`

### Symbols (#tanstack-db-symbols)

| Symbol                                                                              | Kind       | Summary                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`createRealtimeClient`](#tanstack-db-createrealtimeclient)                         | Function   | Create a Realtime client for TanStack DB collections. Applies [`tanstackParsers`](/docs/realtime/sdks/typescript/tanstack-db#tanstack-db-tanstackparsers) by default. Entries in `options.parsers` override the preset for individual PostgreSQL types. The returned client can be shared across collections and uses the core client's connection lifecycle.                                          |
| [`realtimeCollectionOptions`](#tanstack-db-realtimecollectionoptions)               | Function   | Create TanStack DB collection options backed by a raw live-query subscription. Eager is the default. On-demand mode loads TanStack-planned subsets through the required sealSubset callback. Each committed batch applies atomically. This is an unordered keyed collection: move operations do not change membership or values and are ignored. Use core materialized subscriptions for server order. |
| [`OnDemandRealtimeCollectionConfig`](#tanstack-db-ondemandrealtimecollectionconfig) | Interface  | An on-demand collection whose application transports subset sealing. TanStack owns demand planning; the adapter owns reads and materialization.                                                                                                                                                                                                                                                        |
| [`RealtimeCollectionConfig`](#tanstack-db-realtimecollectionconfig)                 | Interface  | Configuration for a Realtime-backed TanStack DB collection. The adapter owns `sync`, uses eager synchronization, and supplies its own collection utilities.                                                                                                                                                                                                                                            |
| [`RealtimeCollectionUtils`](#tanstack-db-realtimecollectionutils)                   | Interface  | Utilities attached to a Realtime-backed TanStack DB collection.                                                                                                                                                                                                                                                                                                                                        |
| [`SerializedSubsetDemand`](#tanstack-db-serializedsubsetdemand)                     | Interface  | SDK-owned, versioned JSON payload. Applications forward it unchanged.                                                                                                                                                                                                                                                                                                                                  |
| [`RealtimeClientOptions`](#tanstack-db-realtimeclientoptions)                       | Type alias | Options for a Realtime client with TanStack DB parser defaults.                                                                                                                                                                                                                                                                                                                                        |
| [`RealtimeCollectionOptions`](#tanstack-db-realtimecollectionoptions-2)             | Type alias | TanStack DB collection options produced by [`realtimeCollectionOptions`](/docs/realtime/sdks/typescript/tanstack-db#tanstack-db-realtimecollectionoptions).                                                                                                                                                                                                                                            |
| [`SealSubsetFn`](#tanstack-db-sealsubsetfn)                                         | Type alias |                                                                                                                                                                                                                                                                                                                                                                                                        |
| [`SubsetDemand`](#tanstack-db-subsetdemand)                                         | Type alias | Only semantic loading demand crosses the application's transport.                                                                                                                                                                                                                                                                                                                                      |
| [`tanstackParsers`](#tanstack-db-tanstackparsers)                                   | Variable   | PostgreSQL-compatible value representations for TanStack DB collections. Preserves int8 precision as bigint and keeps decimal and temporal text intact. Apply this preset when constructing the client passed to the collection. PostgreSQL ordering still depends on column types and collations; decimal strings and custom parsers require compatible application comparisons.                      |

### createRealtimeClient (#tanstack-db-createrealtimeclient)

```ts
function createRealtimeClient(options: RealtimeClientOptions): RealtimeClient
```

Create a Realtime client for TanStack DB collections.

Applies [`tanstackParsers`](/docs/realtime/sdks/typescript/tanstack-db#tanstack-db-tanstackparsers) by default. Entries in `options.parsers`
override the preset for individual PostgreSQL types. The returned client
can be shared across collections and uses the core client's connection lifecycle.

**Example**

```ts
import { createRealtimeClient } from "@neon/realtime-tanstack";

const client = createRealtimeClient({ url: "wss://live.neon.tech/..." });
```

#### Parameters (#tanstack-db-createrealtimeclient-parameters)

| Name      | Type                    | Description |
| --------- | ----------------------- | ----------- |
| `options` | `RealtimeClientOptions` |             |

#### Returns (#tanstack-db-createrealtimeclient-returns)

`RealtimeClient`

### realtimeCollectionOptions (#tanstack-db-realtimecollectionoptions)

```ts
function realtimeCollectionOptions<Row extends object, Key extends string | number = string | number, Schema extends StandardSchemaV1<unknown, unknown> = never>(config: AnyCollectionConfig<NoInferCompat<Row>, Key, Schema> & { readonly query: SealedLiveQuery<Row> }): RealtimeCollectionOptions<Row, Key, Schema>
```

Create TanStack DB collection options backed by a raw live-query subscription.
Eager is the default. On-demand mode loads TanStack-planned subsets through
the required sealSubset callback. Each committed batch applies atomically.
This is an unordered keyed collection: move operations do not change membership
or values and are ignored. Use core materialized subscriptions for server order.

**Returns:** Collection options to pass to TanStack DB's `createCollection()`.

#### Type parameters (#tanstack-db-realtimecollectionoptions-type-parameters)

| Name     | Default            | Description                                   |
| -------- | ------------------ | --------------------------------------------- |
| `Row`    |                    | Object row synchronized into the collection.  |
| `Key`    | `string \| number` | Stable key returned by `getKey`.              |
| `Schema` | `never`            | Optional Standard Schema used by TanStack DB. |

#### Parameters (#tanstack-db-realtimecollectionoptions-parameters)

| Name     | Type                                                                                              | Description                                                                   |
| -------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `config` | `AnyCollectionConfig<NoInferCompat<Row>, Key, Schema> & { readonly query: SealedLiveQuery<Row> }` | Live-query subscription settings and ordinary TanStack DB collection options. |

#### Returns (#tanstack-db-realtimecollectionoptions-returns)

`RealtimeCollectionOptions<Row, Key, Schema>`

### OnDemandRealtimeCollectionConfig (#tanstack-db-ondemandrealtimecollectionconfig)

```ts
interface OnDemandRealtimeCollectionConfig<Row extends object, Key extends string | number = string | number, Schema extends StandardSchemaV1 = never> extends Omit<RealtimeCollectionConfig<Row, Key, Schema>, "syncMode" | "sealSubset">
```

An on-demand collection whose application transports subset sealing.
TanStack owns demand planning; the adapter owns reads and materialization.

#### Members (#tanstack-db-ondemandrealtimecollectionconfig-members)

| Name                                                                                 | Type                                                  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`autoIndex?`](#tanstack-db-ondemandrealtimecollectionconfigautoindex)               | `"eager" \| "off"`                                    | Auto-indexing mode for the collection. When enabled, indexes will be automatically created for simple where expressions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `client`                                                                             | `readonly RealtimeClient`                             | Reusable low-level Realtime client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| [`compare?`](#tanstack-db-ondemandrealtimecollectionconfigcompare)                   | `(x: Row, y: Row) => number`                          | Optional function to compare two items. This is used to order the items in the collection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`defaultIndexType?`](#tanstack-db-ondemandrealtimecollectionconfigdefaultindextype) | `IndexConstructor<Key>`                               | Default index type to use when creating indexes without an explicit type. Required for auto-indexing. Import from '@tanstack/db'.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `defaultStringCollation?`                                                            | `StringCollationConfig`                               | Specifies how to compare data in the collection. This should be configured to match data ordering on the backend. E.g., when using the Electric DB collection these options should match the database's collation settings.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `gcTime?`                                                                            | `number`                                              | Time in milliseconds after which the collection will be garbage collected when it has no active subscribers. Defaults to 5 minutes (300000ms). Sync started without subscribers gets a minimum 50ms handoff grace period until a subscriber attaches. After the last subscriber leaves, gcTime applies without that startup minimum. Pending preloads retain the collection until they settle. Preloading ready data refreshes the retention period. A persisting transaction that touches the collection also retains it, and the period starts again when the last one completes or fails, preserving any remaining startup grace. Pending manual transactions do not retain it; keep a subscription for draft visibility until commit or rollback. Rolling back a manual transaction that stayed pending preserves the existing GC deadline. Cleanup runs at a host idle opportunity after the delay. A non-positive or non-finite value disables automatic garbage collection. |
| `getKey`                                                                             | `readonly (row: Row) => Key`                          | Derive the stable unique TanStack DB key for a row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `id?`                                                                                | `string`                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`onDelete?`](#tanstack-db-ondemandrealtimecollectionconfigondelete)                 | `DeleteMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before a delete operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [`onInsert?`](#tanstack-db-ondemandrealtimecollectionconfigoninsert)                 | `InsertMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before an insert operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [`onUpdate?`](#tanstack-db-ondemandrealtimecollectionconfigonupdate)                 | `UpdateMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before an update operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `query`                                                                              | `readonly SealedLiveQuery<Row>`                       | Initial query for the exact query backing this collection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `refreshQuery?`                                                                      | `readonly () => Promise<SealedLiveQuery<Row>>`        | Obtain a replacement capability for the same exact query before expiry. Transient failures are retried while the current capability remains valid. A collection that restarts or reloads subscribes with the newest capability this returned, and calls it straight away if that one has expired.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `schema?`                                                                            | `Schema`                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `sealSubset`                                                                         | `readonly SealSubsetFn<Row>`                          |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`startSync?`](#tanstack-db-ondemandrealtimecollectionconfigstartsync)               | `boolean`                                             | Whether to eagerly start syncing on collection creation. When true, syncing begins immediately. When false, syncing starts when the first subscriber attaches. Note: Even with startSync=true, collections will pause syncing when there are no active subscribers (typically when components querying the collection unmount), resuming when new subscribers attach. This preserves normal staleTime/gcTime behavior.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `syncMode`                                                                           | `readonly "on-demand"`                                |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

#### OnDemandRealtimeCollectionConfig.autoIndex (#tanstack-db-ondemandrealtimecollectionconfigautoindex)

```ts
autoIndex?: "eager" | "off"
```

Auto-indexing mode for the collection.
When enabled, indexes will be automatically created for simple where expressions.

**Default**

```ts
"off"
```

- "off": No automatic indexing (default). Use explicit indexes for better bundle size.
- "eager": Automatically create indexes for simple where expressions in subscribeChanges.
  Requires setting defaultIndexType.

#### OnDemandRealtimeCollectionConfig.compare (#tanstack-db-ondemandrealtimecollectionconfigcompare)

```ts
compare?: (x: Row, y: Row) => number
```

Optional function to compare two items.
This is used to order the items in the collection.

**Example**

```ts
// For a collection with a 'createdAt' field
compare: (x, y) => x.createdAt.getTime() - y.createdAt.getTime()
```

#### OnDemandRealtimeCollectionConfig.defaultIndexType (#tanstack-db-ondemandrealtimecollectionconfigdefaultindextype)

```ts
defaultIndexType?: IndexConstructor<Key>
```

Default index type to use when creating indexes without an explicit type.
Required for auto-indexing. Import from '@tanstack/db'.

**Example**

```ts
import { BasicIndex } from '@tanstack/db'
const collection = createCollection({
  defaultIndexType: BasicIndex,
  autoIndex: 'eager',
  // ...
})
```

#### OnDemandRealtimeCollectionConfig.onDelete (#tanstack-db-ondemandrealtimecollectionconfigondelete)

```ts
onDelete?: DeleteMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before a delete operation

**Example**

```ts
// Basic delete handler
onDelete: async ({ transaction, collection }) => {
  const deletedKey = transaction.mutations[0].key
  await api.deleteTodo(deletedKey)
}
```

**Example**

```ts
// Delete handler with refetch (Query Collection)
onDelete: async ({ transaction, collection }) => {
  const keysToDelete = transaction.mutations.map(m => m.key)
  await api.deleteTodos(keysToDelete)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Delete handler with sync wait (Electric Collection)
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const result = await api.deleteTodo(mutation.original.id)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Delete handler with confirmation
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const shouldDelete = await confirmDeletion(mutation.original)
  if (!shouldDelete) {
    throw new Error('Delete cancelled by user')
  }
  await api.deleteTodo(mutation.original.id)
}
```

**Example**

```ts
// Delete handler with optimistic rollback
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  try {
    await api.deleteTodo(mutation.original.id)
  } catch (error) {
    // Transaction will automatically rollback optimistic changes
    console.error('Delete failed, rolling back:', error)
    throw error
  }
}
```

#### OnDemandRealtimeCollectionConfig.onInsert (#tanstack-db-ondemandrealtimecollectionconfigoninsert)

```ts
onInsert?: InsertMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before an insert operation

**Example**

```ts
// Basic insert handler
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  await api.createTodo(newItem)
}
```

**Example**

```ts
// Insert handler with refetch (Query Collection)
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  await api.createTodo(newItem)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Insert handler with sync wait (Electric Collection)
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  const result = await api.createTodo(newItem)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Insert handler with multiple items
onInsert: async ({ transaction, collection }) => {
  const items = transaction.mutations.map(m => m.modified)
  await api.createTodos(items)
  // Refetch to get updated data from server
  await collection.utils.refetch()
}
```

**Example**

```ts
// Insert handler with error handling
onInsert: async ({ transaction, collection }) => {
  try {
    const newItem = transaction.mutations[0].modified
    await api.createTodo(newItem)
  } catch (error) {
    console.error('Insert failed:', error)
    throw error // This will cause the transaction to rollback
  }
}
```

#### OnDemandRealtimeCollectionConfig.onUpdate (#tanstack-db-ondemandrealtimecollectionconfigonupdate)

```ts
onUpdate?: UpdateMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before an update operation

**Example**

```ts
// Basic update handler
onUpdate: async ({ transaction, collection }) => {
  const updatedItem = transaction.mutations[0].modified
  await api.updateTodo(updatedItem.id, updatedItem)
}
```

**Example**

```ts
// Update handler with refetch (Query Collection)
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const changes = mutation.changes // Only the changed fields
  await api.updateTodo(mutation.original.id, changes)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Update handler with sync wait (Electric Collection)
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const result = await api.updateTodo(mutation.original.id, mutation.changes)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Update handler with multiple items
onUpdate: async ({ transaction, collection }) => {
  const updates = transaction.mutations.map(m => ({
    id: m.key,
    changes: m.changes
  }))
  await api.updateTodos(updates)
  await collection.utils.refetch()
}
```

**Example**

```ts
// Update handler with optimistic rollback
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  try {
    await api.updateTodo(mutation.original.id, mutation.changes)
  } catch (error) {
    // Transaction will automatically rollback optimistic changes
    console.error('Update failed, rolling back:', error)
    throw error
  }
}
```

#### OnDemandRealtimeCollectionConfig.startSync (#tanstack-db-ondemandrealtimecollectionconfigstartsync)

```ts
startSync?: boolean
```

Whether to eagerly start syncing on collection creation.
When true, syncing begins immediately. When false, syncing starts when the first subscriber attaches.

Note: Even with startSync=true, collections will pause syncing when there are no active
subscribers (typically when components querying the collection unmount), resuming when new
subscribers attach. This preserves normal staleTime/gcTime behavior.

**Default**

```ts
false
```

### RealtimeCollectionConfig (#tanstack-db-realtimecollectionconfig)

```ts
interface RealtimeCollectionConfig<Row extends object, Key extends string | number = string | number, Schema extends StandardSchemaV1 = never> extends Omit<BaseCollectionConfig<Row, Key, Schema, RealtimeCollectionUtils>, "syncMode" | "utils">
```

Configuration for a Realtime-backed TanStack DB collection.

The adapter owns `sync`, uses eager synchronization, and supplies its own
collection utilities.

#### Members (#tanstack-db-realtimecollectionconfig-members)

| Name                                                                         | Type                                                  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`autoIndex?`](#tanstack-db-realtimecollectionconfigautoindex)               | `"eager" \| "off"`                                    | Auto-indexing mode for the collection. When enabled, indexes will be automatically created for simple where expressions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `client`                                                                     | `readonly RealtimeClient`                             | Reusable low-level Realtime client.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| [`compare?`](#tanstack-db-realtimecollectionconfigcompare)                   | `(x: Row, y: Row) => number`                          | Optional function to compare two items. This is used to order the items in the collection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [`defaultIndexType?`](#tanstack-db-realtimecollectionconfigdefaultindextype) | `IndexConstructor<Key>`                               | Default index type to use when creating indexes without an explicit type. Required for auto-indexing. Import from '@tanstack/db'.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `defaultStringCollation?`                                                    | `StringCollationConfig`                               | Specifies how to compare data in the collection. This should be configured to match data ordering on the backend. E.g., when using the Electric DB collection these options should match the database's collation settings.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `gcTime?`                                                                    | `number`                                              | Time in milliseconds after which the collection will be garbage collected when it has no active subscribers. Defaults to 5 minutes (300000ms). Sync started without subscribers gets a minimum 50ms handoff grace period until a subscriber attaches. After the last subscriber leaves, gcTime applies without that startup minimum. Pending preloads retain the collection until they settle. Preloading ready data refreshes the retention period. A persisting transaction that touches the collection also retains it, and the period starts again when the last one completes or fails, preserving any remaining startup grace. Pending manual transactions do not retain it; keep a subscription for draft visibility until commit or rollback. Rolling back a manual transaction that stayed pending preserves the existing GC deadline. Cleanup runs at a host idle opportunity after the delay. A non-positive or non-finite value disables automatic garbage collection. |
| `getKey`                                                                     | `readonly (row: Row) => Key`                          | Derive the stable unique TanStack DB key for a row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `id?`                                                                        | `string`                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`onDelete?`](#tanstack-db-realtimecollectionconfigondelete)                 | `DeleteMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before a delete operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [`onInsert?`](#tanstack-db-realtimecollectionconfigoninsert)                 | `InsertMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before an insert operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [`onUpdate?`](#tanstack-db-realtimecollectionconfigonupdate)                 | `UpdateMutationFn<Row, Key, RealtimeCollectionUtils>` | Optional asynchronous handler function called before an update operation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `query`                                                                      | `readonly SealedLiveQuery<Row>`                       | Initial query for the exact query backing this collection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `refreshQuery?`                                                              | `readonly () => Promise<SealedLiveQuery<Row>>`        | Obtain a replacement capability for the same exact query before expiry. Transient failures are retried while the current capability remains valid. A collection that restarts or reloads subscribes with the newest capability this returned, and calls it straight away if that one has expired.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `schema?`                                                                    | `Schema`                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `sealSubset?`                                                                | `readonly undefined`                                  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`startSync?`](#tanstack-db-realtimecollectionconfigstartsync)               | `boolean`                                             | Whether to eagerly start syncing on collection creation. When true, syncing begins immediately. When false, syncing starts when the first subscriber attaches. Note: Even with startSync=true, collections will pause syncing when there are no active subscribers (typically when components querying the collection unmount), resuming when new subscribers attach. This preserves normal staleTime/gcTime behavior.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `syncMode?`                                                                  | `readonly "eager"`                                    | Eager is the default and receives the complete parent result.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

#### RealtimeCollectionConfig.autoIndex (#tanstack-db-realtimecollectionconfigautoindex)

```ts
autoIndex?: "eager" | "off"
```

Auto-indexing mode for the collection.
When enabled, indexes will be automatically created for simple where expressions.

**Default**

```ts
"off"
```

- "off": No automatic indexing (default). Use explicit indexes for better bundle size.
- "eager": Automatically create indexes for simple where expressions in subscribeChanges.
  Requires setting defaultIndexType.

#### RealtimeCollectionConfig.compare (#tanstack-db-realtimecollectionconfigcompare)

```ts
compare?: (x: Row, y: Row) => number
```

Optional function to compare two items.
This is used to order the items in the collection.

**Example**

```ts
// For a collection with a 'createdAt' field
compare: (x, y) => x.createdAt.getTime() - y.createdAt.getTime()
```

#### RealtimeCollectionConfig.defaultIndexType (#tanstack-db-realtimecollectionconfigdefaultindextype)

```ts
defaultIndexType?: IndexConstructor<Key>
```

Default index type to use when creating indexes without an explicit type.
Required for auto-indexing. Import from '@tanstack/db'.

**Example**

```ts
import { BasicIndex } from '@tanstack/db'
const collection = createCollection({
  defaultIndexType: BasicIndex,
  autoIndex: 'eager',
  // ...
})
```

#### RealtimeCollectionConfig.onDelete (#tanstack-db-realtimecollectionconfigondelete)

```ts
onDelete?: DeleteMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before a delete operation

**Example**

```ts
// Basic delete handler
onDelete: async ({ transaction, collection }) => {
  const deletedKey = transaction.mutations[0].key
  await api.deleteTodo(deletedKey)
}
```

**Example**

```ts
// Delete handler with refetch (Query Collection)
onDelete: async ({ transaction, collection }) => {
  const keysToDelete = transaction.mutations.map(m => m.key)
  await api.deleteTodos(keysToDelete)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Delete handler with sync wait (Electric Collection)
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const result = await api.deleteTodo(mutation.original.id)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Delete handler with confirmation
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const shouldDelete = await confirmDeletion(mutation.original)
  if (!shouldDelete) {
    throw new Error('Delete cancelled by user')
  }
  await api.deleteTodo(mutation.original.id)
}
```

**Example**

```ts
// Delete handler with optimistic rollback
onDelete: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  try {
    await api.deleteTodo(mutation.original.id)
  } catch (error) {
    // Transaction will automatically rollback optimistic changes
    console.error('Delete failed, rolling back:', error)
    throw error
  }
}
```

#### RealtimeCollectionConfig.onInsert (#tanstack-db-realtimecollectionconfigoninsert)

```ts
onInsert?: InsertMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before an insert operation

**Example**

```ts
// Basic insert handler
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  await api.createTodo(newItem)
}
```

**Example**

```ts
// Insert handler with refetch (Query Collection)
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  await api.createTodo(newItem)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Insert handler with sync wait (Electric Collection)
onInsert: async ({ transaction, collection }) => {
  const newItem = transaction.mutations[0].modified
  const result = await api.createTodo(newItem)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Insert handler with multiple items
onInsert: async ({ transaction, collection }) => {
  const items = transaction.mutations.map(m => m.modified)
  await api.createTodos(items)
  // Refetch to get updated data from server
  await collection.utils.refetch()
}
```

**Example**

```ts
// Insert handler with error handling
onInsert: async ({ transaction, collection }) => {
  try {
    const newItem = transaction.mutations[0].modified
    await api.createTodo(newItem)
  } catch (error) {
    console.error('Insert failed:', error)
    throw error // This will cause the transaction to rollback
  }
}
```

#### RealtimeCollectionConfig.onUpdate (#tanstack-db-realtimecollectionconfigonupdate)

```ts
onUpdate?: UpdateMutationFn<Row, Key, RealtimeCollectionUtils>
```

Optional asynchronous handler function called before an update operation

**Example**

```ts
// Basic update handler
onUpdate: async ({ transaction, collection }) => {
  const updatedItem = transaction.mutations[0].modified
  await api.updateTodo(updatedItem.id, updatedItem)
}
```

**Example**

```ts
// Update handler with refetch (Query Collection)
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const changes = mutation.changes // Only the changed fields
  await api.updateTodo(mutation.original.id, changes)
  // Trigger refetch to sync server state
  await collection.utils.refetch()
}
```

**Example**

```ts
// Update handler with sync wait (Electric Collection)
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  const result = await api.updateTodo(mutation.original.id, mutation.changes)
  // Wait for txid to sync
  await collection.utils.awaitTxId(result.txid)
}
```

**Example**

```ts
// Update handler with multiple items
onUpdate: async ({ transaction, collection }) => {
  const updates = transaction.mutations.map(m => ({
    id: m.key,
    changes: m.changes
  }))
  await api.updateTodos(updates)
  await collection.utils.refetch()
}
```

**Example**

```ts
// Update handler with optimistic rollback
onUpdate: async ({ transaction, collection }) => {
  const mutation = transaction.mutations[0]
  try {
    await api.updateTodo(mutation.original.id, mutation.changes)
  } catch (error) {
    // Transaction will automatically rollback optimistic changes
    console.error('Update failed, rolling back:', error)
    throw error
  }
}
```

#### RealtimeCollectionConfig.startSync (#tanstack-db-realtimecollectionconfigstartsync)

```ts
startSync?: boolean
```

Whether to eagerly start syncing on collection creation.
When true, syncing begins immediately. When false, syncing starts when the first subscriber attaches.

Note: Even with startSync=true, collections will pause syncing when there are no active
subscribers (typically when components querying the collection unmount), resuming when new
subscribers attach. This preserves normal staleTime/gcTime behavior.

**Default**

```ts
false
```

### RealtimeCollectionUtils (#tanstack-db-realtimecollectionutils)

```ts
interface RealtimeCollectionUtils extends UtilsRecord
```

Utilities attached to a Realtime-backed TanStack DB collection.

#### Members (#tanstack-db-realtimecollectionutils-members)

| Name                                                         | Type                                                   | Description                                                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`awaitTxId`](#tanstack-db-realtimecollectionutilsawaittxid) | `(txid: string, timeout?: number) => Promise<boolean>` | Wait until this query has processed a known committed PostgreSQL transaction. Covered row changes enter TanStack DB's causal sync queue before this resolves. |
| `[key: string]`                                              | `any`                                                  |                                                                                                                                                               |

#### RealtimeCollectionUtils.awaitTxId (#tanstack-db-realtimecollectionutilsawaittxid)

```ts
awaitTxId(txid: string, timeout?: number): Promise<boolean>
```

Wait until this query has processed a known committed PostgreSQL transaction.
Covered row changes enter TanStack DB's causal sync queue before this resolves.

**Remarks:** This does not determine whether a transaction committed, so pass only IDs
from transactions known to have committed.

Before the collection starts syncing, this waits for it to start. It does
not start synchronization itself. Cleanup before synchronization starts
has no active run to cancel, so the wait continues into the next run.

**Throws:** If the transaction ID or timeout is invalid, a supplied timeout
elapses, synchronization stops terminally, or an active synchronization
run is cleaned up.

**Parameters**

| Name       | Type     | Description                                                                                                                                                                                                                                      |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `txid`     | `string` | PostgreSQL transaction ID as a decimal string.                                                                                                                                                                                                   |
| `timeout?` | `number` | Optional maximum wait in milliseconds, including any wait for synchronization to start. By default, the promise remains pending until the transaction arrives, synchronization stops terminally, or an active synchronization run is cleaned up. |

### SerializedSubsetDemand (#tanstack-db-serializedsubsetdemand)

```ts
interface SerializedSubsetDemand
```

SDK-owned, versioned JSON payload. Applications forward it unchanged.

#### Members (#tanstack-db-serializedsubsetdemand-members)

| Name      | Type                                                              | Description |
| --------- | ----------------------------------------------------------------- | ----------- |
| `demand`  | `readonly DemandData<SerializedExpression, SerializedComparison>` |             |
| `version` | `readonly 1`                                                      |             |

### RealtimeClientOptions (#tanstack-db-realtimeclientoptions)

```ts
type RealtimeClientOptions = Omit<CoreRealtimeClientOptions, "wrapper">
```

Options for a Realtime client with TanStack DB parser defaults.

### RealtimeCollectionOptions (#tanstack-db-realtimecollectionoptions-2)

```ts
type RealtimeCollectionOptions<Row extends object, Key extends string | number, Schema extends StandardSchemaV1> = Omit<CollectionConfig<Row, Key, Schema, RealtimeCollectionUtils>, "utils"> & { readonly utils: RealtimeCollectionUtils }
```

TanStack DB collection options produced by [`realtimeCollectionOptions`](/docs/realtime/sdks/typescript/tanstack-db#tanstack-db-realtimecollectionoptions).

### SealSubsetFn (#tanstack-db-sealsubsetfn)

```ts
type SealSubsetFn<Row> = (options: { readonly demand: SerializedSubsetDemand; readonly signal: AbortSignal }) => Promise<NonEmptyArray<SealedSubset<Row>>>
```

### SubsetDemand (#tanstack-db-subsetdemand)

```ts
type SubsetDemand = Readonly<Pick<LoadSubsetOptions, "where" | "orderBy" | "limit" | "offset" | "cursor">>
```

Only semantic loading demand crosses the application's transport.

### tanstackParsers (#tanstack-db-tanstackparsers)

```ts
const tanstackParsers: PostgreSQLParsers
```

PostgreSQL-compatible value representations for TanStack DB collections.

Preserves int8 precision as bigint and keeps decimal and temporal text intact.
Apply this preset when constructing the client passed to the collection.
PostgreSQL ordering still depends on column types and collations; decimal
strings and custom parsers require compatible application comparisons.
