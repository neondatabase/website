---
title: Connect from any application
subtitle: Learn how to connect to Neon from any application
summary: >-
  Neon connection strings are generated in the Neon Console by selecting a
  branch, compute, database, and role. Use the pooled endpoint (append
  `-pooler`) for higher concurrency, or the direct endpoint on port 5432 when
  your driver requires a native connection. A serverless driver enables
  WebSocket and HTTP for edge runtimes where TCP is unavailable.
enableTableOfContents: true
redirectFrom:
  - /docs/connect/connection-string
  - /docs/introduction/connection-string
  - /docs/connect/connection-details
updatedOn: '2026-12-29T21:26:10.953Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<p>Where to find database connections details</p>
<p>Where to find example connection snippets</p>
<p>Protocols supported by Neon</p>
</DocsList>

<DocsList title="Related topics" theme="docs">
<a href="/docs/connect/choose-connection">Choosing a driver and connection type</a>
<a href="/docs/local/vscode-extension">Neon VS Code Extension</a>
<a href="/docs/connect/connect-securely">Connect to Neon securely</a>
<a href="/docs/connect/connection-pooling">Connection pooling</a>
<a href="/docs/connect/query-with-psql-editor">Connect with psql</a>
</DocsList>
</InfoBlock>

You can connect to your Neon database from any application. The standard method is to copy your [connection string](#get-a-connection-string-from-the-neon-console) from the Neon console and use it in your app or client. For a streamlined development experience, you can also use the [Neon VS Code extension](#connect-with-the-neon-vs-code-extension) to manage connections, browse schemas, and run queries directly in your editor.

<Admonition type="important">
You are responsible for maintaining the records and associations of any connection strings in your environment and systems.
</Admonition>

## Get a connection string from the Neon console

When connecting to Neon from an application or client, you connect to a database in your Neon project. In Neon, a database belongs to a branch, which may be the default branch of your project (`main`) or a child branch.

You can find the connection details for your database by clicking the **Connect** button in the Console nav. This opens the **Connect to your branch** modal. Select a branch, a compute, a database, and a role. A connection string is constructed for you.

![Connection details modal](/docs/connect/connect_to_branch_modal.png)

Neon supports both pooled and direct connections to your database. Neon's connection pooler supports a higher number of concurrent connections, so we provide pooled connection details in the **Connect to your branch** modal by default, which adds a `-pooler` option to your connection string. If needed, you can get direct database connection details from the modal disabling the **Connection pooling** toggle. For more information about pooled connections, see [Connection pooling](/docs/connect/connection-pooling).

A Neon connection string includes the role, password, hostname, and database name.

```text
postgresql://alex:AbC123dEf@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
             ^    ^         ^                         ^                              ^
       role -|    |         |- hostname               |- pooler option               |- database
                  |
                  |- password
```

<Admonition type="note">
The hostname includes the ID of the compute, which has an `ep-` prefix: `ep-cool-darkness-123456`. For more information about Neon connection strings, see [connection string](/docs/reference/glossary#connection-string).
</Admonition>

You can use the details from the **Connect to your branch** modal to configure your database connection. For example, you might place the connection details in an `.env` file, assign the connection string to a variable, or pass the connection string on the command-line.

**.env file**

```text
PGHOST=ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech
PGDATABASE=dbname
PGUSER=alex
PGPASSWORD=AbC123dEf
PGPORT=5432
```

**Variable (`DATABASE_URL`)**

Most frameworks read the connection string from a `DATABASE_URL` environment variable. The connection string you copy from the **Connect** modal _is_ your `DATABASE_URL`. Assign it as-is:

```text shouldWrap
DATABASE_URL="postgresql://alex:AbC123dEf@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
```

**Command-line**

```bash shouldWrap
psql "postgresql://alex:AbC123dEf@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
```

<Admonition type="note">
Neon requires that all connections use SSL/TLS encryption, but you can increase the level of protection by configuring the `sslmode` option. For more information, see [Connect to Neon securely](/docs/connect/connect-securely).
</Admonition>

### Get a connection string from the CLI

If you prefer the terminal, the Neon CLI returns the same connection string with the [`neon connection-string`](/docs/cli/connection-string) command:

```bash
neon connection-string
```

Pass a branch name as a positional argument, and use `--database-name`, `--role-name`, or `--pooled` to control the output. This is handy when you want to assign the result to an environment variable such as `DATABASE_URL` in a script.

No project yet? Create one, then write its `DATABASE_URL` to `.env.local` (or to `.env` if you already have one). `--no-secrets` keeps the connection string out of the terminal output. Use the project ID that the first command prints:

```bash
neon projects create --name my-project --no-secrets
neon env pull -e DATABASE_URL --project-id <project-id>
```

## Connect with the Neon VS Code extension

The [Neon VS Code extension](/docs/local/vscode-extension) lets you connect to any Neon branch and manage your database directly in your IDE. Available for VS Code, Cursor, and other VS Code-compatible editors, this extension lets you:

- Connect to any Neon project and branch with automatic detection of connection strings in your workspace
- Copy connection strings directly to your `.env` file
- Browse database schemas, run SQL queries, and edit table data
- Create and manage branches directly from your editor
- Enable AI-powered database features with automatic MCP Server configuration

The extension provides a streamlined workflow for working with Neon during development without leaving your editor.

## Where can I find my password?

It's included in your Neon connection string. Click the **Connect** button in the Console nav to open the **Connect to your branch** modal.

### Save your connection details to 1Password

If you have a [1Password](https://1password.com/) browser extension, you can save your database connection details to 1Password directly from the Neon Console. Click **Connect** in the Console nav, then click **Save in 1Password**.

![1Password button on connection modal](/docs/connect/1_password_button.png)

## What port does Neon use?

Neon uses the default Postgres port, `5432`.

## How do I connect my application using the connection string?

Save the connection string as an environment variable (commonly `DATABASE_URL`), then read it from your code and pass it to a Postgres driver. Neon speaks the standard Postgres wire protocol, so any Postgres client works: `pg`, `psycopg2`, `psql`, Prisma, Drizzle, SQLAlchemy, and others.

<CodeTabs labels={["Node.js (pg)", "Node.js (neon)", "Python (psycopg2)", "psql"]}>

```javascript
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [1]);
```

```javascript
// Best for serverless and edge runtimes
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const rows = await sql`SELECT * FROM users WHERE id = ${1}`;
```

```python
import os
import psycopg2

conn = psycopg2.connect(os.environ["DATABASE_URL"])
```

```bash
psql "$DATABASE_URL"
```

</CodeTabs>

Read the string from the environment rather than hardcoding it in source, which is a common source of credential leaks. For Prisma, Drizzle, SQLAlchemy, and other ORMs, see the [frameworks](/docs/get-started/frameworks) and [languages](/docs/get-started/languages) guides.

### Connection examples in the Console

The **Connect to your branch** modal provides connection examples for different frameworks and languages, constructed for the branch, database, and role that you select.

![Language and framework connection examples](/docs/connect/code_connection_examples.png)

## Network protocol support

Neon projects provisioned on AWS support both [IPv4](https://en.wikipedia.org/wiki/Internet_Protocol_version_4) and [IPv6](https://en.wikipedia.org/wiki/IPv6) addresses. Neon projects provisioned on Azure support IPv4.

Additionally, Neon provides a low-latency serverless driver that supports connections over WebSockets and HTTP. Great for serverless or edge environments where connections over TCP may not be not supported. For further information, refer to our [Neon serverless driver](/docs/serverless/serverless-driver) documentation.

## Connection notes

- Some older Postgres client libraries and drivers, including older `psql` executables, are built without [Server Name Indication (SNI)](/docs/reference/glossary#sni) support, which means that a connection workaround may be required. For more information, see [Connection errors: The endpoint ID is not specified](/docs/connect/connection-errors#the-endpoint-id-is-not-specified).
- Some Java-based tools that use the pgJDBC driver for connecting to Postgres, such as DBeaver, DataGrip, and CLion, do not support including a role name and password in a database connection string or URL field. When you find that a connection string is not accepted, try entering the database name, role, and password values in the appropriate fields in the tool's connection UI when configuring a connection to Neon. For examples, see [Connect a GUI or IDE](/docs/connect/connect-postgres-gui#connect-to-the-database).
- When connecting from BI tools like Metabase, Tableau, or Power BI, we recommend using a **read replica** instead of your main database compute. BI tools often run long or resource-intensive queries, which can impact performance on your primary branch. Read replicas can scale independently and handle these workloads without affecting your main production traffic. To learn more, see [Neon read replicas](/docs/introduction/read-replicas).

<NeedHelp/>
