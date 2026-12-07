---
title: Use Neon with Cloudflare Hyperdrive
subtitle: Connect Cloudflare Hyperdrive to your Lakebase Postgres database for faster
  queries
summary: >-
  Cloudflare Hyperdrive proxies and accelerates Lakebase Postgres queries from
  Cloudflare Workers by routing requests through a globally distributed
  connection pool, reducing per-request connection latency for serverless
  workloads. Use this guide when you need to connect a Workers application
  (node-postgres or postgres.js) to Neon via Hyperdrive, including Wrangler
  binding setup and worker placement by region. Covers the sslmode=disable
  behavior in Hyperdrive local connection strings and how to test with
  wrangler dev --remote.
enableTableOfContents: true
redirectFrom:
  - /docs/guides/hyperdrive
updatedOn: '2026-12-03T16:44:36.171Z'
---

[Cloudflare Hyperdrive](https://developers.cloudflare.com/hyperdrive/) is a serverless application that proxies queries to your database and accelerates them. It works by maintaining a globally distributed pool of database connections, and routing queries to the closest available connection.

This is specifically useful for serverless applications that cannot maintain a persistent database connection and need to establish a new connection for each request. Hyperdrive can significantly reduce the latency of these queries for your application users.

This guide demonstrates how to configure a Hyperdrive service to connect to your Lakebase Postgres database. It demonstrates how to implement a regular `Workers` application that connects to Neon directly and then replace that connection with a `Hyperdrive` connection to achieve performance improvements.

## Prerequisites

To follow along with this guide, you need:

- A Neon account. If you do not have one, sign up at [Neon](https://neon.tech). Your Neon project comes with a ready-to-use Postgres database named `neondb`. We'll use this database in the following examples.

- A Cloudflare account. If you do not have one, sign up for [Cloudflare Workers](https://workers.cloudflare.com/) to get started.

  **NOTE**: Hyperdrive is included in both the Workers Free and Paid plans. The Free plan has a daily limit on Hyperdrive database queries. The Paid plan has no query limit.

- [Node.js](https://nodejs.org/) and [npm](https://www.npmjs.com/) installed on your local machine. We'll use Node.js to build and deploy our Workers application.

## Setting up your Neon database

### Initialize a new project

1. Log in to the Neon Console and navigate to the [Projects](https://console.neon.tech/app/projects) section.

2. Click the **New Project** button to create a new project.

3. In the Neon Console, navigate to **Postgres database** > **SQL Editor** from the sidebar, and run the following SQL command to create a new table in your database:

   ```sql
   CREATE TABLE books_to_read (
    id SERIAL PRIMARY KEY,
    title TEXT,
    author TEXT
   );
   ```

   Next, we insert some sample data into the `books_to_read` table, so we can query it later:

   ```sql
   INSERT INTO books_to_read (title, author)
   VALUES
       ('The Way of Kings', 'Brandon Sanderson'),
       ('The Name of the Wind', 'Patrick Rothfuss'),
       ('Coders at Work', 'Peter Seibel'),
       ('1984', 'George Orwell');
   ```

### Retrieve your Neon database connection string

In the Neon Console, click **Connect** in the nav to open the **Connect to your branch** modal and find your database connection string.

Turn **Connection pooling** off. Hyperdrive manages connection pooling, so you need the direct connection string. Your connection string should look similar to this:

```bash
postgresql://neondb_owner:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

Keep your connection string handy for later use.

## Setting up your Cloudflare Workers application

### Create a new Worker project

Run the following command in a terminal window to set up a new Cloudflare Workers project:

```bash
npm create cloudflare@latest
```

This initiates an interactive CLI prompt to generate a new project. To follow along with this guide, you can use the following settings:

```bash
├ In which directory do you want to create your application?
│ type neon-hyperdrive-guide
│
├ What would you like to start with?
│ select "Hello World example"
│
├ Which template would you like to use?
│ select "Worker only"
│
├ Which language do you want to use?
│ select "TypeScript"
```

When asked if you want to deploy your application, select `no`. We'll develop and test the application locally before deploying it to the Cloudflare Workers platform.

The `create-cloudflare` CLI also installs the `Wrangler` tool to manage the full workflow of testing and managing your Worker applications. To emulate the Node environment in the Workers runtime, update the `wrangler.jsonc` file that the CLI creates so it looks like this:

```jsonc filename="wrangler.jsonc"
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "with-hyperdrive",
  "main": "src/index.ts",
  "compatibility_date": "2024-12-05",
  "compatibility_flags": ["nodejs_compat"]
}
```

### Implement the Worker script

Navigate to the project directory and run the following command:

<CodeTabs reverse={true} labels={["node-postgres", "postgres.js"]}>

```bash
npm install pg
npm install -D @types/pg
```

```bash
npm install postgres
```

</CodeTabs>

Now, you can update the `src/index.ts` file in the project directory with the following code:

<CodeTabs reverse={true} labels={["node-postgres", "postgres.js"]}>

```javascript
import pkg from 'pg';

const { Client } = pkg;

export default {
  async fetch(request, env, ctx) {
    const client = new Client({ connectionString: env.DATABASE_URL });
    await client.connect();
    const { rows } = await client.query('SELECT * FROM books_to_read');
    return new Response(JSON.stringify(rows));
  },
};
```

```javascript
import postgres from 'postgres';

export default {
  async fetch(request, env, ctx) {
    const sql = postgres(env.DATABASE_URL);
    const rows = await sql`SELECT * FROM books_to_read`;
    return new Response(JSON.stringify(rows));
  },
};
```

</CodeTabs>

The `fetch` handler defined above gets called when the worker receives an HTTP request. It will query the Neon database to fetch the full list of books in our to-read list.

### Test the worker application locally

First, you need to configure the `DATABASE_URL` environment variable to point to the Neon database. You can do this by creating a `.dev.vars` file at the root of the project directory with the following content:

```text
DATABASE_URL=YOUR_NEON_CONNECTION_STRING
```

<Admonition type="note">
If you use Postgres.js 4, remove `channel_binding=require` from `DATABASE_URL` in `.dev.vars`. Keep `sslmode=require`. With the parameter in place, `wrangler dev` fails with `CONNECTION_CLOSED`. node-postgres works with the full string.
</Admonition>

Now, to test the worker application locally, you can use the `wrangler` CLI which comes with the Cloudflare project setup.

```bash
npx wrangler dev
```

This command starts a local server and simulates the Cloudflare Workers environment. You can visit the printed URL in your browser to test the worker application. It should return a JSON response with the list of books from the `books_to_read` table.

## Setting up Cloudflare Hyperdrive

With our Workers application able to query the database, we will now set up Cloudflare Hyperdrive to connect to Neon and accelerate the database queries.

### Create a new Hyperdrive service

You can use the `Wrangler` CLI to create a new Hyperdrive service, using your Neon database connection string from earlier:

```bash
npx wrangler hyperdrive create neon-guide-drive --connection-string="$NEON_DATABASE_CONNECTION_STRING"
```

This command creates a new Hyperdrive service named `neon-guide-drive` and outputs its configuration details. Copy the `id` field from the output, which we will use next.

### Bind the Worker project to Hyperdrive

Cloudflare workers uses `Bindings` to interact with other resources on the Cloudflare platform. We will update the `wrangler.toml` file in the project directory to bind our Worker project to the Hyperdrive service.

Add the following to the `hyperdrive` array in the `wrangler.jsonc` file. This lets us access the Hyperdrive service from our Worker application using the `HYPERDRIVE` binding. Replace the `id` value with the ID from the previous step.

```jsonc filename="wrangler.jsonc"
"hyperdrive": [
  {
    "binding": "HYPERDRIVE",
    "id": "<your-hyperdrive-id>"
  }
]
```

<Admonition type="note">
After you add the binding, `wrangler dev` needs a local connection string for the binding. Add `localConnectionString` to the `hyperdrive` entry, using your Neon connection string with `sslmode=require`. You can also set the `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` environment variable instead. Without one of these, `wrangler dev` stops with an error about a local Postgres connection string.
</Admonition>

### Update the Worker script to use Hyperdrive

Now, you can update the `src/index.ts` file in the project directory to query the database, through the Hyperdrive service.

<CodeTabs reverse={true} labels={["node-postgres", "postgres.js"]}>

```javascript
import pkg from 'pg';

const { Client } = pkg;

export default {
  async fetch(request, env, ctx) {
    const client = new Client({ connectionString: env.HYPERDRIVE.connectionString });
    await client.connect();
    const { rows } = await client.query('SELECT * FROM books_to_read');
    return new Response(JSON.stringify(rows));
  },
};
```

```javascript
import postgres from 'postgres';

export default {
  async fetch(request, env, ctx) {
    const sql = postgres(env.HYPERDRIVE.connectionString);
    const rows = await sql`SELECT * FROM books_to_read`;
    return new Response(JSON.stringify(rows));
  },
};
```

</CodeTabs>

### Optimize Worker placement

By default, Workers run in the data center closest to where the request was received. If your Worker makes multiple round trips to your database, you can reduce latency by placing the Worker closer to your database instead.

You can specify the cloud region where your database is hosted by adding a `placement` property to your `wrangler.jsonc`. For example, if your database is in AWS US East 1:

```jsonc filename="wrangler.jsonc"
"placement": {
  "region": "aws:us-east-1"
}
```

Or if your database is in Azure Germany West Central:

```jsonc filename="wrangler.jsonc"
"placement": {
  "region": "azure:germanywestcentral"
}
```

### Deploy the updated Worker

Now that we have updated the Worker script to use the Hyperdrive service, we can deploy the updated Worker to the Cloudflare Workers platform:

```bash
npx wrangler deploy
```

This command uploads the updated Worker script to the Cloudflare Workers platform and makes it available at a public URL. You can visit the URL in your browser to test that the application works.

## Removing the example application and Neon project

To delete your Worker project, you can use the Cloudflare dashboard or run `wrangler delete` from your project directory, specifying your project name. Refer to the [Wrangler documentation](https://developers.cloudflare.com/workers/wrangler/commands/#delete-3) for more details.

To delete your Neon project, follow the steps outlined in the Neon documentation under [Delete a project](/docs/manage/projects#delete-a-project).

## Example application

<DetailIconCards>

<a href="https://github.com/neondatabase/examples/tree/main/with-hyperdrive" description="Demonstrates using Cloudflare's Hyperdrive to access your Neon database from Cloudflare Workers" icon="github">Neon + Cloudflare Hyperdrive</a>

</DetailIconCards>

## Why sslmode=disable appears in Hyperdrive URLs

If you're using [Postgres.js](https://github.com/porsager/postgres) (or another library that requires SSL) with Neon and Hyperdrive, you might see an error like:

```text
PostgresError: connection is insecure (try using sslmode=require)
```

This happens because the local connection string generated by Hyperdrive includes `sslmode=disable`. While this may look insecure, it's by design and your database connection is still secure:

- Hyperdrive terminates SSL inside Cloudflare’s infrastructure.
- Your Worker connects to Hyperdrive over an internal `.hyperdrive.local` address; no SSL needed.
- Hyperdrive then connects to your database using the original connection string with `sslmode=require`, maintaining full SSL encryption upstream.

**Connection path:**

```text
Worker → Hyperdrive (.hyperdrive.local, no SSL)
Hyperdrive → Neon Database (SSL enabled)
```

This setup works in production. But for local development, libraries like Postgres.js may still reject the connection due to the local `sslmode=disable`.

For local development, keep `sslmode=require` in the local connection string, as shown in the local test steps above. You can also run `wrangler dev --remote` to test against your deployed Hyperdrive configuration in Cloudflare's network.

## Resources

- [Cloudflare Workers](https://workers.cloudflare.com/)
- [Cloudflare Hyperdrive](https://developers.cloudflare.com/hyperdrive/)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)
- [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1)
- [Neon](https://neon.tech)

<NeedHelp/>
