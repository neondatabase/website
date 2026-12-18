---
title: 'Migrate from SQLite to Lakebase Postgres on Neon with AI coding agents and the Neon MCP Server'
subtitle: 'Use an AI coding agent such as Claude Code, Cursor, or Codex to create the database on Neon, load your SQLite data with pgloader, and check the result.'
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-17T00:00:00.000Z'
updatedOn: '2026-12-18T07:07:54.378Z'
---

Learn how to migrate a SQLite database to Postgres on Neon with an AI coding agent and the [Neon MCP Server](https://github.com/neondatabase/mcp-server-neon). The agent creates the project, returns a connection string, generates the [pgloader](https://pgloader.readthedocs.io/en/latest/intro.html) load file, runs the migration, and checks the result. To run the same migration without an agent, see [Migrate from SQLite to Lakebase Postgres](/docs/import/migrate-sqlite).

The agent uses MCP tool calls to create and inspect the database, and runs pgloader in its terminal for the data transfer. pgloader streams rows over a direct Postgres connection and applies the type casts you set in the load file.

<Admonition type="important" title="Security">
The Neon MCP Server can create and delete Neon resources. Review and authorize each action the agent proposes before it runs. For more detail, see the [MCP security guidance](/docs/ai/neon-mcp-server#mcp-security-guidance).
</Admonition>

## Migration overview

| Step                                    | Who does it             | How                                                       |
| :-------------------------------------- | :---------------------- | :-------------------------------------------------------- |
| Create the project and database         | Agent, via MCP          | `create_project`                                          |
| Get the connection string               | Agent, via MCP          | `get_connection_string`                                   |
| Generate the load file and run pgloader | Agent, via its terminal | pgloader over a direct connection                         |
| Verify tables, types, and sequences     | Agent, via MCP          | `get_database_tables`, `describe_table_schema`, `run_sql` |

For the full tool list, see the [Neon MCP Server docs](/docs/ai/neon-mcp-server).

## Prerequisites

- A Neon account
- An MCP-capable AI client such as Claude Code, Cursor, Codex, or Windsurf
- The `sqlite3` command-line tool, if you want to create the sample database

## Install pgloader

[pgloader](https://github.com/dimitri/pgloader) is an open-source data-loading tool that migrates a database into Postgres in a single command, applying type casts as it streams the rows. pgloader has two builds, and the build you use changes how you prepare the connection string.

<Tabs labels={["pgloader v4 (Java)", "pgloader 3.x"]}>

<TabItem>

pgloader v4 is a rewrite that runs on the JVM. It's published as a development build (a GitHub prerelease) and needs Java 21 or later. Download the jar:

```shell
curl -L -o pgloader.jar https://github.com/dimitri/pgloader/releases/download/v4-dev/pgloader.jar
```

Check the version with:

```shell
java -jar pgloader.jar --version
```

It prints `pgloader v4.0.0`. Run every pgloader command as `java -jar pgloader.jar ...`. This build connects through the PostgreSQL JDBC driver, which supports SNI.

</TabItem>

<TabItem>

pgloader 3.x is the stable build that package managers install. On macOS, install it with Homebrew:

```shell
brew install pgloader
```

On Debian or Ubuntu:

```shell
sudo apt-get install pgloader
```

For other platforms and build-from-source instructions, see the [pgloader installation docs](https://pgloader.readthedocs.io/en/latest/install.html). Check the version with:

```shell
pgloader --version
```

It prints a `3.6` version. Run every pgloader command as `pgloader ...`. This build's Postgres driver doesn't support SNI.

</TabItem>

</Tabs>

To learn how pgloader handles SQLite, see the [pgloader SQLite reference](https://pgloader.readthedocs.io/en/latest/ref/sqlite.html).

## Connect the Neon MCP Server

Install the Neon MCP Server into your coding agent with the [`neon mcp`](/docs/cli/mcp) command:

```bash
npx neon@latest mcp --oauth
```

It asks which agents to set up and writes the server URL into their MCP config. Restart your agent, and it asks you to sign in to Neon the first time it uses a Neon tool. To install the MCP Server together with Neon's agent skills, see [Set up your AI agent for Neon](/docs/ai/agent-setup).

## Create a sample SQLite database (optional)

To try the migration on a sample database first, use the schema below. It uses `INTEGER PRIMARY KEY` columns and stores dates, a boolean, and JSON in `TEXT` and `INTEGER` columns, so it covers the casts pgloader doesn't apply automatically. For the full type mapping, see [Understanding SQLite and Postgres data types](/docs/import/migrate-sqlite#understanding-sqlite-and-postgres-data-types).

```sql filename="seed.sql"
CREATE TABLE authors (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    bio TEXT
);

CREATE TABLE books (
    id INTEGER PRIMARY KEY,
    author_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    published_date TEXT,
    rating REAL,
    in_stock INTEGER DEFAULT 1,
    price NUMERIC,
    metadata TEXT,
    created_at TEXT,
    FOREIGN KEY (author_id) REFERENCES authors (id)
);

INSERT INTO authors (id, name, bio) VALUES
(1, 'George Orwell', 'Author of dystopian classics.'),
(2, 'J.R.R. Tolkien', 'Author of high-fantasy epics.'),
(3, 'Jane Austen', 'Renowned for her romantic fiction.');

INSERT INTO books (author_id, title, published_date, rating, in_stock, price, metadata, created_at) VALUES
(1, '1984', '1949-06-08', 4.8, 1, 19.99, '{"genre":"dystopian","pages":328}', '2024-01-15 09:30:00'),
(1, 'Animal Farm', '1945-08-17', 4.5, 0, 14.50, '{"genre":"satire","pages":112}', '2024-02-20 14:00:00'),
(2, 'The Hobbit', '1937-09-21', 4.9, 1, 24.00, '{"genre":"fantasy","pages":310}', '2024-03-01 11:15:00'),
(2, 'The Lord of the Rings', '1954-07-29', 5.0, 1, 39.99, '{"genre":"fantasy","pages":1178}', '2024-03-05 16:45:00'),
(3, 'Pride and Prejudice', '1813-01-28', 4.7, 0, 12.99, '{"genre":"romance","pages":432}', '2024-04-10 08:00:00');
```

Ask the agent to save the schema and build the database:

```bash shouldWrap filename="Prompt"
Save this schema as seed.sql, then run "sqlite3 sample_library.db < seed.sql" to create the SQLite file.
```

The agent writes the file and runs the command in its terminal. To do it yourself instead:

```shell
sqlite3 sample_library.db < seed.sql
```

With pgloader installed and the MCP Server connected, start the migration.

<Steps>

## Create the Neon project

Prompt your agent:

```bash shouldWrap filename="Prompt"
Create a new Neon project named sqlite-migration and tell me the project ID.
```

The agent calls `create_project`, which waits until the compute is ready. It reports the project ID, which you can pass to later prompts if you have more than one project.

## Prepare the connection string

Let the agent adjust the connection string for you. Prompt:

```bash shouldWrap filename="Prompt"
Give me the connection string for the sqlite-migration project, then adjust it for pgloader: use the direct host by removing the -pooler suffix and remove the channel_binding=require parameter. Check my pgloader version, and only if it's pgloader 3.x, also add the endpoint ID to the password field using the endpoint keyword.
```

The agent calls `get_connection_string`, which returns a pooled connection string like this:

```bash shouldWrap
postgresql://alex:AbC123dEf@ep-cool-darkness-123456-pooler.us-east-2.aws.neon.tech/neondb?channel_binding=require&sslmode=require
```

The agent makes two changes for every pgloader build:

- It removes the `-pooler` suffix from the host, so pgloader loads the data over a direct connection instead of through the connection pooler.
- It removes `channel_binding=require`, because pgloader doesn't support channel binding.

The third change, adding the endpoint ID to the password, depends on your pgloader build:

<Tabs labels={["pgloader v4 (Java)", "pgloader 3.x"]}>

<TabItem>

The JDBC driver in pgloader v4 sends the endpoint over SNI, so the password stays as it is:

```bash shouldWrap
postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
```

Don't add the endpoint ID to the password on this build. pgloader v4 stops with a `Parse error` at the `;` in an `endpoint=...;` password.

</TabItem>

<TabItem>

The Postgres driver in pgloader 3.x doesn't send SNI, so Neon can't tell which compute to route the connection to. Add the endpoint ID to the password field. See [Connect with an endpoint ID](/docs/connect/connection-errors#d-specify-the-endpoint-id-in-the-password-field).

```bash shouldWrap
postgresql://alex:endpoint=ep-cool-darkness-123456;AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
```

</TabItem>

</Tabs>

## Run the migration with pgloader

pgloader uses a load file to control the type casts. Instead of writing the casts yourself, let the agent read your SQLite schema and derive them. Prompt:

```bash shouldWrap filename="Prompt"
Inspect the schema of sample_library.db, then write a pgloader load file named sqlite.load that migrates it into this connection string: <paste the pgloader-ready string from the previous step>. Turn every INTEGER PRIMARY KEY into serial, cast date-only TEXT columns to date and datetime TEXT columns to timestamptz, cast INTEGER columns that hold 0/1 flags to boolean, and cast TEXT columns that hold JSON to jsonb. Include drop, create tables, create indexes, reset sequences, and downcase identifiers. Then run the load file with pgloader and show me the output.
```

The agent inspects the SQLite file, writes the load file, runs pgloader in its terminal, and reads the result. The data streams directly from SQLite into Postgres.

The load file is the same for both builds except for the `INTO` line:

<Tabs labels={["pgloader v4 (Java)", "pgloader 3.x"]}>

<TabItem>

The `INTO` line has the direct connection string with the password unchanged:

```sql filename="sqlite.load"
LOAD DATABASE
    FROM sqlite://sample_library.db
    INTO postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require

WITH
    include drop,
    create tables,
    create indexes,
    reset sequences,
    downcase identifiers

CAST
    column authors.id to serial,
    column books.id to serial,
    column books.published_date to date,
    column books.created_at to timestamptz,
    column books.in_stock to boolean,
    column books.metadata to jsonb;
```

Run it with:

```shell
java -jar pgloader.jar sqlite.load
```

</TabItem>

<TabItem>

The `INTO` line has the endpoint ID in the password field:

```sql filename="sqlite.load"
LOAD DATABASE
    FROM sqlite://sample_library.db
    INTO postgresql://alex:endpoint=ep-cool-darkness-123456;AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require

WITH
    include drop,
    create tables,
    create indexes,
    reset sequences,
    downcase identifiers

CAST
    column authors.id to serial,
    column books.id to serial,
    column books.published_date to date,
    column books.created_at to timestamptz,
    column books.in_stock to boolean,
    column books.metadata to jsonb;
```

Run it with:

```shell
pgloader sqlite.load
```

</TabItem>

</Tabs>

The `price` column has no cast because pgloader already maps a SQLite `NUMERIC` column to Postgres `numeric`. On pgloader 3.x, adding `column books.price to numeric` makes pgloader send values such as `19.99d0`, and the `books` table loads 0 rows. Leave numeric columns uncast.

pgloader creates the tables, loads the rows, builds the indexes, and resets the sequences. The summary it prints shows 3 rows for `authors` and 5 rows for `books`, with 0 errors. For more casting options, see the [pgloader SQLite reference](https://pgloader.readthedocs.io/en/latest/ref/sqlite.html).

## Verify the migration

Use the following prompts to check the migration.

Confirm the tables and row counts:

```bash shouldWrap filename="Prompt"
List the tables in the sqlite-migration project and give me the row count for authors and books.
```

The agent calls `get_database_tables` and counts the rows with `run_sql`.

Check the column types:

```bash shouldWrap filename="Prompt"
Show the column types for the books table. I expect id to be an integer with a sequence default, published_date a date, created_at a timestamp with time zone, in_stock a boolean, metadata a jsonb, and price a numeric.
```

The agent calls `describe_table_schema` for the `books` table.

Confirm that the `books` sequence starts after the existing rows, so the next insert doesn't fail with a duplicate key:

```bash shouldWrap filename="Prompt"
Compare the last value of the books id sequence with the highest id in books. If the sequence is behind, reset it with setval.
```

The agent runs a read-only check with `run_sql`:

```sql
SELECT last_value, (SELECT MAX(id) FROM books) AS max_id FROM books_id_seq;
```

With `reset sequences` in the load file, both values are `5` for the sample data, so the next insert gets ID `6`. If `last_value` is lower than `max_id`, the agent resets the sequence:

```sql
SELECT setval(
    pg_get_serial_sequence('books', 'id'),
    (SELECT MAX(id) FROM books)
);
```

</Steps>

## References

- [Neon MCP Server docs](/docs/ai/neon-mcp-server)
- [Neon MCP Server on GitHub](https://github.com/neondatabase/mcp-server-neon)
- [`neon mcp` CLI command](/docs/cli/mcp)
- [Migrate from SQLite to Lakebase Postgres](/docs/import/migrate-sqlite)
- [pgloader documentation](https://pgloader.readthedocs.io/en/latest/) and the [SQLite reference](https://pgloader.readthedocs.io/en/latest/ref/sqlite.html)
