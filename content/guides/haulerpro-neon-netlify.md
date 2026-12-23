---
title: Tenant-scoped queries in Netlify Functions with Neon
subtitle: Build a Netlify Function that returns only the caller's tenant's rows from Neon, using a session lookup and the Neon serverless driver
author: william-suthoff
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-23T03:21:02.319Z'
---

In this guide, you'll build a Netlify Function that returns only the calling tenant's rows from a Neon Postgres database. The function looks up the caller's session, takes the tenant from it, and queries with `@neondatabase/serverless`. The pattern comes from HaulerPro, a transportation management system for independent truckers and small fleets, built by a small family company and running this pattern in production.

## Shared-schema tenancy

This guide uses the shared-schema approach: one database, a table of tenants, and a tenant ID on every row of business data. Every tenant's data lives in the same tables, so there's one schema to migrate, one database to back up, and nothing to create when a new tenant signs up.

The tradeoff is that tenant separation lives in your application code. Every query that reads or writes business data has to filter on the caller's tenant, and the tenant has to come from something the caller can't forge, such as a server-side session.

## Create the schema

In the example, the tenants are companies and the business data is freight loads. Three tables hold the tenants, their sign-in sessions, and the loads. Run this in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or with `psql`:

```sql
CREATE TABLE companies (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  company_id bigint NOT NULL REFERENCES companies (id),
  expires_at timestamptz NOT NULL
);

CREATE TABLE loads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id bigint NOT NULL REFERENCES companies (id),
  status text NOT NULL,
  pickup_date date NOT NULL
);

CREATE INDEX loads_company_pickup ON loads (company_id, pickup_date DESC);
```

The `sessions` table stores a SHA-256 hash of each token rather than the token itself, so a leaked copy of the table can't be used to sign in. The index on `(company_id, pickup_date DESC)` matches the query the function runs.

## Write the function

Install the driver in your Netlify site:

```bash
npm install @neondatabase/serverless
```

Then create the function. It looks up the caller's session, takes the company from it, and returns that company's most recent loads. The company comes from the session, never from the request, so one tenant can't ask for another tenant's rows.

```javascript
// netlify/functions/loads.mjs
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.NETLIFY_DATABASE_URL);

export async function handler(event) {
  const token = (event.headers.authorization ?? '').replace(/^Bearer /, '');
  if (!token) return { statusCode: 401, body: 'Sign in first' };

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const [session] = await sql`
    SELECT company_id FROM sessions
    WHERE token_hash = ${tokenHash} AND expires_at > now()`;
  if (!session) return { statusCode: 401, body: 'Sign in first' };

  const loads = await sql`
    SELECT id, status, pickup_date FROM loads
    WHERE company_id = ${session.company_id}
    ORDER BY pickup_date DESC
    LIMIT 50`;

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loads),
  };
}
```

How it works:

- **No token, no query.** A request without a `Bearer` token gets a 401 before the function touches the database.
- **The session decides the tenant.** The function hashes the token and looks for a session that matches and hasn't expired. An unknown or expired token gets the same 401, so a caller can't tell which one they sent.
- **Every business query filters on the session's company.** The `loads` query uses `session.company_id`, not anything from the request body or query string.
- **Values are parameters, not SQL text.** The `sql` tagged template sends each `${}` value as a query parameter, so a token such as `' OR 1=1 --` is just a string that matches no session.

The `neon()` function sends each query over HTTP instead of holding a connection open. That suits serverless functions, where each invocation could otherwise open its own Postgres connection and exhaust the connection limit, so you don't need a separate pooler for the functions. See the [Neon serverless driver](/docs/serverless/serverless-driver) docs for more.

For a full walkthrough of creating and deploying a Netlify Function, see [Use Neon with Netlify Functions](/docs/guides/netlify-functions).

## Manage the connection string

Store the connection string as the `NETLIFY_DATABASE_URL` environment variable in your Netlify site, and read it at runtime with `process.env.NETLIFY_DATABASE_URL`, as the function above does. Keep it out of your repository and your code.

When you rotate the database password, reset it in the Neon Console, then update the variable in Netlify and redeploy so the functions pick up the new value.

If your functions go quiet for a while, Neon compute [scales to zero](/docs/introduction/scale-to-zero) after 5 minutes without queries and wakes on the next one. The first request after an idle period takes a moment longer while the compute starts.

## Back up the database

A serverless database still needs a backup plan you control. One simple option is a scheduled job, such as a GitHub Actions workflow, that runs `pg_dump` and uploads the dump to object storage. Two details matter:

- Install a `pg_dump` that matches your server's Postgres version. An older client can fail against a newer server.
- Dump over the direct connection string, not the [pooled one](/docs/connect/connection-pooling).

Make the job fail and alert you if either the dump or the upload fails, so a broken backup doesn't go unnoticed. For step-by-step instructions, see [Backups with pg_dump](/docs/manage/backup-pg-dump) and [Test every nightly pg_dump backup by restoring it](/guides/pg-dump-backup-s3-restore-test).

## When shared-schema tenancy isn't enough

Filtering in application code works well while every query goes through code you control. Consider a stronger model when it doesn't fit:

- **Row-level security.** If more code paths reach the data, or you want the database itself to enforce the tenant filter, Postgres row-level security attaches the filter to the table. See [Row-Level Security with Neon](/docs/guides/row-level-security) and [Adopt Postgres RLS for multi-tenant apps](/guides/rls-multi-tenant-apps) for when it helps and where it hurts.
- **A database per tenant.** If tenants need full isolation, their own restore points, or their own compute, give each one its own database. Neon recommends a project per tenant rather than a branch per tenant for this; see [Multitenancy with Neon](/docs/guides/multitenancy). For a hands-on walkthrough, see [Creating a multi-tenant application with Laravel and Neon](/guides/laravel-multi-tenant-app).

<NeedHelp/>
