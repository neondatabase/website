---
title: Migrate to the neon_auth functions
subtitle: Move RLS policies and other database objects from the pg_session_jwt extension's
  auth functions to the neon_auth functions
summary: >-
  Step-by-step guide for replacing the `pg_session_jwt` extension's
  `auth.user_id()`, `auth.uid()`, `auth.session()`, `auth.jwt()`,
  `auth.organization()`, and `auth.organization_id()` with the plain SQL
  `neon_auth` functions. Covers finding dependent policies, views, column defaults, and
  function bodies, switching them with `ALTER POLICY` and related statements,
  optionally dropping the extension, the behavior differences between the two
  sets of functions, and a known issue while both are in use.
enableTableOfContents: true
updatedOn: '2026-12-29T20:03:27.745Z'
---

<InfoBlock>
  <DocsList title="Related docs" theme="docs">
    <a href="/docs/data-api/access-control">Access control & security</a>
    <a href="/docs/data-api/access-control#not-using-neon-auth">Create the neon_auth functions</a>
    <a href="/docs/extensions/pg_session_jwt">The pg_session_jwt extension</a>
  </DocsList>
</InfoBlock>

Row-Level Security (RLS) policies for the Data API used to call the `pg_session_jwt` extension's `auth.*` functions. The `neon_auth` functions replace them. They are plain SQL functions that read the claims the Data API sets for each request, so they don't depend on the extension. This guide shows how to find the objects in your database that call the old functions, switch them over, and optionally drop the extension.

## Function mapping

| `pg_session_jwt` function                | Replacement                   | Returns                                       |
| ---------------------------------------- | ----------------------------- | --------------------------------------------- |
| `auth.user_id()`                         | `neon_auth.user_id()`         | `text`: the `sub` claim                       |
| `auth.uid()`                             | `neon_auth.uid()`             | `uuid`: the `sub` claim as a UUID             |
| `auth.session()`, `auth.jwt()`           | `neon_auth.jwt()`             | `jsonb`: all claims                           |
| `auth.organization()`                    | `neon_auth.organization()`    | `jsonb`: the `o` (active organization) claim  |
| `auth.organization_id()`                 | `neon_auth.organization_id()` | `uuid`: the `id` field of the `o` claim       |
| `auth.init()`, `auth.jwt_session_init()` | None                          | Only for the extension's own token validation |

There is no `neon_auth.session()` function: use `neon_auth.jwt()`. Keep the `(select ...)` wrapping your policies already use, for example `(select neon_auth.user_id())`, so that Postgres evaluates the function once per query instead of once per row.

### Behavior differences

- **No claims:** `neon_auth.jwt()` returns SQL `NULL` when the request has no claims. The extension's `auth.session()` and `auth.jwt()` return the JSON value `null` instead. A check such as `neon_auth.jwt() IS NULL` is true in that case, while `auth.jwt() IS NULL` is false. Expressions that read a claim, such as `neon_auth.jwt() ->> 'role'`, return `NULL` either way.
- **Invalid JSON:** if `request.jwt.claims` holds text that isn't valid JSON, the `neon_auth` functions raise `invalid input syntax for type json`, where the extension returns `NULL`. The Data API always sets valid JSON, so this only matters if your own code sets the setting.
- **UUID formats:** `neon_auth.uid()` and `neon_auth.organization_id()` accept UUIDs in uppercase or without hyphens and return them in the standard form. `neon_auth.user_id()` returns the `sub` claim exactly as the token has it.

## Before you start

1. **Check that the `neon_auth` functions exist.** Run this in the database:

   ```sql
   SELECT p.oid::regprocedure AS function_name
   FROM pg_catalog.pg_proc AS p
   JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
   WHERE n.nspname = 'neon_auth'
     AND p.proname IN ('user_id', 'uid', 'jwt', 'organization', 'organization_id');
   ```

   If it returns no rows, for example because you use another auth provider, create the functions with the snippet in [Not using Neon Auth?](/docs/data-api/access-control#not-using-neon-auth).

2. **Work on a branch first.** [Create a branch](/docs/manage/branches#create-a-branch) of your database, run the migration there, and test your app against it before you repeat the steps on your production branch.

3. **Connect as the owner of the objects**, for example `neondb_owner`. Only a table's owner can change its policies.

## Step 1: Find what calls the auth functions

Postgres tracks most objects that call a function, such as policies, views, column defaults, and functions written with a SQL-standard `BEGIN ATOMIC` body, but not the bodies of other functions, such as PL/pgSQL functions. Run all three queries in the same session, after this command:

```sql
SET search_path = pg_catalog;
```

With only `pg_catalog` on the `search_path`, Postgres shows every other function with its schema, such as `auth.user_id()`. Otherwise a policy can show `user_id()` without its schema, and the first query misses it.

Policies:

```sql
SELECT schemaname, tablename, policyname, qual, with_check
FROM pg_catalog.pg_policies
WHERE qual ~ '\mauth\.' OR with_check ~ '\mauth\.';
```

The `\m` in the pattern matches only at the start of a word, so the query finds `auth.user_id()` but not `neon_auth.user_id()`.

Every object that Postgres tracks as calling a function in the `auth` schema, including views, column defaults, `BEGIN ATOMIC` functions, and the policies from the first query:

```sql
SELECT pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid) AS dependent_object,
       d.refobjid::regprocedure AS uses_function
FROM pg_catalog.pg_depend AS d
JOIN pg_catalog.pg_proc AS p ON p.oid = d.refobjid
JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
WHERE d.refclassid = 'pg_catalog.pg_proc'::regclass
  AND n.nspname = 'auth'
  AND d.deptype = 'n'
ORDER BY 1;
```

Functions whose body calls the auth functions, such as PL/pgSQL functions and trigger functions. Postgres doesn't track these, so this query searches the text of each function body:

```sql
SELECT p.oid::regprocedure AS function_name
FROM pg_catalog.pg_proc AS p
JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname NOT IN ('auth', 'pg_catalog', 'information_schema')
  AND p.prosrc ~ '\mauth\.';
```

This text search finds calls written as `auth.`, not calls that leave out the schema and rely on the `search_path`, or SQL built at run time. Review your functions too. Also search your application code and migration files for `auth.` calls, so that the next migration doesn't bring the old functions back.

## Step 2: Switch each object

Run the changes in a transaction (`BEGIN;` ... `COMMIT;`), so that a mistake rolls everything back. The examples below use a `todos` table and replace `auth.user_id()`; replace the other functions the same way.

**Policies:** `ALTER POLICY` replaces the expressions you give it and keeps the rest of the policy. Copy `qual` and `with_check` from the first query in step 1, and change only the function name:

```sql
ALTER POLICY "Users can only see their own todos" ON public.todos
  USING ((select neon_auth.user_id()) = user_id)
  WITH CHECK ((select neon_auth.user_id()) = user_id);
```

**Views:** recreate the view with the same columns. `CREATE OR REPLACE VIEW` keeps the view's grants:

```sql
CREATE OR REPLACE VIEW public.my_todos AS
  SELECT id, task FROM public.todos WHERE user_id = neon_auth.user_id();
```

**Column defaults:**

```sql
ALTER TABLE public.todos ALTER COLUMN user_id SET DEFAULT neon_auth.user_id();
```

**Functions:** recreate each function from the second and third queries with `CREATE OR REPLACE FUNCTION`, with the same signature and the new function calls in its body.

When you're done, run the queries from step 1 again. They should return no rows.

<Admonition type="note" title="Drizzle ORM">
Drizzle's `authUid()` helper and `crudPolicy` generate `auth.user_id()`. Keep the extension while your schema uses them, or write those policies with your own SQL, for example ``read: sql`(select neon_auth.user_id() = ${table.userId})` ``.
</Admonition>

## Step 3: Drop the extension (optional)

Once nothing calls the auth functions, you can drop the extension. Don't add `CASCADE`:

```sql
DROP EXTENSION pg_session_jwt;
```

While a policy, view, or column default still uses one of the extension's functions, Postgres refuses with `cannot drop extension pg_session_jwt because other objects depend on it` and lists those objects. Switch them as in step 2 and try again. With `CASCADE`, Postgres would drop those policies and views instead, which can remove the protection on your tables.

Postgres doesn't check function bodies here. If a function from the third query in step 1 still calls an `auth.*` function, `DROP EXTENSION` succeeds, and that function fails later with `schema "auth" does not exist` when it runs.

Dropping the extension is optional. Once nothing in your database calls the `auth.*` functions, the installed extension doesn't affect the `neon_auth` functions.

## Known issue while both are in use

Enabling the Data API currently also installs the `pg_session_jwt` extension. While your database still calls its `auth.*` functions, a known issue in the extension ([pg_session_jwt#54](https://github.com/neondatabase/pg_session_jwt/issues/54)) can affect the `neon_auth` functions too. On a new database connection, the extension loads the first time an `auth.*` function runs. When that first call happens inside a `SECURITY DEFINER` function, loading the extension clears the request's claims. For the rest of that transaction, both the `auth.*` and the `neon_auth.*` functions see no claims. A policy that compares a column with the user ID then matches no rows, so the Data API returns an empty result (`200` with `[]`).

The `neon_auth` functions never load the extension. Once no policy or function in your database calls `auth.*`, including `SECURITY DEFINER` functions, the issue can't occur. Finish the migration rather than mixing the two sets of functions.

## Security

The `neon_auth` functions trust the `request.jwt.claims` setting, as the extension's functions do when you use the Data API. Scope policies that use them to the Data API roles, such as `TO authenticated, anonymous`, and set the claims only from verified tokens if your own backend calls the functions. See the warning at the end of [Not using Neon Auth?](/docs/data-api/access-control#not-using-neon-auth).

<NeedHelp/>
