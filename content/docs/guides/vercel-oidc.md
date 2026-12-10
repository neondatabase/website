---
title: Connect from Vercel with OIDC tokens
subtitle: Use short-lived Vercel tokens instead of a stored database password (beta)
summary: >-
  OIDC token authentication lets a Vercel app connect to a Lakebase Postgres
  database created from the Vercel Marketplace without a stored password: the app
  calls getIntegrationToken('neon') from @vercel/integrations and passes the
  short-lived token as the Postgres password. Covers opting in, connecting with
  node-postgres, the Neon serverless driver, Drizzle, and Prisma, local
  development and CI with a Vercel access token, psql access, switching back to a
  password, preview branches, environment variables, beta limitations, and
  troubleshooting.
tag: beta
enableTableOfContents: true
updatedOn: '2026-12-10T22:44:54.716Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<a href="#connect-your-app">How to connect your Vercel app with a token instead of a password</a>
<a href="#set-up-local-development">How to use tokens in local development</a>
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
OIDC token authentication is in beta. You opt in through Vercel when you create a database, and it applies to new databases only: [existing databases](#existing-databases) keep using a password. Some Neon features and workflows don't work with it yet.
</Admonition>

## Before you start

Check that token authentication fits your app. These are the cases most likely to block you:

- **Neon Functions and Neon Realtime** don't work with a database that uses token authentication yet.
- **Migrations in the Vercel build step** (`prisma migrate deploy`, `drizzle-kit migrate`) read `DATABASE_URL`, which has no password, so they fail without extra setup.
- **Apps not written in JavaScript or TypeScript**: getting a token requires the `@vercel/integrations` npm package. Support for Python and Go is planned.

See [Limitations](#limitations) for the full list. If one of these applies, use a database with password authentication for now.

You also need a Vercel project that runs on [Fluid compute](https://vercel.com/docs/fluid-compute), the default for Vercel Functions, and Node.js code that connects with node-postgres, the Neon serverless driver, Drizzle, or Prisma.

<Steps>

## Create a database with token authentication

Create a Neon database from the Vercel Marketplace, as described in the [installation walkthrough](/docs/guides/vercel-managed-integration#installation-walkthrough), and opt in to OIDC token authentication when you create it. Then [connect the database to your Vercel project](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project).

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
- `getIntegrationToken('neon')` gets a token for the Neon database connected to your project. If you connected it with a custom prefix, see [Choose which database a token is for](#choose-which-database-a-token-is-for).
- `attachDatabasePool()` closes idle connections before Vercel suspends the function. The 5-second idle timeout is the one Vercel recommends for it.
- Prisma connects through the node-postgres pool with its [driver adapter](https://www.prisma.io/docs/orm/overview/databases/postgresql#using-driver-adapters), so it gets the same tokens.

The Neon serverless driver needs `@neondatabase/serverless` 1.2.0 or later to accept a password function.

## Deploy and check the connection

Deploy your app and run a query. Preview deployments work without changes: each one connects to its own [preview branch](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) with a token for that branch.

If a connection fails, see [Troubleshooting](#troubleshooting).

## Set up local development

On your machine, there's no deployment for Vercel to vouch for, so `getIntegrationToken()` authenticates with a Vercel access token instead:

1. On the Vercel [Account Tokens](https://vercel.com/account/tokens) page, create a token. Scope it to the team, and if possible the project, that owns the database, and give it an expiration. See [How do I use a Vercel API access token?](https://vercel.com/kb/guide/how-do-i-use-a-vercel-api-access-token)
2. Add the token and your team ID to `.env.local`, along with `DATABASE_URL`. Don't commit this file.

   ```bash filename=".env.local"
   VERCEL_TOKEN=<your-vercel-access-token>
   VERCEL_TEAM_ID=team_abc123
   DATABASE_URL=postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full
   ```

3. Pass the token only when it's set, so the same code also runs in your deployment:

   ```typescript
   import { attachDatabasePool } from '@vercel/functions';
   import { getIntegrationToken } from '@vercel/integrations';
   import { Pool } from 'pg';
   import { parseIntoClientConfig } from 'pg-connection-string';

   // Set only on your machine, never in a deployment
   const localAuth = process.env.VERCEL_TOKEN
     ? { vercelToken: process.env.VERCEL_TOKEN, teamId: process.env.VERCEL_TEAM_ID! }
     : undefined;

   export const pool = new Pool({
     ...parseIntoClientConfig(process.env.DATABASE_URL!),
     password: () => getIntegrationToken('neon', localAuth),
     idleTimeoutMillis: 5_000,
   });
   attachDatabasePool(pool);
   ```

<Admonition type="warning" title="These tokens work on every branch">
A token that `getIntegrationToken()` mints with a Vercel access token isn't tied to one branch: it works on every branch of the database. Keep `VERCEL_TOKEN` out of your deployments and source control, and give it the narrowest scope and shortest expiration that work for you.
</Admonition>

</Steps>

## Common tasks

### Connect with psql or a GUI tool

Get a token with the [Vercel CLI](https://vercel.com/docs/cli/integration#vercel-integration-resource-token) and pass it as the password. `my-database` is the database's name in Vercel:

```bash
PGPASSWORD="$(vercel integration resource token my-database)" \
  psql "postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4.us-east-2.aws.neon.tech/neondb?sslmode=verify-full&sslrootcert=system"
```

`vercel integration resource token` is in private beta. It gets a token as you, so you need permission to view the database's secrets in the Vercel dashboard, and the database doesn't have to be connected to a project. To get the token a project's Development environment receives instead, add `--project <project-name>`. Add `--json` to also see when the token expires.

`sslrootcert=system` (libpq 16 or later) tells `psql` to check Neon's certificate against your system's CA certificates. Without it, `sslmode=verify-full` fails with `root certificate file "..." does not exist`.

Tokens from the CLI expire after 15 minutes, and Vercel limits how many you can get in a few minutes, so reuse a token while it's valid. A GUI tool that reconnects after its token has expired fails until you give it a new one.

### Get a token in scripts and CI

In a shell script or CI job, use the Vercel CLI as in [Connect with psql or a GUI tool](#connect-with-psql-or-a-gui-tool), and sign it in with a Vercel access token stored as a secret, for example `vercel integration resource token my-database --token "$VERCEL_TOKEN"`.

In JavaScript or TypeScript code, pass a Vercel access token and the ID of the team that owns the database to `getIntegrationToken()`, as in [local development](#set-up-local-development):

```typescript
const token = await getIntegrationToken('neon', {
  vercelToken: process.env.VERCEL_TOKEN,
  teamId: process.env.VERCEL_TEAM_ID,
});
```

### Support both token and password databases

If the same code runs against databases with either kind of authentication, add the password function only when there's no password:

```typescript
import { getIntegrationToken } from '@vercel/integrations';
import { Pool } from 'pg';
import { parseIntoClientConfig } from 'pg-connection-string';

export const pool = new Pool({
  ...parseIntoClientConfig(process.env.DATABASE_URL!),
  ...(process.env.PGPASSWORD ? {} : { password: () => getIntegrationToken('neon') }),
  idleTimeoutMillis: 5_000,
});
```

### Switch back to a password

For a database created with token authentication, you can switch the `neondb_owner` role between token and password authentication in the Neon Console:

1. In the Neon Console, open your project and select the branch.
2. Open the **Roles & Databases** tab.
3. Open the menu next to `neondb_owner`, then select **Switch to password** or **Switch to OIDC**.
4. Review the warning, then click **Switch authentication**.

When you switch to password authentication, Neon generates a new password and shows it once. Save it, then update your app and Vercel environment variables before your app reconnects. The old password, if the role had one, isn't restored. When you switch to token authentication, the role's password stops working, so update your app to use tokens first.

Switching:

- Doesn't change the role's ownership or grants.
- Doesn't update your Vercel environment variables.
- Applies to one branch. Switching `neondb_owner` on your production branch doesn't change it on preview branches or other branches.
- Isn't available on [protected branches](/docs/guides/protected-branches).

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
- A token minted in a deployment is bound to one project, branch, and role. It doesn't work on any other branch, including that branch's children. A token minted with a Vercel access token (for local development, scripts, and CI) isn't bound to a branch.
- A role uses either a password or a token, not both.

Code that connects with `DATABASE_URL` alone, such as `new Pool({ connectionString: process.env.DATABASE_URL })` or `neon(process.env.DATABASE_URL)`, fails on a database that uses token authentication, because the connection string has no password.

Pass `getIntegrationToken` as a function, so each new connection gets a current token. If you pass a token value instead, new connections start failing when that token expires:

```typescript
password: () => getIntegrationToken('neon'), // a current token for each new connection
password: await getIntegrationToken('neon'), // one token, which expires
```

## Choose which database a token is for

The first argument to `getIntegrationToken()` says which database the token is for:

| Argument      | Selects                                                                                                                                                    |
| :------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'neon'`      | The Neon database connected to your project without a [custom prefix](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project) |
| `'neon/MYDB'` | The Neon database connected with the custom prefix `MYDB`                                                                                                  |
| `'store_...'` | The database with that Vercel resource ID                                                                                                                  |

`'neon'` matches only a connection with no prefix, and a prefix has to match exactly. If two Neon databases are connected to the project with the same prefix, or both with none, `getIntegrationToken()` throws an `ambiguous_resource` error: give one of the connections a different prefix, or pass the resource ID.

## Environment variables

The integration sets the [same variables](/docs/guides/vercel-managed-integration#environment-variables-set-by-the-integration) as for password authentication, minus the password:

- `PGPASSWORD` and `POSTGRES_PASSWORD` aren't set.
- Connection strings have no password, for example `postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full`.
- Connection strings use `sslmode=verify-full` and omit `channel_binding=require`. Keep both that way: channel binding requires a stored password.

The **Connect** modal in the Neon Console shows the same connection strings without a password, along with a notice that your app must supply a token as the password. Copying a connection string from the modal doesn't give you a working credential on its own.

## Branches and preview deployments

Preview branches created by [preview branching](/docs/guides/vercel-managed-integration#enable-automated-preview-branching-recommended) also use token authentication. `getIntegrationToken()` returns a token for the branch the deployment uses, so your code doesn't change.

A token works only on the branch it was issued for. Get the token in the deployment that connects, rather than reusing one from another environment.

## Existing databases

Databases created before token authentication keep using password authentication, and you don't need to change anything now. A way to move an existing database to token authentication is planned. This page will describe it when it's available.

## Limitations

During the beta, these cases aren't supported or haven't been tested with token authentication. If you depend on one of them, create the database with password authentication instead, or [switch `neondb_owner` to a password](#switch-back-to-a-password).

| Case                                                                                                                                                                                          | Status            | What to do instead                                                                                                                                                                                                                                                                           |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Neon Functions](/docs/compute/functions/overview) and [Neon Realtime](/docs/realtime/overview)                                                                                               | Not supported yet | Use a database with password authentication. Don't turn on Realtime for a database that uses token authentication.                                                                                                                                                                           |
| Token roles other than `neondb_owner`                                                                                                                                                         | Not supported     | Connect as `neondb_owner`, or create a separate role with a password and connect with it.                                                                                                                                                                                                    |
| Moving an existing database to token authentication                                                                                                                                           | Not available yet | Keep using password authentication. See [Existing databases](#existing-databases).                                                                                                                                                                                                           |
| Switching authentication on a [protected branch](/docs/guides/protected-branches)                                                                                                             | Not supported     | Switch on an unprotected branch, or use the method the branch already has.                                                                                                                                                                                                                   |
| Migrations in the build step, such as `prisma migrate deploy` or `drizzle-kit migrate`                                                                                                        | Not tested yet    | Vercel's OIDC token is available during builds, so a build script can get a token, but there's no tested approach yet. Migration tools that read only `DATABASE_URL` fail, because it has no password. Use a database with password authentication until a supported approach is documented. |
| Apps not written in JavaScript or TypeScript                                                                                                                                                  | Not supported yet | `getIntegrationToken()` is only available in the `@vercel/integrations` npm package. Support for Python and Go is planned. Until then, use a database with password authentication.                                                                                                          |
| Local development and CI                                                                                                                                                                      | Not tested yet    | Use a Vercel access token. See [Set up local development](#set-up-local-development) and [Get a token in scripts and CI](#get-a-token-in-scripts-and-ci).                                                                                                                                    |
| Branches you create in Neon with the Console, CLI, or API                                                                                                                                     | Not tested yet    | Deployments only get tokens for branches the integration created. For other branches, use a token minted with a Vercel access token, which isn't bound to a branch. See [Get a token in scripts and CI](#get-a-token-in-scripts-and-ci).                                                     |
| Restoring or resetting a branch                                                                                                                                                               | Not tested yet    | Neon updates Vercel when your production branch is restored. Redeploy preview deployments afterward so they connect to their restored branches.                                                                                                                                              |
| [postgres.js](https://github.com/porsager/postgres) with `attachDatabasePool()`                                                                                                               | Not supported     | Use node-postgres or the Neon serverless driver, which `attachDatabasePool()` supports. postgres.js accepts a password function, but its idle connections aren't closed before the function suspends.                                                                                        |
| Tools that reconnect later or store a connection string, such as GUI clients, `pg_dump`, logical replication subscribers, and the [Import Data Assistant](/docs/import/import-data-assistant) | Works differently | Give the tool a new token each time it connects, or switch to a password. See [Move a database to a Neon-managed organization](/docs/guides/vercel-managed-integration#move-a-database-to-a-neon-managed-organization).                                                                      |
| The Neon Console SQL Editor and Tables page                                                                                                                                                   | Not tested yet    | Connect with `psql` and a token. See [Connect with psql or a GUI tool](#connect-with-psql-or-a-gui-tool).                                                                                                                                                                                    |
| Object Storage, AI Gateway, the Data API, and Managed Better Auth                                                                                                                             | Not tested yet    | Use a database with password authentication if you depend on them.                                                                                                                                                                                                                           |
| [Transferring the Vercel project to another team](/docs/guides/vercel-managed-integration#project-transfers-between-teams)                                                                    | Not tested yet    | Use a database with password authentication if you plan to move the project.                                                                                                                                                                                                                 |

## Troubleshooting

### A connection fails

Check these first:

- **No password in the connection**: Pass `getIntegrationToken()` as the password. The connection strings in your environment variables don't include one.
- **Connections fail a few minutes after a deploy**: You're probably passing a token value instead of a function. Pass `() => getIntegrationToken('neon')` so each new connection gets a current token.
- **Wrong branch**: A token works only on the branch it was issued for. Get the token in the same deployment that connects, rather than reusing one from another environment.
- **Channel binding**: Remove `channel_binding=require` if you added it. It requires a stored password.
- **Certificate errors**: Keep `sslmode=verify-full`. `parseIntoClientConfig()` turns it into certificate and hostname checks; if you build the connection options yourself, set `ssl: { rejectUnauthorized: true }` for node-postgres. For `psql`, add `sslrootcert=system` (libpq 16 or later).

### `getIntegrationToken()` throws an error

- **`not_found`**: No matching database is connected to the project for this deployment's environment. Check the argument you passed and the environments you selected when you [connected the project](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project).
- **`ambiguous_resource`**: Two Neon databases are connected to the project with the same prefix, or both with no prefix. Give one of the connections a different [custom prefix](/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project) and pass it (`'neon/MYDB'`), or pass the resource ID. See [Choose which database a token is for](#choose-which-database-a-token-is-for).
- **`invalid_resource`**: The argument is empty or isn't a valid `'neon'` or `'neon/PREFIX'` value.
- **`forbidden`** with a Vercel access token: The token isn't valid, has expired, or can't read the project's integration resources. Check its scope and expiration on the [Account Tokens](https://vercel.com/account/tokens) page, and that `teamId` is the team that owns the database.
- **`VercelOidcTokenError`** outside a deployment: There's no Vercel OIDC token to use. Pass `vercelToken` and `teamId`. See [Set up local development](#set-up-local-development).

To see why a call failed, catch `IntegrationTokenError`, which has `status`, `code`, and `message` fields:

```typescript
import { getIntegrationToken, IntegrationTokenError } from '@vercel/integrations';

try {
  await getIntegrationToken('neon');
} catch (error) {
  if (error instanceof IntegrationTokenError) {
    console.error(`Token request failed: ${error.code} (${error.status ?? 'no status'}): ${error.message}`);
  }
  throw error;
}
```

### Neon rejects a password reset or reveal

`the role uses OIDC token authentication and has no password` means the role uses token authentication, so there's no password to reveal or reset. Connect with a token, or [switch to a password](#switch-back-to-a-password).

## Frequently asked questions

<Faq>

<FaqItem question="Why is there no password in my DATABASE_URL?">

Your database uses OIDC token authentication. Instead of a stored password, your app gets a short-lived token from Vercel and passes it as the Postgres password. See [Connect your app](#connect-your-app).

</FaqItem>

<FaqItem question="Why doesn't my token work on a preview branch?">

Each token works only on the branch it was issued for, not on any other branch, including that branch's children. Get the token in the deployment that connects, and `getIntegrationToken()` returns one for that deployment's branch. Don't reuse a token from another environment.

</FaqItem>

<FaqItem question="Can I switch back to a password?">

Yes. In the Neon Console, switch `neondb_owner` to password authentication on the branch. Neon generates a new password and shows it once, and you update your app and Vercel environment variables yourself. See [Switch back to a password](#switch-back-to-a-password).

</FaqItem>

<FaqItem question="What happens to my existing Vercel database?">

Nothing changes for now. Databases created before token authentication keep using passwords, and you don't need to do anything. See [Existing databases](#existing-databases).

</FaqItem>

</Faq>

<NeedHelp/>
