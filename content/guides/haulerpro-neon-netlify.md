---
title: Running a multi-tenant SaaS on Neon and Netlify Functions
subtitle: How HaulerPro runs a production transportation management system on serverless Postgres and serverless functions
author: william-suthoff
enableTableOfContents: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-22T21:23:06.050Z'
---

HaulerPro is a transportation management system for independent truckers and small fleets, the owner-operators and small carriers that most freight software overlooks. HaulerPro is a small family company, and I build and run the product myself. That shaped one early decision more than any other: I couldn't afford to babysit a database server. There's no ops person, no time to tune a Postgres instance at midnight, and no budget for capacity that sits unused.

This guide covers how HaulerPro runs a multi-tenant production workload on Neon serverless Postgres with Netlify Functions, what that pairing does well for a small team, and what we use Neon branches for today.

## The stack

HaulerPro's application backend is a set of Netlify Functions. Each function talks to one Neon Postgres database through the `neon()` function from the `@neondatabase/serverless` driver, which sends each query as an HTTP request. The connection string lives in Netlify as the environment variable `NETLIFY_DATABASE_URL`, and the functions read it at runtime. There's no API server to keep warm and no container to patch.

## Why serverless Postgres fits a bootstrapped SaaS

Dispatch traffic is spiky. A small carrier books loads in the morning, or late at night for the next day's run, then goes quiet for hours while the trucks are on the road. Paying for a database server sized for the busy minutes and running through the quiet ones never made sense for us.

Three things mattered most:

- **Compute that follows the traffic.** Neon compute [scales to zero](/docs/introduction/scale-to-zero) after 5 minutes without queries and wakes on the next query, so idle hours don't run up compute time. Storage is still billed by data size whether the compute is running or not.
- **No connection pool to manage.** Serverless functions can exhaust a traditional Postgres connection limit, because each invocation may open its own connection. The `neon()` function sends each query over HTTP instead of holding a connection open, so we never had to run a separate pooler for the functions.
- **Fast setup.** Creating the database took seconds, so the ten months since have gone into the product, not into running a database.

## How we structure multi-tenancy

HaulerPro serves many carriers from one application. We keep the tenant model simple: one Neon database, a companies table, and a `company_id` on every row of business data, so each carrier's data stays separate inside a shared schema.

This is the single-database, shared-schema approach. At our scale it means one database to reason about, one place to back up, one connection path, and no per-tenant infrastructure to create when a new carrier signs up. The tradeoff is that tenant separation is a core concern in the application code: every query that reads or writes business data filters on the caller's company.

## A tenant-scoped Netlify Function

The example below shows the pattern, with an illustrative schema rather than HaulerPro's. Three tables hold the tenants, their sign-in sessions, and one kind of business data:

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

The function looks up the caller's session, takes the company from it, and returns that company's most recent loads. The company comes from the session, never from the request, so one tenant can't ask for another tenant's rows.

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

The `sql` tagged template sends each `${}` value as a query parameter, not as text spliced into the SQL. Set `NETLIFY_DATABASE_URL` in your Netlify site's environment variables, and keep it out of your repository. For a full walkthrough of creating and deploying a function, see [Use Neon with Netlify Functions](/docs/guides/netlify-functions).

## What Neon holds in production

Neon is the source of truth for the application's records. In production it holds:

- **Accounts and access:** user records, roles, and sign-in sessions.
- **The core business:** freight loads and dispatch, plus per-load expenses.
- **Billing:** subscription status and seat counts, kept in sync with Stripe.
- **Compliance and operations:** fuel-tax rate tables, an audit trail for document scanning, support tickets, and per-company settings.

Uploaded files, such as receipt photos and documents, live in object storage, and Postgres holds the records that point to them.

## Managing the connection string

The connection string is a Netlify environment variable, so deploying a new function that needs the database means reading `process.env.NETLIFY_DATABASE_URL`. Nothing is copied into code or committed. When we rotate the database password, we reset it in the Neon console and update the variable in Netlify.

## Backups are still your job

Serverless doesn't mean someone else looks after your data. A scheduled GitHub Actions workflow runs `pg_dump` twice a day and uploads the dump to object storage. Two details matter:

- Install a `pg_dump` that matches your server's Postgres version. An older client can fail against a newer server.
- Dump over the direct connection string, not the [pooled one](/docs/connect/connection-pooling).

If the dump or the upload fails, the job fails and sends an alert email, so a broken backup doesn't go unnoticed. It's a small amount of plumbing, and it's easy to skip until the day you need it.

## How we use branches

Each schema change is a SQL file in the repository, run by hand in the Neon console. The schema is stable and the team is small, so a migration framework would be more process than the work needs right now.

We already use [branches](/docs/introduction/branching) for one thing: HaulerPro's demo environment runs on a Neon branch.

## Takeaway

For a solo founder or a small team, pairing serverless Postgres with serverless functions removes a layer of operational work you'd otherwise do instead of building the product. HaulerPro runs a multi-tenant business on Neon and Netlify with no database server to manage, which keeps my attention on the carriers who run their business on the software.

You can see what we built at [haulerpro.app](https://haulerpro.app).

<NeedHelp/>
