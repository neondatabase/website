---
title: Connect an Encore application to Neon
subtitle: Run a TypeScript API with local Postgres and deploy it with Lakebase Postgres on Neon
summary: >-
  Use the Encore Cloud SDK v2 with Express. Create a database and migration,
  test locally, then connect a new or existing Neon project through the
  Encore Platform or configure a self-hosted application.
enableTableOfContents: true
updatedOn: '2026-12-22T09:09:15.605Z'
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
mkdir -p api hello/migrations
npm pkg set 'scripts.test=tsc --noEmit'
```

Add a TypeScript configuration so `npm test` checks the service before you run it.

```json filename="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "types": ["node"],
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["hello/**/*.ts"]
}
```

## Route requests to Express

Put the gateway in `api` alongside the `hello` service directory. A gateway at the project root would contain the service, which causes `ENC0020`. Only the two paths listed under `expose` will be public.

```json filename="api/encore.gateway.json"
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

Create an Express server with a shared token for testing. In an existing Express app, keep your router and replace `app.listen(...)` with `await run(app)`. If the service manifest is already at the repository root, put the gateway manifest in that same directory. The two manifests can share a directory or live in separate sibling directories. Adapt the authentication to your application before sharing it with users.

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

Check the TypeScript files and generate a token in your first terminal. The `hello.` prefix scopes the secret to the service. Encore stores the value in the local, Git-ignored `secrets.user.toml` file.

```bash filename="Terminal"
npm test
TOKEN=$(openssl rand -hex 32)
printf %s "$TOKEN" | encore secret set hello.ApiToken
```

In a second terminal, open the same project directory and run the app.

```bash filename="Terminal"
encore run
```

Encore downloads and runs Postgres locally and applies the migration. You don't need Docker for this step.

In the first terminal, use the local gateway. Replace `4000` if Encore prints a different port.

```bash
BASE=http://api.localhost:4000
curl -i "$BASE/messages"
curl -i "$BASE/messages" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"text":" "}'
curl -i "$BASE/messages" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"text":"Hello from Encore!"}'
curl -fsS "$BASE/messages" -H "Authorization: Bearer $TOKEN"
curl -fsS "$BASE/version" -H "Authorization: Bearer $TOKEN"
```

Expect `401` without a token and `400` for blank text. A valid message returns `201` with an ID. Find that ID in the list and check that `/version` returns the Postgres version.

</Steps>

## Use Lakebase Postgres on Neon

From the project directory, review `git status` and confirm that `secrets.user.toml` is ignored. The following commands create a Platform app, add the `encore` Git remote and record the app ID in `encore.app.json`.

```bash
encore auth login
encore platform link --name neon-encore
git add .gitignore encore.app.json api hello package.json package-lock.json tsconfig.json
git commit -m "Add the messages API and its migration"
```

1. In the [Encore dashboard](https://app.encore.dev), open the app. Under **App Settings > Integrations > Neon**, select **Connect Account** and enter a [Neon API key](https://console.neon.tech/app/settings/api-keys). Keep the key out of your code.
2. In **Environments > Create Environment**, name the environment `neon-test` and select manual deployment. Choose a compute provider and region. To run the gateway and Express service in your own [AWS account](https://encore.dev/docs/platform/deploy/aws) or [Google Cloud project](https://encore.dev/docs/platform/deploy/gcp), connect it first. You can leave other infrastructure under Terraform management.
3. Select **Neon database**. For a fresh database, choose **New Neon project**. To test against a copy, choose **Branch from Neon project** and select the source project and branch. Use a source without a conflicting `messages` table. **Import Neon branch** would run migrations on the existing branch itself.
4. Create the environment. Check the deployment triggers before pushing. If the default `staging` environment deploys from the first branch you push, switch it to manual for this test to avoid a second deployment. Compute and Neon usage can incur charges.

Generate a separate token for the new environment. If the dashboard shows a draft under **Config > Pending changes**, commit it before deploying.

```bash
NEON_TOKEN=$(openssl rand -hex 32)
printf %s "$NEON_TOKEN" | encore secret set --env neon-test hello.ApiToken
```

Push the commit, deploy it to `neon-test` and wait for the rollout. Encore applies the migration to the selected Neon database. Local rows stay on your machine.

```bash
git push encore HEAD:refs/heads/main
encore deploy new --env neon-test --commit HEAD --wait
encore env list
```

### Verify the deployed write

Copy the HTTPS URL of the `api` gateway for `neon-test` into `DEPLOYED` without a trailing slash. Use the same terminal where you set `NEON_TOKEN`. Send a unique value so a row copied from the parent branch can't be mistaken for this write.

```bash
DEPLOYED='https://your-gateway.example.com'
MARKER="neon-test-$(openssl rand -hex 8)"
curl -i "$DEPLOYED/messages" \
  -H "Authorization: Bearer $NEON_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"text\":\"$MARKER\"}"
curl -fsS "$DEPLOYED/messages" -H "Authorization: Bearer $NEON_TOKEN"
curl -fsS "$DEPLOYED/version" -H "Authorization: Bearer $NEON_TOKEN"
```

Copy the `id` and `text` from the `201` response. In the [Neon Console](https://console.neon.tech), open the SQL Editor for the **new branch** used by `neon-test` and select the `hello` database. Verify the branch under **Environments > neon-test > Infrastructure** if needed. Replace both sample values below with the returned values.

```sql
SELECT id, text, created_at
FROM messages
WHERE id = 42 AND text = 'neon-test-0123456789abcdef';
```

Expect exactly one row. If there are none, compare the gateway URL, branch and database before retrying. Each successful POST creates a new row.

This sample uses a shared token. Add per-user authentication and authorization before serving real user data.

### Branch from the test environment

When creating another environment, choose **Branch from Encore environment** and select `neon-test` to start with a copy of its data. Use a source that contains only data suitable for the new environment.

If your app is connected to GitHub and you're on Pro or Enterprise, you can also enable [preview environments](https://encore.dev/docs/platform/deploy/preview-environments). Under **App Settings > Preview Environments**, choose `neon-test` as the database source. Each eligible pull request gets its own Neon branch.

## Self-host with Docker

If you manage deployment yourself, you can supply your own Neon connection details at runtime. Start Docker and build the images and [infrastructure configuration](https://encore.dev/docs/self-host/configure-infra) from the project root.

```bash filename="Terminal"
encore build docker --tag 'neon-encore-{name}:latest' --metadata-out ./build-meta
encore build infracfg ./build-meta --output 'infra.{image}.json'
```

The build produces a gateway and service. Keep the generated routing and service settings. Review each configuration file before starting the containers.

1. In the Neon Console, choose an isolated branch and open **Connect**. Apply the migration in `build-meta/migrations/hello` once using the [direct connection](/docs/connect/connection-pooling#when-to-use-pooled-vs-direct-connections). The images don't apply migrations for you.
2. In the configuration for `hello`, set the SQL server host to the Neon endpoint including port `5432`. For the logical database `hello`, supply the Neon database name and role. Keep TLS certificate and hostname verification enabled. Use an environment reference such as `{"$env":"NEON_PASSWORD"}` for the password. Set the generated `ApiToken` secret entry to a separate environment reference for the bearer token. Supply both values through your deployment's secret store.
3. Deploy the containers on a private network where the generated service URLs resolve. Mount each image's configuration read-only, set `ENCORE_INFRA_CONFIG_PATH` to its path inside the container and provide `ENCORE_SERVICE_AUTH_KEY` where the generated configuration references it. Publish only the gateway port. See [running the images](https://encore.dev/docs/self-host/build) for the Docker options.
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

- [Encore’s Neon integration](https://encore.dev/docs/platform/infrastructure/neon) explains how to inspect the branch, endpoint and database roles for each environment.
- [Encore's PostgreSQL guide](https://encore.dev/docs/ts/primitives/databases) covers migrations, transactions and using an ORM.
- [Neon branching](/docs/introduction/branching) explains how to work with isolated data.

Add more Neon services to your app with the guides for each:

- [Managed Better Auth](/docs/auth/overview): sign-up and sign-in, stored in your database.
- [Object Storage](/docs/storage/overview): S3-compatible buckets for uploads and files.
- [Neon Functions](/docs/compute/functions/overview): long-running Node.js compute next to your database.
- [AI Gateway](/docs/ai-gateway/overview): one credential for models from Anthropic, OpenAI, Google, and more.

<NeedHelp/>
