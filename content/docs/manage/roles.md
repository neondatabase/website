---
title: Manage roles
summary: >-
  Postgres roles in Neon are branch-scoped, with a limit of 500 roles per
  branch. Roles created via the Console or API, or with the CLI by default,
  automatically receive neon_superuser membership (CREATEDB, CREATEROLE,
  BYPASSRLS, REPLICATION).
  Roles created with SQL receive only basic public schema privileges and must
  be granted permissions explicitly. Use this page to create, delete, list,
  and reset passwords for roles using the Console, CLI, API, or SQL.
enableTableOfContents: true
isDraft: false
redirectFrom:
  - /docs/manage/users
  - /docs/introduction/roles
  - /docs/postgresql/postgres-roles
updatedOn: '2026-12-30T23:48:07.326Z'
---

In Neon, roles are Postgres roles. Each Neon project is created with a Postgres role that is named for your database. For example, if your database is named `neondb`, the project is created with a role named `neondb_owner`. This role owns the database that is created in your Neon project's default branch.

Your Postgres role and roles created in the Neon Console or API are granted membership in the [neon_superuser](#the-neonsuperuser-role) role, and so are roles created with `neon roles create` unless you pass `--access`. Roles created with SQL from clients like [psql](/docs/connect/query-with-psql-editor), [pgAdmin](https://www.pgadmin.org/), or the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) are only granted the basic [public schema privileges](/docs/manage/database-access#public-schema-privileges) granted to newly created roles in a standalone Postgres installation. These users must be selectively granted permissions for each database object. For more information, see [Manage database access](/docs/manage/database-access).

<Admonition type="note">
Neon is a managed Postgres service, so you cannot access the host operating system, and you can't connect using the Postgres `superuser` account like you can in a standalone Postgres installation.
</Admonition>

<Callout title="Which method should I use?">
Roles you create in the Neon Console or API are administrator roles with [neon_superuser](#the-neonsuperuser-role) privileges, and so are roles from `neon roles create` by default. For a read-only or read-write role on one database, pass `--access read_only` or `--access read_write` to [`neon roles create`](/docs/cli/roles#create). For any other set of privileges, [use SQL](#manage-roles-with-sql) and grant only the privileges the role needs.
</Callout>

You can create roles in a project's default branch or child branches. Neon enforces a limit of 500 roles per branch. Internal roles that Neon manages, such as `neon_service`, don't count toward this limit.

In Neon, roles belong to a branch, which could be your production branch or a child branch. When you create a child branch, roles in the parent branch are duplicated in the child branch. For example, if role `alex` exists in the parent branch, role `alex` is copied to the child branch when the child branch is created. The only time this does not occur is when you create a branch that only includes data up to a particular point in time. If the role was created in the parent branch after that point in time, it is not duplicated in the child branch.

Neon supports creating and managing roles from the following interfaces:

- [Manage roles](#manage-roles) using the Neon Console, CLI, or API
- [Manage roles with SQL](#manage-roles-with-sql)

## The neon_superuser role

Roles created in the Neon Console or API, roles created with `neon roles create` unless you pass `--access`, and the role created with a Neon project are granted membership in the `neon_superuser` role. Users can't log in as `neon_superuser`, but they inherit the privileges assigned to this role. The privileges and predefined role memberships granted to `neon_superuser` include:

- `CREATEDB`: Provides the ability to create databases.
- `CREATEROLE`: Provides the ability to create new roles, and to alter and drop roles. On Postgres 16 and later, altering or dropping a role also needs the `ADMIN` option on it, which your role gets on the roles it creates with SQL. See [Change LOGIN on Postgres 16 and later](#change-login-on-postgres-16-and-later).
- `BYPASSRLS`: Provides the ability to bypass row-level security (RLS) policies. This attribute is only included in `neon_superuser` roles in projects created after the [August 15, 2023 release](/docs/changelog/2023-08-15). On Postgres 16 and later, these roles can also give `BYPASSRLS` to roles they create with SQL. See [Create a migration role that bypasses RLS](#create-a-migration-role-that-bypasses-rls).
- `NOLOGIN`: The role cannot be used to log in to the Postgres server. Neon is a managed Postgres service, so you cannot access the host operating system directly.
- `pg_read_all_data`: A predefined Postgres role provides the ability to read all data (tables, views, sequences), as if having `SELECT` rights on those objects, and `USAGE` rights on all schemas.
- `pg_write_all_data`: A predefined Postgres role that provides the ability to write all data (tables, views, sequences), as if having `INSERT`, `UPDATE`, and `DELETE` rights on those objects, and `USAGE` rights on all schemas.
- `REPLICATION`: Provides the ability to connect to a Postgres server in replication mode and create or drop replication slots.
- `pg_create_subscription`: A predefined Postgres role that lets users with `CREATE` permission on the database issue `CREATE SUBSCRIPTION`. The `pg_create_subscription` role is only available as of Postgres 16. The `neon_superuser` role in Postgres 14 and 15 can issue `CREATE SUBSCRIPTION` with only `CREATE` permission on the database.
- `pg_monitor`: A predefined Postgres role that provides read/execute privileges on various Postgres monitoring views and functions. The `neon_superuser` role also has `WITH ADMIN` on the `pg_monitor` role, which enables granting the `pg_monitor` to other Postgres roles.
- `EXECUTE` privilege on the `pg_stat_statements_reset()` function that is part of the `pg_stat_statements` extension. This privilege was introduced with the January 12, 2024 release. If you installed the `pg_stat_statements` extension before this release, drop and recreate the `pg_stat_statements` extension to enable this privilege. See [Install an extension](/docs/extensions/pg-extensions#install-an-extension).
- `pg_signal_backend`: The `neon_superuser` role is granted the `pg_signal_backend` privilege, which allows it to cancel (terminate) backend sessions belonging to roles that are not members of `neon_superuser`. The `WITH ADMIN OPTION` allows `neon_superuser` to grant the `pg_signal_backend` role to other users/roles.
- `pg_maintain`: A predefined Postgres role that provides the ability to run maintenance commands (`VACUUM`, `ANALYZE`, `CLUSTER`, `REFRESH MATERIALIZED VIEW`, `REINDEX`, and `LOCK TABLE`) on all relations, as if having `MAINTAIN` rights on those objects. Available as of Postgres 17.
- `pg_signal_autovacuum_worker`: A predefined Postgres role that allows signaling autovacuum workers to cancel the current table's vacuum or terminate the worker's session. Available as of Postgres 18.
- `GRANT ALL ON TABLES` and `WITH GRANT OPTION` on the `public` schema.
- `GRANT ALL ON SEQUENCES` and `WITH GRANT OPTION` on the `public` schema.
- `CREATE EVENT TRIGGER`, `ALTER EVENT TRIGGER`, `DROP EVENT TRIGGER`. The `ALTER EVENT TRIGGER` command does not allow changing the function associated with the event trigger.

You can think of roles with `neon_superuser` privileges as administrator roles. If you require roles with limited privileges, such as a read-only role, you can create those roles from an SQL client, or create a read-only or read-write role with [`neon roles create --access`](/docs/cli/roles#create). For more information, see [Manage database access](/docs/manage/database-access).

<Admonition type="note">
Creating a database with the `neon_superuser` role, altering a database to have owner `neon_superuser`, and altering the `neon_superuser` role itself are _not_ permitted. This `NOLOGIN` role is not intended to be used directly or modified.

Roles with `neon_superuser` privileges also can't grant or revoke `EXECUTE` on built-in `pg_catalog` functions. See [Built-in function privileges](/docs/manage/database-access#built-in-function-privileges).
</Admonition>

You may also see internal roles Neon uses to operate your project, such as `neon_service`. They act on your behalf (which is why they can appear with `neon_superuser` membership); their credentials are managed by Neon, and they are not intended for you to use or modify. New projects have a `neon_service` role that can log in (`rolcanlogin` is `true` in `pg_roles`), but the role lists from the Neon CLI and API don't include it.

In `pg_auth_members`, the roles listed above that get `neon_superuser` membership show `cloud_admin` as the grantor. This includes your project's role. Neon grants that membership for you, so a `cloud_admin` grantor doesn't make the role an internal Neon role. You can't revoke the membership with SQL, because your roles don't have the `ADMIN` option on `neon_superuser`. `REVOKE neon_superuser FROM <role>` fails with `permission denied to revoke role "neon_superuser"`. To delete one of these roles, [delete it](#delete-a-role) in the Console, CLI, or API.

## Manage roles

You can create, list, delete, and reset passwords for roles using the Neon Console, CLI, or API. Roles created in the Console or API are granted membership in the [neon_superuser](#the-neonsuperuser-role) role, and so are roles from `neon roles create` unless you pass `--access`. To create roles with limited privileges, pass `--access read_only` or `--access read_write` to the CLI, or use [SQL](#manage-roles-with-sql).

Creating a role, deleting a role, and resetting a password need a read-write compute on the branch. A branch created with `neon branches create --no-compute` has no compute. On that branch, these requests fail with an error such as `create read-write endpoint to manage roles on this branch`, and Neon doesn't add a compute for you. [Create a compute](/docs/manage/computes#create-a-compute) on the branch, then retry. Listing roles and the [Reveal role password](/docs/reference/api/branches/get-project-branch-role-password) API endpoint work without a compute.

### Create a role

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

1. Navigate to the [Neon Console](https://console.neon.tech).
2. Select a project.
3. Select your branch from the project/branch menu at the top of the sidebar.
4. Under **Postgres database**, select **Roles**.
5. Click **Add role**.
6. In the role creation modal, specify a role name. The branch is pre-selected.
7. Click **Create**. The role is created and you are provided with the password for the role.

</TabItem>

<TabItem>

Create a role with [`neon roles create`](/docs/cli/roles#create). Pass `--no-login` to create a passwordless role:

```bash
neon roles create --name alex --no-login --project-id <project-id>
```

By default, the role joins `neon_superuser`. Pass `--access read_only` or `--access read_write` to create a role scoped to one database's tables instead (see [Create a least-privilege role](#create-a-least-privilege-role)):

```bash
neon roles create --name reporting --access read_only --project-id <project-id>
```

</TabItem>

<TabItem>

Create a role with the [Create role](/docs/reference/api/branches/create-project-branch-role) endpoint. The role `name` is required and limited to 63 bytes:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-morning-meadow-afu2s1jl/roles' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
  "role": {
    "name": "alex"
  }
}' | jq
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [Create role](/docs/reference/api/branches/create-project-branch-role) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "role": {
    "branch_id": "br-morning-meadow-123456",
    "name": "alex",
    "password": "npg_A9xYoejTz6iQ",
    "protected": false,
    "created_at": "2026-08-04T07:47:05Z",
    "updated_at": "2026-08-04T07:47:05Z"
  },
  "operations": [
    {
      "id": "9c61fc28-c89e-4b25-ad5c-8777742e66a3",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-morning-meadow-123456",
      "endpoint_id": "ep-holy-heart-123456",
      "action": "apply_config",
      "status": "running",
      "failures_count": 0,
      "created_at": "2026-08-04T07:47:05Z",
      "updated_at": "2026-08-04T07:47:05Z",
      "total_duration_ms": 0
    }
  ]
}
```

</details>

</TabItem>

</Tabs>

<Admonition type="note">
Role names can't exceed 63 bytes, and some names aren't permitted. See [Reserved role names](#reserved-role-names).
</Admonition>

### List roles

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

In the Neon Console, select your branch from the project/branch menu at the top of the sidebar, then under **Postgres database** select **Roles** to see the roles on the branch.

</TabItem>

<TabItem>

List the roles on a branch with [`neon roles list`](/docs/cli/roles#list):

```bash
neon roles list
```

```text filename="Output"
Roles on main
Name          Created At
neondb_owner  2026-06-19T18:27:19Z
alex          2026-07-13T06:42:55Z
```

</TabItem>

<TabItem>

List roles with the [List roles](/docs/reference/api/branches/list-project-branch-roles) endpoint:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-morning-meadow-afu2s1jl/roles' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" | jq
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [List roles](/docs/reference/api/branches/list-project-branch-roles) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "roles": [
    {
      "branch_id": "br-morning-meadow-123456",
      "name": "neondb_owner",
      "protected": false,
      "created_at": "2026-07-09T17:01:34Z",
      "updated_at": "2026-07-09T17:01:34Z"
    },
    {
      "branch_id": "br-morning-meadow-123456",
      "name": "alex",
      "protected": false,
      "created_at": "2026-07-13T06:42:55Z",
      "updated_at": "2026-07-13T14:48:29Z"
    }
  ]
}
```

</details>

</TabItem>

</Tabs>

### Delete a role

Deleting a role is a permanent action that cannot be undone, and you cannot delete a role that owns a database. The database must be deleted before deleting the role that owns the database.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

1. Navigate to the [Neon Console](https://console.neon.tech).
2. Select a project.
3. Select your branch from the project/branch menu at the top of the sidebar.
4. Under **Postgres database**, select **Roles**.
5. Select **Delete role** from the role menu.
6. On the confirmation modal, click **Delete**.

</TabItem>

<TabItem>

Delete a role with [`neon roles delete`](/docs/cli/roles#delete), passing the role name:

```bash
neon roles delete alex
```

</TabItem>

<TabItem>

Delete a role with the [Delete role](/docs/reference/api/branches/delete-project-branch-role) endpoint:

```bash
curl -X 'DELETE' \
  'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-morning-meadow-afu2s1jl/roles/alex' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" | jq
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [Delete role](/docs/reference/api/branches/delete-project-branch-role) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "role": {
    "branch_id": "br-morning-meadow-123456",
    "name": "alex",
    "protected": false,
    "created_at": "2026-08-04T07:47:05Z",
    "updated_at": "2026-08-04T07:51:10Z"
  },
  "operations": [
    {
      "id": "722b9f9b-c50e-424c-845e-78b38151b82f",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-morning-meadow-123456",
      "endpoint_id": "ep-holy-heart-123456",
      "action": "apply_config",
      "status": "running",
      "failures_count": 0,
      "created_at": "2026-08-04T07:53:22Z",
      "updated_at": "2026-08-04T07:53:22Z",
      "total_duration_ms": 0
    }
  ]
}
```

</details>

</TabItem>

</Tabs>

When you delete a role from the Console, CLI, or API, Neon first gives the objects it owns in each database to that database's owner. Then it removes the privileges granted to the role and drops it.

To delete a role you created with SQL, see [Delete a role with SQL](#delete-a-role-with-sql).

### Get a role's password

To see the password for an existing role, use the Console, CLI, or API.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

Click **Connect** on your project dashboard, select the branch, database, and role, and copy the connection string. The password is included in the connection string.

</TabItem>

<TabItem>

Get a connection string that includes the role's password with [`neon connection-string`](/docs/cli/connection-string):

```bash
neon connection-string --role-name alex
```

</TabItem>

<TabItem>

Get a role's password with the [Reveal role password](/docs/reference/api/branches/get-project-branch-role-password) endpoint:

```bash
curl 'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-morning-meadow-afu2s1jl/roles/alex/reveal_password' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" | jq
```

</TabItem>

</Tabs>

### Reset a password

You can reset a role's password from the Neon Console, CLI, or API. Resetting sets a generated password; to set your own value, use [SQL](#manage-roles-with-sql).

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

1. Navigate to the [Neon Console](https://console.neon.tech).
2. Select a project.
3. Select your branch from the project/branch menu at the top of the sidebar.
4. Under **Postgres database**, select **Roles**.
5. Select **Reset password** from the role menu.
6. On the **Reset password** modal, click **Reset**. A reset password modal is displayed with your new password.

</TabItem>

<TabItem>

Reset a role's password with [`neon roles reset-password`](/docs/cli/roles#reset-password). It prints the new password and waits until the compute applies it:

```bash
neon roles reset-password alex
```

</TabItem>

<TabItem>

Reset a role's password with the [Reset role password](/docs/reference/api/branches/reset-project-branch-role-password) endpoint:

```bash
curl -X 'POST' \
  'https://console.neon.tech/api/v2/projects/dry-heart-13671059/branches/br-morning-meadow-afu2s1jl/roles/alex/reset_password' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" | jq
```

<details>
<summary>Response body</summary>

For attribute definitions, find the [Reset role password](/docs/reference/api/branches/reset-project-branch-role-password) endpoint in the [Neon API Reference](/docs/reference/api). Definitions are provided in the **Responses** section.

```json
{
  "role": {
    "branch_id": "br-morning-meadow-123456",
    "name": "alex",
    "password": "npg_iDKnwMW7bUg5",
    "protected": false,
    "created_at": "2026-08-04T07:47:05Z",
    "updated_at": "2026-08-04T07:51:10Z"
  },
  "operations": [
    {
      "id": "23b3db33-d36a-45bf-9fda-0e73b5b272e5",
      "project_id": "dry-heart-13671059",
      "branch_id": "br-morning-meadow-123456",
      "endpoint_id": "ep-holy-heart-123456",
      "action": "apply_config",
      "status": "running",
      "failures_count": 0,
      "created_at": "2026-08-04T07:51:10Z",
      "updated_at": "2026-08-04T07:51:10Z",
      "total_duration_ms": 0
    }
  ]
}
```

</details>

If the request times out before it returns, you don't get the new password or the operation IDs. To check whether the reset went through, [list the branch's roles](#list-roles) and look at the role's `updated_at`. A reset sets it to the time of the reset, and the other roles keep theirs. With the CLI, run `neon roles list --branch <branch> --output json`.

You can also [view your project's operations](/docs/manage/operations#view-operations) and look for an `apply_config` operation created at the time of your request. Operations don't name the role, and other changes, such as creating a role, also start `apply_config` operations, so match on the time. In the Console, it's on the **System operations** tab of the **Monitoring** page, as **Apply config**. If the reset went through, get the new password with [Get a role's password](#get-a-roles-password).

</TabItem>

</Tabs>

<Admonition type="note">
Resetting a password in the Neon Console resets the password to a generated value. To set your own password value, reset the password from a client such as [psql](/docs/connect/query-with-psql-editor) with the following syntax:

```sql
ALTER ROLE role_name WITH PASSWORD 'new_password';
```

For password requirements, see [Manage roles with SQL](/docs/manage/roles#manage-roles-with-sql). A password set in SQL is saved in your statement history. To avoid that, see [Create a restricted role without exposing its password](#create-a-restricted-role-without-exposing-its-password).
</Admonition>

A password reset takes effect as soon as the compute applies it. After that, the old password stops working on the next connection, so copy the new connection string from the **Connect** modal and update it wherever it is stored (deployment environment variables, secret managers, and `.env` files). Resets are branch-scoped, so reset the role on each branch where it is used.

A reset from the Console, CLI, or API changes only the password. The role keeps its other attributes (`NOLOGIN`, `VALID UNTIL`, `CONNECTION LIMIT`), memberships, and grants.

Existing open sessions, including already-authenticated pooled connections through PgBouncer, remain connected until they close or the compute restarts or suspends. To disconnect existing direct and pooled connections immediately and require every client to re-authenticate with the new password, [restart the compute](/docs/manage/computes#restart-a-compute).

Resetting a password is also how you rotate the credential behind a connection string. To rotate after a leak or as routine security practice, see [Rotate credentials](/docs/security/security-overview#rotate-credentials).

Console and API password resets apply to the compute asynchronously through an `apply_config` operation. Wait for the operation to finish before testing a login, or use [`neon roles reset-password`](/docs/cli/roles#reset-password), which waits by default. Connecting before the update finishes can fail with `SQLSTATE 28P01` (`password authentication failed`).

### Set a first password on a role created with SQL

A role created with SQL without a password, such as `CREATE ROLE app_user LOGIN` or a `NOLOGIN` role, has no password, and the Console, CLI, and API can't reset it:

```txt
ERROR: cannot update password for role without password
```

Set a first password with SQL, then reset it from the Console, CLI, or API:

```sql
ALTER ROLE app_user WITH PASSWORD '<temporary_password>';
```

If the role's `VALID UNTIL` timestamp is in the past, an `ALTER ROLE ... PASSWORD` statement that leaves it in the past fails on the compute with SQLSTATE `XX000` (`Failed to get encrypted password: User "<role>" has an expired password.`). It fails because Neon reads the role's current password before it forwards the change. The statement rolls back, and the password Neon stores doesn't change. For a role that has a password, resetting it from the Console, CLI, or API alone doesn't help either: the reset succeeds, but the role stays expired, so sign-in still fails.

If the expired role already has a password, move `VALID UNTIL` forward first, without a password in the statement, then reset the password from the Console, CLI, or API:

```sql
ALTER ROLE app_user VALID UNTIL 'infinity';
```

```bash
neon roles reset-password app_user
```

If the expired role has no password, moving `VALID UNTIL` forward isn't enough: the reset still fails with `cannot update password for role without password`. Set a temporary password and move `VALID UNTIL` forward in the same statement, then reset the password from the Console, CLI, or API:

```sql
ALTER ROLE app_user PASSWORD '<temporary_password>' VALID UNTIL 'infinity';
```

```bash
neon roles reset-password app_user
```

This also removes an expiry you set on purpose. If you intentionally keep the role's password expired between maintenance windows, set `VALID UNTIL` back to a past timestamp afterward (`ALTER ROLE app_user VALID UNTIL '<past_timestamp>';`). The role keeps its `LOGIN`/`NOLOGIN` attribute, memberships, and grants. Anyone with access to the project can view a role's password in Neon; resetting a password does not clear `NOLOGIN`, so run `ALTER ROLE app_user LOGIN` when you are ready to allow logins.

A password set in SQL is saved in `pg_stat_statements` and in the SQL Editor's query history. To keep a role's real password out of both, see [Create a restricted role without exposing its password](#create-a-restricted-role-without-exposing-its-password).

#### Change LOGIN on Postgres 16 and later

On Postgres 16 and later, `CREATEROLE` isn't enough to change another role's `LOGIN`, `VALID UNTIL`, or password. Your role also needs the `ADMIN` option on that role. Your role gets it on the roles it creates with SQL, so run `ALTER ROLE app_user LOGIN` as the role that created `app_user`. Another `neon_superuser` role gets this error instead:

```text
ERROR:  permission denied to alter role
DETAIL:  Only roles with the CREATEROLE attribute and the ADMIN option on role "app_user" may alter this role.
```

Your roles don't have the `ADMIN` option on the default owner role (such as `neondb_owner`) or on roles created in the Console, CLI, or API. You can't change `LOGIN` or `VALID UNTIL` on these roles with SQL, even from another `neon_superuser` role. On Postgres 14 and 15, any role with `CREATEROLE` can change `LOGIN` on an ordinary role created with SQL, such as `app_user`, whichever role created it.

## Create a least-privilege role

To create a restricted application role in one command without placing its final password in SQL history, use [`neon roles create`](/docs/cli/roles#create) with `--access read_write` or `--access read_only`:

```bash
neon roles create --name <role_name> --access read_write --database <db> --schema public
```

Replace `--access read_write` with `--access read_only` for read-only table access. When you run this command, the Neon CLI:

1. Creates a non-`neon_superuser` role with `NOLOGIN` and a random throwaway password, and grants the requested privileges on the specified database and schema.
2. Resets the role's password through the Neon API to a generated SCRAM verifier.
3. Waits for the compute to apply the configuration (`apply_config`), then enables `LOGIN` and prints the new password.

`--access read_only` and `--access read_write` apply to the tables the database owner owns in the schema, including ones it creates later. For narrower access, such as a login that can read one table, create the role with [SQL](#manage-roles-with-sql) and grant that table directly:

```sql
CREATE ROLE reporting_user NOLOGIN PASSWORD '<temporary_password>';
GRANT CONNECT ON DATABASE <database> TO reporting_user;
GRANT USAGE ON SCHEMA <schema> TO reporting_user;
GRANT SELECT ON <schema>.<table> TO reporting_user;
```

Run it in psql as step 1 of [Create a restricted role without exposing its password](#create-a-restricted-role-without-exposing-its-password), then follow that section's steps 2 and 3 to set a password and turn on `LOGIN`.

## Manage roles with SQL

Roles created with SQL have the same basic `public` schema privileges as newly created roles in a standalone Postgres installation. Unlike roles created in the Neon Console or API, or with `neon roles create` by default, these roles are not granted membership in the [neon_superuser](#the-neonsuperuser-role) role. You must grant these roles the privileges you want them to have.

To create a role with SQL, issue a `CREATE ROLE` statement from a client such as [psql](/docs/connect/query-with-psql-editor), [pgAdmin](https://www.pgadmin.org/), or the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor).

```sql
CREATE ROLE <name> WITH LOGIN PASSWORD 'password';
```

- `WITH LOGIN` means that the role will have a login privilege, required for the role to log in to your database. If the role is used only for privilege management, the `WITH LOGIN` privilege is unnecessary.
- A password must have a minimum entropy of 60 bits.

    <Admonition type="info">  
    To create a password with 60 bits of entropy, you can follow these password composition guidelines:
    - **Length**: The password should consist of at least 12 characters.
    - **Character diversity**: To enhance complexity, passwords should include a variety of character types, specifically:
      - Lowercase letters (a-z)
      - Uppercase letters (A-Z)
      - Numbers (0-9)
      - Special symbols (for example, !@#$%^&*)
    - **Avoid predictability**: To maintain a high level of unpredictability, do not use:
      - Sequential patterns (such as `1234`, `abcd`, `qwerty`)
      - Common words or phrases
      - Any words found in a dictionary
    - **Avoid character repetition**: To maximize randomness, do not use the same character more than twice consecutively.

  Example password: `T3sting!23Ab` (DO NOT USE THIS EXAMPLE PASSWORD)

  Passwords must be supplied in plain text but are encrypted when stored. Hashed passwords are not supported. Passing a pre-hashed `SCRAM-SHA-256$...` or `md5` string, or using psql's `\password` command (which hashes on the client), fails at `COMMIT` with `SQLSTATE XX000` (`SendDeltasToControlPlane`, HTTP 400) and `Neon only supports being given plaintext passwords`. Use `ALTER ROLE <name> WITH PASSWORD '<password>'` instead of `\password`.

  Console, CLI, and API password resets require the role to already have a password. If a role has `PASSWORD NULL` (created without a password clause), set an initial plaintext password with `ALTER ROLE <name> WITH PASSWORD '<temporary_password>'` first, then reset it. See [Set a first password on a role created with SQL](#set-a-first-password-on-a-role-created-with-sql).

  The guidelines should help you create a password with approximately 60 bits of entropy. However, depending on the exact characters used, the actual entropy might vary slightly. Always aim for a longer and more complex password if you're uncertain. It's also recommended to use a trusted password manager to create and store your complex passwords safely.

  Neon checks the password when the transaction commits. If the password is too weak, `CREATE ROLE` or `ALTER ROLE ... PASSWORD` fails, including when you run it inside a `DO` block, and no change is made. For example:

  ```text shouldWrap
  ERROR:  Received HTTP code 400 from control plane: {"request_id":"...","error":"insecure password, try including more special characters, using uppercase letters, using numbers or using a longer password"}
  ```

  Use a longer password with more character types, then run the statement again.
  </Admonition>

<Admonition type="note" title="SQL password logging and statement history">
In Neon computes, `log_statement` defaults to `none`, so normal SQL statements (including `CREATE ROLE ... PASSWORD` and `ALTER ROLE ... PASSWORD`) are not written to Postgres server logs.

`pg_stat_statements` (which backs the [Query performance](/docs/introduction/monitor-query-performance) view) records query text in memory, including plaintext passwords passed in SQL. Any role with `neon_superuser` privileges can clear `pg_stat_statements` immediately with `SELECT pg_stat_statements_reset();`.

Because the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) keeps query history, run SQL password statements from an external client such as [psql](/docs/connect/query-with-psql-editor), or provision the role with `neon roles create --access` so the final password is never passed in SQL.
</Admonition>

For example, to create a read-only role for one schema:

```sql
CREATE ROLE readonly_user WITH LOGIN PASSWORD '<password>';
GRANT CONNECT ON DATABASE <database> TO readonly_user;
GRANT USAGE ON SCHEMA <schema> TO readonly_user;
GRANT SELECT ON ALL TABLES IN SCHEMA <schema> TO readonly_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT SELECT ON TABLES TO readonly_user;
```

`ALTER DEFAULT PRIVILEGES` applies to tables created later by the role that runs it. For read-write and developer roles, and for using group roles to manage many users, see [Manage database access](/docs/manage/database-access).

### Create a restricted role without exposing its password

When you set a password in SQL, the full statement, password included, is saved in `pg_stat_statements` (which the [Query performance](/docs/introduction/monitor-query-performance) view reads). To keep a role's real password out of SQL, create the role with a throwaway password, then have Neon generate the real one:

1. In [psql](/docs/connect/query-with-psql-editor), create the role with `NOLOGIN` so no one can sign in with the throwaway password, and grant only what the role needs. Don't use the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) for this step, because it keeps the statement in its query history. The throwaway password still has to meet Neon's [password requirements](#manage-roles-with-sql).

   ```sql
   CREATE ROLE app_user NOLOGIN PASSWORD '<temporary_password>';
   GRANT CONNECT ON DATABASE <database> TO app_user;
   GRANT USAGE ON SCHEMA <schema> TO app_user;
   GRANT SELECT ON ALL TABLES IN SCHEMA <schema> TO app_user;
   ```

   To grant a single table instead, replace the last statement with `GRANT SELECT ON <schema>.<table> TO app_user;`.

2. [Reset the role's password](#reset-a-password) from the Console, CLI, or API. Neon generates a new password, and the plaintext never appears in SQL. The role keeps `NOLOGIN` and its grants.

   ```bash
   neon roles reset-password app_user
   ```

3. Let the role log in:

   ```sql
   ALTER ROLE app_user LOGIN;
   ```

### Switch to a role you created

Roles with `neon_superuser` membership, such as `neondb_owner`, have `CREATEROLE` but aren't Postgres superusers. In Postgres 16 and later, a role that one of them creates with SQL gives the creator the `ADMIN` option, but not the right to switch to it. Until the creator grants the new role to itself, it can't `SET ROLE` to that role or make that role the owner of an object:

```sql
SET ROLE app_user;
-- ERROR:  permission denied to set role "app_user"

ALTER TABLE orders OWNER TO app_user;
-- ERROR:  must be able to SET ROLE "app_user"
```

For example, an app that connects as `neondb_owner` and runs `SET ROLE app_user` on each request fails this way if `neondb_owner` created `app_user` with SQL. To fix it, grant the role to the role you're connected as:

```sql
GRANT app_user TO CURRENT_USER;
```

The grant only clears the `SET ROLE` check. `ALTER ... OWNER TO` still needs its other privileges, for example `CREATE` on the object's schema for the new owner.

To get this membership automatically for the roles you create in a session, set `createrole_self_grant` before you create them:

```sql
SET createrole_self_grant = 'set, inherit';
CREATE ROLE app_user NOLOGIN;
```

#### Why you can't revoke the creator's membership

On Postgres 16 and later, when your role creates a role with SQL, Postgres grants the new role back to your role with `ADMIN` but without `INHERIT` or `SET`. The grantor is `cloud_admin`, the bootstrap superuser. You can see the grant in `pg_auth_members`:

```sql
SELECT m.rolname AS member, g.rolname AS grantor,
       admin_option, inherit_option, set_option
FROM pg_auth_members am
JOIN pg_roles r ON r.oid = am.roleid
JOIN pg_roles m ON m.oid = am.member
JOIN pg_roles g ON g.oid = am.grantor
WHERE r.rolname = 'app_user';
```

```text
    member    |   grantor   | admin_option | inherit_option | set_option
--------------+-------------+--------------+----------------+------------
 neondb_owner | cloud_admin | t            | f              | f
```

If you set `createrole_self_grant` before creating the role, the query also returns a second row with your role as the grantor. That row is the extra grant the setting adds. The `cloud_admin` row is still there.

Your role can't revoke this grant or change its options, because it doesn't have the privileges of `cloud_admin`:

```sql
REVOKE app_user FROM neondb_owner GRANTED BY cloud_admin;
-- ERROR:  permission denied to revoke privileges granted by role "cloud_admin"
```

The error's SQLSTATE is `42501`. A plain `REVOKE app_user FROM neondb_owner` removes only grants your role made itself, such as `GRANT app_user TO CURRENT_USER`, and leaves this one in place. The grant goes away when you [drop the role](#delete-a-role-with-sql). This is how Postgres 16 and later treat a role that has `CREATEROLE` but isn't a superuser (see [Role attributes](https://www.postgresql.org/docs/16/role-attributes.html)). It's separate from `neon_superuser` membership.

If two roles must not be members of each other, don't create one from the other. On Postgres 16 and later, a role with `CREATEROLE` becomes a member of every role it creates. Create both roles from a third role instead, such as `neondb_owner` or a role you use only for provisioning. Neither one is then a member of the other.

### Create a migration role that bypasses RLS

On Postgres 16 and later, a role with `CREATEROLE` and `BYPASSRLS`, such as `neondb_owner`, can create another role with `BYPASSRLS`. Use this to split migrations from app traffic: a migration role owns the schema and skips [row-level security](/docs/guides/row-level-security), and the app role stays subject to it.

```sql
CREATE ROLE migrator NOLOGIN BYPASSRLS;
CREATE ROLE app_user NOLOGIN;

-- Let your role switch to migrator without inheriting its privileges
GRANT migrator TO neondb_owner WITH SET TRUE, INHERIT FALSE;
GRANT CREATE ON DATABASE neondb TO migrator; -- use your database name

SET ROLE migrator;
CREATE SCHEMA app;
CREATE TABLE app.items (tenant text, value int);
ALTER TABLE app.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_a ON app.items USING (tenant = 'a');
GRANT USAGE ON SCHEMA app TO app_user;
GRANT SELECT ON app.items TO app_user;
RESET ROLE;
```

`migrator` owns the `app` schema and reads every row. `app_user` reads only the rows its policies allow. A login role that's a member of `app_user` can't switch to `migrator`: `SET ROLE migrator` fails with `permission denied to set role "migrator"`. Run migrations with `SET ROLE migrator` from `neondb_owner`. To check the attribute, run `SELECT rolbypassrls FROM pg_roles WHERE rolname = 'migrator';`.

<Admonition type="warning">
A `SECURITY DEFINER` function runs with its owner's privileges. If `migrator` owns one, its queries skip RLS for anyone who can run it, including `app_user`. New functions are executable by `PUBLIC` by default, so not granting `EXECUTE` to `app_user` isn't enough. Have a role without `BYPASSRLS` own these functions, or run `REVOKE EXECUTE ON FUNCTION <function> FROM PUBLIC` and grant `EXECUTE` only to the roles that need it.
</Admonition>

On Postgres 14 and 15, only a superuser can create a role with `BYPASSRLS`, so `CREATE ROLE migrator NOLOGIN BYPASSRLS` fails with `must be superuser to create bypassrls users`. The `WITH SET TRUE, INHERIT FALSE` grant options are also Postgres 16 syntax.

### Delete a role with SQL

To delete a role you created with SQL, run `DROP ROLE` as the role that created it:

```sql
DROP ROLE app_user;
```

- On Postgres 16 and later, `DROP ROLE` also removes the membership your role got when it created the role, so you don't need to revoke it first.
- If the role still owns objects or holds privileges in any database on the branch, `DROP ROLE` fails. For another database, the error names it:

  ```text
  ERROR:  role "app_user" cannot be dropped because some objects depend on it
  DETAIL:  1 object in database appdb
  ```

  In each database where the role owns objects or holds privileges, move or remove them, then run `DROP ROLE` again. On Postgres 16 and later, `REASSIGN OWNED` and `DROP OWNED` need the role's privileges, so grant yourself the role first (see [Switch to a role you created](#switch-to-a-role-you-created)). On Postgres 14 and 15, skip the `GRANT`:

  ```sql
  GRANT app_user TO neondb_owner WITH INHERIT TRUE, SET TRUE;
  REASSIGN OWNED BY app_user TO neondb_owner; -- keep its objects, owned by you
  DROP OWNED BY app_user;                     -- drop what's left and revoke its privileges
  ```

- A role you drop with SQL stays dropped. It disappears from the branch's role list (for example, in `neon roles list`), and a compute restart doesn't bring it back.
- On Postgres 16 and later, you can't drop roles created in the Console, CLI, or API with SQL. Your role doesn't have the `ADMIN` option on them, so `DROP ROLE` fails with `permission denied to drop role`. Delete them from the Console, CLI, or API instead.

## Creating NOLOGIN roles

Neon supports creating Postgres roles with the `NOLOGIN` attribute. This allows you to define roles that cannot authenticate but can be granted privileges.

```sql
CREATE ROLE my_role NOLOGIN;
```

Roles with `NOLOGIN` are commonly used for permission management. For an example, see [Transfer database table ownership between roles](/docs/manage/databases#transfer-database-table-ownership-between-roles).

The Neon API and CLI can also create passwordless roles. These roles aren't `NOLOGIN` roles in Postgres. Postgres still marks them as able to log in (`rolcanlogin` is `true`), but password authentication always fails for a role with no password, so the role can't connect. If you need the role itself marked as unable to log in, create it with SQL, as shown above.

- The Neon API [Create role](/docs/reference/api/branches/create-project-branch-role) endpoint supports a `no_login` attribute.
- The Neon CLI [`neon roles create`](/docs/cli/roles#create) command supports a `--no-login` option.

## Reserved role names

The following names are reserved and cannot be given to a role:

- Any name starting with `pg_`
- `neon_superuser`
- `cloud_admin`
- `zenith_admin`
- `public`
- `none`
- `web_access`
- `token_roles`
- `neon_extension_manager`

<NeedHelp/>
