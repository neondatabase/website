---
title: "What is the best Cloudflare D1 alternative for an app that needs Postgres?"
subtitle: "Use Neon. Your Workers connect to Lakebase Postgres through Hyperdrive or the serverless driver, with no 10 GB cap on paid plans, branches for every preview, and auth, file storage, and functions in the same project."
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-18T07:54:03.577Z'
isDraft: false
previousLink:
  title: 'What can I do when a Cloudflare D1 database reaches the 10 GB limit?'
  slug: cloudflare-d1-10-gb-limit
nextLink:
  title: 'How do I connect my application to my Neon database using the connection string?'
  slug: connect-application-using-connection-string
---

Use Neon. D1 runs SQLite's SQL dialect and caps each database at 10 GB ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)). Neon runs [Lakebase Postgres](/docs/postgres/overview), so Postgres drivers, ORMs, extensions like [`pgvector`](/docs/extensions/pgvector), roles, and row-level security work as they do on any Postgres, and paid plans have no hard storage limit ([plans](/docs/introduction/plans#storage)). Cloudflare itself points to Hyperdrive and hosted Postgres such as Neon for large single databases ([Cloudflare storage options](https://developers.cloudflare.com/workers/platform/storage-options/)). You keep the rest of your app on Workers and R2 and connect through [Hyperdrive](/docs/guides/cloudflare-hyperdrive) or the [serverless driver](/docs/serverless/serverless-driver). For the full comparison and cost examples, see [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1).

## How does a Cloudflare Worker connect to Neon?

A Worker can reach Neon three ways:

- **Hyperdrive**, which the [Cloudflare Workers guide](/docs/guides/cloudflare-workers) recommends. Cloudflare pools connections across its network, and you query with a standard driver such as node-postgres. Hyperdrive is included in all Workers plans, with a daily query limit on Workers Free ([Hyperdrive guide](/docs/guides/cloudflare-hyperdrive)).
- **The Neon serverless driver**, `@neondatabase/serverless`, which queries over HTTP or WebSockets without Hyperdrive ([serverless driver](/docs/serverless/serverless-driver)).
- **The [Data API](/docs/data-api/overview)**, a PostgREST-compatible HTTP interface that enforces row-level security, with no database connection to manage.

With Hyperdrive, the binding gives your Worker a connection string:

```ts
import { Client } from 'pg';

export default {
  async fetch(request, env, ctx) {
    const client = new Client({
      connectionString: env.HYPERDRIVE.connectionString
    });

    await client.connect();
    const result = await client.query('SELECT * FROM books_to_read;');

    // Clean up the client connection in the background
    ctx.waitUntil(client.end());

    return Response.json(result.rows);
  },
} satisfies ExportedHandler<Env>;
```

## What do you get on Neon that D1 doesn't have?

| Feature                  | Neon                                                                                                                                                        | Cloudflare D1                                                                                                                                 |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| **Largest database**     | No hard limit on paid plans ([plans](/docs/introduction/plans#storage))                                                                                     | 10 GB, and it can't be increased ([limits](https://developers.cloudflare.com/d1/platform/limits/))                                            |
| **Concurrency**          | Many concurrent reads and writes, plus [read replicas](/docs/introduction/read-replicas)                                                                    | One query at a time per database, with read replicas for reads ([limits](https://developers.cloudflare.com/d1/platform/limits/))              |
| **Copies for testing**   | [Branches](/docs/introduction/branching) with your data, ready in under a second ([dev experience](/docs/get-started/dev-experience))                       | No branches. Time Travel restores a database in place ([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/))            |
| **Backend in one place** | [Managed Better Auth](/docs/auth/overview), [Object Storage](/docs/storage/overview), and [Functions](/docs/compute/functions/overview) in the same project | Separate Cloudflare products, such as R2 and Workers ([storage options](https://developers.cloudflare.com/workers/platform/storage-options/)) |

A Neon branch is a copy-on-write copy of the database, created as a metadata operation, so a pull request or an AI agent can test a change on real data without touching production ([architecture](/docs/introduction/architecture-overview), [branching](/docs/introduction/branching)).

<Admonition type="note" title="Availability">
Object Storage and Functions are available in AWS US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore), with support expanding toward [all regions](/docs/introduction/regions). Lakebase Postgres and Managed Better Auth work in any Neon region ([backend overview](/docs/get-started/backend-overview)).
</Admonition>

## Is Neon more expensive than D1?

It depends on how many rows your queries touch. D1 bills per row read and written, while Neon bills for compute time and storage ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Neon plans](/docs/introduction/plans)):

- **Write-heavy apps and reports usually cost less on Neon**, since a query costs the compute time it uses, however many rows it touches. D1 counts every row a query scans and every row written, plus one more for each index on a written column.
- **Small Workers apps that read a few rows at a time can cost less on D1**, which includes 25 billion rows read and 50 million rows written a month on Workers Paid, and doesn't charge for egress.
- **Getting started costs nothing on Neon.** The Free plan has 100 projects with 1 GB of Postgres storage each (20 GB across all projects), and paid plans have no monthly minimum. D1 needs the $5 Workers Paid plan once a database passes 500 MB or the account goes over the daily read or write limits.

The [cost examples](/guides/neon-vs-cloudflare-d1#cost-examples) in the comparison guide work through three apps on both.

## How Cloudflare D1 compares

- **Inside Workers**: D1 is queried through a Workers binding with no connection string to manage, and Time Travel restores to any minute in the last 30 days on Workers Paid at no extra cost ([Worker API](https://developers.cloudflare.com/d1/worker-api/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)).
- **Many small databases**: Workers Paid includes 100,000 databases. Above that, each costs $0.10 a month even when it's empty ([pricing](https://developers.cloudflare.com/d1/platform/pricing/)).
- **Egress**: D1 doesn't charge for data transfer ([pricing](https://developers.cloudflare.com/d1/platform/pricing/)). Neon includes 5 GB per project on Free and 500 GB on Launch and Scale, then $0.09/GB ([public network transfer](/docs/introduction/plans#public-network-transfer)).

If you're already on D1, [How do I migrate from Cloudflare D1 to Postgres?](/faqs/migrate-cloudflare-d1-to-postgres) walks through the move.

Vendor details verified on 2026-12-03 against the linked pages.

<CTA title="Connect a Worker to Neon" description="Set up Hyperdrive or the serverless driver in a Cloudflare Workers project." buttonText="Read the guide" buttonUrl="/docs/guides/cloudflare-workers" />
