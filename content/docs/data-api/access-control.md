---
title: Access control & security
subtitle: Understand how the Data API authenticates requests and enforces database
  permissions.
summary: >-
  The Neon Data API has no separate permission system. All access control is
  delegated to PostgreSQL through two layers: GRANT-based table privileges and
  Row-Level Security (RLS) policies. The database role always comes from the JWT
  `role` claim: `authenticated` when the token carries `role: authenticated`,
  `anonymous` when it has no role claim, or any other role the claim names. Use this page to
  configure GRANT statements, enable RLS, and write per-row policies with
  `neon_auth.user_id()`, which extracts the `sub` claim from the request JWT,
  and to create the `neon_auth` functions yourself when you don't use Neon Auth.
enableTableOfContents: true
updatedOn: '2026-12-29T20:03:27.745Z'
redirectFrom:
  - /docs/data-api/authentication
---

<InfoBlock>
  <DocsList title="Related docs" theme="docs">
    <a href="/docs/data-api/get-started">Getting started with Data API</a>
    <a href="/docs/data-api/custom-authentication-providers">Custom authentication providers</a>
    <a href="/docs/guides/rls-tutorial">Secure your app with RLS</a>
  </DocsList>
</InfoBlock>

The Neon Data API is designed to be secure by default. It relies on PostgreSQL's native security model, meaning the API does not have its own separate permission system; it acts as a gateway that respects the roles and Row-Level Security (RLS) policies defined in your database.

Securing your data involves two layers:

1.  **Role Privileges (GRANT):** Determining which tables the API is allowed to access.
2.  **Row-Level Security (RLS):** Determining which specific rows a user is allowed to see.

## API Roles

When the Data API receives an HTTP request, it switches to a specific PostgreSQL role before executing the query. That role is read from the `role` claim in the request's JWT: the API runs `SET ROLE` to the role the claim names. If the token has no `role` claim, the request falls back to the `anonymous` role. A valid signature on its own does not grant the `authenticated` role; the token must actually carry `"role": "authenticated"`.

### 1. The `authenticated` role

**Used for:** Tokens that carry `"role": "authenticated"`.

When a token's `role` claim is `authenticated`, the API switches to the `authenticated` role. This is the primary role for your application users, and it's the role the default `GRANT`s target. [Neon Auth](/docs/auth/overview) issues this claim automatically; a custom provider must be configured to include it (see [Required JWT claims](/docs/data-api/custom-authentication-providers#required-jwt-claims)).

- The JWT token identifies _who_ the user is (via the `sub` claim).
- The `authenticated` role defines _what_ the application is allowed to touch.

### 2. The `anonymous` role

**Used for:** Requests whose token carries `"role": "anonymous"`, such as Neon Auth anonymous tokens, or no `role` claim at all. Requests with no token are rejected with `401`.

Anonymous access still uses a JWT, but no user sign-in is required. How you obtain that token depends on your auth setup:

**With Managed Better Auth:** Set `allowAnonymous: true` in the client config. The SDK fetches a short-lived anonymous token (`GET /token/anonymous`) on the first request, caches it, and sends it as `Authorization: Bearer <jwt>` on every query.

```js
import { createClient } from '@neon/neon-js';

const client = createClient(import.meta.env.VITE_NEON_DATABASE_URL, {
  auth: {
    allowAnonymous: true,
  },
});

// No sign-in needed. The SDK fetches and caches an anonymous JWT automatically.
const { data, error } = await client.from('public_items').select('*');
```

**With a third-party provider:** Check whether your provider supports issuing anonymous or guest tokens. If it does, obtain the token using your provider's method and include it in the `Authorization: Bearer <token>` header on each request.

- By default, this role has **no permissions**.
- You can explicitly `GRANT` SELECT permissions to this role to expose public data (for example, a product list or public blog posts) without requiring users to log in.
- Typically, you'd only `GRANT SELECT` to this role, not write permissions. The syntax follows the same pattern as for the `authenticated` role. See [Configure schema access](/docs/data-api/get-started#3-configure-schema-access-optional) for an example.

### 3. Custom roles

`authenticated` and `anonymous` are the two roles Neon sets up for you, but the `role` claim can name any Postgres role. This is the general rule behind both roles above: the API always runs `SET ROLE` to whatever the claim says. If you issue tokens with a different role (for example, `"role": "admin"`), the API switches to a role named `admin`. For this to work, the role must exist in your database, be granted to the `authenticator` role (the role the Data API connects as), and hold the privileges the request needs:

```sql
CREATE ROLE admin NOLOGIN;
GRANT admin TO authenticator;
GRANT USAGE ON SCHEMA public TO admin;
GRANT SELECT ON your_table_name TO admin;
```

If any of these is missing, the request fails:

- The role doesn't exist: `22023 role "admin" does not exist`
- The role isn't granted to `authenticator`: `42501 permission denied to set role "admin"`
- The role lacks the table grant: `42501 permission denied for table ...`

The sections below explain how to configure these roles.

## Layer 1: Table Privileges

Before RLS can even apply, the database role must have permission to perform the action (SELECT, INSERT, etc.) on the table.

### Automatic configuration

When you enable the Data API via the Console, Neon automatically applies default `GRANT` statements to the `authenticated` role for the `public` schema. See the manual configuration section below for the statements that are applied.

### Manual configuration

If you skipped the default Data API setup in the Neon Console or you are adding custom roles or working with schemas other than `public`, you may need to grant permissions explicitly.

The following example SQL commands grant the `authenticated` role access to all existing and future tables in the `public` schema. If your tables are in a different schema (for example, `sales`, `analytics` etc), update the schema name accordingly. You can also substitute `authenticated` with a custom role (for example, `admin`), but you must ensure that the role exists in your database.

Run these commands in the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) to ensure your API users can access your tables:

```sql
-- 1. Grant usage on the schema
GRANT USAGE ON SCHEMA public TO authenticated;

-- 2. Grant access to existing tables
GRANT SELECT, UPDATE, INSERT, DELETE ON ALL TABLES
  IN SCHEMA public TO authenticated;

-- 3. Ensure future tables are automatically accessible
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, UPDATE, INSERT, DELETE ON TABLES TO authenticated;

-- 4. Grant access to sequences (required for auto-incrementing IDs)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
```

<Admonition type="info" title="Permission denied errors?">
If you encounter a "permission denied" error immediately after creating a new table, it is likely because the `authenticated` role hasn't been granted privileges on it. Running the `GRANT` commands above usually resolves this.
</Admonition>

## Layer 2: Row-Level Security (RLS)

Granting `SELECT` access to the `authenticated` role allows the API to read **all rows** in the table. To restrict access to specific data (for example, "users can only see their own posts"), you must enable Row-Level Security and create policies.

### Understanding RLS states

RLS has three distinct states that affect data visibility:

| State                        | Behavior                                                              |
| ---------------------------- | --------------------------------------------------------------------- |
| **RLS disabled**             | All authenticated users see all rows (no filtering)                   |
| **RLS enabled, no policies** | All access is blocked (users see nothing)                             |
| **RLS enabled + policies**   | Rows filtered by policy rules (typically using `neon_auth.user_id()`) |

<Admonition type="warning" title="RLS disabled means no filtering">
If RLS is disabled on a table, any authenticated user can see all rows in that table. This is different from "filtering without policies"; it means there is no filtering at all.
</Admonition>

### Checking RLS status in the Console

The **Data API** page in the Neon Console shows the RLS status of your tables. If a table has RLS disabled, you'll see a warning message like:

> "table_name has RLS disabled. All authenticated users can view all rows in this table(s)."

You can click the **Enable RLS** button to enable Row-Level Security on the table without writing SQL. After enabling RLS, you'll need to create policies to allow access.

### The `user_id` column pattern

To filter rows by user, your tables need a column that stores the user's ID. `neon_auth.user_id()` is a SQL function that extracts the User ID (`sub` claim) from the current request's JWT. Neon Auth creates it in your database. With another auth provider, create it first with the snippet in [Not using Neon Auth?](#not-using-neon-auth). Use this function to:

1. **Set a default value** so new rows are automatically associated with the current user
2. **Filter rows in policies** so users only see their own data

```sql
-- Example table with user_id column
CREATE TABLE posts (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_id text DEFAULT (neon_auth.user_id()) NOT NULL,  -- Automatically set to current user
  content text NOT NULL
);
```

### Example workflow

1.  **Enable RLS on the table:**

    ```sql
    ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
    ```

    _Once enabled, all access is blocked by default until a policy is created._

2.  **Create a policy:**
    ```sql
    CREATE POLICY "User owns data" ON posts
      FOR ALL
      TO authenticated
      USING ( (select neon_auth.user_id()) = user_id )
      WITH CHECK ( (select neon_auth.user_id()) = user_id );
    ```

Now, even though the `authenticated` role has `SELECT` permission on the table, the database will only return rows where the `user_id` column matches the ID in the user's token.

<Admonition type="warning" title="Don't allow a missing user in a policy">
`neon_auth.user_id()` returns `NULL` when the request's token has no `sub` claim, for example an anonymous request. A policy that allows that case, such as `USING (neon_auth.user_id() IS NULL OR neon_auth.user_id() = user_id)`, returns every row in the table to those requests. Compare `user_id` to `neon_auth.user_id()` directly, as in the policy above: the comparison is never true for `NULL`, so a request without a user sees no rows.
</Admonition>

If your policies still call the `pg_session_jwt` extension's `auth.user_id()` or `auth.uid()`, see [Migrate to the neon_auth functions](/docs/data-api/migrate-auth-functions).

## Not using Neon Auth?

Neon Auth creates the `neon_auth` functions in your database. If you use the Data API with another auth provider (see [Custom authentication providers](/docs/data-api/custom-authentication-providers)), create the same functions yourself. Run this once in each database, as the database owner (for example, `neondb_owner`), from the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) or `psql`:

```sql
CREATE SCHEMA IF NOT EXISTS neon_auth;

CREATE OR REPLACE FUNCTION neon_auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE PARALLEL SAFE SECURITY INVOKER AS $$
  SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb
$$;

CREATE OR REPLACE FUNCTION neon_auth.user_id() RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE SECURITY INVOKER AS $$
  SELECT CASE WHEN pg_catalog.jsonb_typeof(c -> 'sub') = 'string' THEN c ->> 'sub' END
  FROM (SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb) AS t(c)
$$;

CREATE OR REPLACE FUNCTION neon_auth.uid() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE SECURITY INVOKER AS $$
  SELECT CASE WHEN s ~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$' THEN s::uuid END
  FROM (SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub') AS t(s)
$$;

CREATE OR REPLACE FUNCTION neon_auth.organization() RETURNS jsonb
LANGUAGE sql STABLE PARALLEL SAFE SECURITY INVOKER AS $$
  SELECT CASE WHEN pg_catalog.jsonb_typeof(c -> 'o') = 'object' THEN c -> 'o' END
  FROM (SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb) AS t(c)
$$;

CREATE OR REPLACE FUNCTION neon_auth.organization_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE SECURITY INVOKER AS $$
  SELECT CASE WHEN s ~* '^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$' THEN s::uuid END
  FROM (SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb -> 'o' ->> 'id') AS t(s)
$$;

GRANT USAGE ON SCHEMA neon_auth TO PUBLIC;
```

The snippet is safe to run again: it creates the schema only if it's missing and replaces the functions in place. The functions read the claims of the request's token from the `request.jwt.claims` setting, which the Data API sets for each request after it verifies the token:

| Function                      | Returns | Value                                                                               |
| ----------------------------- | ------- | ----------------------------------------------------------------------------------- |
| `neon_auth.user_id()`         | `text`  | The `sub` claim (the user ID), or `NULL` when there's no `sub` string               |
| `neon_auth.uid()`             | `uuid`  | The `sub` claim as a UUID, or `NULL` when `sub` isn't a UUID                        |
| `neon_auth.jwt()`             | `jsonb` | All claims of the token                                                             |
| `neon_auth.organization()`    | `jsonb` | The `o` (active organization) claim when it's an object, which Neon Auth tokens use |
| `neon_auth.organization_id()` | `uuid`  | The `id` field of the `o` claim as a UUID                                           |

Each function returns `NULL` when the setting is empty, for example on a direct Postgres connection that didn't set it.

### Use a schema of your choice

The functions don't have to live in `neon_auth`. To create them in another schema, replace every `neon_auth` in the snippet with your schema name, for example `app_auth`, and call `app_auth.user_id()` in your policies.

<Admonition type="important" title="Planning to enable Neon Auth later?">
Neon Auth creates its own `neon_auth` schema, and can't be enabled on a database whose `neon_auth` schema belongs to another role, such as one you created with the snippet. If you might enable Neon Auth on this database later, use a schema of your own instead. If you already created `neon_auth` yourself, rename it before you enable Neon Auth, for example with `ALTER SCHEMA neon_auth RENAME TO app_auth;`. Policies, views, and column defaults that call the functions keep working after the rename; function bodies that call them by name need the new schema name.
</Admonition>

### Databases with the legacy Neon Auth integration

Databases set up with the legacy Neon Auth integration (the `neon_auth.users_sync` table) don't get these functions automatically. Run the snippet above in those databases, as a role that can create objects in the existing `neon_auth` schema, such as its owner. `CREATE SCHEMA IF NOT EXISTS` keeps the existing `neon_auth` schema and its `users_sync` table as they are.

<Admonition type="warning" title="Only trusted code should set request.jwt.claims">
These functions trust whatever is in the `request.jwt.claims` setting. The Data API sets it from a token it has verified, then runs your query as the `authenticated` or `anonymous` role, which can't log in directly. Any role that can run SQL can also set this setting, though, so:

- Scope policies that use these functions to the Data API roles, for example `TO authenticated, anonymous`, and not to `PUBLIC` (the default when a policy has no `TO` clause).
- If your own backend calls these functions over a direct connection, set `request.jwt.claims` only from a token your backend has verified, and don't let untrusted clients run arbitrary SQL as a role whose policies use these functions.
- In a `SECURITY DEFINER` function that calls these functions, set the function's own `search_path`, as you should for every `SECURITY DEFINER` function. Otherwise the caller's `search_path` decides which operators the functions use.

</Admonition>
