---
title: Connection errors
subtitle: Learn how to resolve connection errors
summary: >-
  Neon connection error troubleshooting reference maps named Postgres errors to
  root causes and fixes. Errors covered include SNI endpoint ID missing,
  password auth failures, Prisma P1001 cold-start timeouts, PgBouncer
  unsupported startup parameters, max_connections exhaustion, and DNS
  resolution failures. Use this page when a connection attempt returns a named
  error and you need the exact fix rather than general connection setup
  guidance.
enableTableOfContents: true
redirectFrom:
  - /docs/how-to-guides/connectivity-issues
  - /docs/connect/connectivity-issues
updatedOn: '2026-12-28T15:53:50.164Z'
---

This topic describes how to resolve connection errors you may encounter when using Neon. The errors covered include:

- [The endpoint ID is not specified](#the-endpoint-id-is-not-specified)
- [Password authentication failed for user](#password-authentication-failed-for-user)
- [Couldn't connect to compute node](#couldnt-connect-to-compute-node)
- [Can't reach database server](#cant-reach-database-server)
- [Port 5432 is blocked](#port-5432-is-blocked)
- [Error undefined: Database error](#error-undefined-database-error)
- [Terminating connection due to administrator command](#terminating-connection-due-to-administrator-command)
- [Unsupported startup parameter](#unsupported-startup-parameter)
- [You have exceeded the limit of concurrently active endpoints](#you-have-exceeded-the-limit-of-concurrently-active-endpoints)
- [Remaining connection slots are reserved for roles with the SUPERUSER attribute](#remaining-connection-slots-are-reserved-for-roles-with-the-superuser-attribute)
- [Relation not found](#relation-not-found)
- [cannot execute ... in a read-only transaction (SQLSTATE 25006)](#error-read-only-transaction)
- [Postgrex: DBConnection ConnectionError ssl send: closed](#postgrex-dbconnection-connectionerror-ssl-send-closed)
- [query_wait_timeout SSL connection has been closed unexpectedly](#querywaittimeout-ssl-connection-has-been-closed-unexpectedly)
- [Connection pool exhaustion](#connection-pool-exhaustion)
- [The request could not be authorized due to an internal error](#the-request-could-not-be-authorized-due-to-an-internal-error)
- [Terminating connection due to idle-in-transaction timeout](#terminating-connection-due-to-idle-in-transaction-timeout)
- [Could not extend file because project size limit has been exceeded](#could-not-extend-file-because-project-size-limit-has-been-exceeded)
- [Tables page can't reach the database](#tables-page-cant-reach-the-database)
- [DNS resolution issues](#dns-resolution-issues)

<Admonition type="info">
Connection problems are sometimes related to a system issue. To check for system issues, please refer to the [Neon status page](https://neonstatus.com/), or run [`neon incidents`](/docs/cli/incidents) from your terminal.  
</Admonition>

## The endpoint ID is not specified

With older clients and some native Postgres clients, you may receive the following error when attempting to connect to Neon:

```txt shouldWrap
ERROR: Endpoint ID is not specified. Either please upgrade the postgres client library (libpq) for SNI support or pass the endpoint ID (first part of the domain name) as a parameter: '?options=endpoint%3D<endpoint-id>'. See more at https://neon.com/sni
```

This error occurs if your client library or application does not support the **Server Name Indication (SNI)** mechanism in TLS.

Neon uses compute IDs (the first part of a Neon domain name) to route incoming connections. However, the Postgres wire protocol does not transfer domain name information, so Neon relies on the Server Name Indication (SNI) extension of the TLS protocol to do this.

SNI support was added to `libpq` (the official Postgres client library) in Postgres 14, which was released in September 2021. Clients that use your system's `libpq` library should work if your Postgres version is >= 14. On Linux and macOS, you can check Postgres version by running `pg_config --version`. On Windows, check the `libpq.dll` version in your Postgres installation's `bin` directory. Right-click on the file, select **Properties** > **Details**.

If a library or application upgrade does not help, there are several workarounds, described below, for providing the required domain name information when connecting to Neon.

### A. Pass the endpoint ID as an option

Neon supports a connection option named `endpoint`, which you can use to identify the compute you are connecting to. Specifically, you can add `options=endpoint%3D[endpoint_id]` as a parameter to your connection string, as shown in the example below. The `%3D` is a URL-encoded `=` sign. Replace `[endpoint_id]` with your compute's ID, which you can find in your Neon connection string. It looks similar to this: `ep-cool-darkness-123456`.

```txt shouldWrap
postgresql://[user]:[password]@[neon_hostname]/[dbname]?options=endpoint%3D[endpoint-id]
```

<Admonition type="note">
The `endpoint` connection option was previously named `project`. The `project` option is deprecated but remains supported for backward compatibility.
</Admonition>

The `endpoint` option works if your application or library permits it to be set. Not all of them do, especially in the case of GUI applications.

### B. Use libpq key=value syntax in the database field

If your application or client is based on `libpq` but you cannot upgrade the library, such as when the library is compiled inside of a an application, you can take advantage of the fact that `libpq` permits adding options to the database name. So, in addition to the database name, you can specify the `endpoint` option, as shown below. Replace `[endpoint_id]` with your compute's endpoint ID, which you can find in your Neon connection string. It looks similar to this: `ep-cool-darkness-123456`.

```txt
dbname=neondb options=endpoint=[endpoint_id]
```

### C. Set verify-full for golang-based clients

If your application or service uses golang Postgres clients like `pgx` and `lib/pg`, you can set `sslmode=verify-full`, which causes SNI information to be sent when you connect. Most likely, this behavior is not intended but happens inadvertently due to the golang's TLS library API design.

### D. Specify the endpoint ID in the password field

Another supported workaround involves specifying the endpoint ID in the password field. So, instead of specifying only your password, you provide a string consisting of the `endpoint` option and your password, separated by a semicolon (`;`) or dollar sign character (`$`), as shown in the examples below. Replace `[endpoint_id]` with your compute's endpoint ID, which you can find in your Neon connection string. It looks similar to this: `ep-cool-darkness-123456`.

```txt
endpoint=<endpoint_id>;<password>
```

or

```txt
endpoint=<endpoint_id>$<password>
```

Example, for a client that doesn't send SNI:

```txt
postgresql://alex:endpoint=ep-cool-darkness-123456;AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require
```

<Admonition type="note">
Using a dollar sign (`$`) character as a separator may be required if a semicolon (`;`) is not a permitted character in a password field. For example, the [AWS Database Migration Service (DMS)](https://aws.amazon.com/dms/) does not permit a semicolon character in the **Password** field when defining connection details for database endpoints.
</Admonition>

This approach causes the authentication method to be downgraded from `scram-sha-256` (never transfers a plain text password) to `password` (transfers a plain text password). However, the connection is still TLS-encrypted, so the level of security is equivalent to the security provided by `https` websites as long as you use `sslmode=verify-full`. Channel binding doesn't work with this method: with `channel_binding=require`, the client refuses to send the password. We intend to deprecate this option when most libraries and applications provide SNI support.

### Which endpoint ID Neon uses

If a connection names a compute in more than one way, Neon applies these rules:

- If the hostname your client sends through SNI and the `endpoint` option point to different computes, Neon rejects the connection with this error. The deprecated `project` option gets the same check.

  ```txt shouldWrap
  ERROR: Inconsistent project name inferred from SNI ('ep-cool-darkness-123456') and project option ('ep-other-name-654321').
  ```

- If you set both the `endpoint` and `project` options, Neon ignores both. Set only one.
- Neon reads an endpoint ID from the password field only when neither the hostname nor a connection option identifies your compute. If your client sends your Neon hostname through SNI, Neon checks the whole field as your password, `endpoint=<endpoint_id>;` prefix included. Because the prefix isn't part of your password, the connection fails with `password authentication failed`. Use the password field workaround only with clients that don't support SNI.

### Libraries

Clients on the [list of drivers](https://wiki.postgresql.org/wiki/List_of_drivers) on the PostgreSQL community wiki that use your system's `libpq` library should work if your `libpq` version is >= 14.

Neon has tested the following drivers for SNI support:

| Driver            | Language   | SNI Support | Notes                                                                                                                                             |
| ----------------- | ---------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| npgsql            | C#         | &check;     |                                                                                                                                                   |
| Postgrex          | Elixir     | &check;     | [Requires ssl_opts with server_name_indication](/docs/guides/elixir-ecto#configure-ecto)                                                          |
| github.com/lib/pq | Go         | &check;     | Supported with macOS Build 436, Windows Build 202, and Ubuntu 20, 21 and 22 (Deprecated, use pgx instead)                                         |
| pgx               | Go         | &check;     | Recommended driver for Go. SNI support available in v5.0.0-beta.3 and later                                                                       |
| go-pg             | Go         | &check;     | requires `verify-full` mode                                                                                                                       |
| JDBC              | Java       | &check;     |                                                                                                                                                   |
| node-postgres     | JavaScript | &check;     | Requires the `ssl: {'sslmode': 'require'}` option                                                                                                 |
| postgres.js       | JavaScript | &check;     | Requires the `ssl: 'require'` option                                                                                                              |
| asyncpg           | Python     | &check;     |                                                                                                                                                   |
| pg8000            | Python     | &check;     | Requires [scramp >= v1.4.3](https://pypi.org/project/scramp/), which is included in [pg8000 v1.29.3](https://pypi.org/project/pg8000/) and higher |
| PostgresClientKit | Swift      | &#x2717;    |                                                                                                                                                   |
| PostgresNIO       | Swift      | &check;     |                                                                                                                                                   |
| postgresql-client | TypeScript | &check;     |                                                                                                                                                   |

## Password authentication failed for user

The following error is often the result of an incorrectly defined connection information, or the driver you are using does not support Server Name Indication (SNI).

```text shouldWrap
ERROR:  password authentication failed for user '<user_name>' connection to server at "ep-billowing-fun-123456.us-west-2.aws.neon.tech" (12.345.67.89), port 5432 failed: ERROR:  connection is insecure (try using `sslmode=require`)
```

Check your connection to see if it is defined correctly. Your Neon connection string can be obtained by clicking the **Connect** button in the Console nav to open the **Connect to your branch** modal. It appears similar to this:

```text shouldWrap
postgresql://[user]:[password]@[neon_hostname]/[dbname]
```

For clients or applications that require specifying connection parameters such as user, password, and hostname separately, the values in a Neon connection string correspond to the following:

- **User**: `daniel`
- **Password**: `f74wh99w398H`
- **Hostname**: `ep-white-morning-123456.us-east-2.aws.neon.tech`
- **Port number**: `5432` (Neon uses default Postgres port, `5432`, and is therefore not included in the connection string)
- **Database name**: `neondb` (`neondb` is the ready-to-use database created with each Neon project. Your database name may differ.)

You get the same error when the endpoint ID in your hostname doesn't exist, for example because of a typo. Neon doesn't tell you the endpoint is unknown, so the error looks like a wrong password. Before you reset your password, check the endpoint ID, the first part of the hostname (`ep-white-morning-123456` in the example above). Copy the connection string from the **Connect to your branch** modal instead of typing it. Characters such as `0` and `o`, or `1` and `l`, are easy to mix up.

If you find that your connection string is defined correctly, see the instructions regarding SNI support outlined in the preceding section: [The endpoint ID is not specified](#the-endpoint-id-is-not-specified).

## Couldn't connect to compute node

This error arises when the Neon proxy, which accepts and handles connections from clients that use the Postgres protocol, fails to establish a connection with your compute. This issue sometimes occurs due to repeated connection attempts during the compute's restart phase after it has been idle due to [scale to zero](/docs/reference/glossary#scale-to-zero). The transition from an idle to an active state only takes a few hundred milliseconds.

Consider these recommended steps:

- Visit the [Neon status page](https://neonstatus.com/) to ensure there are no ongoing issues.
- Pause for a short period to allow your compute to restart, then try reconnecting.
- Try [connecting with psql](/docs/connect/query-with-psql-editor) to see if a connection can be established.
- Review the strategies in [Connection latency and timeouts](/docs/connect/connection-latency) for avoiding connection issues due to compute startup time.

If the connection issue persists, please reach out to [Support](/docs/introduction/support).

## Can't reach database server

This error is sometimes encountered when using Prisma Client with Neon.

```text shouldWrap
Error: P1001: Can't reach database server at `ep-white-thunder-826300.us-east-2.aws.neon.tech`:`5432`
Please make sure your database server is running at `ep-white-thunder-826300.us-east-2.aws.neon.tech`:`5432`.
```

A compute in Neon has two main states: **Active** and **Idle**. Active means that Postgres is currently running. If there are no active queries for 5 minutes, the activity monitor gracefully places the compute into an idle state to reduce compute usage.

When you connect to an idle compute, Neon automatically activates it. Activation typically happens within a few seconds. If the error above is reported, it most likely means that the Prisma query engine timed out before your Neon compute was activated. For dealing with this connection timeout scenario, refer to the [Troubleshooting section](/docs/guides/prisma#troubleshooting) of our Prisma guide. Our [connection latency and timeout](/docs/connect/connection-latency) documentation may also be useful in addressing this issue.

## Port 5432 is blocked

Some networks, such as office, school, or ISP networks, block outbound traffic on port 5432. That's the port Neon uses for standard Postgres connections. On these networks, those connections time out or fail with errors like Prisma's `P1001: Can't reach database server`.

You can still reach Neon on port 443:

- **Application queries:** use the [Neon serverless driver](/docs/serverless/serverless-driver) from JavaScript or TypeScript. It sends queries over HTTPS, or over secure WebSockets when you use `Pool` or `Client`. Both use port 443.
- **One-off SQL and schema changes:** run them in the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) in the Neon Console.

Tools that open a standard Postgres connection, such as `psql`, `pg_dump`, and most migration tools, still need port 5432. Run them from a network that allows it, such as a CI runner or a cloud VM.

## Error undefined: Database error

This error is sometimes encountered when using Prisma Migrate with Neon.

```text
Error undefined: Database error
Error querying the database: db error: ERROR: prepared statement
"s0" already exists
```

Prisma Migrate requires a direct connection to the database. It does not support a pooled connection with PgBouncer, which is the connection pooler used by Neon. Attempting to run Prisma Migrate commands, such as `prisma migrate dev`, with a pooled connection causes this error. To resolve this issue, use the direct connection for Prisma Migrate. See [Why two connection strings?](/docs/guides/prisma#why-two-connection-strings) in our Prisma guide.

## Terminating connection due to administrator command

The `terminating connection due to administrator command` error is typically encountered when running a query from a connection that has sat idle long enough for the compute to suspend due to inactivity. Neon automatically suspends a compute after 5 minutes of inactivity, by default. You can reproduce this error by connecting to your database from an application or client such as `psql`, letting the connection remain idle until the compute suspends, and then running a query from the same connection.

If you encounter this error, you can try adjusting the timing of your query or reestablishing the connection before running the query. Alternatively, if you are on a paid plan, you can disable scale to zero. For instructions, see [Configuring scale to zero for Neon computes](/docs/guides/scale-to-zero-guide). [Free plan](/docs/introduction/plans) users cannot disable scale to zero.

## Unsupported startup parameter

This error is reported in two variations:

```text
unsupported startup parameter: <...>
```

```text
unsupported startup parameter in options: <...>
```

In both variations, the message ends with: `Please use unpooled connection or remove this parameter from the startup package. More details: https://neon.com/docs/connect/connection-errors#unsupported-startup-parameter`.

The error occurs when using a pooled Neon connection string with startup options that are not supported by PgBouncer. PgBouncer allows only startup parameters it can keep track of in startup packets. These include: `client_encoding`, `DateStyle`, `TimeZone`, `standard_conforming_strings`, `application_name`, `IntervalStyle`, and `default_transaction_read_only`. See **track_extra_parameters**, in the [PgBouncer documentation](https://www.pgbouncer.org/config.html#track_extra_parameters). To resolve this error, you can either remove the unsupported parameter from your connection string or use an unpooled Neon connection string. For information about pooled and unpooled connections in Neon, see [Connection pooling](/docs/connect/connection-pooling).

## You have exceeded the limit of concurrently active endpoints

This error can also appear as: `active endpoints limit exceeded`.

Neon limits [concurrently active computes](/docs/reference/glossary#concurrently-active-compute-limit) to prevent resource exhaustion. When you exceed the limit, additional computes beyond the limit will remain suspended and you will see this error when attempting to connect to them. You can suspend other active computes and try again. Alternatively, if you encounter this error often, you can request a limit increase. Scale plan users can [request a limit increase](/docs/introduction/support#request-a-limit-increase) from the console.

## Remaining connection slots are reserved for roles with the SUPERUSER attribute

This error (SQLSTATE `53300`, `too_many_connections`) occurs when the maximum number of simultaneous database connections, defined by the Postgres `max_connections` setting, is reached. The limit depends on your compute size. See [How to size your compute](/docs/manage/computes#how-to-size-your-compute).

When every connection slot is in use, new connections fail on both the direct and the pooled connection string, because the pooler also needs a Postgres connection. You can't connect to close the idle sessions yourself. To get back in, [restart the compute](/docs/manage/computes#restart-a-compute) from the Console or with the API. A restart closes all connections.

To keep the error from coming back, you have several options:

- Set `idle_in_transaction_session_timeout` or `idle_session_timeout` so Postgres closes abandoned sessions. You can set them for a role or database, or for the whole compute with the Neon API. See [Configure Postgres parameters for a compute](/docs/reference/compatibility#configure-postgres-parameters-for-a-compute).
- Find and remove long-running or idle connections. See [Find long-running or idle connections](/docs/postgresql/query-reference#find-long-running-or-idle-connections).
- Use a larger compute, with a higher `max_connections` configuration. See [How to size your compute](/docs/manage/computes#how-to-size-your-compute).
- Enable [connection pooling](/docs/connect/connection-pooling).

If you are already using connection pooling, you may need to reach out to Neon Support to request a higher `default_pool_size` setting for PgBouncer. See [Neon PgBouncer configuration settings for more information](/docs/connect/connection-pooling#neon-pgbouncer-configuration-settings).

## Relation not found

This error is often encountered when attempting to set the Postgres `search_path` session variable using a `SET search_path` statement over a pooled connection. For more information and workarounds, please see [Connection pooling in transaction mode](/docs/connect/connection-pooling#connection-pooling-in-transaction-mode).

## cannot execute ... in a read-only transaction (SQLSTATE 25006) (#error-read-only-transaction)

You attempted a write (`INSERT`, `UPDATE`, `DELETE`, `MERGE`, `COPY ... FROM`, or DDL such as `CREATE`, `ALTER`, `DROP`, or `TRUNCATE`) in a transaction that Postgres treats as read-only. The error looks like this:

```text
ERROR: cannot execute INSERT in a read-only transaction (SQLSTATE 25006)
```

Postgres raises this error (error code `25006`, `read_only_sql_transaction`) in three situations:

**1. You're connected to a read replica.** A [read replica](/docs/introduction/read-replicas) runs on a compute in recovery, which forces every transaction to be read-only. This is the most common cause. Writes must go to your read/write (primary) compute.

- Confirm which compute you're connected to. If your connection string points at a read replica compute, switch to your read/write compute for writes.
- If your framework routes reads and writes separately, make sure write and transaction queries target the primary. See [Use read replicas with Prisma](/docs/guides/read-replica-prisma) for an example.
- You can check whether the current connection is a replica by running `SELECT pg_is_in_recovery();`. A result of `t` means you're on a read replica.

**2. The session or transaction was set read-only.** An explicit `BEGIN TRANSACTION READ ONLY`, `SET TRANSACTION READ ONLY`, or `SET default_transaction_read_only = on` makes writes fail with this error.

- Check the setting with `SHOW default_transaction_read_only;`. If it's `on`, reset it with `RESET default_transaction_read_only;` (or `SET default_transaction_read_only = off;`).
- Prefer scoping read-only mode to individual transactions (`BEGIN TRANSACTION READ ONLY`) rather than setting it at the session, database, or role level.

**3. A pooled connection inherited a read-only setting from a previous session.** Neon's [pooled connection](/docs/connect/connection-pooling) uses PgBouncer in transaction mode, where backend connections are reused across clients. If one client sets `default_transaction_read_only = on` (or `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY`) and doesn't reset it, a later client that reuses the same backend can inherit the read-only state and hit this error intermittently.

- Audit your application code, migrations, and scheduled jobs for session-level `SET default_transaction_read_only` or `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY`. Replace them with transaction-scoped `BEGIN TRANSACTION READ ONLY`, or run `RESET default_transaction_read_only` / `DISCARD ALL` before returning the connection.
- Run schema migrations, `pg_dump`, `pg_restore`, and other administrative tasks over a [direct (unpooled) connection string](/docs/connect/connection-pooling#when-to-use-pooled-vs-direct-connections) so session state can't leak into the pool. Note that the pooled endpoint does not route you to a read replica; it targets your read/write compute.

## Postgrex: DBConnection ConnectionError ssl send: closed

Postgrex has an `:idle_interval` connection parameter that defines an interval for pinging connections after a period of inactivity. The default setting is `1000ms`. If you rely on Neon's [Scale to Zero](/docs/introduction/scale-to-zero) feature (auto-suspend) to scale your compute to zero when your database is not active, this setting will prevent that and you may encounter a `(DBConnection.ConnectionError) ssl send: closed (ecto_sql 3.12.0)` error as a result. As a workaround, you can set the interval to a higher value to allow your Neon compute to suspend. For example:

```elixir
config :app_name, AppName.Repo
  # normal connection options
  ...
  idle_interval:
:timer.hours(24)
```

For additional details, refer to this discussion on our Discord server: [Compute not suspended due to Postgrex idle_interval setting](https://discord.com/channels/1176467419317940276/1295401751574351923/1295419826319265903)

## query_wait_timeout SSL connection has been closed unexpectedly

The `query_wait_timeout` setting is a PgBouncer configuration option that determines the maximum time a query can wait in the queue before being executed. Neon’s default value for this setting is **120 seconds**. If a query exceeds this timeout while in the queue, it will not be executed. For more details about this setting, refer to [Neon PgBouncer configuration settings](/docs/connect/connection-pooling#neon-pgbouncer-configuration-settings).

To avoid this error, we recommend reviewing your workload. If it includes batch processing with `UPDATE` or `INSERT` statements, review their performance. Slow queries may be the root cause. Try optimizing these queries to reduce execution time, which can help prevent them from exceeding the timeout.

Alternatively, Neon can increase the `query_wait_timeout` value for you, but this is not typically recommended, as increasing the timeout can lead to higher latency or blocked queries under heavy workloads.

## Connection pool exhaustion

When an application runs out of database connections, requests fail or hang, often on several endpoints at once. The error your client gets tells you which limit you hit:

| Error                                                                                               | Connection string | Cause                                                                               | What to do                                                                                                                                |
| --------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `remaining connection slots are reserved for roles with the SUPERUSER attribute` (SQLSTATE `53300`) | Direct or pooled  | The compute's `max_connections` is full                                             | See [Remaining connection slots are reserved](#remaining-connection-slots-are-reserved-for-roles-with-the-superuser-attribute)            |
| `query_wait_timeout` (SQLSTATE `08P01`)                                                             | Pooled            | Every connection in the pool for that user and database stayed busy for 120 seconds | Keep transactions short, or use a larger compute. See [query_wait_timeout](#querywaittimeout-ssl-connection-has-been-closed-unexpectedly) |
| `no more connections allowed (max_client_conn)`                                                     | Pooled            | 10,000 client connections to the pooler                                             | Close leaked connections, use a client-side pool, or run fewer application instances                                                      |
| `too many connections for role "<role>"` (SQLSTATE `53300`)                                         | Direct            | The role's own `CONNECTION LIMIT`, not the compute's limit                          | Raise the limit with `ALTER ROLE <role> CONNECTION LIMIT <n>;`, or remove it with `-1`                                                    |

On the pooled connection string, a role at its `CONNECTION LIMIT` doesn't fail right away. Its queries wait in the pooler's queue and then fail with `query_wait_timeout`.

The pooler limits, and the compute size that sets each one, are in [Connection limits](/docs/connect/connection-pooling#connection-limits).

### Find what's holding connections

Count sessions by user, database, and state, and compare the total with `SHOW max_connections;`:

```sql
SELECT usename, datname, state, count(*)
FROM pg_stat_activity
GROUP BY usename, datname, state
ORDER BY count(*) DESC;
```

The pooler keeps a separate pool for each user and database pair, so one busy pair can fill its pool while others still have room. Many sessions in the `idle in transaction` state usually mean the application opens transactions and doesn't finish them. The [Monitoring page](/docs/introduction/monitoring-page#postgres-connections-count) graphs connections over time, and its [pooler graphs](/docs/introduction/monitoring-page#pooler-client-connections) show clients waiting for a pool connection.

### Common causes

- **Connections that are never released.** Return each client to its pool, even when a query throws:

  ```javascript
  const client = await pool.connect();
  try {
    await client.query('SELECT * FROM users');
  } finally {
    client.release();
  }
  ```

- **A large client-side pool in every serverless instance.** Each instance multiplies its pool size, so keep it at 1 or 2 per instance and let the pooler share connections. See [Serverless connection pooling](/docs/guides/serverless-connection-pooling).
- **A direct connection string in the application.** Use the pooled connection string, with `-pooler` in the hostname. See [Choose a connection](/docs/connect/connection-pooling#choose-a-connection).
- **Long or abandoned transactions.** They hold a pool connection until they end. Set `idle_in_transaction_session_timeout` so Postgres closes abandoned ones. See [Terminating connection due to idle-in-transaction timeout](#terminating-connection-due-to-idle-in-transaction-timeout).
- **A compute that's too small for the workload.** A larger compute raises both `max_connections` and the pool size. See [Connection limits without connection pooling](/docs/connect/connection-pooling#connection-limits-without-connection-pooling).

## The request could not be authorized due to an internal error

This error page in the Neon Console is most often the result of attempting to access a Neon project in one browser window after you've have logged in under a different Neon user account from another browser window. The error occurs because the currently logged in Neon user account does not have access to the Neon project. To avoid this issue, ensure that you're logged in with a Neon user account that has access to the Neon project you're trying to access.

## Terminating connection due to idle-in-transaction timeout

This error occurs when a session remains idle within an open transaction for longer than the specified timeout period. By default, the `idle_in_transaction_session_timeout` setting is set to `5min` (300,000 milliseconds). This timeout helps prevent idle sessions from holding locks or contributing to table bloat.

If you encounter this error, you can adjust the `idle_in_transaction_session_timeout` setting to a higher value or disable it entirely by setting it to `0`. Below are ways to change this setting:

1. Change at the session level: `SET idle_in_transaction_session_timeout = 0;`

2. Change at the database level: `ALTER DATABASE <dbname> SET idle_in_transaction_session_timeout = 0;` (replace `<dbname>` with the name of your database)

3. Change at the role level: `ALTER ROLE <role> SET idle_in_transaction_session_timeout = 0;` (replace `<role>` with the name of the user role)

Be aware that leaving transactions idle for extended periods can prevent vacuuming and increase the number of open connections. Please use caution and consider only changing the value temporarily, as needed.

## Could not extend file because project size limit has been exceeded

You may see this error when a write fails because your project has reached its storage limit. The message shows the limit in MB, for example:

```txt shouldWrap
ERROR: could not extend file because project size limit (1024 MB) has been exceeded
HINT: This limit is defined externally by the project size limit, and internally by neon.max_cluster_size GUC
```

Older computes print `cluster size limit` instead of `project size limit`. Both mean the same thing.

On the Free plan, writes that add data, such as inserts and updates, fail once a project reaches its storage limit. Your compute stays available, so you can still run read queries and export your data. To write again, delete data and run `VACUUM`, drop tables you don't need, or [upgrade to a paid plan](/docs/introduction/manage-billing#change-your-plan). For the Free plan storage limits, see [Plans](/docs/introduction/plans).

If the error persists after an upgrade, restart your compute. See [Restart a compute](/docs/manage/computes#restart-a-compute).

## Tables page can't reach the database

This error appears on the **Tables** page in the Neon Console when the Console's request to your compute doesn't complete. The page shows it under **Couldn't load schemas** in the sidebar or **Couldn't load table** in the grid, with a **Retry** button:

```text
The browser couldn’t reach the database. Check your connection and try again.
```

The most common causes, in order, are:

- **The compute is starting up.** If your compute is suspended after [scale to zero](/docs/introduction/scale-to-zero), the first request can fail before the compute is ready. Wait a second or two and click **Retry**. The second request usually succeeds. You can confirm the compute state on the **Branches** page, where a suspended compute shows as **Idle**. See [Couldn't connect to compute node](#couldnt-connect-to-compute-node) for more on cold-start timing.
- **A browser extension is blocking the request.** Ad-blockers, privacy extensions, and corporate browser security tools sometimes block requests to `*.neon.tech`. Open the Console in an incognito window with extensions disabled, or temporarily disable extensions like uBlock Origin or Privacy Badger on `console.neon.tech` and reload. Check the browser's developer console (**F12 → Network**) for blocked requests to `neon.tech` hosts.
- **IP Allow is rejecting your connection.** If you've configured an [IP Allow](/docs/manage/projects#configure-ip-allow) list (Scale plan), the Tables page connects from the IP address you're browsing from, so the request is rejected when that address isn't on the allowlist. Add your current IP address under **Settings → Networking**, or if you only need IP Allow on protected branches, enable **Restrict IP access to protected branches only** so queries against development branches still work.
- **A DNS resolution issue.** Some networks fail to resolve compute hostnames. See [DNS resolution issues](#dns-resolution-issues) below to test and resolve this.
- **A transient backend error.** If none of the above explain it, check the [Neon status page](https://neonstatus.com/) for ongoing incidents.

## DNS resolution issues

Some users encounter DNS resolution failures when connecting to their Neon database. These issues are often reported when using the **Tables** page in the Neon Console, where they appear as a [Tables page can't reach the database](#tables-page-cant-reach-the-database) error.

With the [Neon serverless driver](/docs/serverless/serverless-driver), a failed HTTP request to your database appears as an error like this:

```txt shouldWrap
NeonDbError: Error connecting to database: TypeError: Failed to fetch
```

The text after `Error connecting to database:` comes from the underlying network request, so it varies by runtime. For example, Node.js reports `TypeError: fetch failed`. A DNS resolution failure is one possible cause. Run the checks below to rule it in or out.

To check for a DNS resolution issue, you can run `nslookup` on your Neon hostname, which is the part of your Neon database [connection string](/docs/reference/glossary#connection-string) starting with your endpoint ID (for example, `ep-cool-darkness-a1b2c3d4`) and ending with `neon.tech`. For example:

```bash shouldWrap
nslookup ep-cool-darkness-a1b2c3d4.ap-southeast-1.aws.neon.tech
```

If the Neon hostname resolves correctly, you'll see output similar to this:

```bash
nslookup ep-cool-darkness-a1b2c3d4.ap-southeast-1.aws.neon.tech
Server:		192.168.2.1
Address:	192.168.2.1#53

Non-authoritative answer:
ep-cool-darkness-a1b2c3d4.ap-southeast-1.aws.neon.tech	canonical name = ap-southeast-1.aws.neon.tech.
Name:	ap-southeast-1.aws.neon.tech
Address: 203.0.113.10
Name:	ap-southeast-1.aws.neon.tech
Address: 203.0.113.20
Name:	ap-southeast-1.aws.neon.tech
Address: 203.0.113.30
```

If the hostname does not resolve, you might see an error like this, where the DNS query is refused:

```bash shouldWrap
** server can't find ep-cool-darkness-a1b2c3d4.ap-southeast-1.aws.neon.tech: REFUSED
```

To verify that it's a DNS resolution issue, run the following test using a public DNS resolver, such as Google DNS:

```bash
nslookup ep-cool-darkness-a1b2c3d4.ap-southeast-1.aws.neon.tech 8.8.8.8
```

If this succeeds, it's very likely a DNS resolution issue.

**Cause**

Failure to resolve the Neon hostname can happen for different reasons:

- Regional DNS caching or propagation delays
- Restrictive or misconfigured DNS resolvers (such as those provided by your ISP)
- System-wide web proxy settings that interfere with DNS resolution

**Workarounds**

1. **Using a Public DNS Resolver**
   - Google DNS: 8.8.8.8, 8.8.4.4
   - Cloudflare DNS: 1.1.1.1, 1.0.0.1

   These can be changed at:
   - OS level (macOS, Windows, Linux)
   - Router level
   - Mobile device network settings
   - Android Private DNS (configure a trusted provider such as `dns.google` or `1dot1dot1dot1.cloudflare-dns.com`)

   To change your DNS configuration at the OS level:
   - **macOS**: System Settings → Network → Wi-Fi → Details → DNS
   - **Windows**: Control Panel → Network and Internet → Network Connections → Right-click your connection → Properties → Internet Protocol Version 4 (TCP/IPv4)
   - **Linux**: Edit `/etc/resolv.conf` or configure your network manager (for example, NetworkManager, Netplan)

   This article provides detailed instructions: [How to Turn on Private DNS Mode](https://trendlife.com/en-us/blog/how-to-turn-on-private-dns-mode)

2. **Disable system-wide web proxies**

   If you’re using a proxy configured at the OS level, it may interfere with DNS lookups. To check and disable system proxy settings:
   - **macOS**: System Settings → Network → Wi-Fi → Details → Proxies. Uncheck any active proxy options (for example, "Web Proxy (HTTP)", "Secure Web Proxy (HTTPS)")
   - **Windows**: Settings → Network & Internet → Proxy. Turn off "Use a proxy server" if it's enabled
   - **Linux**: Check your environment variables (for example, `http_proxy`, `https_proxy`) and system settings under Network/Proxy.

3. **Using a VPN**

   Using a VPN routes DNS queries through a different resolver and often bypasses the issue entirely.

<NeedHelp/>
