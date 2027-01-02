---
title: Replicate Lakebase Postgres to Apache Iceberg with OLake
subtitle: Use OLake Go and logical replication to copy a Lakebase Postgres table on Neon into an Iceberg table
author: gauri
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-22T14:51:07.718Z'
---

[OLake Go](https://olake.io/docs/) is an open-source EL (Extract-Load) platform that writes Apache Iceberg tables or Parquet files to object storage. It supports Incremental Sync, Change Data Capture (CDC), and stateful, resumable syncs.

This guide sets up CDC from Lakebase Postgres on Neon to an Iceberg table. OLake Go uses logical replication with the native `pgoutput` plugin and a Postgres publication.

## Prerequisites

- A [Neon account](https://console.neon.tech/signup)
- [Docker](https://www.docker.com/products/docker-desktop/)
- [DuckDB](https://duckdb.org/docs/installation/), to query the Iceberg table

<Steps>

## Enable logical replication

1. Select your project in the [Neon Console](https://console.neon.tech/).
2. On the **Project Dashboard**, select **Settings**.
3. Select **Postgres**, then **Logical replication**.
4. Click **Enable**.

Enabling logical replication restarts all computes in the project and can't be reverted. See [Enable logical replication](/docs/guides/logical-replication-neon#enable-logical-replication).

## Create a replication role

Run these statements in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) as your project's default role, for example `neondb_owner`:

```sql
CREATE ROLE olake_role WITH LOGIN PASSWORD 'Example-Replication-Pass#2026';
ALTER ROLE olake_role REPLICATION;
ALTER ROLE olake_role SET wal_sender_timeout = 0;

GRANT USAGE ON SCHEMA public TO olake_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO olake_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO olake_role;
```

Roles created with SQL don't have the `REPLICATION` privilege by default. See [Replication roles](/docs/guides/logical-replication-neon#replication-roles). OLake Go recommends `wal_sender_timeout` set to `0`, and Neon's default is `10s`.

## Create a table, a publication, and a replication slot

Run these statements as the same default role, which owns the table:

```sql
CREATE TABLE public.orders (
  order_id serial PRIMARY KEY,
  customer_name text NOT NULL,
  amount numeric(10, 2) NOT NULL,
  status text NOT NULL DEFAULT 'pending'
);

INSERT INTO public.orders (customer_name, amount, status) VALUES
  ('alex', 42.50, 'paid'),
  ('sam', 18.00, 'pending'),
  ('riya', 99.99, 'shipped');

CREATE PUBLICATION olake_publication FOR TABLE public.orders;

SELECT pg_create_logical_replication_slot('olake_slot', 'pgoutput');
```

<Admonition type="important">
Neon removes a replication slot that doesn't acknowledge progress for about 40 hours. See [Unused replication slots](/docs/guides/logical-replication-neon#unused-replication-slots).
</Admonition>

## Start a local Iceberg catalog

Create a folder named `olake-neon`. Save the `docker-compose.yml` file from the **Setup For Local Testing** section of the [OLake REST catalog docs](https://olake.io/docs/writers/iceberg/catalog/rest/) in it, and start the services:

```bash
docker compose up -d
```

All services involved in the sync must run in the same Docker network. Docker Compose names it `olake-neon_iceberg_net`.

## Configure OLake Go

On your **Project Dashboard**, click **Connect** and turn off **Connection pooling**. From the connection string, copy the host, which has no `-pooler` suffix, and the database name.

In the `olake-neon` folder, create `source.json`. The `options` parameter passes the endpoint ID, the first part of the host, to Neon. See [The endpoint ID is not specified](/docs/connect/connection-errors#the-endpoint-id-is-not-specified).

```json filename="source.json"
{
  "host": "ep-cool-darkness-123456.us-east-2.aws.neon.tech",
  "port": 5432,
  "database": "neondb",
  "username": "olake_role",
  "password": "Example-Replication-Pass#2026",
  "jdbc_url_params": { "options": "endpoint=ep-cool-darkness-123456" },
  "schemas": ["public"],
  "ssl": { "mode": "require" },
  "update_method": {
    "replication_slot": "olake_slot",
    "publication": "olake_publication",
    "initial_wait_time": 120
  },
  "max_threads": 3
}
```

Create `destination.json` for the local catalog:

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

```bash
docker run --pull=always -v "$PWD:/mnt/config" olakego/source-postgres:latest \
  check --config /mnt/config/source.json
```

If all checks pass, OLake Go returns a connection status payload that includes each prerequisite check and `status: SUCCEEDED`.

## Discover the table

```bash
docker run --pull=always -v "$PWD:/mnt/config" olakego/source-postgres:latest \
  discover --config /mnt/config/source.json
```

Discover reads your source and lists every stream (table or collection) it finds. In `selected_streams.json`, set `sync_mode` to `cdc`:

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

Run this command for the first sync, before a state file exists:

```bash
docker run --pull=always --network olake-neon_iceberg_net -v "$PWD:/mnt/config" olakego/source-postgres:latest \
  sync --config /mnt/config/source.json \
  --selected-streams /mnt/config/selected_streams.json \
  --available-streams /mnt/config/available_streams.json \
  --destination /mnt/config/destination.json
```

## Replicate changes

Change some rows in the SQL Editor:

```sql
INSERT INTO public.orders (customer_name, amount, status) VALUES ('kim', 15.25, 'pending');
UPDATE public.orders SET status = 'paid' WHERE order_id = 2;
DELETE FROM public.orders WHERE order_id = 3;
```

Run the sync again with the state file:

```bash
docker run --pull=always --network olake-neon_iceberg_net -v "$PWD:/mnt/config" olakego/source-postgres:latest \
  sync --config /mnt/config/source.json \
  --selected-streams /mnt/config/selected_streams.json \
  --available-streams /mnt/config/available_streams.json \
  --destination /mnt/config/destination.json \
  --state /mnt/config/state.json
```

## Query the Iceberg table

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
┌──────────┬───────────────┬───────────────┬─────────┬──────────┐
│ order_id │ customer_name │    amount     │ status  │ _op_type │
│  int32   │    varchar    │ decimal(10,2) │ varchar │ varchar  │
├──────────┼───────────────┼───────────────┼─────────┼──────────┤
│        1 │ alex          │         42.50 │ paid    │ r        │
│        2 │ sam           │         18.00 │ paid    │ u        │
│        3 │ NULL          │          NULL │ NULL    │ d        │
│        4 │ kim           │         15.25 │ pending │ c        │
└──────────┴───────────────┴───────────────┴─────────┴──────────┘
```

In OLake Go, delete records (`_op_type = 'd'`) only retain the primary key and OLake Go metadata columns, and other columns appear blank or null.

</Steps>

## Resources

- [OLake Go Postgres connector](https://olake.io/docs/connectors/postgres/)
- [Logical replication in Neon](/docs/guides/logical-replication-neon)

<NeedHelp/>
