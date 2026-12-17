---
title: Connect a Neon branch to Databrain
subtitle: Check which tables a reporting role can read before you build an embedded dashboard
author: koushik-venkatesan
enableTableOfContents: true
createdAt: '2026-12-17T19:26:00.000Z'
updatedOn: '2026-12-17T19:27:02.549Z'
---

Databrain builds charts and dashboards that you can embed in an application. Its Neon connection uses Postgres credentials. You can try a report on a development branch without pointing the report at your production database.

In this guide, you'll check table access on a Neon branch, connect that branch to Databrain, and verify that a table is available for reporting.

## Check access on the branch

Choose a branch and database in the Neon Console. Use a dedicated reporting role with schema access and permission to read the tables you want to report on. If the project restricts connections by IP address, allow the outbound IP address of your Databrain deployment.

In your SQL client, connect to that branch and database as the reporting role. Run this query to find tables outside the system schemas that the role can read:

```sql
SELECT current_database(), current_user, table_schema, table_name
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
  AND table_type = 'BASE TABLE'
  AND has_schema_privilege(table_schema, 'USAGE')
  AND has_table_privilege(format('%I.%I', table_schema, table_name), 'SELECT')
ORDER BY table_schema, table_name;
```

Pick a table from the results and note its schema. If a table is missing, check the branch and role before changing permissions. A table created on another branch might not exist on this one.

## Connect Databrain

1. In the Neon Console, click **Connect**. Select the branch, database, and role you just checked.
2. Copy the connection string. Both direct and pooled connections work. A pooled hostname includes `-pooler`.
3. In Databrain, open **Data Studio > Datasources**. You need the **Connect** permission.
4. Click **Connect data source** and select **Neon**.
5. Paste the string into **Connection string**. Check the database and username, and keep **SSL mode** set to `require`.
6. Enter a **Datasource name** that identifies the branch, such as `Neon reporting dev`. Click **Connect datasource**.

## Verify the table

Databrain reads the schema and saves the connection as a PostgreSQL datasource. When you [create a datamart](https://docs.usedatabrain.com/guides/datasources/create-a-datamart), select that datasource and look for the schema and table you noted earlier.

If the connection succeeds but you see a different set of tables, compare the host with the endpoint for the selected branch. Two branches can have the same database and role names. If the first connection times out after a period of inactivity, retry once the compute is active.

For field descriptions and troubleshooting, see [Connect Neon in Databrain](https://docs.usedatabrain.com/guides/datasources/connecting-data-sources-to-databrain/neon).
