---
title: Replicate data with Estuary
subtitle: Learn how to replicate data from Neon with Estuary
summary: >-
  Estuary's Neon PostgreSQL source connector streams CDC events from a
  Lakebase Postgres database to any Estuary materialization destination at
  sub-100ms latency. Use this guide when you need continuous, low-latency
  replication of inserts, updates, and deletes from Neon to an external system.
  Setup requires enabling logical replication (permanently sets wal_level to
  logical project-wide), a direct non-pooled connection string, and IP
  allowlisting for Estuary's egress addresses.
enableTableOfContents: true
isDraft: false
updatedOn: '2026-12-29T11:26:29.276Z'
---

Neon's logical replication feature allows you to replicate data from your Lakebase Postgres database to external destinations.

[Estuary](https://estuary.dev/) (formerly Estuary Flow) is a real-time data streaming platform that allows you to connect, transform, and move data from various sources to destinations with sub-100ms latency.

In this guide, you will learn how to configure a Postgres source connector in Estuary for ingesting changes from your Neon database, enabling you to replicate data from Lakebase Postgres to any of Estuary's [supported destinations](https://docs.estuary.dev/reference/Connectors/materialization-connectors/#available-materialization-connectors), with optional transformations along the way.

## Prerequisites

- An [Estuary account](https://dashboard.estuary.dev/register) (start free, no credit card required)
- A [Neon account](https://console.neon.tech/)
- Read the [important notices about logical replication in Neon](/docs/guides/logical-replication-neon#important-notices) before you begin

<Admonition type="important" title="Compute and billing">
Replication keeps compute active (no [scale to zero](/docs/introduction/scale-to-zero)) while subscribers are connected, which can increase your bill. See [Important notices about logical replication in Neon](/docs/guides/logical-replication-neon#important-notices).
</Admonition>

## Enable logical replication in Neon

<Admonition type="important">
Enabling logical replication modifies the Postgres `wal_level` configuration parameter, changing it from `replica` to `logical` for all databases in your Neon project. Once the `wal_level` setting is changed to `logical`, it cannot be reverted. Enabling logical replication also restarts all computes in your Neon project, meaning active connections will be dropped and have to reconnect.
</Admonition>

To enable logical replication in Neon:

1. Select your project in the Neon Console.
2. Select **Settings** in the sidebar.
3. Select **Postgres**, then **Logical replication**.
4. Click **Enable** to enable logical replication.

You can verify that logical replication is enabled by running the following query from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor):

```sql
SHOW wal_level;
 wal_level
-----------
 logical
```

## Create a Postgres role for replication

It is recommended that you create a dedicated Postgres role for replicating data. The role must have the `REPLICATION` privilege. The default Postgres role created with your Neon project and roles created using the Neon Console, CLI, or API are granted membership in the [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) role, which has the required `REPLICATION` privilege.

<Tabs labels={["CLI", "Console", "API"]}>

<TabItem>

The following CLI command creates a role. Replace `$PROJECT_ID` with your project ID. You can find it with `neon projects list`. To view the CLI documentation for this command, see [Neon CLI commands: roles](/docs/cli/roles)

```bash
neon roles create --name cdc_role --project-id $PROJECT_ID
```

</TabItem>

<TabItem>

To create a role in the Neon Console:

1. Navigate to the [Neon Console](https://console.neon.tech).
2. Select a project.
3. Select your branch from the project/branch menu at the top of the sidebar.
4. Under **Postgres database**, select **Roles**.
5. Click **Add Role**.
6. In the role creation dialog, specify a role name (for example, `cdc_role`).
7. Click **Create**. The role is created, and you are provided with the password for the role.

</TabItem>

<TabItem>

The following Neon API method creates a role. To view the API documentation for this method, refer to the [Neon API Reference](/docs/reference/api/branches/create-project-branch-role).

```bash
curl 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/roles' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
  "role": {
    "name": "cdc_role"
  }
}' | jq
```

> Replace `{project_id}` and `{branch_id}` with your actual Neon project and branch IDs, and set the `NEON_API_KEY` environment variable with your Neon API key.

</TabItem>

</Tabs>

## Grant schema access to your Postgres role

If your replication role does not own the schemas and tables you are replicating from, make sure to grant access. Run these commands for each schema:

```sql
GRANT USAGE ON SCHEMA public TO cdc_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO cdc_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO cdc_role;
```

Granting `SELECT ON ALL TABLES IN SCHEMA` instead of naming the specific tables avoids having to add privileges later if you add tables to your publication.

## Create a publication

Create a [publication](https://www.postgresql.org/docs/current/sql-createpublication.html) with the name `estuary_publication`. Include all the tables you would like to ingest into Estuary.

Run this as the database owner, such as `neondb_owner`, not the replication role.

```sql
CREATE PUBLICATION estuary_publication FOR TABLE <tbl1, tbl2, tbl3>;
```

Refer to the [Postgres docs](https://www.postgresql.org/docs/current/sql-alterpublication.html) if you need to add or remove tables from your publication.

Upon startup, the Estuary connector for Postgres will automatically create the [replication slot](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html#LOGICALDECODING-REPLICATION-SLOTS) required for ingesting data change events from Postgres. The slot's name will be prefixed with `estuary_`, followed by a unique identifier.

## Allow inbound traffic

If you are using Neon's **IP Allow** feature to limit the IP addresses that can connect to Neon, you will need to allow inbound traffic from Estuary's IP addresses.
Refer to the [Estuary documentation](https://docs.estuary.dev/reference/allow-ip-addresses/#ip-addresses-to-allowlist) for the list of IPs that need to be allowlisted for the Estuary region of your account.
For information about configuring allowed IPs in Neon, see [Configure IP Allow](/docs/manage/projects#configure-ip-allow).

## Create a Postgres source connector in Estuary

1. In the Estuary web UI, select **Sources** from the left navigation bar and click **New Capture**.
2. In the connector catalog, choose **Neon PostgreSQL** and click **Connect**.
3. Enter the connection details for your Neon database. You can find your Neon database connection details by clicking the **Connect** button in the Console nav to open the **Connect to your branch** modal.

   <Admonition type="important">
   Use a **direct connection** to your compute endpoint, not a pooled connection. Logical replication requires a persistent connection and is not compatible with connection poolers. When copying your connection string from Neon, make sure it does not include `-pooler` in the hostname. For more information about connection pooling and when to use direct connections, see [Connection pooling](/docs/connect/connection-pooling).
   </Admonition>

   Your connection string will look like this:

   ```bash shouldWrap
   postgresql://cdc_role:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
   ```

   ![Creating a Neon capture connector in Estuary](https://cdn.neonapi.io/public/guides/estuary_flow_create_neon_capture.png)

   Enter the details for **your connection string** into the source connector fields. Based on the sample connection string above, the values would be specified as shown below. Your values will differ.
   - **Name**: Name of the capture connector
   - **Server Address**: ep-cool-darkness-123456.us-east-2.aws.neon.tech:5432
   - **User**: cdc_role
   - **Password**: Click **Add a new secret...**, then specify a name for that secret and `AbC123dEf` as its value
   - **Database**: dbname

   ![Configuring Neon capture in Estuary](https://cdn.neonapi.io/public/guides/estuary_flow_configure_neon_capture.png)

4. Click **Next**. Estuary will now scan the source database for all the tables that can be replicated. Select one or more tables by checking the checkbox next to their name.
   Optionally, you can change the name of the destination name for each table. You can also take a look at the schema of each stream by clicking on the **Collection** tab.

   ![Selecting collections for replication in Estuary](https://cdn.neonapi.io/public/guides/estuary_flow_configure_collections.png)

5. Click **Save and Publish** to provision the connector and kick off the automated backfill process.

## Preview the data

Once the connector is up and running, navigate to the Collections page in the Estuary dashboard and click on the collection being filled by your capture.

![Preview data in Estuary](https://cdn.neonapi.io/public/guides/estuary_flow_preview_collections.png)
