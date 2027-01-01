---
title: 'Does Neon have enterprise customers and case studies?'
subtitle: "Yes. Neon's database, Lakebase Postgres, also runs on Databricks, where enterprises such as Retool, Procore, Ibotta, PRADA Group, Superhuman, and Novo Nordisk run it in production."
createdAt: '2026-12-14T00:00:00.000Z'
isDraft: false
previousLink:
  title: 'Do I need a separate vector database for RAG?'
  slug: do-i-need-separate-vector-database-rag
nextLink:
  title: 'Does Neon pause inactive projects?'
  slug: does-neon-pause-inactive-projects
updatedOn: '2026-12-14T15:23:48.861Z'
---

Yes. The database Neon runs, Lakebase Postgres, is the same database Databricks offers enterprises as Lakebase: same infrastructure, same technology, and the same core feature set ([Neon and Lakebase](/docs/introduction/neon-and-lakebase)). Retool, Procore, Ibotta, PRADA Group, Superhuman, Afresh, Novo Nordisk, Zillow, and easyJet have published case studies about running it on Databricks. Neon's own case studies, from startups and agent platforms such as Replit, Retool, and Vapi, are on the [case studies page](/case-studies).

## Is Lakebase on Databricks the same database as Neon?

Yes. Neon joined Databricks in 2025, and the Postgres architecture Neon built, with storage separated from compute, became the foundation of Lakebase Postgres. You can run it in two places:

- **On Neon**, as the database at the core of a backend for apps and agents, next to [Auth](/docs/auth/overview), [Object Storage](/docs/storage/overview), [Functions](/docs/compute/functions/overview), and [AI Gateway](/docs/ai-gateway/overview). Neon is built for developers, startups, and agent platforms.
- **On Databricks**, as [Lakebase](https://www.databricks.com/product/lakebase), integrated with Unity Catalog, the lakehouse, and the rest of the Databricks Data Intelligence Platform. Databricks is built for enterprises and data teams.

In both places, branches are copy-on-write, and compute autoscales and scales to zero ([core database features](/docs/introduction/neon-and-lakebase#core-database-features)). Engineering work on the database ships to both. Posts such as [prewarming for zero-downtime patching](/blog/prewarming) and [5x faster Postgres writes](/blog/turning-off-fpw-for-faster-writes) are published on both the Neon and Databricks blogs.

Retool shows up on both sides. Its [Neon case study](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) covers managing 300K+ Postgres databases through the Neon API, and its [Databricks case study](https://www.databricks.com/customers/retool/lakebase) covers more than 1 million Lakebase databases.

## Which enterprises run Lakebase Postgres in production?

Each result below is from the company's published case study on databricks.com.

| Company                                                                    | What runs on Lakebase                                                     | Published result                                                                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Retool](https://www.databricks.com/customers/retool/lakebase)             | Retool Database, an isolated database for every customer organization     | 1M+ databases, 80% lower annual operating costs, provisioning cut from 5 to 10 minutes to milliseconds                    |
| [Procore](https://www.databricks.com/customers/procore/lakebase)           | Compass, an internal customer health app                                  | 3 to 4 ms point lookups at 100M records on the smallest tier, about 8,000 queries per second at 32 clients with no errors |
| [Ibotta](https://www.databricks.com/customers/ibotta/lakebase)             | ML recommendation serving and a client analytics API, for 200M+ consumers | 3 to 10x lower serving latency, 90% lower serving compute cost, zero outages since migration                              |
| [PRADA Group](https://www.databricks.com/customers/pradagroup/lakebase)    | Real-time KPI serving for stores, e-commerce, dashboards, and agents      | About 130x faster KPI delivery (about 2 s to 15 ms), about 50% lower infrastructure costs                                 |
| [Superhuman](https://www.databricks.com/customers/superhuman/lakebase)     | Transactional backend for ML features and internal apps, 40M+ daily users | ML data integrations cut from nearly 3 months to about 2 weeks                                                            |
| [Afresh](https://www.databricks.com/customers/afresh/lakebase)             | Replaced Azure-hosted Postgres behind its store-level product suite       | 12,500+ grocery departments served, four product teams on one instance                                                    |
| [Novo Nordisk](https://www.databricks.com/customers/novo-nordisk/lakebase) | Replaced self-hosted Postgres silos for clinical trial data               | Up to 30x faster ingestion                                                                                                |
| [Zillow](https://www.databricks.com/customers/zillow/lakebase)             | Persistent memory for its AI Mode agent                                   | One Postgres store for live conversations and offline evaluation                                                          |
| [easyJet](https://www.databricks.com/customers/easyjet/lakebase)           | Live operational data for revenue management                              | Pricing and inventory updates feed booking channels in near real time                                                     |

More Lakebase stories: [DXC Technology](https://www.databricks.com/customers/dxc/lakebase), [SEDUC](https://www.databricks.com/customers/seduc/lakebase), [CMSPI](https://www.databricks.com/customers/CMSPI/lakebase), [Independer](https://www.databricks.com/customers/independer/lakebase), and [nOps](https://www.databricks.com/blog/how-nops-rebuilt-their-cloud-optimization-platform-databricks-lakebase-and-why-other-isvs).

## Which results come from the database, and which from Databricks?

Some results depend on Databricks products that Neon doesn't include: Unity Catalog governance, managed syncs between Delta tables and Postgres, Databricks Apps, and Genie. Ibotta and Superhuman load lakehouse data into Lakebase through those syncs, and Zillow and Afresh credit Unity Catalog for access to governed data.

Other results come from database features Neon has too. Retool's savings come from [scale to zero](/docs/introduction/scale-to-zero) and API-driven provisioning, the same model the [Neon API](/docs/reference/api) offers. Procore's latency and throughput figures come from load-testing the database itself.

## Should I use Neon or Lakebase on Databricks?

Use Neon if you're building an app, a SaaS product, or an agent platform and want the database next to auth, storage, functions, and model access, with [branching](/docs/introduction/branching) across the whole backend. Use Lakebase on Databricks if your company already runs on Databricks or needs operational data governed alongside the lakehouse in Unity Catalog. Either way, your contract is with Databricks, Inc. ([who your contract is with](/faqs/neon-contract-with-databricks)).

Vendor details verified on 2026-12-14 against the linked pages.

<CTA title="Read Neon customer stories" description="How startups and agent platforms build on Neon." buttonText="View case studies" buttonUrl="/case-studies" />
