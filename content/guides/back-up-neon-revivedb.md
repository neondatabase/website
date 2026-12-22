---
title: Back up a database on Neon with ReviveDB and test that it restores
subtitle: Schedule backups outside your Neon project, check that each one restores, and restore one into a Neon branch
author: revivedb
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-22T09:34:27.000Z'
---

A backup job can finish without errors and still leave a file that doesn't restore. [ReviveDB](https://revivedb.dev) is a hosted backup service that restores every Postgres backup it makes and compares the result with the source. This guide connects it to a database on Neon and restores a backup into a branch.

For a bad migration or a deleted row, use [instant restore](/docs/postgres/backup-restore/branch-restore) or a [snapshot](/docs/guides/backup-restore) first. Both are inside your Neon project. A backup outside it is for data you find missing after your [history window](/docs/postgres/backup-restore/history-window) has passed, or for a project you can no longer [recover](/docs/manage/projects#recover-a-deleted-project).

To run backups yourself with GitHub Actions and an S3 bucket, see [Automate pg_dump backups](/docs/manage/backup-pg-dump-automate).

## Prerequisites

- A [Neon account](https://console.neon.tech/signup) with a project that you want to back up
- A ReviveDB account

<Steps>

## Create a read-only role

Roles you add in the Neon Console join [`neon_superuser`](/docs/manage/roles#the-neonsuperuser-role) and can change data. Create the backup role with SQL instead, so it can only read.

1. Open the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) on your production branch. Create the role with a temporary password that meets the [password requirements](/docs/manage/roles#manage-roles-with-sql):

   ```sql
   CREATE ROLE revivedb_reader NOLOGIN PASSWORD '<temporary_password>';
   GRANT pg_read_all_data TO revivedb_reader;
   ALTER ROLE revivedb_reader BYPASSRLS;
   ```

   The SQL Editor saves this statement in its history, password included. With `NOLOGIN`, nobody can sign in with that password.

2. On the **Roles** page, open the menu next to `revivedb_reader` and select **Reset password**. Neon generates a new one.
3. Go back to the SQL Editor and let the role sign in:

   ```sql
   ALTER ROLE revivedb_reader LOGIN;
   ```

[`pg_read_all_data`](https://www.postgresql.org/docs/current/predefined-roles.html) covers every schema, including tables you create later. `BYPASSRLS` is only needed if you use row-level security. Without it, the backup stops at the first table that uses it.

## Copy the direct connection string

Click **Connect** in the Neon Console and select your production branch, your database, and the `revivedb_reader` role. Turn off **Connection pooling**, because `pg_dump` needs a [direct connection](/docs/connect/connection-pooling). The hostname then has no `-pooler` in it:

```text shouldWrap
postgresql://revivedb_reader:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

If your project uses [IP Allow](/docs/introduction/ip-allow), add ReviveDB's addresses first. [Connect a Postgres database](https://revivedb.dev/docs/postgres-connection-string) links to the list.

## Connect the database to ReviveDB

1. In ReviveDB, click **Connect project** and choose **Postgres**.
2. Paste the connection string, enter a project name, and click **Continue**. ReviveDB checks the connection and stores the string encrypted.
3. Choose a schedule and where to store the backups. The options depend on your ReviveDB plan.
4. Click **Finish setup** to start the first backup.

<Admonition type="note" title="Scale to zero">
A scheduled backup wakes a suspended compute, which [scales to zero](/docs/introduction/scale-to-zero) again once it's inactive. In our test, a backup of a suspended database finished in 13 seconds, including the time to start the compute.
</Admonition>

## Check the restore test

A backup is marked **Verified** after it's restored into a separate Postgres database and matches the source. Open the menu next to the backup and choose **Verification details** to see the row counts, table grants, and policies that were compared. This is the result for a test database with 3 tables and 3,500 rows:

![Verification details in ReviveDB for a backup of a database on Neon, with checks for the restore, row counts, table grants, and RLS policies](/guides/images/back-up-neon-revivedb/verification-details.png)

ReviveDB emails you when there's no recent verified backup.

## Restore a backup into a Neon branch

Use an empty database on a new branch. Your production branch stays unchanged while you check the restored data.

1. On the **Branches** page in the Neon Console, click **Create branch**. Name it `restore-check`, keep `production` as the parent, and set **Auto-delete** to 1 day.
2. Open the SQL Editor on the new branch and create an empty database:

   ```sql
   CREATE DATABASE restored;
   ```

3. Click **Connect** and select the `restored` database and the `neondb_owner` role. Turn off **Connection pooling** and copy the connection string.
4. In ReviveDB, open the menu next to the backup and choose **Restore**. Select **Another database**, paste the connection string, and start the restore. The string is used for this restore only and isn't saved.

The test database was restored in 22 seconds. To check yours, select the `restored` database in the SQL Editor and count the rows in a table you know:

```sql
SELECT count(*) FROM orders;
```

You can also download any backup as a `pg_dump` file and restore it with `pg_restore`.

</Steps>

## Next steps

- Set your [history window](/docs/postgres/backup-restore/history-window) to cover the time you need to notice a mistake.
- Compare the other [backup strategies](/docs/postgres/backup-restore/backups) for Postgres on Neon.

<NeedHelp />
