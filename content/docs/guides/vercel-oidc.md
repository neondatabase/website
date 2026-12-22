---
title: Connect from Vercel with OIDC tokens
subtitle: Use short-lived Vercel tokens instead of a stored database password (beta)
summary: >-
  OIDC token authentication lets a Vercel app connect to a Lakebase Postgres
  database created from the Vercel Marketplace without a stored password: the app
  calls getIntegrationToken('neon') from @vercel/integrations and passes the
  short-lived token as the Postgres password. Covers opting in, connecting with
  node-postgres, the Neon serverless driver, Drizzle, and Prisma, local
  development, psql, and CI with a password role, switching back to a
  password, preview branches, environment variables, beta limitations, and
  troubleshooting.
tag: beta
enableTableOfContents: true
updatedOn: '2026-12-22T20:15:16.834Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<a href="#connect-your-app">How to connect your Vercel app with a token instead of a password</a>
<a href="#set-up-local-development">How to develop locally with a password role</a>
<a href="#common-tasks">How to connect from psql, scripts, and CI, and how to switch back to a password</a>
<a href="#limitations">What doesn't work with token authentication yet</a>
</DocsList>

<DocsList title="Related topics" theme="docs">
<a href="/docs/guides/vercel-managed-integration">Vercel-Managed Integration</a>
<a href="/docs/guides/vercel-connection-methods">Connecting to Neon from Vercel</a>
<a href="/docs/serverless/serverless-driver-configuration#connection-parameters">Serverless driver connection parameters</a>
</DocsList>
</InfoBlock>

A database you create from the Vercel Marketplace can authenticate with short-lived tokens that Vercel issues, instead of a stored database password. Your app asks Vercel for a token when it connects and passes it to Postgres as the password. No password is stored in your Vercel environment variables, so there's no long-lived credential to leak or rotate.

<Admonition type="note" title="Beta">
OIDC token authentication is in beta. Vercel is making it available to teams gradually, so you might not see the option yet. You opt in through Vercel when you create a database, and it applies to new databases only: [existing databases](#existing-databases) keep using a password. Some Neon features and workflows don't work with it yet.
</Admonition>

## Before you start

Check that token authentication fits your app. These are the cases most likely to block you:

- **Neon Functions** don't work with a database that uses token authentication yet.
- **Migrations in the Vercel build step** (`prisma migrate deploy`, `drizzle-kit migrate`) read `DATABASE_URL`, which has no password, so they fail without extra setup.
- **Apps not written in JavaScript or TypeScript**: getting a token requires the `@vercel/integrations` npm package.
- **Preview deployments without preview branching** can't connect, because their tokens don't name a branch. Turn on preview branching, or use password authentication.
- **Local development, tools like `psql`, and CI** can't use tokens yet. A token minted outside a Vercel deployment doesn't name a branch, so Neon rejects it. In those cases, you'll connect with a separate role that has a password.

See [Limitations](#limitations) for the full list. If one of the first three applies, use a database with password authentication for now.

You also need a Vercel project that runs on [Fluid compute](https://vercel.com/docs/fluid-compute), the default for Vercel Functions, and Node.js code that connects with node-postgres, the Neon serverless driver, Drizzle, or Prisma.

<Steps>

## Create a database with token authentication

Create a Neon database from the Vercel Marketplace, as described in the [installation walkthrough](/docs/guides/vercel-managed-integration#installation-walkthrough). On the **Confirmation** step, under **Credential Types**, select **OIDC tokens**. The default, **Long-lived secrets**, creates a database with password authentication.

![The Confirmation step of the Neon integration in Vercel, with OIDC tokens selected under Credential Types](/docs/guides/vercel-oidc-credential-types.png)

Then [connect the database to your Vercel project](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project).

The integration sets the usual environment variables, but without a password. Your app gets one from Vercel at runtime instead.

## Install the packages

In your app, install `@vercel/integrations` for tokens, `@vercel/functions` for connection pooling, and your driver. For node-postgres:

```bash
npm install @vercel/integrations @vercel/functions pg pg-connection-string
```

## Connect your app

Pass `getIntegrationToken('neon')` as the password function. Your driver calls it each time it opens a connection, and gets a current token. Choose your driver:

<CodeTabs labels={["node-postgres", "Neon serverless driver", "Drizzle", "Prisma"]}>

```typescript
// npm install pg pg-connection-string @vercel/integrations @vercel/functions
import { attachDatabasePool } from '@vercel/functions';
import { getIntegrationToken } from '@vercel/integrations';
import { Pool } from 'pg';
import { parseIntoClientConfig } from 'pg-connection-string';

export const pool = new Pool({
  ...parseIntoClientConfig(process.env.DATABASE_URL!),
  password: () => getIntegrationToken('neon'),
  idleTimeoutMillis: 5_000,
});
attachDatabasePool(pool);
```

```typescript
// npm install @neondatabase/serverless @vercel/integrations @vercel/functions
import { neon, Pool, parseIntoClientConfig } from '@neondatabase/serverless';
import { attachDatabasePool } from '@vercel/functions';
import { getIntegrationToken } from '@vercel/integrations';

// Over HTTP, one query per request
export const sql = neon(process.env.DATABASE_URL!, {
  password: () => getIntegrationToken('neon'),
});

// Over WebSockets, for sessions and interactive transactions
export const pool = new Pool({
  ...parseIntoClientConfig(process.env.DATABASE_URL!),
  password: () => getIntegrationToken('neon'),
  idleTimeoutMillis: 5_000,
});
attachDatabasePool(pool);
```

```typescript
// npm install drizzle-orm pg pg-connection-string @vercel/integrations @vercel/functions
import { drizzle } from 'drizzle-orm/node-postgres';
import { pool } from './pool'; // the node-postgres pool from the first tab

export const db = drizzle(pool);
```

```typescript
// npm install @prisma/client @prisma/adapter-pg pg pg-connection-string @vercel/integrations @vercel/functions
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { pool } from './pool'; // the node-postgres pool from the first tab

export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
```

</CodeTabs>

What the examples do:

- `parseIntoClientConfig()` turns `DATABASE_URL` into connection options, including certificate checks for its `sslmode=verify-full`.
- `getIntegrationToken('neon')` gets a token for the Neon database connected to your project. If you connected it with a connection name, see [Choose which database a token is for](#choose-which-database-a-token-is-for).
- `attachDatabasePool()` closes idle connections before Vercel suspends the function. The 5-second idle timeout is the one Vercel recommends for it.
- If you use Drizzle or Prisma, they connect through the same node-postgres pool, so they get the same tokens. Drizzle takes the pool directly, and Prisma takes it through its [driver adapter](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql#using-driver-adapters).

The Neon serverless driver needs `@neondatabase/serverless` 1.2.0 or later to accept a password function.

## Deploy and check the connection

Deploy your app and run a query. Preview deployments work without changes: each one connects to its own [preview branch](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) with a token for that branch.

If a connection fails, see [Troubleshooting](#troubleshooting).

## Set up local development

To run your app on your machine, connect with a role that has a password. Tokens don't work for local development yet: a token for your project's **Development** environment doesn't name a branch, so Neon rejects it with `This JWT does not have authorization to access this resource`.

1. In the Neon Console, [create a role](/docs/manage/roles#create-a-role) on the branch you develop against, for example a development branch. Neon shows the role's password once.
2. In `.env.local`, set `DATABASE_URL` to a connection string for that role. Don't commit this file.
3. Use the code from [Support both token and password databases](#support-both-token-and-password-databases). When `DATABASE_URL` has a password, it connects with the password instead of asking Vercel for a token, so the same code runs on your machine and in your deployment.

</Steps>

## Common tasks

### Connect with psql or a GUI tool

`psql`, GUI tools, and other clients can't use a token yet. A token from `vercel integration resource token` doesn't name a branch, so Neon rejects it with `This JWT does not have authorization to access this resource`.

Connect with a role that has a password instead. [Create the role](/docs/manage/roles#create-a-role) in the Neon Console on the branch you want, and use its connection string from the **Connect** modal.

### Connect from scripts and CI

Scripts and CI jobs run outside a Vercel deployment, so they can't use a token yet: a token minted with a Vercel access token doesn't name a branch, and Neon rejects it. Connect with a role that has a password, and store its connection string as a CI secret. See [Set up local development](#set-up-local-development).

### Support both token and password databases

If the same code runs against databases with either kind of authentication, or with a password role on your machine, add the password function only when `DATABASE_URL` has no password:

```typescript
import { attachDatabasePool } from '@vercel/functions';
import { getIntegrationToken } from '@vercel/integrations';
import { Pool } from 'pg';
import { parseIntoClientConfig } from 'pg-connection-string';

const config = parseIntoClientConfig(process.env.DATABASE_URL!);

export const pool = new Pool({
  ...config,
  ...(config.password ? {} : { password: () => getIntegrationToken('neon') }),
  idleTimeoutMillis: 5_000,
});
attachDatabasePool(pool);
```

### Switch back to a password

For a database created with token authentication, you can switch the `neondb_owner` role between token and password authentication in the Neon Console:

1. In the Neon Console, open your project and select the branch.
2. In the sidebar, under **Postgres database**, select **Roles**.
3. Open the menu (**⋮**) next to `neondb_owner`, then select **Switch to password** or **Switch to OIDC**.
4. Review the warning, then click **Switch authentication**.

To switch with the [Neon API](/docs/reference/api/branches/update-project-branch-role), send the method you want, `password` or `oidc`:

```bash
curl -X PATCH "https://console.neon.tech/api/v2/projects/$PROJECT_ID/branches/$BRANCH_ID/roles/neondb_owner" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"role": {"type": "password"}}'
```

The response includes the role and the operations that apply the change. Wait for the operations to finish before your app reconnects. When you switch to a password, the response also includes the new password.

When you switch to password authentication, Neon generates a new password and shows it once. Save it, then update your app and Vercel environment variables before your app reconnects. The old password, if the role had one, isn't restored. When you switch to token authentication, the role's password stops working, so update your app to use tokens first.

Switching:

- Doesn't change the role's ownership or grants.
- Doesn't update your Vercel environment variables.
- Applies to one branch. Switching `neondb_owner` on your production branch doesn't change it on preview branches or other branches.
- Also works on [protected branches](/docs/guides/protected-branches).

---

## How token authentication works

```text
Your app (in a Vercel deployment)
   │  getIntegrationToken('neon')
   ▼
Vercel
   │  confirms the deployment and returns a short-lived token for the database
   ▼
Your app
   │  connects with the token as the Postgres password
   ▼
Neon
      checks the token's signature, project, branch, and role, then accepts the connection
```

- The integration creates the `neondb_owner` role as a token role, with no password. In the Neon Console, the role shows an **OIDC token** badge.
- Your app calls `getIntegrationToken()` from the [`@vercel/integrations`](https://www.npmjs.com/package/@vercel/integrations) package. It uses your deployment's [Vercel OIDC token](https://vercel.com/docs/oidc) to request a short-lived token for the database.
- Neon checks the token only when a connection opens. A connection that's already open keeps working after its token expires, and new connections need a current token. `getIntegrationToken()` caches the token in memory and refreshes it before it expires. Failures aren't cached, so a failed call is tried again the next time a connection opens.
- A token minted in a deployment is bound to one project, branch, and role. It doesn't work on any other branch, including that branch's children. Tokens minted outside a deployment, with the Vercel CLI, an access token, or in local development, don't name a branch, so Neon rejects them.
- A role uses either a password or a token, not both.

Code that connects with `DATABASE_URL` alone, such as `new Pool({ connectionString: process.env.DATABASE_URL })` or `neon(process.env.DATABASE_URL)`, fails on a database that uses token authentication, because the connection string has no password.

Pass `getIntegrationToken` as a function, so each new connection gets a current token. If you pass a token value instead, new connections start failing when that token expires:

```typescript
password: () => getIntegrationToken('neon'), // a current token for each new connection
password: await getIntegrationToken('neon'), // one token, which expires
```

## Choose which database a token is for

The first argument to `getIntegrationToken()` says which database the token is for. With one Neon database connected to your project, use `'neon'`.

If you connect more than one Neon database to the same project, give each extra connection a **Connection Name** when you [connect it](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project). The name is a prefix that Vercel adds to that database's environment variables, so they don't clash: with the name `MYDB`, you get `MYDB_DATABASE_URL`, `MYDB_PGHOST`, and so on. Add the same name after a slash to get a token for that database:

| Argument      | Token for                                                                                      |
| :------------ | :--------------------------------------------------------------------------------------------- |
| `'neon'`      | The Neon database connected with no connection name. Its variables have no prefix.             |
| `'neon/MYDB'` | The Neon database connected with the connection name `MYDB`. Its variables start with `MYDB_`. |
| `'store_...'` | The database with this Vercel resource ID, whatever its connection name.                       |

The name has to match exactly, and `'neon'` doesn't match a connection that has a name. Read the connection string from the same prefixed variable, for example `process.env.MYDB_DATABASE_URL`.

The resource ID is Vercel's ID for the database, and it starts with `store_`. In the Vercel dashboard, open **Storage**, then the database: the ID is the last part of the page's URL (`vercel.com/<team>/~/stores/integration/store_...`). You can also find it in the `id` field of `vercel integration list --json`. Use it if names are ambiguous: when two Neon databases are connected with the same connection name, or both with none, `getIntegrationToken()` throws an `ambiguous_resource` error.

## Environment variables

The integration sets the [same variables](/docs/guides/vercel-managed-integration#environment-variables-set-by-the-integration) as for password authentication, minus the password:

- `PGPASSWORD` and `POSTGRES_PASSWORD` aren't set.
- Connection strings have no password, for example `postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full`.
- Connection strings use `sslmode=verify-full` and omit `channel_binding=require`. Keep both that way: channel binding requires a stored password.
- Stored credentials for other Neon services aren't set either: there's no `NEON_AI_GATEWAY_TOKEN` and no Object Storage keys.
- If you leave **Sensitive** on when you connect the project, `vercel env pull` returns `[SENSITIVE]` instead of the Production and Preview values. Development values aren't sensitive, so pulling Development works.

The **Connect** modal in the Neon Console shows the same connection strings without a password, along with a notice that your app must supply a token as the password. Copying a connection string from the modal doesn't give you a working credential on its own. The modal also has code snippets for token authentication: the **Vercel SDK** options for node-postgres and the Neon serverless driver pass `getIntegrationToken('neon')` as the password, like the examples in [Connect your app](#connect-your-app).

## Branches and preview deployments

Preview branches created by [preview branching](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) also use token authentication. `getIntegrationToken()` returns a token for the branch the deployment uses, so your code doesn't change.

A preview deployment can connect only when it has its own preview branch. If preview branching is off, or the deployment has no Git branch, its token doesn't name a branch and the connection fails. See [Limitations](#limitations).

A token works only on the branch it was issued for. Get the token in the deployment that connects, rather than reusing one from another environment.

### Reset or restore a branch

You reset and restore branches in Neon, not in Vercel: use the Neon Console, the [Neon CLI](/docs/cli/branches), or the [Neon API](/docs/reference/api). To open the Neon Console, open the database from **Storage** in Vercel and click **Open in Neon**.

[Resetting a branch from its parent](/docs/guides/reset-from-parent), restoring it to an earlier time, and restoring it from another branch keep the branch's ID. Its tokens keep working, and you don't need to redeploy.

[Restoring from a snapshot](/docs/guides/backup-restore#restore-from-a-snapshot) gives the branch a new ID:

- **Production branch:** Neon sends Vercel the new branch, and your app's next token is for it, so you don't need to redeploy. Until your app gets that token, its connections fail. `getIntegrationToken()` reuses a token until shortly before it expires, so this can take up to 15 minutes.
- **Preview branch:** Redeploy the preview deployment so it gets a token for the restored branch.

## Existing databases

Databases created before token authentication keep using password authentication, and you don't need to change anything now. A way to move an existing database to token authentication is planned. This page will describe it when it's available.

## Limitations

During the beta, these cases aren't supported or haven't been tested with token authentication. If you depend on one of them, create the database with password authentication instead, or [switch `neondb_owner` to password authentication](#switch-back-to-a-password).

| Case                                                                                                                                                                                          | Status            | What to do instead                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Neon Functions](/docs/compute/functions/overview)                                                                                                                                            | Not supported yet | Use a database with password authentication.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Token roles other than `neondb_owner`                                                                                                                                                         | Not supported     | Connect as `neondb_owner`, or create a separate role with a password and connect with it.                                                                                                                                                                                                                                                                                                                                                                |
| Moving an existing database to token authentication                                                                                                                                           | Not available yet | Keep using password authentication. See [Existing databases](#existing-databases).                                                                                                                                                                                                                                                                                                                                                                       |
| Migrations in the build step, such as `prisma migrate deploy` or `drizzle-kit migrate`                                                                                                        | Not supported yet | Builds get a token for the deployment's branch, but migration tools that read only `DATABASE_URL` fail, because it has no password, and there's no supported way to pass them a token yet. Use a database with password authentication, or [switch `neondb_owner` to password authentication](#switch-back-to-a-password).                                                                                                                               |
| Apps not written in JavaScript or TypeScript                                                                                                                                                  | Not supported yet | `getIntegrationToken()` is only available in the `@vercel/integrations` npm package. Use a database with password authentication.                                                                                                                                                                                                                                                                                                                        |
| Tokens in local development, `psql`, scripts, and CI                                                                                                                                          | Not supported yet | Tokens minted outside a deployment don't name a branch, so Neon rejects them. Connect with a role that has a password. See [Set up local development](#set-up-local-development).                                                                                                                                                                                                                                                                        |
| Branches you create in Neon with the Console, CLI, or API                                                                                                                                     | Not supported yet | Deployments only get tokens for branches the integration created. Connect to other branches with a role that has a password.                                                                                                                                                                                                                                                                                                                             |
| Preview deployments without a preview branch                                                                                                                                                  | Not supported     | A preview deployment's token names a branch only when [preview branching](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) creates one for it. Without one, for example when preview branching is off or the deployment has no Git branch, Neon rejects the token with `This JWT does not have authorization to access this resource`. Turn on preview branching, or use a database with password authentication. |
| [postgres.js](https://github.com/porsager/postgres) with `attachDatabasePool()`, before version 4 or without `idle_timeout`                                                                   | Not supported     | `attachDatabasePool()` supports postgres.js 4 or later when the pool sets `idle_timeout`, for example `idle_timeout: 5`. Without it, idle connections are never closed, and `attachDatabasePool()` warns about it. Or use node-postgres or the Neon serverless driver.                                                                                                                                                                                   |
| Tools that reconnect later or store a connection string, such as GUI clients, `pg_dump`, logical replication subscribers, and the [Import Data Assistant](/docs/import/import-data-assistant) | Not supported yet | These tools need a credential that lasts, and tokens are short-lived. Use a role with a password, or [switch `neondb_owner` to password authentication](#switch-back-to-a-password). See [Move a database to a Neon-managed organization](/docs/guides/vercel-managed-integration#move-a-database-to-a-neon-managed-organization).                                                                                                                       |
| `neon psql`, `neon connection-string`, and other Neon CLI commands that connect                                                                                                               | Not supported yet | These commands get the role's password from the Neon API, and token roles don't have one. Connect with a role that has a password.                                                                                                                                                                                                                                                                                                                       |
| [AI Gateway](/docs/ai-gateway/overview)                                                                                                                                                       | Not supported yet | AI Gateway doesn't accept a deployment's token yet, and databases that use token authentication don't get an AI Gateway credential. Use a database with password authentication if you need AI Gateway.                                                                                                                                                                                                                                                  |
| [Object Storage](/docs/storage/overview)                                                                                                                                                      | Not supported yet | Databases that use token authentication don't get Object Storage keys, and Object Storage doesn't accept a deployment's token yet. Use a database with password authentication if you need Object Storage.                                                                                                                                                                                                                                               |
| [Transferring the Vercel project to another team](/docs/guides/vercel-managed-integration#project-transfers-between-teams)                                                                    | Not tested yet    | Use a database with password authentication if you plan to move the project.                                                                                                                                                                                                                                                                                                                                                                             |

## Troubleshooting

### A connection fails

Check these first:

- **No password in the connection**: The connection strings in your environment variables don't include one, so pass `getIntegrationToken()` as the password. With node-postgres:

  ```typescript
  const pool = new Pool({
    ...parseIntoClientConfig(process.env.DATABASE_URL!),
    password: () => getIntegrationToken('neon'), // [!code ++]
  });
  ```

  For other drivers, see [Connect your app](#connect-your-app).

- **Connections fail a few minutes after a deploy**: You're probably passing a token value instead of a function. Pass `() => getIntegrationToken('neon')` so each new connection gets a current token:

  ```typescript
  password: await getIntegrationToken('neon'), // [!code --]
  password: () => getIntegrationToken('neon'), // [!code ++]
  ```

- **`This JWT does not have authorization to access this resource`**: The token isn't valid for this connection. It was issued for another branch, project, or role. A token works only on the branch it was issued for, so get it in the same deployment that connects. Tokens minted outside a deployment, with the Vercel CLI or in local development, don't name a branch and fail on every branch: connect with a role that has a password. See [Set up local development](#set-up-local-development).
- **`password authentication failed for user 'neondb_owner'`** when you connect with a token: The role was [switched to password authentication](#switch-back-to-a-password), so it doesn't accept tokens. Switch it back to OIDC, or connect with its password.
- **`Provided authentication token is not a valid JWT encoding`**: The password isn't a token, for example a stored password, an empty value, or a token cut short when you copied it. Pass `() => getIntegrationToken('neon')` as the password, as shown for no password in the connection.
- **`signature error`**: The token's signature doesn't check out, usually because it was changed or damaged after Vercel issued it. Get a new token.
- **`JWT token has expired`**: The connection used a token after it expired. Pass `getIntegrationToken` as a function, not a token value, so each new connection gets a current token, as shown for connections that fail a few minutes after a deploy.
- **Channel binding**: Remove `channel_binding=require` if you added it. It requires a stored password.
- **Certificate errors**: Keep `sslmode=verify-full`. `parseIntoClientConfig()` turns it into certificate and hostname checks; if you build the connection options yourself, set `ssl: { rejectUnauthorized: true }` for node-postgres. For `psql`, add `sslrootcert=system` (libpq 16 or later).

### `getIntegrationToken()` throws an error

- **`not_found`**: No matching database is connected to the project for this deployment's environment. Check the argument you passed and the environments you selected when you [connected the project](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project).
- **`ambiguous_resource`**: Two Neon databases are connected to the project with the same connection name, or both with none. Give one of the connections a different [connection name](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project) and pass it (`'neon/MYDB'`), or pass the resource ID. See [Choose which database a token is for](#choose-which-database-a-token-is-for).
- **`invalid_resource`**: The argument is empty. A value Vercel doesn't recognize gives `not_found` instead.
- **`VercelOidcTokenError`** outside a deployment: There's no Vercel OIDC token to use. Tokens don't work outside a deployment yet, so connect with a role that has a password. See [Set up local development](#set-up-local-development).

### Neon rejects a password reset or reveal

`the role uses OIDC token authentication and has no password` means the role uses token authentication, so there's no password to reveal or reset. Connect with a token, or [switch to a password](#switch-back-to-a-password).

## Frequently asked questions

<Faq>

<FaqItem question="Why is there no password in my DATABASE_URL?">

Your database uses OIDC token authentication. Instead of a stored password, your app gets a short-lived token from Vercel and uses it as the Postgres password. In your connection code, set the password to `() => getIntegrationToken('neon')`. See [Connect your app](#connect-your-app) for each driver.

</FaqItem>

<FaqItem question="Why doesn't my token work on a preview branch?">

Each token works only on the branch it was issued for, not on any other branch, including that branch's children. Check these:

- **The preview has no preview branch.** A preview deployment gets a token only for its own preview branch. If [preview branching](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) is off, or the deployment has no Git branch, there's no branch to issue a token for, and the connection fails. Turn on preview branching and redeploy.
- **The token came from somewhere else.** Call `getIntegrationToken('neon')` in the code that connects, so each deployment gets a token for its own branch. Don't copy a token into an environment variable or reuse one from another deployment.

</FaqItem>

<FaqItem question="Can I switch back to a password?">

Yes, one branch at a time. In the Neon Console, open the branch, select **Roles**, open the menu (**⋮**) next to `neondb_owner`, and select **Switch to password**. Neon generates a new password and shows it once. Then add it to the connection strings in your Vercel environment variables and redeploy. The role no longer accepts tokens, so remove the password function from your code, or use the code from [Support both token and password databases](#support-both-token-and-password-databases), which uses the password when `DATABASE_URL` has one. See [Switch back to a password](#switch-back-to-a-password), which also covers the API.

</FaqItem>

<FaqItem question="What happens to my existing Vercel database?">

Nothing changes for now. Databases created before token authentication keep using passwords, and you don't need to do anything. To try tokens, [create a new database](#create-a-database-with-token-authentication) with **OIDC tokens** selected. See [Existing databases](#existing-databases).

</FaqItem>

</Faq>

<NeedHelp/>
