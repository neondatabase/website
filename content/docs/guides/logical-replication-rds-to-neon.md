---
title: Replicate data from Amazon RDS Postgres
subtitle: Learn how to replicate data from Amazon RDS Postgres to Neon
summary: >-
  Migrate from Amazon RDS for Postgres to Neon with minimal downtime using logical
  replication. Set rds.logical_replication=1 on RDS, create a publication, then
  create a matching subscription on Neon to stream row-level changes. The guide
  covers enabling WAL logical level on RDS, allowlisting Neon NAT gateway IPs
  in the RDS security group, schema preparation, and application cutover.
enableTableOfContents: true
isDraft: false
updatedOn: '2026-12-17T15:00:11.995Z'
---

<MigrationAssistant/>

Neon's logical replication feature allows you to replicate data from Amazon RDS for Postgres to Neon using Lakebase Postgres.

## Prerequisites

- A source database in Amazon RDS for PostgreSQL containing the data you want to replicate. If you're just testing this out and need some data to play with, you can use the following statements to create a table with sample data:

  ```sql shouldWrap
  CREATE TABLE IF NOT EXISTS playing_with_neon(id SERIAL PRIMARY KEY, name TEXT NOT NULL, value REAL);
  INSERT INTO playing_with_neon(name, value)
  SELECT LEFT(md5(i::TEXT), 10), random() FROM generate_series(1, 10) s(i);
  ```

- A destination Neon project. For information about creating a Neon project, see [Create a project](/docs/manage/projects#create-a-project).
- Read the [important notices about logical replication in Neon](/docs/guides/logical-replication-neon#important-notices) before you begin.
- Review our [logical replication tips](/docs/guides/logical-replication-tips), based on real-world customer data migration experiences.

<Steps>

<MigrationHelp/>

## Prepare your source database

This section describes how to prepare your source Amazon RDS Postgres instance (the publisher) for replicating data to Neon.

### Enable logical replication in the source Amazon RDS for Postgres instance

Enabling logical replication in Postgres requires changing the `wal_level` configuration parameter from `replica` to `logical`. Before you begin, you can check your current setting with the following command:

```sql
SHOW wal_level;
 wal_level
-----------
 replica
(1 row)
```

<Admonition type="note">
For information about connecting to RDS from `psql`, see [Connect to a PostgreSQL DB instance](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.PostgreSQL.html#CHAP_GettingStarted.Connecting.PostgreSQL).
</Admonition>

If your current setting is `replica`, follow these steps to enable logical replication. If you are using the default parameter group, you will need to create a new parameter group to set the value. You can do so by selecting **Parameter groups** > **Create parameter group** from the sidebar and filling in the required fields.

To enable logical replication:

1. Navigate to the **Configuration** tab of your RDS instance.
2. Under the **Configuration** heading, click on the **DB instance parameter group** link.
3. Click **Edit**. In the **Filter parameters** search field, search for `rds.logical_replication`.
4. Set the value to `1`, and click **Save Changes**.
5. If you created a new parameter group, navigate back to your RDS instance page, click **Modify**, and scroll down to select your new parameter group. Click **Continue**, and select **Apply immediately** to make the change now, then click **Modify DB instance**.
6. Reboot your instance to apply the new setting. From the **Actions** menu for your database, select **Reboot**.
7. Make sure that the `wal_level` parameter is now set to `logical`:

   ```sql
   SHOW wal_level;
   wal_level
   -----------
   logical
   (1 row)
   ```

### Allow connections from Neon

You need to allow inbound connections to your AWS RDS Postgres instance from Neon. Neon connects over the public internet, so the instance must be publicly accessible. In the instance's **Connectivity & security** settings, confirm that **Publicly accessible** is set to **Yes**. You can do this by editing your instance's **CIDR/IP - Inbound** security group, which you can find a link to from your AWS RDS Postgres instance page.

1. Click on the security group name.
2. Click on the security group ID.
3. From the **Actions** menu, select **Edit inbound rules**.
4. Add rules that allow traffic from each of the IP addresses for your Neon project's region.

   Neon uses several NAT gateway IP addresses per region, and the number varies by region. Allow all of the addresses for your project's region. See [NAT Gateway IP addresses](/docs/introduction/regions#nat-gateway-ip-addresses) for Neon's NAT gateway IP addresses.

5. When you're finished, click **Save rules**.

   <Admonition type="note">
   You can specify a rule for `0.0.0.0/0` to allow traffic from any IP address. However, this configuration is not considered secure.
   </Admonition>

### Create a publication on the source database

Publications are a fundamental part of logical replication in Postgres. They define what will be replicated.

To create a publication for a specific table:

```sql shouldWrap
CREATE PUBLICATION my_publication FOR TABLE playing_with_neon;
```

To create a publication for multiple tables, provide a comma-separated list of tables:

```sql shouldWrap
CREATE PUBLICATION my_publication FOR TABLE users, departments;
```

<Admonition type="note">
Defining specific tables lets you add or remove tables from the publication later, which you cannot do when creating publications with `FOR ALL TABLES`.
</Admonition>

For syntax details, see [CREATE PUBLICATION](https://www.postgresql.org/docs/current/sql-createpublication.html), in the Postgres documentation.

## Prepare your destination database

This section describes how to prepare your destination Lakebase Postgres database (the subscriber) to receive replicated data from your AWS RDS Postgres instance.

### Prepare your database schema

When configuring logical replication in Postgres, the tables in the source database you are replicating from must also exist in the destination database, and they must have the same table names and columns. You can create the tables manually in your destination database or use utilities like `pg_dump` and `pg_restore` to dump the schema from your source database and load it to your destination database. See [Import a database schema](/docs/import/migrate-schema-only) for instructions.

If you're using the sample `playing_with_neon` table, you can create the same table on the destination database with the following statement:

```sql shouldWrap
CREATE TABLE IF NOT EXISTS playing_with_neon(id SERIAL PRIMARY KEY, name TEXT NOT NULL, value REAL);
```

### Create a subscription

After creating a publication on the source database, you need to create a subscription on your Neon destination database.

1. Use the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor), `psql`, or another SQL client to connect to your destination database.
2. Create the subscription using a `CREATE SUBSCRIPTION` statement.

   ```sql shouldWrap
   CREATE SUBSCRIPTION my_subscription CONNECTION 'postgresql://[user]:[password]@[rds_hostname]:5432/[dbname]' PUBLICATION my_publication;
   ```

   - `my_subscription`: A name you chose for the subscription.
   - `postgresql://[user]:[password]@[rds_hostname]:5432/[dbname]`: The connection string for the source RDS database where you defined the publication. Use the database name you published from.
   - `my_publication`: The name of the publication you created on the source RDS database.

3. Verify the subscription was created by running the following command:

   ```sql
   SELECT * FROM pg_stat_subscription;

   subid |     subname     | pid  | leader_pid | relid | received_lsn |      last_msg_send_time       |     last_msg_receipt_time     | latest_end_lsn |        latest_end_time
   ------+-----------------+------+------------+-------+--------------+-------------------------------+-------------------------------+----------------+-------------------------------
   16471 | my_subscription | 1080 |            |       | 0/300003A0   | 2024-08-13 20:25:08.011501+00 | 2024-08-13 20:25:08.013521+00 | 0/300003A0     | 2024-08-13 20:25:08.011501+00
   ```

   The subscription (`my_subscription`) should be listed, confirming that your subscription was created.

## Test the replication

Testing your logical replication setup ensures that data is being replicated correctly from the publisher to the subscriber database.

1. Run some data modifying queries on the source database (inserts, updates, or deletes). If you're using the `playing_with_neon` database, you can use this statement to insert some rows:

   ```sql
   INSERT INTO playing_with_neon(name, value)
   SELECT LEFT(md5(i::TEXT), 10), random() FROM generate_series(1, 10) s(i);
   ```

2. Perform a row count on the source and destination databases to make sure the result matches.

   ```sql
   SELECT COUNT(*) FROM playing_with_neon;

   count
   -------
   20
   (1 row)
   ```

Alternatively, you can run the following query on the subscriber to make sure the `last_msg_receipt_time` is as expected. For example, if you just ran an insert option on the publisher, the `last_msg_receipt_time` should reflect the time of that operation.

```sql
SELECT subname, received_lsn, latest_end_lsn, last_msg_receipt_time FROM pg_catalog.pg_stat_subscription;
```

## Switch over your application

After the replication operation is complete, you can switch your application over to the destination database by swapping out your AWS RDS source database connection details for your Neon destination database connection details.

You can find your Neon database connection details by clicking the **Connect** button in the Console nav to open the **Connect to your branch** modal. See [Connect from any application](/docs/connect/connect-from-any-app).

</Steps>
