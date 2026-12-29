---
title: Time Travel
subtitle: Learn how to query point-in-time connections against your data's history
summary: >-
  Time Travel in Neon lets you run read-only queries against any point in time
  within your project's instant restore history window. A temporary branch is
  created for the query and automatically deleted 30 seconds after you stop
  querying. Use it to investigate data anomalies, verify a restore point before
  committing a branch restore, or retrieve historical row states without
  altering production data. Access Time Travel from the SQL Editor, the Backup
  & Restore page, or the Neon CLI using RFC 3339 timestamps or Log Sequence
  Numbers (LSN).
enableTableOfContents: true
redirectFrom:
  - /docs/guides/time-travel-assist
updatedOn: '2026-12-29T11:26:29.276Z'
---

To help review your data's history, Time Travel lets you connect to any selected point in time still covered by your project's **history window** (the retention configured for **instant restore**) and then run queries against that connection. Time Travel is part of Neon's **instant restore** feature, which maintains a history of changes through Write-Ahead Log (WAL) records.

<Admonition type="note">
Time Travel queries access historical Postgres database state, including Managed Better Auth data (stored in the `neon_auth` schema). Object Storage buckets, Functions, and AI Gateway configuration are not part of the database timeline and cannot be queried historically.
</Admonition>

You can use Time Travel from two places in the Neon Console, and from the Neon CLI:

- **SQL Editor** &#8212; Time Travel is built into the SQL editor letting you switch between queries of your current data and previous iterations of your data in the same view.
- **Backup & Restore** &#8212; Time Travel Assist is built into **Restore from history** (part of **instant restore**) so you can verify the restore point before you restore a branch.
- **Neon CLI** &#8212; Use the Neon CLI to quickly establish point-in-time connections for automated scripts or command-line-based data analysis.

## How Time Travel works

Time Travel uses Neon's instant branching capability to create a temporary branch and compute at the selected point in time, which are automatically removed once you are done querying against this point-in-time connection. The computes are ephemeral: they are not listed on the **Branches** page or in a CLI or API list branches request.

However, you can see the history of operations related to the creation and deletion of branches and ephemeral computes on the **Operations** page:

- start_compute
- create_branch
- delete_timeline
- suspend_compute

### How long do ephemeral endpoints remain active

The ephemeral endpoints are created with a .50 CU compute size (2 GB of RAM). An ephemeral compute remains active for as long as you keep running queries against it. After 30 seconds of inactivity, the timeline is deleted and the endpoint is removed.

### History window

Time Travel queries are limited to the same span of time as **instant restore**: you cannot select a time outside your project's **history window**.

To learn how to configure the history window and see plan limits, see [History window](/docs/postgres/backup-restore/history-window).

### Data integrity

Time Travel only allows non-destructive read-only queries. You cannot alter historical data in any way. If you try to run any query that could alter historical data, you will get an error message like the following:

![time travel error message](https://cdn.neonapi.io/public/guides/time_travel_error.png)

### Time Travel with the SQL Editor

Time Travel in the SQL Editor offers a non-destructive way to explore your database's historical data through read-only queries. By toggling Time Travel in the editor, you switch from querying your current data to querying against a selected point within your **history window**.

You can use this feature to help with scenarios like:

- Investigating anomalies
- Assessing the impact of new features
- Troubleshooting
- Compliance auditing

Here's an example of a completed Time Travel query.

![time travel from sql editor](https://cdn.neonapi.io/public/guides/time_travel_sql.png)

### Time Travel Assist with instant restore

Time Travel Assist is also available from **Backup & Restore** under **Restore from history**, as part of [Instant restore](/docs/postgres/backup-restore/branch-restore). Before completing a restore operation, it's a good idea to use Time Travel Assist to verify that you've targeted the correct restore point.

An SQL editor is built into the **Restore** page for this purpose. When you make your branch and timestamp selection to restore a branch, this selection can also be used as the point-in-time connection to query against.

Here is an example of a completed query:

![Time travel assist](https://cdn.neonapi.io/public/guides/time_travel_assist.png)

## How to use Time Travel

Here is how to use Time Travel from the **SQL Editor**, from **Backup & Restore** (**Restore from history**), or from the **CLI**:

<Tabs labels={["SQL Editor", "Instant restore", "CLI"]}>

<TabItem>

1. In the Neon Console, select your branch, then open **Postgres database** > **SQL Editor**.
1. Use the **Time Travel** (🕣) icon to enable querying against an earlier point in time.

   ![Time Travel toggle](/docs/get-started/time_travel_sql_editor.png)

1. Use the Date & Time selector to choose a point within your **history window**.
1. Write your read-only query in the editor, then click **Run**. You don't have to include time parameters in the query; the query is automatically targeted to your selected timestamp.

</TabItem>

<TabItem>

1. In the Neon Console, select your branch, then open **Postgres database** > **Backup & Restore** and go to **Restore from history**.
1. Select the branch you want to query against, then select a timestamp, the same as you would to [Restore a branch](/docs/postgres/backup-restore/branch-restore).

   ![time travel selection](https://cdn.neonapi.io/public/guides/time_travel_restore_select.png)

   This makes the selection for Time Travel Assist. Notice the updated fields above the SQL Editor show the **branch** and **timestamp** you just selected.

   ![Time travel assist](https://cdn.neonapi.io/public/guides/time_travel_show_selected.png)

1. Check that you have the right database selected to run your query against. Use the database selector under the SQL Editor to switch to a different database for querying against.

   ![time travel select db](https://cdn.neonapi.io/public/guides/time_travel_db_select.png)

1. Write your read-only query in the editor, then click **Query at timestamp** to run the query. You don't have to include time parameters in the query; the query is automatically targeted to your selected timestamp.

   If your query is successful, you will see a table of results under the editor.

   ![time travel results](https://cdn.neonapi.io/public/guides/time_travel_results.png)

</TabItem>

<TabItem>

Using the Neon CLI, you can establish a connection to a specific point in your branch's history. To get the connection string, use the following command:

```bash
neon connection-string <branch>@<timestamp|LSN>
```

In the `branch` field, specify the name of the branch you want to connect to. Omit the `branch` field to connect to your default branch. Replace the `timestamp|LSN` field with the specific timestamp (in RFC 3339 format) or Log Sequence Number for the point in time you want to access.

Example:

```bash
neon connection-string main@2024-04-21T00:00:00Z
postgresql://alex:AbC123dEf@br-broad-mouse-123456.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require&options=neon_timestamp%3A2024-04-21T00%3A00%3A00Z
```

### Connect directly with psql

Appending `--psql` to the command for a one-step psql connection. For example, to connect to `main` at its state on Jan 1st, 2024:

```bash
neon connection-string main@2024-01-01T00:00:00Z --psql
```

Here is the same command using aliases:

```bash
neon cs main@2024-01-01T00:00:00Z --psql
```

### Query at Specific LSNs

For more granular control, you can also establish the connection using a specific LSN.

Example:

```bash
neon cs main@0/234235
```

This retrieves the connection string for querying the 'main' branch at a specific Log Sequence Number, providing access to the exact state of the database at that point in the transaction log.

### Include project ID for multiple projects

If you are working with multiple Neon projects, specify the project ID to target the correct project:

```bash
neon connection-string <branch>@<timestamp|LSN> --project-id <project id>
```

Example:

```bash
neon cs main@2024-01-01T00:00:00Z --project-id noisy-pond-12345678
```

Alternatively, you can set a durable project context that remains active until you remove or change the context:

```bash
neon set-context --project-id <project id>
```

Read more about getting connection strings from the CLI in [Neon CLI commands — connection-string](/docs/cli/connection-string), and more about setting contexts in [CLI - set-context](/docs/cli/set-context).

</TabItem>

</Tabs>

## Billing considerations

The ephemeral endpoints used to run your Time Travel queries do contribute to your consumption usage totals for the billing period, like any other active endpoint that consumes resources.

A couple of details to note:

- The endpoints are shortlived. They are suspended 30 seconds after you stop querying.
- Ephemeral endpoints are created with a .50 CU compute size (2 GB of RAM). This is Neon's second smallest compute size. For more about compute sizes in Neon, see [How to size your compute](/docs/manage/computes#how-to-size-your-compute).
