---
title: "What can I do when a Cloudflare D1 database reaches the 10 GB limit?"
subtitle: "Split the data across more D1 databases, or move it to Lakebase Postgres on Neon, which has no hard storage limit on paid plans. Cloudflare says D1's 10 GB limit can't be increased."
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-03T16:44:36.171Z'
isDraft: false
previousLink:
  title: 'Which cloud Postgres services scale down to zero automatically without losing any data?'
  slug: cloud-postgres-services-scale-zero-data
nextLink:
  title: 'What is the best Cloudflare D1 alternative for an app that needs Postgres?'
  slug: cloudflare-d1-alternative-postgres
---

Split the data across more D1 databases, or move it to a database without a per-database cap. Each D1 database can store up to 10 GB on Workers Paid and 500 MB on Free, and Cloudflare says the 10 GB limit can't be increased ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)). If your data doesn't divide cleanly by customer or tenant, moving to Postgres on Neon keeps it in one database: storage on Neon's paid plans has no hard limit and grows with your data ([plans](/docs/introduction/plans#storage)). For large single databases, Cloudflare itself points to Hyperdrive with hosted Postgres such as Neon ([Cloudflare storage options](https://developers.cloudflare.com/workers/platform/storage-options/)).

## What happens when a D1 database is full?

Queries that would grow it fail with `Exceeded maximum DB size.`, and Cloudflare's fix is to delete rows or shard the data into more databases ([D1 error list](https://developers.cloudflare.com/d1/observability/debug-d1/#error-list)). Tables and indexes both count toward storage ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)), so an unused index takes up space too.

A database near the limit can hit other limits first. D1's error list gives scanning a table of over 9 GB as an example of a query that exceeds its CPU time limit and resets the database ([D1 error list](https://developers.cloudflare.com/d1/observability/debug-d1/#error-list)).

## How do I split data across D1 databases?

D1 is designed for this: Cloudflare describes it as built for scaling out across many smaller databases, such as one per user, tenant, or entity ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)). Splitting works well when each query only needs one customer's data. It's harder when you need to:

- Query or join across customers, for reports or admin views. Each database is queried separately.
- Run schema migrations, which you apply to every database.
- Bind many databases to one Worker. A Worker script can bind up to about 5,000 D1 databases ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)).

Workers Paid includes 100,000 databases, then charges $0.10 per database per month, even when a database is empty ([D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)).

## How does Neon handle databases larger than 10 GB?

A database on Neon's Launch and Scale plans has no hard size limit, and its compute autoscales up to 16 CU (≈64 GB RAM), or runs at a fixed size up to 56 CU on Scale ([plans](/docs/introduction/plans), [autoscaling](/docs/introduction/autoscaling)). A [branch](/docs/introduction/branching) of a large database is a copy-on-write copy, so it's as quick to create as a branch of a small one, and you can test a migration on a full copy of production data.

You can still give each customer its own database on Neon. Projects are created through the API with no per-project fee, and an idle project's compute scales to zero, so it costs only its storage ([scale to zero](/docs/introduction/scale-to-zero), [plans](/docs/introduction/plans)). For a platform with thousands of tenant databases, you can apply for the [Agent Plan](/docs/introduction/agent-plan).

To move a D1 database to Neon, follow [How do I migrate from Cloudflare D1 to Postgres?](/faqs/migrate-cloudflare-d1-to-postgres). The [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1) guide compares the two on limits, branching, and pricing.

## How other options compare

- **Staying on D1**: if your data divides by customer and you rarely query across customers, splitting keeps your database on the same bill as Workers, queried through a binding with no connection string to manage ([Worker API](https://developers.cloudflare.com/d1/worker-api/)).
- **Other Cloudflare storage**: Cloudflare points to Workers KV, Durable Objects, and R2 for data that fits them better, each with its own limits ([storage options](https://developers.cloudflare.com/workers/platform/storage-options/)). Files and blobs, for example, can move to R2 to free space in D1.

Vendor details verified on 2026-12-03 against the linked pages.

<CTA title="Compare Neon and D1" description="See limits, branching, and cost examples for both, side by side." buttonText="Read the comparison" buttonUrl="/guides/neon-vs-cloudflare-d1" />
