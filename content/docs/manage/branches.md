---
title: Manage branches
summary: >-
  Storage is unlimited on paid plans: there's no hard per-branch size limit
  and storage grows with your usage, so a branch can grow as large as your data
  requires. Neon branches are
  copy-on-write clones of a parent branch that isolate schema and data changes
  without affecting the parent. Each project starts with a root branch; you can create
  child branches from it or any existing branch. Use this page to create,
  rename, protect, restore, or delete branches via the Console, CLI, or API.
  Unused branches accumulate storage costs as they age past the history window.
enableTableOfContents: true
isDraft: false
redirectFrom:
  - /docs/get-started/get-started-branching
updatedOn: '2026-12-28T13:44:13.059Z'
---

Data resides in a branch. Each Neon project is created with a [root branch](#root-branch), which is also designated as your [default branch](#default-branch). Projects created in the Neon Console have a root branch named `production`, while projects created via the API or CLI have a root branch named `main`. You can create child branches from your root branch or from previously created branches. A branch can contain multiple databases and roles. Neon's [plan allowances](/docs/introduction/plans) define the number of branches you can create.

A child branch is a copy-on-write clone of the parent branch. You can modify the data in a branch without affecting the data in the parent branch.
For more information about branches and how you can use them in your development workflows, see [Branching](/docs/introduction/branching).

You can create and manage branches using the Neon Console, [Neon CLI](/docs/cli), or [Neon API](/docs/reference/api).

<Admonition type="important">
When working with branches, it is important to remove old and unused branches. Branches hold a lock on the data they contain, which will add to your storage usage as they age out of your project's [history window](/docs/postgres/backup-restore/history-window).
</Admonition>

## Branch naming requirements

Specifying a branch name is optional. If you don't provide one, the branch name defaults to the automatically generated branch ID with a `br-` prefix (for example, `br-curly-wave-123456`).

If you do specify a custom branch name when creating or renaming a branch, it must meet the following requirements:

- **Maximum length**: 256 characters (API limit). Note that the Neon Console enforces a more restrictive limit of 128 characters.
- **Uniqueness**: Branch names must be unique within a project. You cannot have two branches with the same name in the same project.
- **Non-empty**: Branch names cannot be empty or consist only of whitespace characters.
- **Character flexibility**: Unlike some other Neon resources (such as databases or roles), branch names have no special character restrictions. You can use any characters as long as they meet the requirements above.

## Create a branch

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To create a branch:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar.
3. Click **New branch** to open the branch creation dialog.
   ![Create branch dialog](/docs/manage/create_branch.png)
4. Select a **Parent branch**. This determines the origin of the schema and data for your new branch. By default, your project's default branch (named `main` if the project was created with the CLI or API, or `production` if created in the Console) is selected, but you can choose any existing branch in your project.
5. Specify a branch name, or leave it blank to use the default generated name.
6. Select what to include in the new branch:
   - **Branch data and schema**: Creates a copy of the parent branch’s latest data and schema, resulting in an isolated database that reflects the parent at the time of creation.
   - **Branch data and schema from a past point in time**: Creates a copy using data from a specific past date and time of the parent branch. The parent branch must have the relevant history.
     <Admonition type="note">
     You can only specify a date and time that falls within your [history window](/docs/postgres/backup-restore/history-window).
     </Admonition>
   - **Branch schema only**: Replicates only the database schema (tables, views, roles, etc.) from the parent branch, without copying any of the actual data. This is useful for testing migrations or building new test data without exposing sensitive real-world data. See [Schema-only branches](/docs/guides/branching-schema-only).
   - **Branch & anonymize data**: Creates a branch with masked sensitive data. You can configure data anonymization rules to protect personally identifiable information while preserving realistic data sets for development. See [Data anonymization](/docs/workflows/data-anonymization).
7. Configure auto-deletion: By default, **Auto-delete** is set to **After 1 day** to help prevent unused branches from accumulating. You can choose 1 hour, 1 day, or 7 days, or choose to disable expiration entirely. This is useful for CI/CD pipelines and short-lived development environments. Note: This default only applies when creating branches through the Console; API and CLI branches have no expiration by default. Refer to our [Branch expiration guide](/docs/guides/branch-expiration) for details.
8. Click **Create** to create your branch.

You are presented with the connection details for your new branch and directed to the **Branch** overview page where you are shown the details for your new branch.

   <Admonition type="note" title="Postgres role passwords on branches">
   When creating a new branch, the branch will have the same Postgres roles and passwords as the parent branch. If you want your branch created with new role passwords, create it from a [protected branch](/docs/guides/protected-branches#new-passwords-generated-for-postgres-roles-on-child-branches). Protecting the new branch itself doesn't change its passwords.
   </Admonition>

</TabItem>

<TabItem>

Create a branch with [`neon branches create`](/docs/cli/branches#create). By default it branches from your project's default branch; pass `--name` to name it:

```bash
neon branches create --name mybranch
```

</TabItem>

<TabItem>

Create a branch with the [Create branch](/docs/reference/api/branches/create-project-branch) endpoint. The `branch` attribute specifies the parent; the `endpoints` attribute creates a compute, which is required to connect:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
  "endpoints": [
    {
      "type": "read_write"
    }
  ],
  "branch": {
    "parent_id": "br-wispy-dew-591433"
  }
}'
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [Create branch](/docs/reference/api/branches/create-project-branch) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "branch": {
    "id": "br-curly-wave-123456",
    "project_id": "dry-heart-13671059",
    "parent_id": "br-morning-meadow-123456",
    "parent_lsn": "0/1FA22C0",
    "name": "br-curly-wave-123456",
    "current_state": "init",
    "pending_state": "ready",
    "state_changed_at": "2026-08-04T07:13:09Z",
    "creation_source": "console",
    "primary": false,
    "default": false,
    "protected": false,
    "cpu_used_sec": 0,
    "compute_time_seconds": 0,
    "active_time_seconds": 0,
    "written_data_bytes": 0,
    "data_transfer_bytes": 0,
    "created_at": "2026-08-04T07:13:09Z",
    "updated_at": "2026-08-04T07:13:09Z",
    "created_by": {
      "name": "your@email.com",
      "image": ""
    },
    "init_source": "parent-data"
  },
  "endpoints": [
    {
      "host": "ep-cool-darkness-123456.c-2.us-west-2.aws.neon.tech",
      "id": "ep-cool-darkness-123456",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-curly-wave-123456",
      "autoscaling_limit_min_cu": 0.25,
      "autoscaling_limit_max_cu": 0.25,
      "region_id": "aws-us-west-2",
      "type": "read_write",
      "current_state": "init",
      "pending_state": "active",
      "settings": {},
      "pooler_enabled": false,
      "pooler_mode": "transaction",
      "disabled": false,
      "passwordless_access": true,
      "creation_source": "console",
      "created_at": "2026-08-04T07:13:09Z",
      "updated_at": "2026-08-04T07:13:09Z",
      "proxy_host": "c-2.us-west-2.aws.neon.tech",
      "suspend_timeout_seconds": 0,
      "provisioner": "k8s-neonvm"
    }
  ],
  "operations": [
    {
      "id": "8289b00a-4341-48d2-b3f1-d0c8dbb7e806",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-curly-wave-123456",
      "action": "create_branch",
      "status": "running",
      "failures_count": 0,
      "created_at": "2026-08-04T07:13:09Z",
      "updated_at": "2026-08-04T07:13:09Z",
      "total_duration_ms": 0
    },
    {
      "id": "a3c9baa4-6732-4774-a141-9d03396babce",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-curly-wave-123456",
      "endpoint_id": "ep-cool-darkness-123456",
      "action": "start_compute",
      "status": "scheduling",
      "failures_count": 0,
      "created_at": "2026-08-04T07:13:09Z",
      "updated_at": "2026-08-04T07:13:09Z",
      "total_duration_ms": 0
    }
  ],
  "roles": [
    {
      "branch_id": "br-curly-wave-123456",
      "name": "alex",
      "protected": false,
      "created_at": "2026-08-04T07:07:55Z",
      "updated_at": "2026-08-04T07:07:55Z"
    }
  ],
  "databases": [
    {
      "id": 2886327,
      "branch_id": "br-curly-wave-123456",
      "name": "dbname",
      "owner_name": "alex",
      "created_at": "2026-08-04T07:07:55Z",
      "updated_at": "2026-08-04T07:07:55Z"
    }
  ],
  "connection_uris": [
    {
      "connection_uri": "postgresql://alex:AbC123dEf@ep-cool-darkness-123456.c-2.us-west-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require",
      "connection_parameters": {
        "database": "dbname",
        "password": "AbC123dEf",
        "role": "alex",
        "host": "ep-cool-darkness-123456.c-2.us-west-2.aws.neon.tech",
        "pooler_host": "ep-cool-darkness-123456-pooler.c-2.us-west-2.aws.neon.tech"
      }
    }
  ]
}
```

</details>

</TabItem>

</Tabs>

## View branches

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To view the branches in a Neon project:

1. In the Neon Console, select a project.
1. Select **Branches** in the sidebar to view all current branches in the project.

   ![all branches](/docs/manage/branches_all_list.png)

   Branch details in this table view include:
   - **Branch**: The branch name, which is a generated name if no name was specified when created.
   - **Parent**: Indicates the parent from which this branch was created, helping you track your branch hierarchy.
   - **Compute hours**: Number of hours the branch's compute was active so far in the current billing period.
   - **Primary compute**: Shows the current compute size and status for the branch's compute.
   - **Data size**: Indicates the logical data size of the branch, helping you monitor your plan's storage limit. Data size does not include history.
   - **Created by**: The account or integration that created the branch.
   - **Last active**: Shows when the branch's compute was last active.

1. Select a branch from the table to view details about the branch.

   Branch details shown on the branch page may include:
   - **Archive status**: This only appears if the branch was archived. For more, see [Branch archiving](/docs/guides/branch-archiving).
   - **ID**: The branch ID. Branch IDs have a `br-` prefix.
   - **Created on**: The date and time the branch was created.
   - **Compute hours**: The compute hours used by the default branch in the current billing period.
   - **Data size**: The logical data size of the branch. Data size does not include history.
   - **Parent branch**: The branch from which this branch was created (only applicable to child branches).

   The branch details page also includes details about the **Computes**, **Roles**, **Databases**, and **Child branches** that belong to the branch. All of these objects are associated with a particular branch. For information about these objects, see:
   - [Manage computes](/docs/manage/computes#view-a-compute).
   - [Manage roles](/docs/manage/roles)
   - [Manage databases](/docs/manage/databases)
   - [View branches](#view-branches)

</TabItem>

<TabItem>

List the branches in a project with [`neon branches list`](/docs/cli/branches#list):

```bash
neon branches list --project-id dry-heart-13671059
```

```text filename="Output"
Name                  ID                        Current State  Expires At  Created At
[default] main        br-morning-meadow-123456  ready          never       2026-08-04T07:07:55Z
br-curly-wave-123456  br-curly-wave-123456      ready          never       2026-08-04T07:13:09Z
```

</TabItem>

<TabItem>

List the branches in a project with the [List branches](/docs/reference/api/branches/list-project-branches) endpoint:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches' \
  -H 'accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [List branches](/docs/reference/api/branches/list-project-branches) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "branches": [
    {
      "id": "br-curly-wave-123456",
      "project_id": "dry-heart-13671059",
      "parent_id": "br-morning-meadow-123456",
      "parent_lsn": "0/1FA22C0",
      "parent_timestamp": "2026-08-04T07:08:48Z",
      "name": "br-curly-wave-123456",
      "current_state": "ready",
      "state_changed_at": "2026-08-04T07:13:09Z",
      "creation_source": "console",
      "primary": false,
      "default": false,
      "protected": false,
      "cpu_used_sec": 0,
      "compute_time_seconds": 0,
      "active_time_seconds": 0,
      "written_data_bytes": 0,
      "data_transfer_bytes": 0,
      "created_at": "2026-08-04T07:13:09Z",
      "updated_at": "2026-08-04T07:18:15Z",
      "created_by": {
        "name": "your@email.com",
        "image": ""
      },
      "init_source": "parent-data"
    },
    {
      "id": "br-morning-meadow-123456",
      "project_id": "dry-heart-13671059",
      "name": "main",
      "current_state": "ready",
      "state_changed_at": "2026-08-04T07:07:58Z",
      "logical_size": 30777344,
      "creation_source": "console",
      "primary": true,
      "default": true,
      "protected": false,
      "cpu_used_sec": 0,
      "compute_time_seconds": 0,
      "active_time_seconds": 0,
      "written_data_bytes": 0,
      "data_transfer_bytes": 0,
      "created_at": "2026-08-04T07:07:55Z",
      "updated_at": "2026-08-04T07:13:11Z",
      "created_by": {
        "name": "your@email.com",
        "image": ""
      },
      "init_source": "parent-data"
    }
  ],
  "annotations": {},
  "pagination": {
    "sort_by": "updated_at",
    "sort_order": "DESC"
  }
}
```

</details>

</TabItem>

</Tabs>

## Branch archiving

On the Free plan, Neon automatically archives inactive branches to cost-efficient archive storage after a defined threshold. For more, see [Branch archiving](/docs/guides/branch-archiving).

<Admonition type="note">
For branches with predictable lifespans, you can set an expiration date when creating branches to automatically delete them at a specified time. This offers an alternative to archiving for temporary development and testing environments, ensuring cleanup happens exactly when needed.
</Admonition>

## Rename a branch

Neon permits renaming a branch, including your project's default branch.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To rename a branch:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar to view the branches for the project.
3. Select a branch from the table.
4. On the branch overview page, open the three-dot menu (⋮) and select **Rename**.
5. Specify a new name for the branch and click **Save**.

</TabItem>

<TabItem>

Rename a branch with [`neon branches rename`](/docs/cli/branches#rename), passing the current name or ID and the new name:

```bash
neon branches rename br-rough-sky-123456 teambranch
```

</TabItem>

<TabItem>

Rename a branch with the [Update branch](/docs/reference/api/branches/update-project-branch) endpoint:

```bash
curl -X 'PATCH' \
  'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-rough-sky-123456' \
  -H 'accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"branch": {"name": "teambranch"}}'
```

</TabItem>

</Tabs>

## Set a branch as default

Each Neon project is created with a default branch (named `main` if the project was created with the CLI or API, or `production` if created in the Console), but you can designate any branch as your project's default branch. When creating a new branch without specifying the parent, a new branch is created from your project's default branch. Default branch is automatically selected in the UI when creating the new branch, and it's used in the [create branch API call](/docs/reference/api/branches/create-project-branch). The [Neon-Managed Vercel integration](/docs/guides/neon-managed-vercel-integration) also creates preview deployment branches from your project's default branch.

For more information, see [Default branch](#default-branch).

If the branch you set as default runs production, keep it a [root branch](#root-branch). Backup schedules are only available on root branches, and manual snapshots on a child branch depend on your account supporting them.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To set a branch as the default branch:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar to view the branches for the project.
3. Select a branch from the table.
4. On the branch overview page, open the three-dot menu (⋮) and select **Set as default**.
5. In the **Set as default** confirmation dialog, click **Set as default** to confirm your selection.

</TabItem>

<TabItem>

Set the default branch with [`neon branches set-default`](/docs/cli/branches#set-default):

```bash
neon branches set-default br-curly-wave-123456
```

</TabItem>

<TabItem>

Set the default branch with the [Set default branch](/docs/reference/api/branches/set-default-project-branch) endpoint:

```bash
curl -X POST 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456/set_as_default' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

</TabItem>

</Tabs>

## Set a branch as protected

This feature is available on Neon's paid plans. The number of protected branches you can have per project depends on your plan. See [Protected branches](/docs/guides/protected-branches).

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To set a branch as protected:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar to view the branches for the project.
3. Select a branch from the table.
4. On the branch overview page, open the three-dot menu (⋮) and select **Set as protected**.
5. In the **Set as protected** confirmation dialog, click **Set as protected** to confirm your selection.

</TabItem>

<TabItem>

To protect a new branch, pass `--protected` when you create it:

```bash
neon branches create --name production --protected
```

No command changes protection on an existing branch, so use the [`neon api`](/docs/cli/api) passthrough, which sends the request with your CLI credentials:

```bash
neon api /projects/dry-heart-13671059/branches/br-curly-wave-123456 -X PATCH -F branch.protected=true
```

</TabItem>

<TabItem>

Mark a branch as protected with the [Update branch](/docs/reference/api/branches/update-project-branch) endpoint:

```bash
curl -X PATCH 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"branch": {"protected": true}}'
```

</TabItem>

</Tabs>

For details and configuration instructions, refer to our [Protected branches guide](/docs/guides/protected-branches).

## Set a branch expiration

To set or update a branch's expiration (auto-deletion TTL):

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar to view the branches for the project.
3. Select a branch from the table.
4. On the branch overview page, open the three-dot menu (⋮) and select **Set expiration**.
5. Set a new expiration date and time, or toggle off "Automatically delete branch after" to remove expiration.
6. Click **Save**.

</TabItem>

<TabItem>

Set an expiration with [`neon branches set-expiration`](/docs/cli/branches#set-expiration). Omit `--expires-at` to remove it:

```bash
neon branches set-expiration br-curly-wave-123456 --expires-at 2026-12-15T18:00:00Z
```

</TabItem>

<TabItem>

Set an expiration with the [Update branch](/docs/reference/api/branches/update-project-branch) endpoint:

```bash
curl -X PATCH 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"branch": {"expires_at": "2026-12-15T18:00:00Z"}}'
```

</TabItem>

</Tabs>

The expiration time must be in the future and within the maximum expiration interval for your plan. For details and configuration instructions, refer to our [Branch expiration guide](/docs/guides/branch-expiration).

## Connect to a branch

You connect to a branch through a compute associated with it, using a Postgres connection string that carries your role, the compute hostname (it starts with `ep-`), and the database name. Get the string from the Console, CLI, or API, then connect with any Postgres client. To run queries without a client, use the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor).

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

Click **Connect** in the Console nav, then select the branch, database, and role. Copy the connection string.

![Connection details modal](/docs/connect/connect_to_branch_modal.png)

</TabItem>

<TabItem>

Connect directly with [`neon psql`](/docs/cli/psql):

```bash
neon psql br-curly-wave-123456
```

Or print the connection string to use elsewhere with [`neon connection-string`](/docs/cli/connection-string) (add `--pooled` or `--prisma` as needed):

```bash
neon connection-string br-curly-wave-123456 --database-name neondb --role-name alex
```

</TabItem>

<TabItem>

Retrieve the connection string with the [Get connection URI](/docs/reference/api/projects/get-connection-uri) endpoint (`database_name` and `role_name` are required):

```bash shouldWrap
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/connection_uri?branch_id=br-curly-wave-123456&database_name=neondb&role_name=alex' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

</TabItem>

</Tabs>

Then connect with any client, for example `psql`:

```bash shouldWrap
psql postgresql://[user]:[password]@[neon_hostname]/[dbname]
```

For application connection examples, see [Frameworks](/docs/get-started/frameworks) and [Languages](/docs/get-started/languages).

## Reset a branch from parent

You can use Neon's **Reset from parent** feature to instantly update a branch with the latest schema and data from its parent. This feature can be an integral part of your CI/CD automation.

You can use the Neon Console, CLI, or API. For details, see [Reset from parent](/docs/guides/reset-from-parent).

## Restore a branch to its own or another branch's history

There are several restore operations available using Neon's instant restore feature:

- Restore a branch to its own history
- Restore a branch to the head of another branch
- Restore a branch to the history of another branch

You can use the Neon Console, CLI, or API. For more details, see [Instant restore](/docs/postgres/backup-restore/branch-restore).

## Delete a branch

Deleting a branch deletes its databases, roles, and compute. If your project has the 7-day hold (see **Rolling out** below), Neon keeps the deleted branch for 7 days, then removes it permanently. To skip the wait, see [Delete a branch immediately](#delete-a-branch-immediately). You cannot delete a branch that has child branches. The child branches must be deleted first. You also can't delete the default branch, a [protected branch](#protected-branch), or your project's last remaining [root branch](#root-branch).

If a delete is blocked, the CLI and API return one of these errors:

- `cannot delete branch that has children`: delete the child branches first.
- `cannot delete default branch`: set another branch as the default first.
- `cannot delete the root branch`: this root branch can't be deleted. See [Root branch](#root-branch) for which root branches can be.
- `cannot hard-delete: descendant branches are scheduled for deletion` (API only, with `hard_delete=true`): a branch below this one (a child branch, or a child of a child) was deleted without `hard_delete` and Neon is still keeping it. See [Delete a branch immediately](#delete-a-branch-immediately).

<Admonition type="note" title="Rolling out">
Neon is rolling out the 7-day hold on deleted branches, so your project might not have it yet. Until it does, deleting a branch removes it permanently right away.
</Admonition>

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

To delete a branch:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar.
3. Select a branch from the table.
4. On the branch overview page, open the three-dot menu (⋮) and select **Delete**.
5. On the confirmation dialog, click **Delete**.

</TabItem>

<TabItem>

Delete a branch with [`neon branches delete`](/docs/cli/branches#delete), passing the branch name or ID:

```bash
neon branches delete br-curly-wave-123456
```

</TabItem>

<TabItem>

Delete a branch with the [Delete branch](/docs/reference/api/branches/delete-project-branch) endpoint:

```bash
curl -X 'DELETE' \
  'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456' \
  -H 'accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [Delete branches](/docs/reference/api/branches/delete-project-branch) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "branch": {
    "id": "br-curly-wave-123456",
    "project_id": "dry-heart-13671059",
    "parent_id": "br-morning-meadow-123456",
    "parent_lsn": "0/1FA22C0",
    "parent_timestamp": "2026-08-04T07:08:48Z",
    "name": "br-curly-wave-123456",
    "current_state": "ready",
    "pending_state": "storage_deleted",
    "state_changed_at": "2026-08-04T07:13:09Z",
    "logical_size": 30851072,
    "creation_source": "console",
    "primary": false,
    "default": false,
    "protected": false,
    "cpu_used_sec": 0,
    "compute_time_seconds": 0,
    "active_time_seconds": 0,
    "written_data_bytes": 0,
    "data_transfer_bytes": 0,
    "created_at": "2026-08-04T07:13:09Z",
    "updated_at": "2026-08-04T07:21:55Z",
    "created_by": {
      "name": "your@email.com",
      "image": ""
    },
    "init_source": "parent-data"
  },
  "operations": [
    {
      "id": "eb85073d-53fc-4d37-a32a-ca9e9ea1eeb1",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-curly-wave-123456",
      "endpoint_id": "ep-soft-art-123456",
      "action": "suspend_compute",
      "status": "running",
      "failures_count": 0,
      "created_at": "2026-08-04T07:21:55Z",
      "updated_at": "2026-08-04T07:21:55Z",
      "total_duration_ms": 0
    },
    {
      "id": "586af342-1ffe-4e0a-9e11-326db1164ad7",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-curly-wave-123456",
      "action": "delete_timeline",
      "status": "scheduling",
      "failures_count": 0,
      "created_at": "2026-08-04T07:21:55Z",
      "updated_at": "2026-08-04T07:21:55Z",
      "total_duration_ms": 0
    }
  ]
}
```

</details>

</TabItem>

</Tabs>

<Admonition type="tip">
For temporary branches, consider setting an expiration date when creating them to automate cleanup and reduce manual deletion overhead.
</Admonition>

### Delete a branch immediately

To remove a branch permanently without the 7-day wait, add `hard_delete=true` to the [Delete branch](/docs/reference/api/branches/delete-project-branch) request:

```bash
curl -X 'DELETE' \
  'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456?hard_delete=true' \
  -H 'accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

The request fails with `cannot hard-delete: descendant branches are scheduled for deletion` if a branch below this one was deleted without `hard_delete` and Neon is still keeping it. List branches with `include_deleted=true` to see every deleted branch that Neon is still keeping, then look for the ones below the branch you're deleting:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches?include_deleted=true' \
  -H 'accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

You can still delete the branch without `hard_delete`. Neon then keeps it for 7 days, like the branches below it.

## Recover a deleted branch

<EarlyAccessProps feature_name="Branch recovery" />

If your project has the 7-day hold, Neon keeps a deleted or expired branch for 7 days before removing it permanently, unless you [delete it immediately](#delete-a-branch-immediately). During those 7 days, you can recover the branch with the Neon API. Recovery brings back the branch and its data, along with the computes that were deleted with it.

Branch recovery isn't on for every project yet. Until it's on for yours, a recover request fails with `branch recovery is not available for this project`.

To recover a branch:

1. List your project's branches with `include_deleted=true` to find the deleted branch's ID:

   ```bash
   curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches?include_deleted=true' \
     -H 'accept: application/json' \
     -H "Authorization: Bearer $NEON_API_KEY"
   ```

   Each deleted branch in the response has a `recovery` object:
   - `deleted_at`: when the branch was deleted.
   - `recoverable_until`: when Neon removes the branch permanently. Recover it before this time.
   - `deletion_method`: `user` if someone deleted the branch, or `ttl` if it expired.

2. Recover the branch with the [Recover branch](/docs/reference/api/branches/recover-project-branch) endpoint:

   ```bash
   curl -X 'POST' \
     'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-curly-wave-123456/recover' \
     -H 'accept: application/json' \
     -H "Authorization: Bearer $NEON_API_KEY"
   ```

   The response contains the recovered branch and its computes.

After recovery:

- The branch's computes are idle. Your existing connection strings still work.
- Computes removed before the branch was deleted don't come back.
- If the branch had an expiration date, recovery removes it. [Set a new one](#set-a-branch-expiration) if you still want the branch to expire.
- If another branch now uses the branch's name, Neon renames the recovered branch to `<name>-recovered-<timestamp>`, where `<timestamp>` is the recovery time in Unix seconds.

If a recovery is blocked, the API returns one of these errors:

- `branch not found`: check the project ID and branch ID.
- `branch is not deleted`: the branch is still active, so there's nothing to recover.
- `purge time has passed, can not restore`: the branch's 7 days are over, and Neon is removing it. It can't be recovered.
- `branch storage has been permanently deleted`: the branch's data is already gone, for example because the branch was [deleted immediately](#delete-a-branch-immediately) with `hard_delete=true`. It can't be recovered.
- `cannot recover branch: parent branch is scheduled for deletion, recover the parent branch first`: the parent branch was deleted too. Recover the parent first, then this branch.
- `cannot recover branch: parent branch has an expiration date, remove it first`: remove the expiration date from the parent branch, then try again.
- `project is deleted; recover the project first`: [recover the project](/docs/manage/projects#recover-a-deleted-project), then the branch.
- `there were canceled operations for the branch, contact support to recover the branch`: contact [Neon Support](/docs/introduction/support) to recover it.
- `branch storage state transition in progress; retry recovery when it finishes`: the branch uses [Neon Realtime](/docs/realtime/overview) and a storage change is still running. Wait a moment, then try again.
- `cannot recover Neon Realtime branch: free an unarchived branch slot and retry`: the branch uses Neon Realtime, and recovering it needs a free slot for an unarchived branch in your project. Free a slot, then try again.

## Check the data size

You can check the logical data size for the databases on a branch by viewing the **Storage** column on the **Branches** page in the Neon Console. Alternatively, you can run the following query on your branch from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or any SQL client connected to your database:

```sql
SELECT pg_size_pretty(sum(pg_database_size(datname)))
FROM pg_database;
```

The query value may differ slightly from the **Data size** reported in the Neon Console.

Data size is your logical data size.

To find what's taking up space and free it, see [Reduce your storage](/docs/introduction/reduce-storage).

<Admonition type="note" title="Storage is unlimited on paid plans">
**Storage is unlimited on paid plans (Launch and Scale): there's no hard per-branch size limit, and your branch storage grows with your usage.** The Free plan includes 1 GB of Postgres storage per project, and each branch can hold up to 1 GB. See [Reduce your storage](/docs/introduction/reduce-storage) if a branch reaches the limit.
</Admonition>

## Branch types

Neon has different branch types with different characteristics.

### Root branch

A root branch is a branch without a parent branch. Each Neon project starts with a root branch (named `production` in the Console, `main` via API/CLI), which is set as the [default branch](#default-branch) for the project.

Neon also supports two other types of root branches:

- [Backup branches](#backup-branch), created by instant restore operations. See [Deleting backup branches](/docs/postgres/backup-restore/branch-restore#deleting-backup-branches) for when you can delete them.
- [Schema-only branches](#schema-only-branch).

You can delete a root branch as long as your project has at least one other root branch. You can't delete your project's last remaining root branch. The standard rules also apply: you can't delete the default branch, a protected branch, or a branch that has child branches.

[Backup schedules](/docs/guides/backup-restore) are only available on root branches, and manual snapshots on child branches depend on your account supporting them. [Instant restore](/docs/postgres/backup-restore/branch-restore) works on root branches and child branches.

The number of root branches allowed in a project depends on your Neon plan.

| Plan   | Root branch allowance per project |
| :----- | :-------------------------------- |
| Free   | 3                                 |
| Launch | 5                                 |
| Scale  | 25                                |

#### If your production branch is a child branch

Some projects use a child branch as their production branch, for example a `main` branch created from `production` and then set as the default. Backup schedules aren't available on a child branch, and manual snapshots depend on your account supporting snapshots on child branches. Instant restore still works on it. Your existing snapshots and schedules on the root branch keep working after you change the default branch.

You can't convert a child branch to a root branch in place. To get snapshots and backup schedules on your production data yourself, copy the branch into a new project with the [Import Data Assistant](/docs/import/import-data-assistant). The assistant imports your database into a new root branch named `import` in the new project, which you then set as the default branch. The new project has new connection strings, so point your applications at it. The assistant supports databases under 10 GB. For a larger database, or to keep the branch in its current project, contact [Neon Support](/docs/introduction/support) to ask about converting it to a root branch.

<Admonition type="warning">
Don't use instant restore to copy your child branch's data onto the root branch. Restoring a root branch from another branch makes it a child of that branch. Its scheduled backups may stop running, and you may not be able to set or edit its backup schedule. See [How a restore affects root branches](/docs/postgres/backup-restore/branch-restore#how-a-restore-affects-root-branches).
</Admonition>

### Default branch

Each Neon project has a default branch. In the Neon Console, your default branch is identified by a `DEFAULT` tag. You can designate any branch as the default branch for your project.

When creating a new branch without specifying the parent, a new branch is created from your project's default branch. The [Neon-Managed Vercel integration](/docs/guides/neon-managed-vercel-integration) also creates preview deployment branches from your project's default branch.

### Non-default branch

Any branch not designated as the default branch is considered a non-default branch. You can rename or delete non-default branches.

### Protected branch

Neon's protected branches feature implements a series of protections:

- Protected branches cannot be deleted.
- Protected branches cannot be [reset](/docs/manage/branches#reset-a-branch-from-parent).
- Projects with protected branches cannot be deleted.
- Computes associated with a protected branch cannot be deleted.
- New passwords are automatically generated for Postgres roles on branches created from protected branches. [Learn more](/docs/guides/protected-branches#new-passwords-generated-for-postgres-roles-on-child-branches).
- With additional configuration steps, you can apply IP Allow restrictions to protected branches only. See [How to apply IP restrictions to protected branches](/docs/guides/protected-branches#how-to-apply-ip-restrictions-to-protected-branches).
- Protected branches are not [archived](/docs/guides/branch-archiving) due to inactivity.

Typically, a protected status is given to a branch or branches that hold production data or sensitive data. The protected branch feature is only supported on Neon's paid plans. See [Set a branch as protected](#set-a-branch-as-protected).

### Schema-only branch

A branch that replicates only the database schema from a source branch, without copying any of the actual data. This feature is particularly valuable when working with sensitive information. Rather than creating branches that include confidential data, you can duplicate just the database structure and then populate it with your own data.

Schema-only branches are [root branches](#root-branch), meaning they have no parent. As a root branch, each schema-only branch starts an independent line of data in a Neon project.

See [Schema-only branches](/docs/guides/branching-schema-only).

### Backup branch

A branch created by an [instant restore](/docs/postgres/backup-restore/branch-restore) operation. When you restore a branch from a particular point in time, the current branch is saved as a backup branch. Performing a restore operation on a root branch, creates a backup branch without a parent branch (a root branch). See [Instant restore](/docs/postgres/backup-restore/branch-restore).

### Branch with expiration

A branch with an expiration timestamp is automatically deleted when the expiration time is reached. Use it for temporary development and testing environments. You can remove a branch's expiration timestamp at any time. You can't add one to a protected branch, the default branch, or a branch that has children. See [Restrictions](/docs/guides/branch-expiration#restrictions).

## Branching with the Neon CLI

The Neon CLI supports creating and managing branches. See [Neon CLI commands — branches](/docs/cli/branches).

## Branching with the Neon API

Branch actions performed in the Neon Console can also be performed using the [Neon API](/docs/reference/api). Each operation above includes an example in its **API** tab; see the [Neon API Reference](/docs/reference/api) for complete request and response schemas. A request requires an API key: see [Create an API key](/docs/manage/api-keys#create-a-personal-api-key), where `$NEON_API_KEY` stands in for your key.

### Create a branch with the API

See [Create a branch](#create-a-branch) for the Console, CLI, and API options.

### List branches with the API

See [View branches](#view-branches) for the Console, CLI, and API options.

### Delete a branch with the API

See [Delete a branch](#delete-a-branch) for the Console, CLI, and API options.

<NeedHelp/>
