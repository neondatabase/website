---
title: Logical replication commands
subtitle: Commands for managing your logical replication configuration
summary: >-
  SQL command reference for managing Postgres logical replication objects on
  Neon: publications, subscriptions, and replication slots. Covers CREATE,
  ALTER, and DROP syntax, pg_create_logical_replication_slot and
  pg_drop_replication_slot, and monitoring lag with pg_stat_replication and
  pg_replication_slots. Use this page after initial setup to reconfigure or
  remove replication objects. Also explains why DDL changes such as ALTER TABLE
  require manual intervention on the subscriber.
enableTableOfContents: true
isDraft: false
updatedOn: '2026-12-10T00:38:05.281Z'
---

This topic provides commands for managing publications, subscriptions, and replication slots.

For step-by-step setup instructions, refer to our [logical replication guides](/docs/guides/logical-replication-guide).

## Publications

This section outlines how to manage **publications** in your replication setup.

### Create a publication

This command creates a publication named `my_publication` that will track changes made to the `users` table:

```sql
CREATE PUBLICATION my_publication FOR TABLE users;
```

This command creates a publication that publishes all changes in two tables:

```sql
CREATE PUBLICATION my_publication FOR TABLE users, departments;
```

This command creates a publication that only publishes `INSERT` and `UPDATE` operations. Delete operations will not be published.

```sql
CREATE PUBLICATION my_publication FOR TABLE users
    WITH (publish = 'insert,update');
```

### Add a table to a publication

This command adds a table to a publication:

```sql
ALTER PUBLICATION my_publication ADD TABLE sales;
```

### Remove a table from a publication

This command removes a table from a publication:

```sql
ALTER PUBLICATION my_publication DROP TABLE sales;
```

### Remove a publication

This command removes a publication:

```sql
DROP PUBLICATION IF EXISTS my_publication;
```

### Recreate a publication

This command recreates a publication within a single transaction. The `CREATE PUBLICATION` statement must list the tables to publish. Without them, the new publication contains no tables.

```sql
BEGIN;
  -- drop the publication
  DROP PUBLICATION IF EXISTS my_publication;

  -- re-create the publication
  CREATE PUBLICATION my_publication FOR TABLE users;
COMMIT;
```

## Subscriptions

This section outlines how to manage **subscriptions** in your replication setup.

### Create a subscription

Use the `my_publication` publication from the preceding section to create a subscription:

```sql
CREATE SUBSCRIPTION my_subscription
CONNECTION 'postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=require&channel_binding=require'
PUBLICATION my_publication;
```

A subscription requires a unique name, a database connection string, the name and password of your replication role, and the name of the publication that it subscribes to.

In the example above, `my_subscription` is the name of the subscription that connects to a publication named `my_publication`. Replace the connection details with the connection string for your replication role on your Neon database. You can find your Neon connection string by clicking the **Connect** button in the Console nav to open the **Connect to your branch** modal.

### Create a subscription with two publications

This command creates a subscription that receives data from two publications:

```sql
CREATE SUBSCRIPTION my_subscription
CONNECTION 'postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=require&channel_binding=require'
PUBLICATION my_publication, sales_publication;
```

A single subscriber can maintain multiple subscriptions, including multiple subscriptions to the same publisher.

### Create a subscription to be enabled later

This command creates a subscription with `enabled = false` so that you can enable the subscription at a later time:

```sql
CREATE SUBSCRIPTION my_subscription
CONNECTION 'postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=require&channel_binding=require'
PUBLICATION my_publication
WITH (enabled = false);
```

Neon creates the replication slot on the publisher when you create the subscription, even if it's disabled. A disabled subscription that stays disabled for about 40 hours leaves an inactive slot, which Neon removes. To enable the subscription later, run:

```sql
ALTER SUBSCRIPTION my_subscription ENABLE;
```

### Change the publication subscribed to

This command modifies an existing subscription to set it to a different publication:

```sql
ALTER SUBSCRIPTION my_subscription SET PUBLICATION new_publication;
```

### Change the subscription connection

This command updates the connection details for a subscription:

```sql
ALTER SUBSCRIPTION subscription_name CONNECTION 'new_connection_string';
```

### Disable a subscription

This command disables an existing subscription:

```sql
ALTER SUBSCRIPTION my_subscription DISABLE;
```

### Drop a subscription

This command drops an existing subscription:

```sql
DROP SUBSCRIPTION my_subscription;
```

### Logical replication workers

On a Neon subscriber, logical replication workers apply changes for each enabled subscription and copy tables during a subscription's initial sync. `max_logical_replication_workers` caps them and defaults to 4. When every worker is busy, a new or re-enabled subscription doesn't start, and Postgres logs a warning like this one:

```txt
WARNING:  out of logical replication worker slots
```

You can't change `max_logical_replication_workers` yourself. `ALTER SYSTEM` is denied, `SET` fails because the setting only changes on restart, and the endpoint `pg_settings` in the Neon API rejects it. To run more subscriptions on one compute, ask [Neon Support](/docs/introduction/support) to raise the limit, and include the project IDs and the number of workers you need.

Support raises the limit for each compute, and a compute only picks up the new value when Postgres restarts, because `max_logical_replication_workers` is a `postmaster` setting. After Support confirms the change, [restart each compute](/docs/manage/computes#restart-a-compute) that runs subscriptions. To check that a compute has the new limit, run:

```sql
SHOW max_logical_replication_workers;
```

## Replication slots

Replication slots are created on the publisher database to track replication progress, ensuring that no data in the WAL is purged before the subscriber has successfully replicated it. This mechanism serves to maintain data consistency and prevent data loss in cases of network interruption or subscriber downtime.

<Admonition type="important">
To prevent storage bloat, Neon automatically removes _inactive_ replication slots after approximately 40 hours. See [Unused replication slots](/docs/guides/logical-replication-neon#unused-replication-slots) to learn more.
</Admonition>

### Create a replication slot

Replication slots are typically created automatically with new subscriptions, but they can be created manually using the `pg_create_logical_replication_slot` function. Some "subscriber" data services and platforms require that you create a dedicated replication slot. This is accomplished using the following syntax:

```sql
SELECT pg_create_logical_replication_slot('my_replication_slot', 'pgoutput');
```

The first value, `my_replication_slot` is the name given to the replication slot. The second value is the [decoder plugin](/docs/guides/logical-replication-concepts#decoder-plugins) the slot should use.

The `max_replication_slots` configuration parameter defines the maximum number of replication slots that can be used to manage database replication connections. Each replication slot tracks changes in the publisher database to ensure that the connected subscriber stays up to date. You'll want a replication slot for each replication connection. For example, if you expect to have 10 separate subscribers replicating from your database, you would set `max_replication_slots` to 10 to accommodate each connection.

The `max_replication_slots` configuration parameter is set to `10` on Neon. For a different value, contact [Neon Support](/docs/introduction/support).

```ini
max_replication_slots = 10
```

### Remove a replication slot

To drop a logical replication slot that you created, you can use the `pg_drop_replication_slot()` function. For example, if you've already created a replication slot named `my_replication_slot` using `pg_create_logical_replication_slot()`, you can drop it by executing the following SQL command:

```sql
SELECT pg_drop_replication_slot('my_replication_slot');
```

This command removes the specified replication slot (`my_replication_slot` in this case) from your database. Make sure no subscriber still uses the slot before you drop it. Postgres returns an error for a slot that an active subscription uses. Dropping a slot can't be undone, and it breaks any replication process that depends on it.

## Data Definition Language (DDL) operations

Logical replication in Postgres primarily handles Data Manipulation Language (DML) operations like `INSERT`, `UPDATE`, and `DELETE`. However, it does not automatically replicate Data Definition Language (DDL) operations such as `CREATE TABLE`, `ALTER TABLE`, or `DROP TABLE`. This means that schema changes in the publisher database are not directly replicated to the subscriber database.

Manual intervention is required to replicate DDL changes. This can be done by applying the DDL changes separately in both the publisher and subscriber databases or by using third-party tools that can handle DDL replication.

## Monitoring replication

To ensure that your logical replication setup is running as expected, you should monitor replication processes regularly. The [pg_stat_replication](https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-REPLICATION-VIEW) view displays information about each active replication connection to the publisher.

```sql
SELECT * FROM pg_stat_replication;
```

The view provides details like the state of the replication, the last received WAL location, sent location, write location, and the delay between the publisher and subscriber.

Additionally, the [pg_replication_slots](https://www.postgresql.org/docs/current/view-pg-replication-slots.html) view shows information about the current replication slots on the publisher, including whether each slot is `active` and its `restart_lsn`.

```sql
SELECT * FROM pg_replication_slots;
```

The results also include the internal physical slots `wal_proposer_slot` and `wal_retention_slot`. Neon manages these slots, and they aren't part of logical replication.

It's important to keep an eye on replication lag, which indicates how far behind the subscriber is from the publisher. A significant replication lag could mean that the subscriber isn't receiving updates in a timely manner, which could lead to data inconsistencies.

From the Neon CLI, [`neon inspect db replication-slots`](/docs/cli/inspect#db-replication-slots) shows slot status and lag, and [`neon inspect db subscriptions`](/docs/cli/inspect#db-subscriptions) shows per-table progress on a subscriber.

## References

- [CREATE PUBLICATION](https://www.postgresql.org/docs/current/sql-createpublication.html)
- [ALTER PUBLICATION](https://www.postgresql.org/docs/current/sql-alterpublication.html)
- [DROP PUBLICATION](https://www.postgresql.org/docs/current/sql-droppublication.html)
- [CREATE SUBSCRIPTION](https://www.postgresql.org/docs/current/sql-createsubscription.html)
- [ALTER SUBSCRIPTION](https://www.postgresql.org/docs/current/sql-altersubscription.html)
- [DROP SUBSCRIPTION](https://www.postgresql.org/docs/current/sql-dropsubscription.html)
- [wal2json](https://github.com/eulerto/wal2json)
- [pg_stat_replication](https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-REPLICATION-VIEW)
- [pg_replication_slots](https://www.postgresql.org/docs/current/view-pg-replication-slots.html)
