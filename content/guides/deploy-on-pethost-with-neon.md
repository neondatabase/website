---
title: Use Lakebase Postgres with Pethost
subtitle: Deploy a Node.js app on Pethost with a database on Neon, and run a staging copy of it on a Neon branch
author: stephan-gomer
enableTableOfContents: true
createdAt: '2026-12-17T00:00:00.000Z'
updatedOn: '2026-12-17T12:00:34.811Z'
---

[Pethost](https://pethost.dev/) hosts Docker Compose projects at a flat monthly price. Each plan is a machine of a set size, and you deploy as many projects to it as fit, each with an HTTPS address. Apps there keep running between requests, so they have no cold starts.

This guide walks you through deploying a Node.js application connected to a Lakebase Postgres database on Neon, from the terminal with `pethost`, the [Pethost CLI](https://pethost.dev/docs/cli/). Then you'll run a staging copy of the app on a [Neon branch](/docs/introduction/branching), so you can try changes on a copy of your data without touching production.

## Prerequisites

To follow along with this guide, you will need:

- A Neon account. If you do not have one, sign up at [Neon](https://console.neon.tech/signup). Your Neon project comes with a ready-to-use Postgres database named `neondb`. We'll use this database in the following examples.
- A Pethost account with a plan. Sign up at [Pethost](https://pethost.dev/).
- [Node.js](https://nodejs.org/) 20.19 or later and [npm](https://www.npmjs.com/) installed on your local machine. We'll use Node.js to build and test the application locally, and the Neon CLI needs 20.19.

## Create a Neon project

Pethost's machines run in the EU, so create your Neon project in an EU region, such as `aws-eu-central-1` (Frankfurt), to keep query latency low.

<Tabs labels={["Neon CLI", "Console"]}>

<TabItem>

Install the [Neon CLI](/docs/cli/install), sign in, and create the project:

```bash filename="Terminal"
npm i -g neon@latest
neon login
neon projects create --name neon-pethost-example --region-id aws-eu-central-1 --no-secrets
```

`--region-id` sets the region. `--no-secrets` keeps the connection string out of the output, since a later step writes it to your env file.

</TabItem>

<TabItem>

Go to the [Projects](https://console.neon.tech/app/projects) page in the Neon Console, click **New Project**, and pick an EU region, such as `aws-eu-central-1` (Frankfurt).

</TabItem>

</Tabs>

## Build the Node.js application

We'll create a simple Express application that connects to our Neon database and retrieves the list of music albums, plus a small migration script that creates the table. Run the following commands in your terminal to set it up:

```bash
mkdir neon-pethost-example && cd neon-pethost-example
npm init -y && npm pkg set type="module" && npm pkg set scripts.start="node migrate.js && node index.js"
npm install express pg
touch .env
```

We use the `npm pkg set type="module"` command to enable ES6 module support in our project. The `start` script runs the migration and then the server. Pethost starts the app with `npm run start`, so the migration runs each time the app starts, before it serves requests. We also install the `pg` library, the Postgres driver we use to connect to our database, and create an empty `.env` file for the connection strings.

### Add your connection strings

The app uses two connection strings:

- `DATABASE_URL`, the pooled connection string. The endpoint ID in its hostname has a `-pooler` suffix. Your app uses it to serve requests.
- `DATABASE_URL_UNPOOLED`, the direct connection string. Migrations use it, because schema changes should run over a direct connection. See [Connection pooling](/docs/connect/connection-pooling) for details.

<Tabs labels={["Neon CLI", "Without the CLI"]}>

<TabItem>

From the project folder, link it to your Neon project:

```bash filename="Terminal"
neon link
```

`neon link` prompts you to pick an organization and a project, then writes `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to your `.env` file, along with a few other Neon variables the app doesn't use. It also writes a `.neon` file that records the linked project and adds it to `.gitignore`. It writes to `.env` because the file exists. Without one, it writes `.env.local`, which Pethost doesn't read.

</TabItem>

<TabItem>

Click **Connect** in the Neon Console nav. Copy the connection string with **Connection pooling** on for `DATABASE_URL`, and with it off for `DATABASE_URL_UNPOOLED`. Then add both to your `.env` file:

```bash filename=".env"
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456-pooler.eu-central-1.aws.neon.tech/dbname?sslmode=require&channel_binding=require
DATABASE_URL_UNPOOLED=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.eu-central-1.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

</TabItem>

</Tabs>

`pg` 8.23 and later print a `SECURITY WARNING` for `sslmode=require`. Change it to `sslmode=verify-full` in your `.env` file to keep the same behavior without the warning. `neon link` writes `sslmode=require` again, so repeat the change after you run it.

Create a file named `migrate.js` that creates the `music_albums` table and adds some sample rows. It connects with `DATABASE_URL_UNPOOLED`:

```javascript filename="migrate.js"
import pkg from 'pg';

// Migrations use the direct (non-pooled) connection string
const { Client } = pkg;
const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS music_albums (
    album_id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    artist VARCHAR(255) NOT NULL
  );
`);

// Add sample rows the first time the migration runs
const { rows } = await client.query('SELECT count(*)::int AS count FROM music_albums;');
if (rows[0].count === 0) {
  await client.query(`
    INSERT INTO music_albums (title, artist)
    VALUES
      ('Rumours', 'Fleetwood Mac'),
      ('Abbey Road', 'The Beatles'),
      ('Dark Side of the Moon', 'Pink Floyd'),
      ('Thriller', 'Michael Jackson');
  `);
}

await client.end();
console.log('Migration complete');
```

The migration creates the table only if it doesn't exist and adds the sample rows only to an empty table, so it's safe to run on every start.

Now, create a new file named `index.js` and add the following code:

```javascript filename="index.js"
import express from 'express';
import pkg from 'pg';

const app = express();
const port = process.env.PORT || 3000;

// Create a new pool using your pooled Neon connection string
const { Pool } = pkg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.get('/', async (req, res) => {
  try {
    // Fetch the list of music albums from your database using the pooled connection
    const { rows } = await pool.query('SELECT * FROM music_albums;');
    res.json(rows);
  } catch (error) {
    console.error('Failed to fetch albums', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Start the server
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
```

This code sets up an Express server that listens on port 3000. When you request `/`, the server queries the `music_albums` table in your Neon database and returns the results as JSON.

We can test this application locally by running the migration, then starting the server:

```bash
node --env-file=.env migrate.js
node --env-file=.env index.js
```

Now, navigate to `http://localhost:3000/` in your browser to check it returns the sample data from the `music_albums` table.

## Deploy to Pethost

### Install the Pethost CLI and sign in

Install `pethost` with the following command on macOS or Linux. On Windows, run `irm https://pethost.dev/install.ps1 | iex` in PowerShell.

```bash
curl -fsSL https://pethost.dev/install.sh | sh
```

Once installed, sign in to your Pethost account. Your browser opens the Pethost panel, where you click **Connect**.

```bash
pethost login
```

### Deploy your application

From the project folder, run:

```bash
pethost deploy
```

It asks for the project's name, which becomes the first part of its address. Press Enter to take the folder's name. The output looks like this, where `sam.pethost.app` is your workspace's domain:

```text
Name it [neon-pethost-example]:    it will live at https://neon-pethost-example…
✓ Packed 7 files, 37 KB   (left out node_modules · took .env from this folder)
✓ Uploaded straight to your machine
✗ /compose.yaml: the project directory has no compose.yaml at its root: add one
✓ Node.js project detected, wrote Dockerfile.
✓ Packed 8 files, 38 KB   (left out node_modules · took .env from this folder)
✓ Uploaded straight to your machine
✓ Built and started in 37 s
  · wrote compose.yaml for the Dockerfile: the service app, reading .env
✓ app listens on 3000 → https://neon-pethost-example.sam.pethost.app
  It answers 200.

https://neon-pethost-example.sam.pethost.app

Wrote .pethost (commit it). Next:   pethost logs -f   ·   pethost open
```

Here's what happened:

- The first deploy of a project takes the folder's `.env` along, so the app gets both connection strings. `node_modules` stays behind, since the build installs the packages again.
- The folder had no Dockerfile or Compose file, so the machine refused it, and `pethost` wrote a `Dockerfile` for the Node.js project: Node.js 24, `npm install`, and `npm run start`. The file is yours to change, and `pethost` doesn't write it again.
- The machine built the image, wrapped it in a `compose.yaml` with one service, `app`, that reads `.env`, and found the app listening on port 3000. It serves the app at its HTTPS address.
- `.pethost` records which project this folder deploys to, so the next `pethost deploy` asks nothing.

Request the address to see the list of albums from your Neon database:

```bash
curl https://neon-pethost-example.sam.pethost.app/
```

```json
[{"album_id":1,"title":"Rumours","artist":"Fleetwood Mac"},{"album_id":2,"title":"Abbey Road","artist":"The Beatles"},{"album_id":3,"title":"Dark Side of the Moon","artist":"Pink Floyd"},{"album_id":4,"title":"Thriller","artist":"Michael Jackson"}]
```

`pethost logs` shows the migration ran before the server started:

```text
2026-12-17T10:39:44Z	app	> neon-pethost-example@1.0.0 start
2026-12-17T10:39:44Z	app	> node migrate.js && node index.js
2026-12-17T10:39:44Z	app	Migration complete
2026-12-17T10:39:44Z	app	Server running on http://localhost:3000
```

<Admonition type="tip">
After its first deploy, a project's `.env` stays on the Pethost machine, and later deploys don't replace it. To change the connection strings, run `pethost env set DATABASE_URL DATABASE_URL_UNPOOLED -p neon-pethost-example`. It asks for both values without showing them, then deploys the app once. Change the two together, since the migration connects with `DATABASE_URL_UNPOOLED`.
</Admonition>

You've now deployed a Node.js application on Pethost that connects to a Lakebase Postgres database. To deploy changes, run `pethost deploy` again.

## Run a staging copy on a Neon branch

A [branch](/docs/introduction/branching) is a copy-on-write copy of your database, so a staging app can change data and schema without touching production. A plan on Pethost runs as many projects as fit, so the staging app is a second project on the same plan.

From the project folder, create a branch named `staging` and check it out:

```bash
neon checkout --create staging
```

```text
→ Currently on branch main
Created branch staging (br-muddy-mouse-bhox9z4b).
Checked out branch br-muddy-mouse-bhox9z4b on project morning-paper-14606588 (org org-wandering-breeze-05391752). Updated …/neon-pethost-example/.neon.
Pulled 5 Neon variables into .env
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
```

`neon checkout --create` creates the branch from your default branch, pins it in `.neon`, and writes the branch's connection strings to `.env`. Change `sslmode=require` to `sslmode=verify-full` in `.env` again.

Then deploy the same folder as a new project, named with `-p`:

```bash
pethost deploy -p neon-pethost-staging
```

```text
A new project: neon-pethost-staging
✓ Packed 9 files, 38 KB   (left out node_modules · took .env from this folder)
✓ Uploaded straight to your machine
✓ Built and started in 3 s
  · wrote compose.yaml for the Dockerfile: the service app, reading .env
✓ app listens on 3000 → https://neon-pethost-staging.sam.pethost.app
  It answers 200.

https://neon-pethost-staging.sam.pethost.app
```

The new project takes the folder's `.env`, which now holds the `staging` branch's connection strings. The production project keeps its own.

To see the two apart, add a row on the `staging` branch only. `neon psql` needs `psql` installed. You can also run the statement in the [SQL Editor](/docs/get-started/query-with-neon-sql-editor) with the `staging` branch selected.

```bash
neon psql staging -- -c "INSERT INTO music_albums (title, artist) VALUES ('Blue', 'Joni Mitchell');"
```

The staging app returns five albums, and production still returns four:

```bash
curl https://neon-pethost-staging.sam.pethost.app/
curl https://neon-pethost-example.sam.pethost.app/
```

```json
[{"album_id":1,"title":"Rumours","artist":"Fleetwood Mac"},{"album_id":2,"title":"Abbey Road","artist":"The Beatles"},{"album_id":3,"title":"Dark Side of the Moon","artist":"Pink Floyd"},{"album_id":4,"title":"Thriller","artist":"Michael Jackson"},{"album_id":5,"title":"Blue","artist":"Joni Mitchell"}]
[{"album_id":1,"title":"Rumours","artist":"Fleetwood Mac"},{"album_id":2,"title":"Abbey Road","artist":"The Beatles"},{"album_id":3,"title":"Dark Side of the Moon","artist":"Pink Floyd"},{"album_id":4,"title":"Thriller","artist":"Michael Jackson"}]
```

From now on, deploy each copy by name. Each project keeps its own `.env`, so a deploy never changes which branch an app reads:

```bash
pethost deploy                          # production, the project .pethost names
pethost deploy -p neon-pethost-staging  # staging
```

A deploy of production from this folder says so:

```text
neon-pethost-example (.pethost)
✓ Packed 9 files · uploaded · built and started in 4 s
  · kept the project's .env in place of the version's own: after the first deploy the project's is kept
  …
```

Your folder's `.env` now points at the `staging` branch, so local runs use staging too. Run `neon checkout main` to switch it back.

<Admonition type="warning">
Don't run `pethost env push` from this folder while it's on `staging`. Without `-p`, it sends the folder's `.env` to production, the project `.pethost` names, and a rollback doesn't bring the old one back. To change a project's connection strings, use `pethost env set` with `-p`, as shown earlier.
</Admonition>

## Next steps

- Set an [expiration time](/docs/guides/branch-expiration) on branches you create for short-lived copies, so a forgotten branch is deleted automatically.
- To deploy on every push instead of from the terminal, connect a GitHub repository with `pethost github <owner>/<repo>`. The [Pethost CLI reference](https://pethost.dev/docs/cli/) lists every command.

## Remove your applications and Neon project

To remove both applications from Pethost, run the following commands from the project folder. Each asks you to type the project's ID:

```bash
pethost delete
pethost delete -p neon-pethost-staging
```

To delete your Neon project with the Neon CLI, run the following command, replacing `<project-id>` with your project's ID (find it with `neon projects list`):

```bash
neon projects delete <project-id>
```

You can also delete it in the Console. See [Delete a project](/docs/manage/projects#delete-a-project).

## Resources

- [Pethost CLI reference](https://pethost.dev/docs/cli/)
- [Deploying a Node.js app on Pethost with Neon](https://pethost.dev/blog/deploy-app-with-neon-postgres/)
- [Connection pooling](/docs/connect/connection-pooling)
- [Branching](/docs/introduction/branching)

<NeedHelp />
