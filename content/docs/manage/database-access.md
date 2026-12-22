---
title: Manage database access
subtitle: Learn how to manage user access to databases in your Neon project
summary: >-
  Database access control in Neon uses Postgres roles to separate
  administrative neon_superuser privileges from least-privilege read-only,
  read-write, and developer roles scoped to specific databases and schemas.
  Use this page for SQL statements covering CREATE ROLE, GRANT, ALTER DEFAULT
  PRIVILEGES, and REVOKE. Includes guidance on revoking public schema defaults,
  which differ between Postgres 14 and Postgres 15+.
enableTableOfContents: true
redirectFrom:
  - /docs/guides/manage-database-access
updatedOn: '2026-12-22T18:59:56.083Z'
---

Each Neon project is created with a Postgres role that is named for your database. For example, if your database is named `neondb`, the project is created with a role named `neondb_owner`.

This Postgres role is automatically assigned the [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) role, which allows creating databases, roles, and reading and writing data in all tables, views, and sequences. Roles created in the Neon Console or Neon API are also assigned the `neon_superuser` role. So are roles created with the Neon CLI, unless you pass `--access`.

It is good practice to reserve `neon_superuser` roles for database administration tasks like creating roles and databases. For other users, we recommend creating roles with specific sets of permissions based on application and access requirements. Then, assign the appropriate roles to your users. The roles you create should adhere to a _least privilege_ model, granting only the permissions required to accomplish their tasks.

But how do you create roles with limited access? The following sections describe how to create read-only and read-write roles and assign those roles to users. We'll also look at how to create a "developer" role and grant that role full access to a database on a development branch in a Neon project.

## A word about users, groups, and roles in Postgres

In Postgres, users, groups, and roles are the same thing. From the PostgreSQL [Database Roles](https://www.postgresql.org/docs/current/user-manag.html) documentation:

_PostgreSQL manages database access permissions using the concept of roles. A role can be thought of as either a database user, or a group of database users, depending on how the role is set up._

Neon recommends granting privileges to roles, and then assigning those roles to your database users.

## Creating roles with limited access

You can create roles with limited access via SQL. Roles created with SQL are created with the same basic [public schema privileges](#public-schema-privileges) granted to newly created roles in a standalone Postgres installation. These users are not assigned the [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) role. They must be selectively granted permissions for each database object.

The recommended approach to creating roles with limited access is as follows:

1. Use your Neon role to create roles for each application or use case via SQL. For example, create `readonly` and `readwrite` roles.
2. Grant privileges to those roles to allow access to database objects. For example, grant the `SELECT` privilege to a `readonly` role, or grant `SELECT`, `INSERT`, `UPDATE`, and `DELETE` privileges to a `readwrite` role.
3. Create your database users. For example, create users named `readonly_user1` and `readwrite_user1`.
4. Assign the `readonly` or `readwrite` role to those users to grant them the privileges associated with those roles. For example, assign the `readonly` role to `readonly_user1`, and the `readwrite` role to `readwrite_user1`.

<Admonition type="note">
You can remove a role from a user at any time to revoke privileges. See [Revoke privileges](#revoke-privileges).
</Admonition>

## Create a read-only role

This section describes how to create a read-only role with access to a specific database and schema. An SQL statement summary is provided at the end.

To skip the SQL, create the role with the Neon CLI instead. [`neon roles create --access read_only`](/docs/cli/roles#create) grants `SELECT` on the tables the database owner owns, now and later, in the `public` schema or the schemas you pass with `--schema`:

```bash
neon roles create --name readonly_user1 --access read_only --database neondb --project-id <project-id>
```

<Admonition type="info">
In Postgres, access must be granted at the database, schema, and object level. For example, to grant access to a table, you must also grant access to the database and schema in which the table resides. If these access permissions are not defined, the role will not be able access the table.
</Admonition>

To create a read-only role:

1. Connect to your database from an SQL client such as [psql](/docs/connect/query-with-psql-editor), [pgAdmin](https://www.pgadmin.org/), or the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor). If you need help connecting, see [Connect from any client](/docs/connect/connect-from-any-app).

2. Create a `readonly` role using the following statement.

   ```sql
   CREATE ROLE readonly PASSWORD '<password>';
   ```

   The password should have at least 12 characters with a mix of lowercase, uppercase, number, and symbol characters. For detailed password guidelines, see [Manage roles with SQL](/docs/manage/roles#manage-roles-with-sql).

   <Admonition type="note">
   Neon also supports the `NOLOGIN` option: `CREATE ROLE role_name NOLOGIN;` This allows you to define roles that cannot authenticate but can be granted privileges.
   </Admonition>

3. Grant the `readonly` role read-only privileges on the schema. Replace `<database>` and `<schema>` with actual database and schema names, respectively.

   ```sql
   -- Grant permission to connect to the database
   GRANT CONNECT ON DATABASE <database> TO readonly;

   -- Grant USAGE on the schema
   GRANT USAGE ON SCHEMA <schema> TO readonly;

   -- Grant SELECT on all existing tables in the schema
   GRANT SELECT ON ALL TABLES IN SCHEMA <schema> TO readonly;

   -- Grant SELECT on all tables added in the future
   ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT SELECT ON TABLES TO readonly;
   ```

4. Create a database user. The password requirements mentioned above apply here as well.

   ```sql
   CREATE ROLE readonly_user1 WITH LOGIN PASSWORD '<password>';
   ```

5. Assign the `readonly` role to `readonly_user1`:

   ```sql
   GRANT readonly TO readonly_user1;
   ```

   The `readonly_user1` user now has read-only access to tables in the specified schema and database and should be able to connect and run `SELECT` queries.

   ```bash
   psql postgresql://readonly_user1:AbC123dEf@ep-cool-darkness-123456.us-west-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
   psql (15.2 (Ubuntu 15.2-1.pgdg22.04+1), server 15.3)
   SSL connection (protocol: TLSv1.3, cipher: TLS_AES_256_GCM_SHA384, compression: off)
   Type "help" for help.

   dbname=> SELECT * FROM <schema>.<table_name>;
   ```

   If the user attempts to perform an `INSERT`, `UPDATE`, or `DELETE` operation, a `permission denied` error is returned.

### SQL statement summary

To create the read-only role and user described above, run the following statements from an SQL client:

```sql
-- readonly role
CREATE ROLE readonly PASSWORD '<password>';
GRANT CONNECT ON DATABASE <database> TO readonly;
GRANT USAGE ON SCHEMA <schema> TO readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA <schema> TO readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT SELECT ON TABLES TO readonly;

-- User creation
CREATE ROLE readonly_user1 WITH LOGIN PASSWORD '<password>';

-- Grant privileges to user
GRANT readonly TO readonly_user1;
```

## Create a read-write role

This section describes how to create a read-write role with access to a specific database and schema. An SQL statement summary is provided at the end.

To create a read-write role:

1. Connect to your database from an SQL client such as [psql](/docs/connect/query-with-psql-editor), [pgAdmin](https://www.pgadmin.org/), or the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor). If you need help connecting, see [Connect from any client](/docs/connect/connect-from-any-app).

2. Create a `readwrite` role using the following statement.

   ```sql
   CREATE ROLE readwrite PASSWORD '<password>';
   ```

   The password should have at least 12 characters with a mix of lowercase, uppercase, number, and symbol characters. For detailed password guidelines, see [Manage roles with SQL](/docs/manage/roles#manage-roles-with-sql).

3. Grant the `readwrite` role read-write privileges on the schema. Replace `<database>` and `<schema>` with actual database and schema names, respectively.

   ```sql
   -- Grant permission to connect to the database
   GRANT CONNECT ON DATABASE <database> TO readwrite;

   -- Grant USAGE and CREATE on the schema
   GRANT USAGE, CREATE ON SCHEMA <schema> TO readwrite;

   -- Grant SELECT, INSERT, UPDATE, DELETE on all existing tables in the schema
   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA <schema> TO readwrite;

   -- grant SELECT on all tables added in the future
   ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO readwrite;

   -- Grant USAGE on all sequences in the schema
   GRANT USAGE ON ALL SEQUENCES IN SCHEMA <schema> TO readwrite;

   -- Grant USAGE on all sequences added in the future
   ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT USAGE ON SEQUENCES TO readwrite;
   ```

4. Create a database user. The password requirements mentioned above apply here as well.

   ```sql
   CREATE ROLE readwrite_user1 WITH LOGIN PASSWORD '<password>';
   ```

5. Assign the `readwrite` role to `readwrite_user1`:

   ```sql
   GRANT readwrite TO readwrite_user1;
   ```

   The `readwrite_user1` user now has read-write access to tables in the specified schema and database and should be able to connect and run `SELECT`, `INSERT`, `UPDATE`, `DELETE` queries.

   ```bash
   psql postgresql://readwrite_user1:AbC123dEf@ep-cool-darkness-123456.us-west-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
   psql (15.2 (Ubuntu 15.2-1.pgdg22.04+1), server 15.3)
   SSL connection (protocol: TLSv1.3, cipher: TLS_AES_256_GCM_SHA384, compression: off)
   Type "help" for help.

   dbname=> INSERT INTO <table_name> (col1, col2) VALUES (1, 2);
   ```

### SQL statement summary

To create the read-write role and user described above, run the following statements from an SQL client:

```sql
-- readwrite role
CREATE ROLE readwrite PASSWORD '<password>';
GRANT CONNECT ON DATABASE <database> TO readwrite;
GRANT USAGE, CREATE ON SCHEMA <schema> TO readwrite;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA <schema> TO readwrite;
ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO readwrite;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA <schema> TO readwrite;
ALTER DEFAULT PRIVILEGES IN SCHEMA <schema> GRANT USAGE ON SEQUENCES TO readwrite;

-- User creation
CREATE ROLE readwrite_user1 WITH LOGIN PASSWORD '<password>';

-- Grant privileges to user
GRANT readwrite TO readwrite_user1;
```

## Create a developer role

This section describes how to create a "development branch" and grant developers full access to a database on the development branch. To accomplish this, we create a developer role on the "parent" branch, create a development branch, and then assign users to the developer role on the development branch.

As you work through the steps in this scenario, remember that when you create a branch in Neon, you are creating a clone of the parent branch, which includes the roles and databases on the parent branch.

To get started:

1. Connect to the database **on the parent branch** from an SQL client such as [psql](/docs/connect/query-with-psql-editor), [pgAdmin](https://www.pgadmin.org/), or the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor). If you need help connecting, see [Connect from any client](/docs/connect/connect-from-any-app).

2. Use your default Neon role or another role with `neon_superuser` privileges to create a developer role **on the parent branch**. For example, create a role named `dev_users`.

   ```sql
   CREATE ROLE dev_users PASSWORD '<password>';
   ```

   The password should have at least 12 characters with a mix of lowercase, uppercase, number, and symbol characters. For detailed password guidelines, see [Manage roles with SQL](/docs/manage/roles#manage-roles-with-sql).

3. Grant the `dev_users` role privileges on the database, the schema, and the objects in the schema:

   ```sql
   GRANT ALL PRIVILEGES ON DATABASE <database> TO dev_users;
   GRANT ALL PRIVILEGES ON SCHEMA <schema_name> TO dev_users;
   GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA <schema_name> TO dev_users;
   GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA <schema_name> TO dev_users;
   ```

   You now have a `dev_users` role on your parent branch, and the role is not assigned to any users. This role will now be included in all future branches created from this branch.

   <Admonition type="note">
   The database-level `GRANT` allows the role to create new schemas. It doesn't cover existing schemas, tables, or sequences, so the schema and object grants above are required before developers can read or change existing data. Objects you create on the parent branch later need their own grants.
   </Admonition>

4. Create a development branch. Name it something like `dev1`. See [Create a branch](/docs/manage/branches#create-a-branch) for instructions.

5. Connect to the database **on the development branch** with an SQL client. Be mindful that a child branch connection string differs from a parent branch connection string. The branches reside on different hosts. If you need help connecting to your branch, see [Connect from any client](/docs/connect/connect-from-any-app).

6. After connecting the database on your new branch, create a developer user (for example, `dev_user1`). The password requirements described above apply here as well.

   ```sql
   CREATE ROLE dev_user1 WITH LOGIN PASSWORD '<password>';
   ```

7. Assign the `dev_users` role to the `dev_user1` user:

   ```sql
   GRANT dev_users TO dev_user1;
   ```

   The `dev_user1` user can now connect to the database on your development branch and start using the database with full privileges.

   ```bash
   psql postgresql://dev_user1:AbC123dEf@ep-cool-darkness-123456.us-west-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
   psql (15.2 (Ubuntu 15.2-1.pgdg22.04+1), server 15.3)
   SSL connection (protocol: TLSv1.3, cipher: TLS_AES_256_GCM_SHA384, compression: off)
   Type "help" for help.

   dbname=>
   ```

### SQL statement summary

```sql
-- dev_users role
CREATE ROLE dev_users PASSWORD '<password>';
GRANT ALL PRIVILEGES ON DATABASE <database> TO dev_users;

GRANT ALL PRIVILEGES ON SCHEMA <schema_name> TO dev_users;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA <schema_name> TO dev_users;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA <schema_name> TO dev_users;

-- User creation
CREATE ROLE dev_user1 WITH LOGIN PASSWORD '<password>';

-- Grant privileges to user
GRANT dev_users TO dev_user1;
```

## Grant membership in a role

In Postgres 16 and later, granting membership in a role, such as `GRANT readonly TO readonly_user1`, requires the `ADMIN` option on that role. Membership in [neon_superuser](/docs/manage/roles#the-neonsuperuser-role) doesn't bypass this. A role that creates another role with SQL gets the `ADMIN` option on it automatically, so your Neon role can grant the group roles it created, as in the steps above.

Your Neon role can't grant a role created in the Neon Console, with the Neon CLI or API, or by another role:

```sql
GRANT api_role TO readonly_user1;
-- ERROR:  permission denied to grant role "api_role"
-- DETAIL:  Only roles with the ADMIN option on role "api_role" may grant this role.
```

Create the group roles you plan to grant with SQL, as the role that will manage their membership. To let another role manage a role that a different role created, have the creating role grant it with the `ADMIN` option:

```sql
GRANT group_role TO neondb_owner WITH ADMIN OPTION;
```

## Revoke privileges

If you set up privilege-holding roles as described above, you can revoke privileges by removing assigned roles. For example, to remove the `readwrite` role from `readwrite_user1`, run the following SQL statement:

```sql
REVOKE readwrite FROM readwrite_user1;
```

## Public schema privileges

When creating a new database, Postgres creates a schema named `public` in the database and permits access to the schema to a predefined Postgres role named `public`. Newly created roles in Postgres are automatically assigned the `public` role. In Postgres 14, the public role has `CREATE` and `USAGE` privileges on the `public` schema. In Postgres 15 and higher, the `public` role has only `USAGE` privileges on the `public` schema.

Why does this matter? If you create a new role and want to limit access for that role, you should be aware of the default `public` schema access automatically assigned to newly created roles.

If you want to limit access to the `public` schema for your users, you have to revoke privileges on the `public` schema explicitly.

For users of Postgres 14, the SQL statement to revoke the default `CREATE` permission on the `public` schema from the `public` role is as follows:

```sql
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
```

You must be the owner of the `public` schema or a member of a role that authorizes you to execute this SQL statement.

To restrict the `public` role’s capability to connect to a database, use this statement:

```sql
REVOKE ALL ON DATABASE <database> FROM PUBLIC;
```

This ensures users are unable to connect to a database by default unless this permission is explicitly granted.

This works on the databases you create, which your roles own. Neon's system role `cloud_admin` owns the `postgres` and `template1` databases, so roles with `neon_superuser` privileges can't revoke `PUBLIC`'s `CONNECT` privilege on them. The statement completes with a warning and changes nothing:

```sql
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
-- WARNING:  no privileges could be revoked for "postgres"
```

Every role with `LOGIN` can therefore open a session on `postgres` or `template1`. On Postgres 15 and higher, `PUBLIC` has no `CREATE` privilege on the `public` schema, so a restricted role connecting to `postgres` or `template1` can't create persistent objects in `public`. It also can't alter `template1` to affect future databases, or access data in other databases (`CONNECT` on one database grants no privileges in another). For hard isolation between databases or tenants, use separate Neon projects.

Unless you grant it more, a role's session on `postgres` or `template1` is limited to this:

- It can't create objects in the `public` schema, and it can't read the tables there.
- It can read system catalogs such as `pg_database` and `pg_roles`, as any Postgres role can. They show the names of roles and databases, but no rows from your tables.
- In `postgres`, it can create temporary tables, which Postgres drops when the session ends. `template1` doesn't allow them.
- In `postgres`, it can query `pg_stat_statements`, but it sees only the text of its own statements. Other roles' statements show as `<insufficient privilege>`.

You can't revoke that `pg_stat_statements` access with `REVOKE`. Neon's system role `cloud_admin` owns the `pg_stat_statements` view, and `PUBLIC` has `SELECT` on it. The same applies in a database you create when you install the extension there yourself. Revoking `SELECT` from `PUBLIC` changes nothing, and revoking it from one role has no effect while `PUBLIC` holds the grant:

```sql
REVOKE SELECT ON public.pg_stat_statements FROM PUBLIC;

SELECT relacl FROM pg_class WHERE oid = 'public.pg_stat_statements'::regclass;
-- The =r/cloud_admin entry is the PUBLIC grant, and it's still there
```

## Built-in function privileges

You can't revoke or grant `EXECUTE` on built-in functions in `pg_catalog`, such as the large object functions (`lo_create`, `lo_open`, `loread`, `lowrite`, `lo_get`, `lo_put`, `lo_unlink`). Neon's system role `cloud_admin` owns every function in `pg_catalog`, and `PUBLIC` has `EXECUTE` on the large object functions, so every role can call them. Revoking from one role has no effect while `PUBLIC` holds the grant, and only the owner can revoke from `PUBLIC`. Roles with `neon_superuser` privileges don't own these functions, so `REVOKE` and `GRANT` complete with a warning and change nothing:

```sql
REVOKE EXECUTE ON FUNCTION pg_catalog.lo_create(oid) FROM PUBLIC;
-- WARNING:  no privileges could be revoked for "lo_create"

SELECT has_function_privilege('readwrite_user1', 'pg_catalog.lo_create(oid)', 'EXECUTE');
-- t
```

For large objects, you control access per object. A role can read a large object only if it owns it or has `SELECT` on it, and write to it only with both `SELECT` and `UPDATE` (`GRANT SELECT, UPDATE ON LARGE OBJECT <oid> TO <role>`). Only the owner can delete a large object. Any role can create large objects, and you can't prevent it. `lo_compat_privileges` is off, the Postgres default, and you can't change it.

### Delete large objects owned by a disabled role

If you disable a role with `ALTER ROLE <role> NOLOGIN PASSWORD NULL`, the large objects it created stay behind. Unless `neondb_owner` is a member of the role, it can't remove them directly. `lo_unlink`, `ALTER LARGE OBJECT ... OWNER TO`, `REASSIGN OWNED`, `DROP OWNED`, and `SET ROLE` all fail with a permission error, because `neondb_owner` isn't the owner and doesn't have the role's privileges.

If you created the role with SQL as `neondb_owner`, `neondb_owner` holds the `ADMIN` option on it. What to run depends on your Postgres version.

On Postgres 16 and later, `neondb_owner` isn't a member of the role. It can grant itself membership, delete every large object the role owns, and revoke the membership again:

```sql
GRANT <role> TO neondb_owner;
SELECT lo_unlink(oid) FROM pg_largeobject_metadata WHERE lomowner = '<role>'::regrole;
REVOKE <role> FROM neondb_owner;
```

Delete all of the role's large objects before you run `REVOKE`. After it, `neondb_owner` can't delete the rest. The disabled role stays `NOLOGIN` with no password the whole time, so you don't need to turn login back on. `REVOKE` removes only the membership you granted, so the `ADMIN` option you had before stays in place.

On Postgres 14 and 15, `neondb_owner` is already a member of a role it created with SQL, so run the `lo_unlink` query directly. Don't run `REVOKE`: it removes that membership.

For a role created in the Console, CLI, or API, `neondb_owner` doesn't hold the `ADMIN` option on any Postgres version, so the `GRANT` fails.

## Privileges on functions you create

Functions you create are yours to control. Their owner is the role that created them, not `cloud_admin`, so you don't need `cloud_admin` to grant or revoke `EXECUTE` on them. You might still see `cloud_admin` in the catalogs: it's the grantor of the [`ADMIN` option your role gets on roles it creates with SQL](#createrole-memberships-on-postgres-16-and-higher), and the owner of the built-in functions described above.

By default, Postgres grants `EXECUTE` on a new function to `PUBLIC`, so every role has `EXECUTE` on it. To limit who can call a function, revoke it from `PUBLIC` and grant it to the roles that need it:

```sql
CREATE FUNCTION public.order_total(order_id int) RETURNS numeric
  LANGUAGE sql AS 'SELECT 0::numeric';

REVOKE EXECUTE ON FUNCTION public.order_total(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.order_total(int) TO readwrite_user1;
```

To check who can call it, use `has_function_privilege`:

```sql
SELECT has_function_privilege('readonly_user1', 'public.order_total(int)', 'EXECUTE');
```

You can make a `NOLOGIN` role, such as `app_owner`, the owner of your functions. Your role needs to be able to `SET ROLE` to it, and the new owner needs `CREATE` on the function's schema. Without them, `ALTER FUNCTION ... OWNER TO` fails with `must be able to SET ROLE "app_owner"` or `permission denied for schema public`:

```sql
CREATE ROLE app_owner NOLOGIN;
GRANT app_owner TO CURRENT_USER WITH SET TRUE;
GRANT CREATE ON SCHEMA public TO app_owner;
ALTER FUNCTION public.order_total(int) OWNER TO app_owner;
```

After the change, `app_owner` holds the grants on the function, and your role can still grant and revoke `EXECUTE` through its membership in `app_owner`.

## CREATEROLE memberships on Postgres 16 and higher

When a `neon_superuser` role creates a role with SQL on Postgres 16 and higher, Postgres automatically grants the creating role membership in the new role with `ADMIN TRUE, SET FALSE, INHERIT FALSE`, recorded in `pg_auth_members` with `grantor = cloud_admin`. Because `cloud_admin` is the grantor, that membership can't be revoked without Postgres superuser privileges. It adds no privileges beyond what the creating `neon_superuser` role already holds, and it doesn't grant the new role any privileges from its creator.

## More information

For more information about granting privileges in Postgres, please see the [GRANT](https://www.postgresql.org/docs/current/sql-grant.html) command in the _PostgreSQL documentation_.
