---
title: Connect an Encore application to Neon
subtitle: Run a TypeScript API with local Postgres and deploy it with Lakebase Postgres on Neon
summary: >-
  Use the Encore Cloud SDK v2 with Express. Create a database and migration,
  test locally, then connect a new or existing Neon project through the
  Encore Platform or configure a self-hosted application.
enableTableOfContents: true
updatedOn: '2026-12-21T12:51:19.351Z'
---

<PromptBlock src="/prompts/encore-prompt.md" labels={["Set up your agent and follow this guide", "Look up Encore's docs", "Connect your Encore app"]} />

Build a messages API from an empty directory, then run it against Lakebase Postgres on Neon. The [Encore Cloud SDK](https://encore.dev/docs/quick-start) lets you declare the database in TypeScript. Express handles the HTTP requests. You can try the API locally before you create any cloud resources.

If you already have an application, [keep your framework](https://encore.dev/docs/frameworks) and existing infrastructure. Install `@encore.dev/sdk`, run `encore app init` once if needed, and adapt the service and gateway definitions to your routes. You can keep an existing Neon client and its connection settings. The managed database and migration steps here apply to the database declared in this example. Avoid pointing two migration tools at the same schema.

<Steps>

## Create a TypeScript project

Install Node.js 22.18 or later, Git, curl, OpenSSL and the [Encore CLI v2](https://encore.dev/docs/installation). These commands use npm.

```bash filename="Terminal"
mkdir neon-encore && cd neon-encore
git init
npm init -y
npm pkg set type=module
npm install @encore.dev/sdk@2 express@5
npm install -D typescript@5 @types/node@22 @types/express@5
encore app init
printf 'node_modules/\n' >> .gitignore
mkdir -p hello/migrations
```

## Route requests to Express

Create the gateway at the project root next to `encore.app.json`. The service in `hello` exposes two paths through this gateway.

```json filename="encore.gateway.json"
{ "name": "api" }
```

```json filename="hello/encore.service.json"
{
  "name": "hello",
  "lang": "typescript",
  "entry": "hello.ts",
  "api": {
    "specs": [{ "name": "hello", "type": "http", "prefix": "/" }],
    "expose": [
      { "gateway": "api", "path": "/messages" },
      { "gateway": "api", "path": "/version" }
    ]
  }
}
```

## Declare a database and migration

The database name is `hello`. The migration directory is relative to the file where you declare the database.

```typescript filename="hello/db.ts"
import { Database } from '@encore.dev/sdk/storage/postgres';

export const db = new Database('hello', { migrations: './migrations' });
```

```sql filename="hello/migrations/1_create_table.up.sql"
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

## Add the routes

Create an Express server with a shared token for testing. If you have an Express server, keep its router and replace `app.listen(...)` with `await run(app)`. Adapt the authentication to your application before sharing it with users.

```typescript filename="hello/hello.ts"
import { run } from '@encore.dev/sdk';
import { secret } from '@encore.dev/sdk/config';
import express from 'express';
import { db } from './db.ts';

interface Message {
  id: string;
  text: string;
  created_at: Date;
}

const app = express();
const token = secret('ApiToken');

app.use((req, res, next) => {
  if (!token() || req.get('authorization') !== `Bearer ${token()}`) {
    res.sendStatus(401);
    return;
  }
  next();
});

app.use(express.json({ limit: '16kb' }));

app.post('/messages', async (req, res) => {
  const text = req.body?.text;
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Provide a nonempty text field' });
    return;
  }
  const row = await db.queryRow<Message>`
    INSERT INTO messages (text) VALUES (${text})
    RETURNING id::text AS id, text, created_at
  `;
  if (!row) throw new Error('Failed to create message');
  res.status(201).json(row);
});

app.get('/messages', async (_req, res) => {
  const messages = await db.queryAll<Message>`
    SELECT id::text AS id, text, created_at FROM messages
    ORDER BY created_at DESC, messages.id DESC LIMIT 50
  `;
  res.json({ messages });
});

app.get('/version', async (_req, res) => {
  const row = await db.queryRow<{ version: string }>`SELECT version()`;
  res.json(row);
});

await run(app);
```

## Run the app locally

Generate a token in your first terminal. The `hello.` prefix scopes the secret to the service. Encore stores the value in the local, Git-ignored `secrets.user.toml` file.

```bash filename="Terminal"
TOKEN=$(openssl rand -hex 32)
printf %s "$TOKEN" | encore secret set hello.ApiToken
```

In a second terminal, open the same project directory and run the app.

```bash filename="Terminal"
encore run
```

Encore downloads and runs Postgres locally and applies the migration. You don't need Docker for this step.

In the first terminal, use the local gateway. If Encore prints a different port, use it here.

```bash
BASE=http://localhost:4000/api
curl -i "$BASE/messages"
curl -i "$BASE/messages" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"text":"Hello from Encore!"}'
curl -fsS "$BASE/messages" -H "Authorization: Bearer $TOKEN"
curl -fsS "$BASE/version" -H "Authorization: Bearer $TOKEN"
```

The first request returns `401`. The next one returns `201` with the new message. Find the same ID in the list and check the Postgres version.

</Steps>

## Use Lakebase Postgres on Neon

1. Put the app in its own Git repository. Keep `secrets.user.toml` out of Git. Run `encore auth login` and `encore platform link`, then follow the prompts to link your repository. Commit the app, including the migration and manifests.
2. Create a [Neon API key](https://console.neon.tech/app/settings/api-keys). In the [Encore dashboard](https://app.encore.dev), open your app, go to **App Settings > Integrations > Neon**, and connect your account. Paste the key only in the dashboard.
3. In **Environments > Create Environment**, select your compute provider and region. To run in your own [AWS account](https://encore.dev/docs/platform/deploy/aws) or [Google Cloud project](https://encore.dev/docs/platform/deploy/gcp), connect it first. Select **Neon database** for the database. Pick **New Neon project** or **Branch from Neon project** for an isolated test. Importing an existing branch runs migrations against its data.
4. Choose manual deployment and create an environment named `neon-test`. Generate a separate token for this environment in the first terminal.

```bash
TOKEN=$(openssl rand -hex 32)
printf %s "$TOKEN" | encore secret set --env neon-test hello.ApiToken
```

Push the commit to the linked remote and deploy it to `neon-test`. Set `BASE` to the deployed gateway URL without the local `/api` prefix. Repeat the three authenticated requests with the new token and verify the inserted row on the selected Neon branch. Your local rows stay on your machine.

This sample uses one shared token. Add per-user authentication and authorization before serving real user data.

In the [Neon Console](https://console.neon.tech), open the SQL Editor for the branch and database used by the deployed service. Check the message ID against the deployed API response.

```sql
SELECT id, text, created_at
FROM messages
ORDER BY id DESC
LIMIT 5;
```

To create a development branch of your database, create another environment and choose **Branch from Encore environment**.

With Neon as the database, Encore's [preview environments](https://encore.dev/docs/platform/deploy/preview-environments) for pull requests each get their own copy of the database of an environment you choose, such as `staging`, as a Neon branch. Set the source environment in **App Settings** > **Preview Environments**.

## Self-host with Docker

If you manage deployment yourself, you can supply your own Neon connection details at runtime. Start Docker and build the images and [infrastructure configuration](https://encore.dev/docs/self-host/configure-infra) from the project root.

```bash filename="Terminal"
encore build docker --tag 'neon-encore-{name}:latest' --metadata-out ./build-meta
encore build infracfg ./build-meta --output 'infra.{image}.json'
```

The build produces a gateway and service. Keep the generated routing and service settings. Review each configuration file before starting the containers.

1. In the Neon Console, choose an isolated branch and open **Connect**. Apply the migration in `build-meta/migrations/hello` once using the [direct connection](/docs/connect/connection-pooling#when-to-use-pooled-vs-direct-connections). The images don't apply migrations for you.
2. In the configuration for `hello`, set the SQL server host to the Neon endpoint including port `5432`. For the logical database `hello`, supply the Neon database name and role. Keep TLS certificate and hostname verification enabled. Use an environment reference such as `{"$env":"NEON_PASSWORD"}` for the password. Set the generated `ApiToken` secret entry to a separate environment reference for the bearer token. Supply both values through your deployment's secret store.
3. Deploy the containers on a private network where the generated service URLs resolve. Mount each image's configuration read-only, set `ENCORE_INFRA_CONFIG_PATH` to its path inside the container and supply the shared `ENCORE_SERVICE_AUTH_KEY` for signed calls. Publish only the gateway port. See [running the images](https://encore.dev/docs/self-host/build) for the Docker options.
4. Repeat the authenticated requests against the gateway URL with the self-hosted token. Verify the inserted row on the selected Neon branch.

Delete test environments and branches you no longer need to avoid ongoing charges. Check for shared data before deleting a branch.

## Troubleshooting

<DefinitionList>

Requests return `401`
: Check the token in the request and its scope. The local value of `hello.ApiToken` stays on your machine. Set the deployed value for the correct environment.

The app returns data locally but the Neon branch is empty
: Check that the request went to the deployed gateway URL and that you opened the branch configured for that environment. The local Postgres data stays local.

The container cannot connect to Neon
: Check the runtime configuration path, Neon host, role and password reference. Make sure the migration ran against the same branch and database.

Migrations fail on an imported Neon branch
: Check database ownership and the roles required by [Encore's Neon integration](https://encore.dev/docs/platform/infrastructure/neon). Test changes on a separate branch first.

</DefinitionList>

## Next steps

- [The complete example](https://github.com/neondatabase/examples/tree/main/with-encore) includes the routes, migration and a TypeScript check.
- [Encore's PostgreSQL guide](https://encore.dev/docs/ts/primitives/databases) covers migrations, transactions and using an ORM.
- [Neon branching](/docs/introduction/branching) explains how to work with isolated data.

Add more Neon services to your app with the guides for each:

- [Managed Better Auth](/docs/auth/overview): sign-up and sign-in, stored in your database.
- [Object Storage](/docs/storage/overview): S3-compatible buckets for uploads and files.
- [Neon Functions](/docs/compute/functions/overview): long-running Node.js compute next to your database.
- [AI Gateway](/docs/ai-gateway/overview): one credential for models from Anthropic, OpenAI, Google, and more.

<NeedHelp/>
