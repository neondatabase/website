---
title: Passwordless auth
subtitle: Learn how to connect to Neon without a password
summary: >-
  Use the Neon CLI's `neon psql` command to open a `psql` session against any
  branch, role, and database in your project, without a connection string or a
  local psql install. It's the recommended alternative to the older
  `psql -h pg.neon.tech` passwordless auth flow, which connects only to the
  first database on the branch and is planned for deprecation in favor of `neon psql`.
enableTableOfContents: true
updatedOn: '2026-12-15T22:57:33.107Z'
---

<Admonition type="tip" title="Try neon psql instead">
The [Neon CLI](/docs/cli) offers a more capable way to open a `psql` session: [`neon psql`](/docs/cli/psql). It connects to any branch, role, and database in your project, works without a local `psql` install, and supports [pooled connections](/docs/connect/connection-pooling) and [time travel](/docs/postgres/backup-restore/time-travel-assist). The `psql -h pg.neon.tech` flow on this page is planned for deprecation in favor of it.

```bash
neon psql
```

To get a connection string instead of an interactive session, use [`neon connection-string`](/docs/cli/connection-string). For all the ways to connect, see [Connect to Neon](/docs/connect/connect-intro).
</Admonition>

Neon's `psql` passwordless auth feature helps you quickly authenticate a connection to Neon without providing a password.

The following instructions require a working installation of [psql](https://www.postgresql.org/download/), an interactive terminal for working with Postgres. For information about `psql`, refer to the [psql reference](https://www.postgresql.org/docs/15/app-psql.html), in the _PostgreSQL Documentation_.

To connect using Neon's `psql` passwordless auth feature:

1. In your terminal, run the following command:

   ```bash
   psql -h pg.neon.tech
   ```

   A response similar to the following is displayed:

   ```bash
   NOTICE:  Welcome to Neon!
   Authenticate by visiting (will expire in 2m):
    https://console.neon.tech/psql_session/cd6aebdc9fda9928
   ```

2. In your browser, navigate to the provided link. Log in to Neon if you are not already logged in. You are asked to select a Neon account and project (if you have multiple). If your project has more than one compute, you are also asked to select one.

   After confirming your selections, you are advised that you can return to your terminal or command window where information similar to the following is displayed:

   ```bash
   NOTICE:  Connecting to database.
   psql (17.2)
   SSL connection (protocol: TLSv1.3, cipher: TLS_AES_256_GCM_SHA384, compression: off, ALPN: postgresql)
   Type "help" for help.

   casey=>
   ```

   The passwordless auth feature connects to the first database created in the branch. To check the database you are connected to, issue this query:

   ```sql
   SELECT current_database();
    current_database
   ------------------
    neondb
   ```

   Switching databases from the `psql` prompt (using `\c <database_name>`, for example) after you have authenticated restarts the passwordless auth authentication process to authenticate a connection to the new database.

## Disabling passwordless auth

Passwordless auth through `psql -h pg.neon.tech` cannot be disabled per endpoint (`passwordless_access` in the API is not implemented), and rotating role passwords does not disable it. Connecting still requires Neon Console access to the project and explicit browser approval, so control access by limiting project members.

## Running queries

After establishing a connection, try running the following queries to validate your database connection:

```sql
CREATE TABLE my_table AS SELECT now();
SELECT * FROM my_table;
```

The following result set is returned:

```sql
SELECT 1
              now
-------------------------------
 2022-09-11 23:12:15.083565+00
(1 row)
```

<NeedHelp/>
