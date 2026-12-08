---
title: Connecting with the Vercel-Managed Integration
subtitle: Create and manage Neon databases directly from your Vercel dashboard
summary: >-
  The Vercel-Managed Integration (also called Neon Postgres Native Integration)
  provisions a Lakebase Postgres database from the Vercel Marketplace and routes all
  billing through your Vercel invoice, injecting DATABASE_URL and related
  environment variables automatically. Choose this path over the Neon-Managed
  Integration when you have no existing Neon account or want a single Vercel
  bill; it does not support the `neon login` CLI command. Automated Preview
  Branching creates an isolated copy-on-write Lakebase Postgres branch for each Git
  branch you deploy as a Vercel Preview Deployment, with branches cleaned up according to Vercel's 6-month
  default deployment retention policy.
redirectFrom:
  - /docs/guides/vercel-native-integration
  - /docs/guides/vercel-native-integration-previews
enableTableOfContents: true
updatedOn: '2026-12-08T11:45:18.772Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<a href="#about-this-integration">What the Vercel-Managed Integration is</a>
<a href="#installation-walkthrough">How to install it from the Vercel Marketplace</a>
<a href="#enable-automated-preview-branching-recommended">How (and why) to enable automated Preview Branching</a>
<a href="#choose-a-production-branch">How to choose which branch feeds Vercel Production</a>
<a href="#oidc-token-authentication-beta">How to connect with short-lived Vercel tokens instead of a password</a>
<a href="#managing--billing">Where to manage billing and configuration</a>
</DocsList>

<DocsList title="Related topics" theme="docs">
<a href="/docs/guides/neon-managed-vercel-integration">Neon-Managed Integration</a>
<a href="/docs/guides/vercel-manual">Manual Connections</a>
</DocsList>
</InfoBlock>

---

## About this integration

**Vercel-Managed Integration** (also known as _Neon Postgres Native Integration_) lets you add a Lakebase Postgres database to your Vercel project **with billing handled entirely inside Vercel**. Installing it:

- Creates a Neon account + project for you (if you don't already have one)
- For existing Neon users, adds a new organization named `Vercel: <team-name>` to your account
- Injects the required database environment variables (`DATABASE_URL`, etc.) into your Vercel project
- Optionally creates a dedicated database branch for each Git branch you preview, so you can test schema changes safely

<Admonition type="note" title="Who should use this path?">
Choose the Vercel-Managed Integration if you **do not already have a Neon account** *or* you prefer to consolidate payment for Neon inside your Vercel invoice.
</Admonition>

---

## Installation walkthrough

<Steps>

## Open Neon integration

Open the [Neon integration on the Vercel Marketplace](https://vercel.com/marketplace/neon) and click **Install**.

## Add the integration in Vercel

This opens the **Install Neon** modal where you can choose between two options. Select **Create New Neon Account**, then click **Continue**.

## Choose a team

Under **Choose Team**, select the Vercel team to install Neon to, then click **Continue**. If Neon is already installed for that team, you can still continue: the new database joins the existing installation.

## Complete Vercel's configuration

Under **Configuration and Plan**, choose a region and set the optional services:

- **Auth** (on by default): provisions [Managed Better Auth](/docs/auth/overview) for your app's users, with profiles synced to Postgres.
- **Realtime** (off by default): enables [Neon Realtime](/docs/realtime/overview) (beta) on the database's default branch. Preview branches get their own. You can only turn on Realtime when you create a database, not for an existing one. Realtime doesn't work yet with [OIDC token authentication](#oidc-token-authentication-beta).

Auth and Realtime apply only to the database you're creating. Under **Installation Plan**, choose a plan. The plan applies to every database in this installation. Click **Continue**.

## Confirm and create

On the **Confirmation** step, review the **Resource Name** and the parameters, then click **Create**. The resource name becomes the database name in Vercel and the project name in Neon. (Remember: a "Database" in Vercel is a **Project** in Neon.) If you go back to an earlier step, check the parameters again before you click **Create**, because going back resets your choices and generates a new name.

When **Your Neon database is ready to use** appears, click **Continue**.

## Connect a project

The **Connect a Project** step lets you connect the database to a Vercel project right away. See [Connecting the database to a Vercel project](#connecting-the-database-to-a-vercel-project) for the options, or click **Skip** to connect later.

## View storage settings

You'll land on the database's page in Vercel **Storage**, which shows its status, plan, connected projects, and quickstart snippets for connecting.

## Optionally open the project in the Neon Console

From the **Storage** tab, click **Open in Neon** to jump straight to your new Neon project in the Neon Console. You'll notice it lives in an organization named `Vercel: <your-vercel-team>`.

</Steps>

---

## Connecting the database to a Vercel project

You can connect a project during installation (the **Connect a Project** step) or later from **Storage → `<your database>` → Connect to Project**.

1. Choose the Vercel **Project** and the **Environments** that should receive database variables. **Production** and **Preview** are selected by default. Add **Development** if you also want the variables in that environment.
2. (Optional) Under **Create database branch for deployment**, select **Preview** to turn on _Preview Branching_ (see next section). Leave **Production** unchecked: production deployments use your [production branch](#choose-a-production-branch).
3. (Optional) Set a **Custom Prefix** for the environment variables. You only need one if your Vercel project already uses the unprefixed variable names, for example from a database you connected earlier.
4. (Optional) Leave **Sensitive** on (the default) to store the variables as [sensitive environment variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables), which can't be read back from the Vercel dashboard or CLI. Turn it off if you need to view or pull the values.
5. Click **Connect**.

To change these settings later, open **Storage → `<your database>` → Projects**, then select **Update Project Connection** from the **⋮** menu next to your project.

---

## OIDC token authentication (beta)

A database you create from the Vercel Marketplace can authenticate with short-lived tokens that Vercel issues, instead of a stored database password. Your app requests a token at runtime and passes it as the Postgres password. No password is stored in your Vercel environment variables, so there's no long-lived credential to leak or rotate.

<Admonition type="note" title="Beta availability">
OIDC token authentication is in beta:

- You opt in through Vercel when you create the database.
- It applies to new databases. See [Existing databases](#existing-databases).
- Some Neon features and workflows don't work with token authentication yet. Check [Token authentication limitations](#token-authentication-limitations) before you opt in.

</Admonition>

### Existing databases

Databases created before token authentication keep using password authentication, and you don't need to change anything now. A way to move an existing database to token authentication is planned. This page will describe it when it's available.

### How token authentication works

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
- Neon checks the token only when a connection opens. A connection that's already open keeps working after its token expires, and new connections need a current token. `getIntegrationToken()` caches the token in memory and refreshes it before it expires, so pass it as a function, not a fixed value.
- Each token is bound to one project, branch, and role. A token for one branch doesn't work on any other branch, including that branch's children.
- A role uses either a password or a token, not both.

### Environment variables for token authentication

The integration sets the [same variables](#environment-variables-set-by-the-integration) as for password authentication, minus the password:

- `PGPASSWORD` and `POSTGRES_PASSWORD` aren't set.
- Connection strings have no password, for example `postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech/neondb?sslmode=verify-full`.
- Connection strings use `sslmode=verify-full` and omit `channel_binding=require`. Keep both that way: channel binding requires a stored password.

The **Connect** modal in the Neon Console shows the same connection strings without a password, along with a notice that your app must supply a token as the password. Copying a connection string from the modal doesn't give you a working credential on its own.

### Connect your app with a token

Code that connects with `DATABASE_URL` alone, such as `new Pool({ connectionString: process.env.DATABASE_URL })` or `neon(process.env.DATABASE_URL)`, fails on a database that uses token authentication, because the connection string has no password. Pass a token as the password instead.

Install the package:

```bash
npm install @vercel/integrations
```

`getIntegrationToken('neon')` gets a token for the Neon database connected to your project without a [custom prefix](#connecting-the-database-to-a-vercel-project). If you set a prefix, pass it after a slash, for example `getIntegrationToken('neon/MYDB')`. You can also pass the database's Vercel resource ID, which starts with `store_`. If more than one connected database matches, `getIntegrationToken()` throws an `ambiguous_resource` error: pass the resource ID instead.

These examples are for [Fluid compute](https://vercel.com/docs/fluid-compute), the default for Vercel Functions. `parseIntoClientConfig()` turns `DATABASE_URL` into connection options, including certificate checks for `sslmode=verify-full`, and the password function supplies the token. `attachDatabasePool()` from [`@vercel/functions`](https://www.npmjs.com/package/@vercel/functions) closes idle connections before Vercel suspends the function, and the short idle timeout is the one Vercel recommends for it.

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

The Prisma example uses Prisma's [driver adapter for node-postgres](https://www.prisma.io/docs/orm/overview/databases/postgresql#using-driver-adapters), so Prisma connects through the same pool and the same tokens.

Pass `getIntegrationToken` as a function, as these examples do, so each new connection gets a current token. If you pass a token value instead, new connections start failing when that token expires:

```typescript
password: () => getIntegrationToken('neon'), // a current token for each new connection
password: await getIntegrationToken('neon'), // one token, which expires
```

The Neon serverless driver needs `@neondatabase/serverless` 1.2.0 or later to accept a password function. See [Connection parameters](/docs/serverless/serverless-driver-configuration#connection-parameters).

[postgres.js](https://github.com/porsager/postgres) also accepts a password function (`postgres(process.env.DATABASE_URL!, { password: () => getIntegrationToken('neon') })`), but `attachDatabasePool()` doesn't support postgres.js pools, so idle connections aren't closed before the function suspends.

To write code that works with both token and password authentication, add the password function only when there's no password:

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

### Connect from outside Vercel

Outside a Vercel deployment, `getIntegrationToken()` needs a Vercel OIDC token for your project from somewhere else.

**For local development**, link your project and pull its environment variables with the [Vercel CLI](https://vercel.com/docs/cli):

```bash
vercel link
vercel env pull
```

`vercel env pull` writes the Development environment's variables, including `VERCEL_OIDC_TOKEN`, to `.env.local`. Load that file when you run your app (`next dev` does this for you), and the same code as in your deployment gets a token. When the pulled token expires, `@vercel/integrations` gets a new one through the Vercel CLI, so stay signed in with `vercel login`. The database must be connected to the project's Development environment; otherwise `getIntegrationToken()` throws a `not_found` error.

**For scripts and CI**, pass a Vercel access token and the ID of the team that owns the database:

```typescript
const token = await getIntegrationToken('neon', {
  vercelToken: process.env.VERCEL_TOKEN,
  teamId: 'team_abc123',
});
```

To connect with `psql` or a GUI tool, use the token as the password. For example:

```bash
PGPASSWORD="<token>" psql "postgresql://neondb_owner@ep-cool-darkness-a1b2c3d4.us-east-2.aws.neon.tech/neondb?sslmode=verify-full&sslrootcert=system"
```

`sslrootcert=system` (libpq 16 or later) tells `psql` to check Neon's certificate against your system's CA certificates. Without it, `sslmode=verify-full` fails with `root certificate file "..." does not exist`, because `psql` has no CA to check against. Tokens expire quickly, so get a new one each time you connect. A GUI tool that reconnects later, after its token has expired, fails until you give it a new token.

### Token authentication on preview branches

Preview branches created by [preview branching](#enable-automated-preview-branching-recommended) also use token authentication. `getIntegrationToken()` returns a token for the branch the deployment uses, so your code doesn't change.

### Switch between token and password authentication

For a database created with token authentication, you can switch the `neondb_owner` role between token and password authentication in the Neon Console. Switching doesn't change the role's ownership or grants, and it doesn't update your Vercel environment variables. It applies to one branch: switching `neondb_owner` on your production branch doesn't change it on preview branches or other branches.

1. In the Neon Console, open your project and select the branch.
2. Open the **Roles & Databases** tab.
3. Open the menu next to `neondb_owner`, then select **Switch to password** or **Switch to OIDC**.
4. Review the warning, then click **Switch authentication**.

When you switch to password authentication, Neon generates a new password and shows it once. Save it, then update your app and Vercel environment variables before your app reconnects. The old password, if the role had one, isn't restored. When you switch to token authentication, the role's password stops working, so update your app to use tokens first.

You can't switch roles on [protected branches](/docs/guides/protected-branches).

### Token authentication limitations

During the beta, these cases aren't supported or haven't been tested with token authentication. If you depend on one of them, create the database with password authentication instead, or [switch `neondb_owner` to a password](#switch-between-token-and-password-authentication).

| Case                                                                                                                                                                                          | Status            | What to do instead                                                                                                                                                               |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Neon Functions](/docs/compute/functions/overview) and [Neon Realtime](/docs/realtime/overview)                                                                                               | Not supported yet | Use a database with password authentication. Don't turn on Realtime for a database that uses token authentication.                                                               |
| Token roles other than `neondb_owner`                                                                                                                                                         | Not supported     | Connect as `neondb_owner`, or create a separate role with a password and connect with it.                                                                                        |
| Moving an existing database to token authentication                                                                                                                                           | Not available yet | Keep using password authentication. See [Existing databases](#existing-databases).                                                                                               |
| Switching authentication on a [protected branch](/docs/guides/protected-branches)                                                                                                             | Not supported     | Switch on an unprotected branch, or use the method the branch already has.                                                                                                       |
| Migrations in the build step, such as `prisma migrate deploy` or `drizzle-kit migrate`                                                                                                        | Not tested yet    | Migration tools that read only `DATABASE_URL` fail, because it has no password. Use a database with password authentication until a supported approach is documented.            |
| Apps not written in JavaScript or TypeScript                                                                                                                                                  | Not tested yet    | `getIntegrationToken()` is only available in the `@vercel/integrations` npm package.                                                                                             |
| Local development and CI                                                                                                                                                                      | Not tested yet    | See [Connect from outside Vercel](#connect-from-outside-vercel).                                                                                                                 |
| Branches you create in Neon with the Console, CLI, or API                                                                                                                                     | Not tested yet    | Use the branches that [preview branching](#token-authentication-on-preview-branches) creates.                                                                                    |
| Restoring or resetting a branch                                                                                                                                                               | Not tested yet    | Neon updates Vercel when your production branch is restored. Redeploy preview deployments afterward so they connect to their restored branches.                                  |
| [postgres.js](https://github.com/porsager/postgres) with `attachDatabasePool()`                                                                                                               | Not supported     | Use node-postgres or the Neon serverless driver, which `attachDatabasePool()` supports.                                                                                          |
| Tools that reconnect later or store a connection string, such as GUI clients, `pg_dump`, logical replication subscribers, and the [Import Data Assistant](/docs/import/import-data-assistant) | Works differently | Give the tool a new token each time it connects, or switch to a password. See [Move a database to a Neon-managed organization](#move-a-database-to-a-neon-managed-organization). |
| The Neon Console SQL Editor and Tables page                                                                                                                                                   | Not tested yet    | Connect with `psql` and a token. See [Connect from outside Vercel](#connect-from-outside-vercel).                                                                                |
| Object Storage, AI Gateway, the Data API, and Managed Better Auth                                                                                                                             | Not tested yet    | Use a database with password authentication if you depend on them.                                                                                                               |
| [Transferring the Vercel project to another team](#project-transfers-between-teams)                                                                                                           | Not tested yet    | Use a database with password authentication if you plan to move the project.                                                                                                     |

---

## Enable automated preview branching (recommended)

Preview branching creates an isolated Neon branch (copy-on-write) for each Git branch that gets a Vercel Preview Deployment, so database schema changes can be tested safely. Later preview deployments of the same Git branch reuse that Neon branch, so its data and schema carry over from one deployment to the next.

<Admonition type="tip" title="Managed Better Auth support for preview deployments">
If you've enabled [Managed Better Auth](/docs/auth/overview) on your production branch, it's automatically provisioned on preview branches too. Preview deployments receive `NEON_AUTH_BASE_URL` and `VITE_NEON_AUTH_URL` environment variables, letting you test authentication in isolated environments. Auth data branches with your database, so each preview has its own independent user profiles and sessions.
</Admonition>

To enable it, select **Preview** under **Create database branch for deployment** when you connect the project (step above).

Once enabled, the flow looks like this:

1.  Developer pushes to feature branch → Vercel kicks off Preview Deployment.
2.  Vercel sends a webhook to Neon → Neon creates branch `preview/<git-branch>` from your default branch, or reuses it if it already exists.
3.  Environment variables for the branch connection are injected via webhook at deployment time, overriding preview environment variables for this deployment only (cannot be accessed or viewed in your Vercel project's environment variable settings).
4.  (Optional) Run migrations in build step so schema matches code.

    ![Vercel build commands](/docs/guides/vercel_build_command.png)

        To apply schema changes automatically, add migration commands to your Vercel build configuration:

        1. Go to **Vercel Dashboard → Settings → Build and Deployment Settings**
        1. Enable **Override** and add your build commands, including migrations, for example:

           ```bash
           npx prisma migrate deploy && npm run build
           ```

    This ensures schema changes in your commits are applied to each preview deployment's database branch.

    If your database uses [OIDC token authentication](#oidc-token-authentication-beta), migration commands that read only `DATABASE_URL` fail in the build step, because the connection string has no password. See [Token authentication limitations](#token-authentication-limitations).

<Admonition type="note" title="Preview branches count toward your active compute limit">
Each preview branch gets its own compute, and every running compute counts toward your [concurrently active compute limit](/docs/reference/glossary#concurrently-active-compute-limit). If many preview deployments run at once, computes beyond the limit stay suspended and connections to them fail. Preview computes [scale to zero](/docs/introduction/scale-to-zero) when idle, and [cleaning up stale preview branches](/docs/guides/vercel-branch-cleanup) keeps the count down. If your team regularly runs into the limit, [contact Support](/docs/introduction/support) to request an increase.
</Admonition>

### Test the setup

To verify preview branching works:

1. Create a local branch: `git checkout -b test-feature`
2. Make any change and commit: `git commit -a -m "Test change"`
3. Push the new branch: `git push -u origin test-feature`
4. Check Vercel deployments and Neon Console branches to confirm the preview branch was created

---

## Choose a production branch

Your Vercel Production deployments use a dedicated **production branch** in Neon. When the integration creates your database, the production branch is your project's default branch. Preview branches are always created from the default branch.

The production branch is independent of the default branch. If you later change the project's default branch, Production keeps using the same production branch. To point Production at a different branch, for example a protected `production` branch:

1. In the Neon Console, open your project and go to **Integrations**.
2. Under **Added**, click **Settings** next to **Vercel**.
3. Under **Production branch**, select the branch you want and click **Save**. If a production branch is already set, confirm the change.
4. Redeploy your production deployment in Vercel so it picks up the new branch's credentials.

The branch you choose can't be a preview branch or have [branch expiration](/docs/guides/branch-expiration) set, and it needs a read-write compute. Branches created before January 14, 2024 aren't listed.

While the integration is connected, the production branch and its read-write compute can't be deleted. To delete that branch, choose a different production branch first.

By default, Vercel connects to your database as the `neondb_owner` role. Don't delete or rename it, or your Vercel deployments can no longer connect. On Vercel-managed projects created on or after October 21, 2026, Neon blocks deleting or renaming `neondb_owner`.

---

## Automatic branch cleanup

Preview branches are automatically deleted when their corresponding Vercel deployments are removed. The timing of this cleanup depends on [Vercel's deployment retention policy](https://vercel.com/docs/deployment-retention), which retains preview deployments for 6 months by default.

<Admonition type="important" title="Preview branches may not be deleted for months">
Because of Vercel's default retention settings, preview branches can persist long after a PR is closed. To understand the full timeline, reduce your retention policy, or set up immediate cleanup, see [Managing Vercel preview branch cleanup](/docs/guides/vercel-branch-cleanup).
</Admonition>

---

## Managing & billing

Because your database is managed by Vercel, you can only perform these actions **in the Vercel dashboard**:

- Change plan, billing tier, or scale settings (compute size, autoscaling, scale-to-zero)
- View or modify database configuration via **Storage → Settings → Change Configuration**
- Monitor usage via **Storage → Usage** (also available in Neon Console)
- Create additional databases (each becomes a new Neon project)
- Delete a database (see [Delete the database](#delete-the-database))
- Manage members / collaborators (handled through Vercel "Members", not the Neon Console) - (see [FAQ](#frequently-asked-questions) for details)
- Delete the Neon organization (this happens automatically when you [uninstall the integration](#uninstall-the-integration))
- Update connection-string environment variables (prefix changes, etc.)

Everything else (querying data, branching, monitoring usage) works exactly the same in the Neon Console.

You can rename a database from either side. Renaming the project in the Neon Console or with the Neon API also renames the database in Vercel, so the names stay in sync.

If you're on Neon's Scale plan, you can open support tickets for any Neon issue directly from the Neon Console. See [Support tickets](/docs/introduction/support#support-tickets) for details.

### Team member synchronization

Team membership changes in Vercel automatically sync to your Neon organization:

- **Initial access**: Team members must click **Open in Neon** from the Vercel integration page and complete authentication before they appear in the Neon organization. This one-time step links their Vercel identity to Neon.
- **Role changes**: When a team member's role changes in Vercel, their Neon role updates based on Vercel's JWT token mapping (see [FAQ](#why-do-vercel-team-members-with-member-role-have-the-admin-role-in-neon) for details). Most Vercel roles (Owner, Admin, Member) map to 'Admin' in Neon, while read-only roles (Viewer, Billing) map to 'Member' in Neon.
- **Removals**: When a user is removed from your Vercel team, they're automatically removed from the associated Neon organization.

This ensures both platforms stay aligned for security and access control.

<Admonition type="note">
Organizations managed through the Vercel-managed integration use Neon's legacy roles (Admin and Member), as described above. The newer [organization roles and per-project permissions](/docs/manage/user-permissions) don't apply to Vercel-managed organizations.
</Admonition>

### Project transfers between teams

When you transfer a Vercel project to another team, the linked Neon project automatically moves to the new team's Neon organization:

- The linked Neon project moves from the old organization to the new one.
- Environment variables and settings transfer with it.
- If the destination's plan doesn't support the project's requirements (autoscaling limits, point-in-time [history window](/docs/postgres/backup-restore/history-window), etc.), you'll be prompted to upgrade.

This eliminates the need to manually reconfigure integrations when reorganizing projects.

This is separate from Neon's [project transfer](/docs/manage/orgs-project-transfer) feature, which doesn't support Vercel-managed organizations as a source or destination.

Transfers of projects whose database uses [OIDC token authentication](#oidc-token-authentication-beta) haven't been tested during the beta.

### Move a database to a Neon-managed organization

You can't transfer a project out of a Vercel-managed organization, for example to move billing from Vercel to Neon. Instead, copy your data into a new project in a Neon-managed organization:

1. Get the source connection string. In the Neon Console, open your project in the `Vercel: <team-name>` organization, click **Connect**, and turn off **Connection pooling** to copy the direct connection string. If the integration stored your variables as **Sensitive**, you can't copy them from Vercel. If the database uses [OIDC token authentication](#oidc-token-authentication-beta), the connection string has no password. [Switch `neondb_owner` to password authentication](#switch-between-token-and-password-authentication) first, or add a [token](#connect-from-outside-vercel) as the password.
2. Switch to (or [create](/docs/manage/orgs-manage#create-an-organization)) a Neon-managed organization, and copy your data with one of these options. The first two are one-time copies, so plan a short write freeze before you cut over.
   - **Import Data Assistant**: For databases under 10 GB. On the **Projects** page, click **Import data**, paste the connection string, and follow the steps. The assistant creates the new project for you. Choose the same Postgres version as your source or newer (new Vercel-managed databases use Postgres 18). If the checks list `plpgsql` as an unsupported extension, continue anyway: it's a false warning for Postgres 18 sources. The data lands on a new root branch named `import`, not the project's default branch, so after the import, [set `import` as the default branch](/docs/manage/branches#set-a-branch-as-default) and [delete](/docs/manage/branches#delete-a-branch) the empty one. See [Import Data Assistant](/docs/import/import-data-assistant).
   - **Dump and restore**: [Create a project](/docs/manage/projects#create-a-project) in the region and Postgres version you want, then copy the data with `pg_dump` and `pg_restore`. Works for any size. See [Migrate data from another Neon project](/docs/import/migrate-from-neon).
   - **Logical replication**: Keeps the new project in sync while your app still writes to the old one, so you can cut over with minimal downtime. See [Replicate data from one Neon project to another](/docs/guides/logical-replication-neon-to-neon).
3. Point your app at the new project. In Vercel, [disconnect the project from the database](#disconnect-a-project-from-database), then connect the new Neon project with the [Neon-Managed Integration](/docs/guides/neon-managed-vercel-integration) or a [manual connection](/docs/guides/vercel-manual), and redeploy.
4. After you confirm the new project works, [delete the old database](#delete-the-database) in Vercel.

---

## Common operations

### Add another database (project)

1. Go to **Integrations → Neon → Manage**, then under **More Products**, click **Install** on the Neon card
2. Choose a region and the Auth and Realtime settings for the new database
3. On the **Confirmation** step, check the **Resource Name** and parameters, then click **Create**
4. Connect it to a project. Both **Create database branch for deployment** options start unchecked, and if the project already uses another database's variables, set a **Custom Prefix**

### Change compute / scale settings

**Storage → Settings → Change Configuration** lets you resize compute, adjust scale-to-zero, or switch Neon plan tiers. Changes apply to _all_ databases in the installation.

<Admonition type="important">
Changing your plan affects **all databases** in this integration, not just the current one.
</Admonition>

### Delete the database

Deleting a database in Vercel deletes the underlying Neon project and all of its data. To delete:

1. In the Vercel dashboard, go to **Storage** and select your database.
2. Open the database's **Settings** page.
3. In the **Delete Database** section, click **Delete Database**, type the database and team names, and confirm.

Vercel warns that this can't be undone, but Neon keeps the deleted project for 7 days. During that time you can [recover it](/docs/manage/projects#recover-a-deleted-project) from the Neon Console, CLI, or API, as long as the Vercel integration for the organization still exists. Recovery adds the database back to Vercel without its project connections, so [connect it to your projects](#connecting-the-database-to-a-vercel-project) again and redeploy. If the Neon organization was deleted too, recovery requires Support.

### Disconnect a project from database

To disconnect a Vercel project without deleting the database:

1. Go to **Storage → `<your database>` → Projects**
2. Open the **⋮** menu next to your project, select **Remove Project Connection**, and confirm

This removes database environment variables from your Vercel project but keeps the database intact. Previously created preview branches remain but new ones won't be created.

### Uninstall the integration

<Admonition type="warning" title="Uninstalling deletes your databases">
Uninstalling the Neon integration from your Vercel team deletes the `Vercel: <team-name>` organization in Neon, including every project and all of its data. To keep your data, [move it to a Neon-managed organization](#move-a-database-to-a-neon-managed-organization) first.
</Admonition>

If you only want to stop a Vercel project from using a database, [disconnect the project](#disconnect-a-project-from-database) instead. To remove a single database, [delete the database](#delete-the-database). Both leave the integration and your other databases in place.

### Manage branches created by the integration

You can manually delete preview branches at any time via the [Neon Console](/docs/manage/branches#delete-a-branch), [Neon CLI](/docs/cli/branches#delete), or [Neon API](/docs/manage/branches#delete-a-branch-with-the-api). For automated cleanup options, including GitHub Actions, see [Managing Vercel preview branch cleanup](/docs/guides/vercel-branch-cleanup).

<Admonition type="note" title="Unused branches are archived">
Branches you don't delete are eventually [archived](/docs/guides/branch-archiving), reducing storage costs but still consuming archive storage space.
</Admonition>

---

## Environment variables set by the integration

| Variable                                                                          | Purpose                                                                                                                                       |
| :-------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                    | Pooled connection string (PgBouncer)                                                                                                          |
| `DATABASE_URL_UNPOOLED`                                                           | Direct connection string                                                                                                                      |
| `PGHOST`, `PGHOST_UNPOOLED`, `PGUSER`, `PGDATABASE`, `PGPASSWORD`                 | Raw pieces to build custom strings. `PGPASSWORD` isn't set with [OIDC token authentication](#environment-variables-for-token-authentication). |
| `POSTGRES_*` (legacy)                                                             | Provided for backwards compatibility with Vercel Postgres templates                                                                           |
| `NEON_PROJECT_ID`                                                                 | ID of the Neon project behind the database                                                                                                    |
| `NEON_AUTH_BASE_URL`, `VITE_NEON_AUTH_URL`                                        | Managed Better Auth endpoints (when enabled on production branch)                                                                             |
| `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`                                       | [Neon Realtime](/docs/realtime/overview) endpoint and secret (when Realtime is enabled). Preview deployments get their own branch's values.   |
| `NEON_DATA_API_URL`                                                               | Base URL for the [Data API](/docs/data-api/get-started) (when the Data API is enabled)                                                        |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION` | [Object Storage](/docs/storage/overview) credentials and endpoint for the AWS SDK (when the branch has a bucket)                              |
| `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`                               | [AI Gateway](/docs/ai-gateway/overview) endpoint and credential                                                                               |

---

## Limitations

- You cannot use this integration with the **Neon-Managed integration** in the same Vercel project
- **Neon CLI access**: Requires API key authentication (the `neon login` command won't work since the account is Vercel-managed)
- Cannot install if you currently use Vercel Postgres (deprecated) - contact Vercel about transitioning
- **Project transfer**: Neon's [project transfer](/docs/manage/orgs-project-transfer) doesn't work into or out of a Vercel-managed organization. To move between Vercel teams, [transfer the Vercel project to another team](#project-transfers-between-teams). To move out of Vercel billing, [migrate to a Neon-managed organization](#move-a-database-to-a-neon-managed-organization).
- **Postgres version**: You can't choose a Postgres version when you create a database from Vercel. New databases use Neon's default version.
- **OIDC token authentication (beta)**: Databases that use token authentication have [their own limitations](#token-authentication-limitations).
- **Preview deployment environment variables**: Branch-specific connection variables cannot be accessed or viewed in your Vercel project's environment variable settings (they're injected at deployment time only and not stored to avoid manual cleanup when branches are deleted)

## Troubleshooting

### Database environment variables are missing from a deployment

Check how the database is connected under **Storage → `<your database>` → Projects**:

- **Environment not selected**: The integration only sets variables for the environments (Development, Preview, Production) you selected when you [connected the project](#connecting-the-database-to-a-vercel-project).
- **Custom prefix**: If you set a **Custom Prefix**, the variable names include it (for example, `MYDB_DATABASE_URL` instead of `DATABASE_URL`). Update your code or remove the prefix.
- **Preview branching off**: Without **Preview** selected under **Create database branch for deployment**, preview deployments use the same database variables as other environments instead of a dedicated branch.
- **Branch-specific values not visible**: With preview branching on, each preview deployment's branch credentials are injected at deployment time. They don't appear in your Vercel project's environment variable settings. Check the Neon Console **Branches** page to confirm a `preview/<git-branch>` branch was created.

Variables only apply to deployments created after you change the connection, so redeploy after updating it.

### Connecting another database fails with a prefix error

If a Vercel project already uses a database's unprefixed variables, connecting a second database to the same environments fails with this message:

```text
Resource "<database>" is already connected to this project without a prefix in one of the chosen environments. Choose a prefix.
```

Set a **Custom Prefix** for the second database. For example, the prefix `RT` gives variables such as `RT_DATABASE_URL` and `RT_NEON_REALTIME_URL`.

### Realtime shows as off in Vercel

The database's **Settings** page in Vercel can show **Realtime** as **False** for a database you created with Realtime on, and turning it on there has no effect. You can only turn on Realtime when you create a database. To check whether it's on, look for the `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET` variables in your Vercel project.

### A token-authenticated connection fails

If your database uses [OIDC token authentication](#oidc-token-authentication-beta), check these first:

- **No password in the connection**: Pass `getIntegrationToken()` as the password. The connection strings in your environment variables don't include one.
- **Connections fail a few minutes after a deploy**: You're probably passing a token value instead of a function. Pass `() => getIntegrationToken('neon')` so each new connection gets a current token. See [Connect your app with a token](#connect-your-app-with-a-token).
- **Wrong branch**: A token works only on the branch it was issued for. Get the token in the same deployment that connects, rather than reusing one from another environment.
- **Channel binding**: Remove `channel_binding=require` if you added it. It requires a stored password.
- **Certificate errors**: Keep `sslmode=verify-full`. `parseIntoClientConfig()` turns it into certificate and hostname checks; if you build the connection options yourself, set `ssl: { rejectUnauthorized: true }` for node-postgres. For `psql`, add `sslrootcert=system` (libpq 16 or later). Without a CA, `psql` fails with `root certificate file "..." does not exist`.
- **`not_found` from `getIntegrationToken()`**: No database with that resource ID is connected to the project for this deployment's environment. Check the argument you passed and the environments you selected when you [connected the project](#connecting-the-database-to-a-vercel-project).
- **`ambiguous_resource` from `getIntegrationToken()`**: More than one connected database matches the alias. Pass the custom prefix (`'neon/MYDB'`) or the resource ID instead.

### Neon rejects a change to `neondb_owner`

On Vercel-managed projects, you may see these errors:

- `The neondb_owner role cannot be renamed in a Vercel integration project.` or `The neondb_owner role cannot be deleted from a Vercel integration project.`: Vercel connects as `neondb_owner`, so Neon blocks renaming or deleting it.
- `the role uses OIDC token authentication and has no password`: The role uses [token authentication](#oidc-token-authentication-beta), so there's no password to reveal or reset. Connect with a token, or [switch to password authentication](#switch-between-token-and-password-authentication).

### Preview deployments can't connect to the database

If preview deployments start failing to connect while many previews are active, you may have hit the [concurrently active compute limit](/docs/reference/glossary#concurrently-active-compute-limit). See [Preview branches count toward your active compute limit](#enable-automated-preview-branching-recommended).

## Frequently asked questions

<Faq>

<FaqItem question="Why is there no password in my DATABASE_URL?">

Your database uses [OIDC token authentication](#oidc-token-authentication-beta). Instead of a stored password, your app gets a short-lived token from Vercel and passes it as the Postgres password. See [Connect your app with a token](#connect-your-app-with-a-token).

</FaqItem>

<FaqItem question="Why doesn't my token work on a preview branch?">

Each token works only on the branch it was issued for, not on any other branch, including that branch's children. Get the token in the deployment that connects, and `getIntegrationToken()` returns one for that deployment's branch. Don't reuse a token from another environment.

</FaqItem>

<FaqItem question="Can I switch back to a password?">

Yes. In the Neon Console, switch `neondb_owner` to password authentication on the branch. Neon generates a new password and shows it once, and you update your app and Vercel environment variables yourself. See [Switch between token and password authentication](#switch-between-token-and-password-authentication).

</FaqItem>

<FaqItem question="What happens to my existing Vercel database?">

Nothing changes for now. Databases created before token authentication keep using passwords, and you don't need to do anything. See [Existing databases](#existing-databases).

</FaqItem>

<FaqItem question="Why can't I see Vercel team members in the Neon Console?">

Users added to your Vercel team aren't automatically visible in the Neon organization. Team members only appear in Neon when they:

1. Click the **Open in Neon** button from the Vercel integration page
2. Complete the authentication flow

</FaqItem>

<FaqItem question="Why do Vercel team members with 'Member' role have the 'Admin' role in Neon?">

This occurs due to how Vercel's JWT tokens map roles to the integration. According to [Vercel's documentation](https://vercel.com/docs/integrations/create-integration/marketplace-api#user-authentication), the JWT token's `user_role` claim doesn't directly map Vercel team roles:

- **ADMIN role in JWT**: Granted to users capable of installing integrations (includes Vercel Owner, Admin, and Member roles) → maps to Admin in Neon.
- **USER role in JWT**: Only granted to users with read-only Vercel roles (includes Billing and Viewer roles) → maps to Member in Neon.

As a result, most active Vercel team members receive Admin access in the Neon organization. This is expected behavior and ensures team members can fully manage database resources.

</FaqItem>

</Faq>

<NeedHelp/>
