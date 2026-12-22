---
title: Replicate Lakebase Postgres to Apache Iceberg with OLake
subtitle: Stream inserts, updates, and deletes from Lakebase Postgres on Neon into Iceberg tables with OLake Go and logical replication
author: gauri
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-22T10:27:32.901Z'
---

[OLake Go](https://olake.io/docs/) is an open-source EL (Extract-Load) platform that writes Apache Iceberg tables or Parquet files to object storage. It supports incremental sync, Change Data Capture (CDC), and stateful, resumable syncs.

In this guide, you replicate a table from Lakebase Postgres on Neon to an Iceberg table. OLake Go reads changes through Postgres logical replication with the `pgoutput` plugin. You then query the Iceberg table with DuckDB.

You will learn how to:

- Prepare your Neon project for logical replication.
- Create a replication role, a publication, and a replication slot.
- Connect OLake Go to Neon and run a full load and a CDC sync.
- Check inserts, updates, and deletes in the Iceberg table.

## Prerequisites

- **Neon account:** Sign up for a free [Neon account](https://console.neon.tech/signup) if you don't have one already.
- **Docker:** OLake Go and the local Iceberg catalog run in Docker. Install Docker from [docker.com](https://www.docker.com/products/docker-desktop/).
- **DuckDB (optional):** To query the Iceberg table at the end. See [DuckDB installation](https://duckdb.org/docs/installation/).

<Steps>

## Enable logical replication

OLake Go uses Postgres logical replication (`wal_level = logical`) to read changes. Enabling it restarts all computes in the project and can't be reverted. See [Enable logical replication](/docs/guides/logical-replication-neon#enable-logical-replication).

1. Select your project in the [Neon Console](https://console.neon.tech/).
2. On the **Project Dashboard**, select **Settings**.
3. Select **Postgres**, then **Logical replication**.
4. Click **Enable**.

   ![Neon dashboard settings with option to enable logical replication](/docs/guides/neon-console-settings-logical-replication.png)

To confirm the change, run this in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor):

```sql
SHOW wal_level;
```

The result is `logical`.

## Create a replication role

Create a dedicated role for OLake Go. Run these statements in the SQL Editor as your project's default role, for example `neondb_owner`:

```sql
CREATE ROLE olake_role WITH LOGIN PASSWORD 'AbC123dEf';
ALTER ROLE olake_role REPLICATION;
ALTER ROLE olake_role SET wal_sender_timeout = 0;
```

- Roles created with SQL don't have the `REPLICATION` privilege by default, so the second statement adds it. Roles you create in the Neon Console, CLI, or API already have it through the [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) role.
- Neon sets `wal_sender_timeout` to `10s`. OLake Go recommends `0`, because a low value can close the replication connection before OLake Go acknowledges its position. The third statement sets it for this role only.

Next, give the role read access to the tables you want to replicate:

```sql
GRANT USAGE ON SCHEMA public TO olake_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO olake_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO olake_role;
```

## Create a table, a publication, and a replication slot

This guide uses an `orders` table. If you have tables already, skip the `CREATE TABLE` and `INSERT` statements and name your tables in the publication.

```sql
CREATE TABLE public.orders (
  order_id serial PRIMARY KEY,
  customer_name text NOT NULL,
  amount numeric(10, 2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.orders (customer_name, amount, status) VALUES
  ('alex', 42.50, 'paid'),
  ('sam', 18.00, 'pending'),
  ('riya', 99.99, 'shipped');

CREATE PUBLICATION olake_publication FOR TABLE public.orders;
```

Create the publication as the table owner, which here is your default role.

Then create a logical replication slot that uses the `pgoutput` plugin:

```sql
SELECT pg_create_logical_replication_slot('olake_slot', 'pgoutput');
```

<Admonition type="important" title="Neon removes inactive slots">
Neon removes a replication slot that doesn't acknowledge progress for about 40 hours. Run OLake Go CDC syncs more often than that. See [Unused replication slots](/docs/guides/logical-replication-neon#unused-replication-slots).
</Admonition>

## Copy your connection details

1. On your **Project Dashboard**, click **Connect**.
2. Select your branch and database.
3. Turn off **Connection pooling**. Logical replication needs a direct connection, not a pooled one.

   ![Neon direct connection string modal](/docs/guides/neon-console-direct-connection-string.png)

The connection string looks like this:

```bash
postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

Copy the host and the database name. The host must not contain `-pooler`. You also need the endpoint ID, which is the first part of the host: `ep-cool-darkness-123456`. OLake Go connects as `olake_role` with the password you set in the previous step.

## Start a local Iceberg catalog

OLake Go writes to any Iceberg catalog it supports. For this guide, run the local Iceberg REST catalog with MinIO object storage from the OLake docs.

1. Create a folder named `olake-neon` and open it in your terminal.
2. Save the `docker-compose.yml` file from the **Setup For Local Testing** section of the [OLake REST catalog docs](https://olake.io/docs/writers/iceberg/catalog/rest/).
3. Start the services:

   ```bash
   docker compose up -d
   ```

Docker Compose names the network `olake-neon_iceberg_net`. OLake Go joins this network in the next steps, so it can reach the catalog at `http://rest:8181` and MinIO at `http://minio:9090`.

## Configure OLake Go

In the `olake-neon` folder, create a `source.json` file with your Neon connection details:

```json filename="source.json"
{
  "host": "ep-cool-darkness-123456.us-east-2.aws.neon.tech",
  "port": 5432,
  "database": "neondb",
  "username": "olake_role",
  "password": "AbC123dEf",
  "jdbc_url_params": { "options": "endpoint=ep-cool-darkness-123456" },
  "schemas": ["public"],
  "ssl": { "mode": "require" },
  "update_method": {
    "type": "CDC",
    "replication_slot": "olake_slot",
    "publication": "olake_publication",
    "initial_wait_time": 120
  },
  "max_threads": 3
}
```

The `options` parameter passes the endpoint ID to Neon. Without it, OLake Go fails to connect with `Endpoint ID is not specified`. See [The endpoint ID is not specified](/docs/connect/connection-errors#the-endpoint-id-is-not-specified).

Then create a `destination.json` file for the local catalog:

```json filename="destination.json"
{
  "type": "ICEBERG",
  "writer": {
    "catalog_type": "rest",
    "catalog_name": "olake_iceberg",
    "rest_catalog_url": "http://rest:8181",
    "iceberg_s3_path": "s3://warehouse",
    "s3_endpoint": "http://minio:9090",
    "aws_region": "us-east-1",
    "aws_access_key": "admin",
    "aws_secret_key": "password",
    "arrow_writes": false
  }
}
```

## Check the connection

Run the `check` command:

```bash shouldWrap
docker run --rm -v "$PWD:/mnt/config" olakego/source-postgres:latest check --config /mnt/config/source.json
```

The output ends with `"status":"SUCCEEDED"`. It also lists each CDC prerequisite, such as `wal_level`, `replication_privilege`, `replication_slot`, and `publication`, with `"passed":true`.

## Discover tables and choose the sync mode

Run `discover` to list the tables OLake Go can read:

```bash shouldWrap
docker run --rm -v "$PWD:/mnt/config" olakego/source-postgres:latest discover --config /mnt/config/source.json
```

This writes `available_streams.json` and `selected_streams.json` to the folder. Open `selected_streams.json` and set `sync_mode` to `cdc` for the `orders` table:

```json filename="selected_streams.json"
{
  "selected_streams": {
    "public": [
      {
        "partition_regex": "",
        "stream_name": "orders",
        "sync_mode": "cdc",
        "cursor_field": ""
      }
    ]
  }
}
```

## Run the first sync

Create an empty state file, then run `sync`:

```bash shouldWrap
echo '{}' > state.json
docker run --rm --network olake-neon_iceberg_net -v "$PWD:/mnt/config" olakego/source-postgres:latest sync --config /mnt/config/source.json --available-streams /mnt/config/available_streams.json --selected-streams /mnt/config/selected_streams.json --destination /mnt/config/destination.json --state /mnt/config/state.json
```

The first sync copies the existing rows, then reads the replication slot up to the current position. The log ends with lines like these:

```text
Total records read: 3 | Total bytes read: 84 B
Sync completed, wait 5 seconds cleanup in progress...
```

OLake Go saves its position in `state.json`. Pass the same file to every later sync.

## Replicate changes

Insert, update, and delete a row in the SQL Editor:

```sql
INSERT INTO public.orders (customer_name, amount, status) VALUES ('kim', 15.25, 'pending');
UPDATE public.orders SET status = 'paid' WHERE order_id = 2;
DELETE FROM public.orders WHERE order_id = 3;
```

Run the same `sync` command again. This time, OLake Go reads only the three changes from the replication slot:

```text
Total records read: 3 | Total bytes read: 57 B
```

## Query the Iceberg table

OLake Go writes the table to the `postgres_neondb_public` namespace of the `olake_iceberg` catalog. Query it with DuckDB:

```sql
INSTALL iceberg; LOAD iceberg; INSTALL httpfs; LOAD httpfs;

CREATE SECRET minio (TYPE s3, KEY_ID 'admin', SECRET 'password', REGION 'us-east-1',
  ENDPOINT 'localhost:9090', URL_STYLE 'path', USE_SSL false);

ATTACH 'olake_iceberg' AS ice (TYPE iceberg, ENDPOINT 'http://localhost:8181', AUTHORIZATION_TYPE 'none');

SELECT order_id, customer_name, amount, status, _op_type
FROM ice.postgres_neondb_public.orders
ORDER BY order_id;
```

```text
┌──────────┬───────────────┬────────┬─────────┬──────────┐
│ order_id │ customer_name │ amount │ status  │ _op_type │
│  int32   │    varchar    │ double │ varchar │ varchar  │
├──────────┼───────────────┼────────┼─────────┼──────────┤
│        1 │ alex          │   42.5 │ paid    │ r        │
│        2 │ sam           │   18.0 │ paid    │ u        │
│        3 │ NULL          │   NULL │ NULL    │ d        │
│        4 │ kim           │  15.25 │ pending │ c        │
└──────────┴───────────────┴────────┴─────────┴──────────┘
```

The `_op_type` column shows how each row arrived: `r` from the first full load, `c` for an insert, `u` for an update, and `d` for a delete. By default, Postgres sends only the primary key for a deleted row, so the other columns are empty. To keep the full deleted row, run `ALTER TABLE public.orders REPLICA IDENTITY FULL;`.

</Steps>

## Logical replication and scale to zero

Neon suspends a compute after 5 minutes of inactivity. A connected replication subscriber keeps the compute active, but OLake Go connects only while a sync runs. Between syncs, the compute can scale to zero, and the replication slot keeps the pending changes. The next sync starts the compute and reads them. See [Logical replication and scale to zero](/docs/guides/logical-replication-neon#logical-replication-and-scale-to-zero).

To keep the slot, schedule syncs more often than every 40 hours, for example with cron.

## Troubleshooting

- **`Endpoint ID is not specified`:** Add the endpoint ID to `jdbc_url_params`, as shown in [Configure OLake Go](#configure-olake-go).
- **`connection is insecure (try using sslmode=require)`:** Neon requires SSL. Set `"ssl": { "mode": "require" }` in `source.json`.
- **`prerequisite wal_sender_timeout not met`:** The role still uses Neon's `10s` default. Run `ALTER ROLE olake_role SET wal_sender_timeout = 0;`.
- **Replication slot removed:** If no sync ran for about 40 hours, or you restored the branch, the slot is gone. Create it again and run a full sync. See [Important notices](/docs/guides/logical-replication-neon#important-notices).

## Resources

- [OLake Go Postgres connector](https://olake.io/docs/connectors/postgres/)
- [Iceberg REST catalog setup in OLake](https://olake.io/docs/writers/iceberg/catalog/rest/)
- [Logical replication in Neon](/docs/guides/logical-replication-neon)
- [Manage logical replication in Neon](/docs/guides/logical-replication-manage)

<NeedHelp/>
