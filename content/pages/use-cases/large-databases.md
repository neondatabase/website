---
title: 'Always-On Postgres for Large Databases'
subtitle: Restore a multi-TB database in seconds, stay up through failures and maintenance, and give staging and analytics their own copy of production without copying data
summary: >-
  Why Neon's Lakebase Postgres fits large, business-critical production
  databases: why restores, replicas, and staging environments get slower and
  more expensive as a conventional Postgres grows into the multi-TB range, how
  the lakebase architecture makes those operations independent of data size,
  how instant restore, snapshots, multi-AZ storage, prewarmed updates, and the
  Scale plan SLA cover failures and maintenance, and what it costs. Includes
  results and quotes from Neon customers (DEV, traconiq, Retool) and from
  enterprises running Lakebase on Databricks (Retool, Ibotta, PRADA Group,
  Procore, Afresh, Novo Nordisk), restores survey data, plan limits, and an
  FAQ.
enableTableOfContents: true
seo:
  title: 'Multi-TB Postgres with Instant Restore in Seconds | Neon'
  description: >-
    Restore multi-TB Postgres in seconds. Neon restores, branches, and read
    replicas don't copy data, so recovery time doesn't grow with your database.
updatedOn: '2026-12-15T14:12:53.000Z'
image: '/images/social-previews/use-cases/large-databases.jpg'
---

![A production branch diverging after a failure, with a restored production branch created from the healthy point in history](/use-cases/large-databases/restore-branch-diagram.svg 'square priority')

Neon is where many teams start their first Postgres database, and it's also where large, business-critical databases run in production. This page is about the second case: Postgres that holds terabytes of data, serves customers around the clock, and can't be down for hours. For these databases, uptime means more than surviving a hardware failure. It means recovering in minutes when someone drops a table or ships a bad migration, applying patches without a slowdown, serving heavy reads without hurting writes, and keeping staging close to production without paying for more full-size copies. On a conventional Postgres instance, every one of those operations moves data, so each one gets slower and more expensive as the database grows.

[Lakebase Postgres](/lakebase) separates compute from storage, so restores, [branches](/docs/introduction/branching), and [read replicas](/docs/introduction/read-replicas) don't copy data and take the same time at 10 GB or 10 TB. It's the same database on Neon and on Databricks, where enterprises such as Retool, Ibotta, PRADA Group, and Procore [run it as Lakebase](/faqs/does-neon-have-enterprise-customers). This page covers why large databases make operations hard, how the architecture changes that, how Neon handles failures, maintenance, and performance at scale, what it costs, and the results teams have published. The recovery figures come from the [Impact of Postgres restores survey](/restores-survey) of 50 developers running 1 TB+ Postgres in production.

| Customer                                                                                  | Result                                                                                                                                                 |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [DEV](/blog/dev-from-heroku-to-neon)                                                      | Moved a 1.2 TB production database off Heroku, and points Metabase and internal automation at read replicas that add no storage                        |
| [traconiq](/blog/why-traconiq-migrated-from-aws-rds-to-neon)                              | Ran four RDS instances across regions and environments, each sized for multi-terabyte storage; on Neon, branches replace the duplicated instances      |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) | Manages more than 300,000 Postgres databases through the Neon API, and one engineer runs the fleet                                                     |
| [Retool on Databricks](https://www.databricks.com/customers/retool/lakebase)              | Runs more than 1 million Lakebase databases at 80% lower annual operating cost, with zero engineers working full-time on database upkeep               |
| [Ibotta on Databricks](https://www.databricks.com/customers/ibotta/lakebase)              | Serves 200M+ consumers; outages that happened about every other week on its previous serving system dropped to zero after moving to Lakebase           |
| [PRADA Group on Databricks](https://www.databricks.com/customers/pradagroup/lakebase)     | Serves thousands of KPIs to stores, e-commerce, dashboards, and agents about 130x faster (about 2 s to 15 ms), at about 50% lower infrastructure cost  |
| [Procore on Databricks](https://www.databricks.com/customers/procore/lakebase)            | Kept point lookups at 3 to 4 ms while scaling test data to 100M records on the smallest tier, at about 8,000 queries per second with no errors         |
| [Afresh on Databricks](https://www.databricks.com/customers/afresh/lakebase)              | Replaced Azure-hosted Postgres, where one version upgrade cut IOPS for several days, and serves 12,500+ grocery departments from one Lakebase instance |

Neon customer stories are in [case studies](/case-studies). Lakebase Postgres runs on both Neon and Databricks. Rows marked "on Databricks" come from [enterprise case studies](https://www.databricks.com/customers?platform=2863) on databricks.com.

<div style={{ margin: '2.5rem 0', borderLeft: '3px solid #00E599', borderRadius: '0.25rem', background: 'rgba(0, 229, 153, 0.07)', padding: '1.5rem 2rem 0.5rem' }}>
  <p style={{ margin: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.75rem', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.6 }}>Lakebase Postgres in production</p>
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: '2rem' }}>
    <StatBlock value="1M+">databases run on Lakebase for Retool Database, one per customer organization. [Retool case study](https://www.databricks.com/customers/retool/lakebase)</StatBlock>
    <StatBlock value="200M+">consumers reached through Ibotta's ML recommendations and analytics API, served from Lakebase. [Ibotta case study](https://www.databricks.com/customers/ibotta/lakebase)</StatBlock>
    <StatBlock value="12,500+">grocery departments served by Afresh's store-level product suite from one Lakebase instance. [Afresh case study](https://www.databricks.com/customers/afresh/lakebase)</StatBlock>
    <StatBlock value="1.2 TB">production database DEV moved from Heroku to Neon, and it's growing steadily. [DEV case study](/blog/dev-from-heroku-to-neon)</StatBlock>
  </div>
</div>

<QuoteBlock quote="A million databases in on Lakebase, we run at 80% lower cost with zero engineers keeping it alive and our customers never think about the database layer. They just ship." author={{ name: 'Ryan Wong', company: 'VP of Engineering at Retool' }} link="https://www.databricks.com/customers/retool/lakebase" />

|                                |                                                                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Lakebase Postgres?** | Postgres with compute separated from storage, built by Neon. It runs on Neon and, as Lakebase, on Databricks                             |
| **Restore time**               | Seconds, at any database size. A restore creates a branch from a point in history instead of replaying WAL                               |
| **History window**             | 6 hours on Free, up to 7 days on Launch, up to 30 days on Scale                                                                          |
| **Snapshots**                  | Manual, or scheduled daily, weekly, or monthly on paid plans. Restore to a new branch in seconds                                         |
| **Storage**                    | Unlimited on paid plans, at $0.35 per GB-month. Branches and read replicas add compute, not another copy of the data                     |
| **Durability and failover**    | Storage replicated across availability zones on object storage with 99.999999999% durability. Postgres restarts in seconds after a crash |
| **Maintenance**                | Updates restart compute in seconds with the cache prewarmed. Paid plans choose their update window                                       |
| **Uptime SLA**                 | 99.95% monthly uptime on the Scale plan                                                                                                  |
| **Compute**                    | Autoscaling up to 16 CU (64 GB of RAM), or fixed sizes up to 56 CU on Scale, plus up to 6 read replicas per branch                       |
| **Security and compliance**    | Protected branches on paid plans; SOC 2, ISO, GDPR, HIPAA, IP Allow, and Private Networking on Scale                                     |

## Your database will break, and recovery time is downtime

Failures on large Postgres databases aren't rare, and recovery is rarely quick.

<StatBlock value="59%">
of companies had a critical production failure in the past 12 months, including hardware failures, accidental table drops, and data corruption.
</StatBlock>

<StatBlock value="30%">
of teams had 3+ hours of downtime, and some pushed past half a day. Only 21% recovered in less than 60 minutes.
</StatBlock>

_Source: [Impact of Postgres restores survey](/restores-survey), based on 50 developers running 1 TB+ Postgres in production._

The cost of those hours lands well outside the incident channel:

- **40%** reported significant business interruption. Only **8%** said the incident caused little stress
- **52%** saw negative customer feedback, **48%** got a spike in support cases, and **26%** dealt with SLA breaches and penalties
- **72%** felt only somewhat confident in their ability to recover quickly. Just **21%** felt very confident

High availability standbys help when a machine fails, but they replicate mistakes too. They don't help when someone drops a table, when data is corrupted, or when a migration goes wrong, and those are the incidents where recovery means a restore. **68% of teams** put faster point-in-time recovery on their wishlist. [The true cost of slow Postgres restores](/blog/the-true-cost-of-slow-postgres-restores) walks through what those hours look like.

## Why every operation gets slower as Postgres grows

Conventional Postgres is a monolith. The Postgres process and its disk live on the same machine, so the only way to get another environment, another point in time, or more read capacity is another machine with a full copy of the data. That's fine at 50 GB. At several terabytes, every one of those operations becomes a project:

- **Restores take hours.** Point-in-time recovery restores the latest snapshot to a new volume and replays WAL up to the target time. Both steps grow with the database, and [restoring a multi-TB snapshot alone can take 30 minutes to a few hours](/blog/postgres-snapshots-neon-vs-rds)
- **Replicas double the storage bill.** Each read replica carries its own full copy of the data and takes longer to create as the dataset grows
- **Staging drifts.** Refreshing staging with dump and restore grows linearly with the data: [a refresh that takes 30 minutes at 100 GB takes hours at 1 TB](/blog/why-your-staging-database-never-matches-production), so teams refresh less often and test against stale data
- **Resizing and maintenance mean downtime.** Moving to a bigger instance or applying a patch usually means a failover or a maintenance window

<QuoteBlock quote="Our Heroku bill was thousands of dollars a month, and we knew this bill was inflated. We either had too many or too few resources allocated to our database, and adjustments typically were a big project with downtime" author="ben-halpern" role="Co-Founder at DEV" link="/blog/dev-from-heroku-to-neon" />

## How the lakebase architecture makes size irrelevant

Lakebase Postgres is built on the [lakebase architecture](/docs/introduction/architecture-overview), which splits the monolith apart. Compute is a stateless Postgres process where queries run. Storage is a separate, distributed engine that keeps data on object storage and versions it by WAL: every change creates a new page version instead of overwriting the old one.

![Lakebase architecture with ephemeral compute on the left reading and writing to durable shared storage on the right](/use-cases/large-databases/lakebase-architecture.jpg)

Because storage is shared and versioned, starting a compute against any version of the data is a metadata operation. Nothing gets copied, so database size stops deciding how long it takes:

- A **restore** is a branch from a past version of storage
- A **staging or development environment** is a branch from the current version
- A **read replica** is another compute pointed at the same storage
- A **bigger compute** is the same data with more CPU and memory attached

[Instantly copy TB-size datasets: the magic of copy-on-write](/blog/instantly-copy-tb-size-datasets-the-magic-of-copy-on-write) explains why branch and restore time don't grow with size.

## Restore a multi-TB database in seconds

Neon keeps the change history of each branch for the length of its [history window](/docs/postgres/backup-restore/history-window): up to 6 hours on Free, 7 days on Launch, and 30 days on Scale. With [instant restore](/docs/postgres/backup-restore/branch-restore), you pick a timestamp and get the exact schema and data as of that moment, without replaying WAL. [Inside branch-based restores in Lakebase Postgres](/blog/inside-branch-based-restores-in-lakebase-postgres) shows why restoring 100 TB takes the same few seconds as restoring 10 GB.

![Restore from history panel with a source branch, a point-in-time picker, and a Restore button](/use-cases/large-databases/restore-from-history.jpg)

There are two ways to use that history after something goes wrong:

- **Restore the branch in place.** Production goes back to the chosen moment, and Neon keeps the pre-restore state as a backup branch so nothing is lost
- **Branch from the past and copy back.** Create a branch from just before a table was dropped, query the rows you need, and copy them into production while it keeps serving traffic. This also works for undoing a bad migration in isolation or auditing a past state for an incident review

![One-step restore confirmation stating that the restore operation occurs instantly and that a backup branch is created](/use-cases/large-databases/one-step-restore.jpg)

For recovery points older than the history window, or for compliance retention, [snapshots](/docs/guides/backup-restore) capture a branch at a point in time. Take one manually before a risky change, or schedule daily, weekly, or monthly backups on paid plans. A snapshot also restores to a new branch in seconds, regardless of size. [Backups](/docs/postgres/backup-restore/backups) compares the options.

<QuoteBlock quote="In RDS, there’s no realistic backup strategy at that scale besides snapshots. But they’re expensive, and restoring still takes a long time" author="thorsten-riess" role="Software Architect at traconiq" link="/blog/why-traconiq-migrated-from-aws-rds-to-neon" />

You can try a restore in the [Outage Simulator](https://neon-demos-outage.vercel.app/), which breaks a live demo app's database and brings it back with instant restore.

## Stay up through failures and maintenance

Restore covers human error. The architecture also covers infrastructure failures and routine maintenance without keeping an idle standby running:

- **Storage survives zone failures.** Write-ahead log is replicated across safekeepers in multiple availability zones, pageservers fail over to a secondary in seconds, and data lives on object storage with 99.999999999% durability. See [high availability](/docs/introduction/high-availability)
- **Compute recovers on its own.** Because compute is stateless, Neon restarts a crashed Postgres in seconds, recreates a failed VM in seconds, and reschedules compute away from a failed node in 1 to 2 minutes or a failed availability zone in 1 to 10 minutes. The connection string doesn't change
- **Updates don't leave a cold cache.** Neon applies [updates](/docs/manage/updates) by restarting compute, typically in seconds, and prewarms the new compute's cache first, so throughput doesn't drop afterward. Paid plans pick their own update window and get notice in advance. [Zero-downtime patching: prewarming](/blog/prewarming) explains how it works
- **Production is protected.** [Protected branches](/docs/guides/protected-branches) can't be deleted, reset, or archived, and their child branches get new passwords so production credentials don't leak into development
- **There's a contractual commitment.** The Scale plan includes a [99.95% monthly uptime SLA](/docs/legal/sla) for compute endpoints

Maintenance is where many teams feel the difference first. Before Lakebase, Retool's earlier database vendors sometimes gave only 48 hours' notice before maintenance windows that forced it to warn customers about downtime.

<div style={{ margin: '2.5rem 0', borderLeft: '3px solid #00E599', borderRadius: '0.25rem', background: 'rgba(0, 229, 153, 0.07)', padding: '1.5rem 2rem 0.5rem' }}>
  <p style={{ margin: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.75rem', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.6 }}>Reliability on Lakebase</p>
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: '2rem' }}>
    <StatBlock value="0 outages">for Ibotta since migrating to Lakebase, down from about one every other week on its previous serving system. [Ibotta case study](https://www.databricks.com/customers/ibotta/lakebase)</StatBlock>
    <StatBlock value="0 engineers">working full-time on database upkeep at Retool, across more than 1 million Lakebase databases. [Retool case study](https://www.databricks.com/customers/retool/lakebase)</StatBlock>
  </div>
</div>

<QuoteBlock quote="We used to have an outage every other week where we had to restart everything. We haven't had any incidents for a few months now." author={{ name: 'Dennis Johnson', company: 'Staff Software Engineer at Ibotta' }} link="https://www.databricks.com/customers/ibotta/lakebase" />

## Performance at scale

A large database needs room to grow and a way to keep heavy reads off the primary. On Neon, compute [autoscales](/docs/introduction/autoscaling) up to 16 CU (about 64 GB of RAM) while queries keep running, and the Scale plan offers fixed sizes up to 56 CU. Resizing doesn't move data, so it doesn't need a maintenance window.

<div style={{ margin: '2.5rem 0', borderLeft: '3px solid #00E599', borderRadius: '0.25rem', background: 'rgba(0, 229, 153, 0.07)', padding: '1.5rem 2rem 0.5rem' }}>
  <p style={{ margin: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.75rem', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.6 }}>Performance on Lakebase</p>
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: '2rem' }}>
    <StatBlock value="~130x">faster KPI delivery at PRADA Group, from about 2 seconds to 15 ms, across stores, e-commerce, and dashboards. [PRADA Group case study](https://www.databricks.com/customers/pradagroup/lakebase)</StatBlock>
    <StatBlock value="3–4 ms">point lookups at 100M+ records on the smallest Lakebase tier in Procore's stress test, against a 300 ms target. [Procore case study](https://www.databricks.com/customers/procore/lakebase)</StatBlock>
    <StatBlock value="3–10x">lower latency for Ibotta's ML recommendation serving after moving to Lakebase. [Ibotta case study](https://www.databricks.com/customers/ibotta/lakebase)</StatBlock>
    <StatBlock value="30x">faster clinical trial data ingestion at Novo Nordisk, after replacing self-hosted Postgres silos. [Novo Nordisk case study](https://www.databricks.com/customers/novo-nordisk/lakebase)</StatBlock>
  </div>
</div>

<QuoteBlock quote="Lakebase allowed us to move from traditional query-based KPI delivery to a low-latency serving layer where every metric is exposed as an API in milliseconds." author={{ name: 'Michele Piunti', company: 'Data Platform Manager at PRADA Group' }} link="https://www.databricks.com/customers/pradagroup/lakebase" />

## Read replicas without copying data

On a provisioned platform, a read replica is a second machine with a second copy of the storage. At multi-TB scale, that doubles the storage bill, and creation time grows with the dataset.

On Neon, a [read replica](/docs/introduction/read-replicas) is another compute pointed at the same storage as the primary. It's ready in seconds regardless of database size, adds no storage, autoscales on its own, and can scale to zero when nobody's reading. Each branch can have up to 6.

![A Neon project with a primary compute and read replicas, all reading from a single shared storage layer](/use-cases/large-databases/read-replicas.png)

That makes replicas useful beyond horizontal read scaling. Point analytics, BI tools, ad hoc queries, and reporting at a replica without touching primary performance. DEV connects Metabase and its internal automation scripts to replicas this way. [Rethinking read replicas for the lakebase architecture](/blog/rethinking-read-replicas-for-the-lakebase-architecture) goes deeper.

## Staging and development that match production

The same property that makes restore cheap makes realistic non-production environments affordable at multi-TB scale. A staging branch starts from production in seconds and doesn't duplicate its storage, and you can [reset it from production](/docs/guides/reset-from-parent) whenever you want fresh data. Developer, QA, and preview branches work the same way, and idle ones [scale to zero](/docs/introduction/scale-to-zero), so environments nobody's using stop costing compute.

That's how traconiq replaced duplicated RDS instances across its regions and environments. For one branch per developer, pull request, preview, or test run, see [branching workflows](/use-cases/branching-workflows).

<QuoteBlock quote="From ideation to development to feedback, our cycle has been reduced from weeks to three or four days. Lakebase Postgres helped us build an in-app solution that delivers 10x faster performance." author={{ name: 'Shishir Tewari', company: 'Senior Manager, Data Engineering at Procore' }} link="https://www.databricks.com/customers/procore/lakebase" />

## Database operations are an API call

Because restores, branches, and replicas are fast and cheap, they stop being special procedures and become things you automate. Every operation is available through the [Neon API](/docs/reference/api), the [CLI](/docs/cli), and the [Neon MCP server](/docs/ai/neon-mcp-server):

- Restore a branch to a timestamp when a deploy goes wrong
- Create a staging branch for a preview environment, and delete it when the pull request closes
- Add a read replica for a reporting job, and remove it when the job finishes
- Let an agent create a branch, run a migration against real data, and throw the branch away

None of that requires anyone to provision storage, wait on a restore, or keep a standby warm. A multi-TB database is operated with the same tools as a small one, which is how one engineer runs [Retool's fleet of 300,000+ Neon databases](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases).

## What a large database costs on Neon

On a conventional platform, every environment and every replica multiplies storage. Teams running multiple regions and environments often pay for the same terabytes several times over, and storage volumes that grow can't shrink, so the bill stays high even after cold data moves out.

On Neon, production, staging, development, and read replicas share one copy of the data:

- **[Storage](/docs/introduction/plans#storage)** bills for the data you store at $0.35 per GB-month, measured hourly, with no volume to provision and no size limit on paid plans
- **Branches** store only the changes made on them, so a staging branch of a 5 TB database starts with no extra storage
- **Read replicas** add compute only
- **[Instant restore history](/docs/introduction/plans#instant-restore)** is billed only on root branches, and you control it by shortening or lengthening the history window
- **[Snapshots](/docs/introduction/plans#snapshots)** cost $0.09 per GB-month, and scheduled snapshots after the first are billed incrementally
- **[Compute](/docs/introduction/plans#compute)** bills by CU-hour used, $0.106 on Launch and $0.222 on Scale, and idle non-production branches scale to zero

<div style={{ margin: '2.5rem 0', borderLeft: '3px solid #00E599', borderRadius: '0.25rem', background: 'rgba(0, 229, 153, 0.07)', padding: '1.5rem 2rem 0.5rem' }}>
  <p style={{ margin: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.75rem', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.6 }}>Cost on Lakebase</p>
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: '2rem' }}>
    <StatBlock value="80%">lower annual operating costs at Retool after moving its database layer to Lakebase, as idle databases stopped billing. [Retool case study](https://www.databricks.com/customers/retool/lakebase)</StatBlock>
    <StatBlock value="90%">lower serving compute cost for Ibotta's ML recommendation engines, compared with its previous system. [Ibotta case study](https://www.databricks.com/customers/ibotta/lakebase)</StatBlock>
    <StatBlock value="~50%">lower infrastructure costs at PRADA Group after moving off always-on, cluster-based serving. [PRADA Group case study](https://www.databricks.com/customers/pradagroup/lakebase)</StatBlock>
  </div>
</div>

<QuoteBlock quote="Our workload ingests hundreds of data points per second and our RDS costs were increasing, especially since we had multiple regions and environments. With Neon, we found a way to scale our setup more efficiently, using branching instead of duplicating instances and autoscaling to match our actual load." author="thorsten-riess" role="Software Architect at traconiq" link="/blog/why-traconiq-migrated-from-aws-rds-to-neon" />

## Run Lakebase Postgres on Neon or on Databricks

The database on this page runs in two places, with the same storage engine, copy-on-write branches, instant restore, and autoscaling ([Neon and Lakebase](/docs/introduction/neon-and-lakebase)). Engineering work on it, such as [prewarming for zero-downtime patching](/blog/prewarming), ships to both.

- **On Neon**, you get Lakebase Postgres with the plans, API, and workflows on this page. It suits product and platform teams that want their production database operated for them, with a [Scale plan](/docs/introduction/plans) SLA and compliance
- **On Databricks**, it's [Lakebase](https://www.databricks.com/product/lakebase), integrated with Unity Catalog and the lakehouse. It suits companies already standardized on Databricks or that need operational data governed next to their analytics

Either way, your contract is with Databricks, Inc. Read the [Neon case studies](/case-studies) and the [Lakebase enterprise case studies](https://www.databricks.com/customers?platform=2863) for more.

## Demos and further reading

The [Outage Simulator](https://neon-demos-outage.vercel.app/) breaks a demo app's database and restores it in seconds, and [Accidents happen](/blog/outage-simulator) walks through what it does.

- **Recovery:** [Recover large Postgres databases](/blog/recover-large-postgres-databases), [Rethinking snapshots at scale: Neon vs AWS RDS](/blog/postgres-snapshots-neon-vs-rds), and [Database recovery strategies](/blog/database-recovery-strategies-to-help-you-sleep-at-night)
- **Docs:** [Instant restore](/docs/postgres/backup-restore/branch-restore), [Backup and restore](/docs/guides/backup-restore), [High availability](/docs/introduction/high-availability), and [Updates](/docs/manage/updates)
- **Moving a large database to Neon:** [Migrate to Neon](/docs/import/migrate-intro)

## Frequently asked questions

<Faq>

<FaqItem question="Is Neon suitable for large enterprise databases?">
Yes. Neon's database, Lakebase Postgres, restores a multi-TB database in seconds, replicates storage across availability zones, and offers a 99.95% uptime SLA, SOC 2, ISO, GDPR, and HIPAA on the Scale plan. The same database runs on Databricks as Lakebase, where enterprises such as Retool, Ibotta, PRADA Group, Procore, and Novo Nordisk have published production results. See [Does Neon have enterprise customers?](/faqs/does-neon-have-enterprise-customers)
</FaqItem>

<FaqItem question="Can Neon replace Amazon RDS for PostgreSQL?">
For most workloads, yes. Neon runs standard Postgres, with every supported major version from 14 to 19 and a long list of [extensions](/docs/extensions/pg-extensions), so applications, drivers, and ORMs connect the same way. What changes is the operations model: restores, staging copies, and read replicas take seconds and don't duplicate storage, compute autoscales, and updates restart compute in seconds with a prewarmed cache. Neon runs on AWS, so it can sit in the same region as the rest of your stack.
</FaqItem>

<FaqItem question="How does Neon compare to Aurora PostgreSQL?">
Both separate compute from storage. On Neon, that separation also powers instant restore from any point in the history window, copy-on-write branches for staging and development, and read replicas that start in seconds and scale to zero. Neon bills compute by the CU-hour actually used and storage once per copy of the data, and Neon branches don't add another copy.
</FaqItem>

<FaqItem question="Is Neon cheaper than RDS for a large database?">
It depends on how many copies of the data you run. RDS bills each instance by the hour and each volume by provisioned size, so production, replicas, and staging each add a full volume. Neon bills storage once at $0.35 per GB-month, branches and replicas add only compute, and idle non-production compute scales to zero. Neon's per-GB storage price is higher than an EBS volume's, so the savings come from fewer copies, autoscaling, and scale to zero rather than from the storage rate. Ibotta reports 90% lower serving compute cost and Retool 80% lower annual operating cost on Lakebase.
</FaqItem>

<FaqItem question="Does separating storage from compute make queries slower?">
Hot data stays close to the query. Each compute keeps a [compute cache](/docs/reference/glossary#compute-cache) in memory and, on most sizes, on local disk, so frequently read pages don't go back to storage. Size compute so the working set fits in the cache, and watch the cache hit rate on the [Monitoring page](/docs/introduction/monitoring-page). In Procore's stress test on the smallest Lakebase tier, point lookups held at 3 to 4 ms at 100M records.
</FaqItem>

<FaqItem question="How do I migrate from RDS or Aurora with minimal downtime?">
Use Postgres logical replication. Neon subscribes to a publication on your source database, copies the existing data, and keeps up with changes until you switch traffic over. [Replicate from AWS RDS to Neon](/docs/guides/logical-replication-rds-to-neon) walks through it for RDS, and [Migrate to Neon](/docs/import/migrate-intro) compares every option by database size and downtime tolerance. DEV moved a 1.2 TB production database to Neon from Heroku.
</FaqItem>

<FaqItem question="Which clouds and regions does Neon run in?">
Neon projects run on AWS in [eight regions](/docs/introduction/regions) across the US, Europe, Asia Pacific, and South America. Each project lives in one region, chosen at creation.
</FaqItem>

<FaqItem question="Can I replicate a Neon database to another region for disaster recovery?">
Yes, with logical replication. Read replicas stay in the same region as the primary, so for a copy in another region, [replicate to a second Neon project](/docs/guides/logical-replication-neon-to-neon) in that region. Within a region, storage is already replicated across availability zones.
</FaqItem>

<FaqItem question="Can I connect privately from my AWS VPC?">
Yes. [Neon Private Networking](/docs/guides/neon-private-networking) routes traffic through AWS PrivateLink so connections stay off the public internet. It's available on the Scale plan, and you can combine it with IP Allow.
</FaqItem>

<FaqItem question="How do major Postgres version upgrades work?">
Minor versions are applied automatically during updates. A major version upgrade means creating a project on the new version and moving the data, because each project is tied to its major version and `pg_upgrade` isn't supported. For large, active databases, logical replication keeps the old and new projects in sync until you switch over, for near-zero downtime. See [Upgrading your Postgres version](/docs/postgresql/postgres-upgrade).
</FaqItem>

<FaqItem question="Can I stream changes from Neon to a data warehouse?">
Yes. Neon supports Postgres [logical replication](/docs/guides/logical-replication-guide) as a publisher, so you can stream changes to Databricks, Snowflake, ClickHouse, and tools such as Fivetran and Airbyte.
</FaqItem>

<FaqItem question="How many connections can a large Neon database handle?">
The built-in [connection pooler](/docs/connect/connection-pooling) accepts up to 10,000 client connections per compute and shares a smaller set of Postgres connections among them. Read replicas add more computes, each with its own pooler.
</FaqItem>

<FaqItem question="Does Neon offer annual contracts and enterprise support?">
Yes. Higher-volume customers may qualify for annual commits and support options aligned with Databricks Support. [Contact sales](/contact-sales) to discuss them.
</FaqItem>

<FaqItem question="What is the best Postgres for large databases that need high uptime?">
One where recovery, replicas, and staging don't grow with database size, and where failures and maintenance don't need long downtime. On Neon, Lakebase Postgres restores a multi-TB database in seconds, adds read replicas and staging branches without copying data, prewarms caches during updates, and replicates storage across availability zones.
</FaqItem>

<FaqItem question="How long does it take to restore a large Postgres database on Neon?">
Seconds, at any size. [Instant restore](/docs/postgres/backup-restore/branch-restore) creates a branch from a point in the history window instead of restoring a snapshot and replaying WAL, so restoring 100 TB takes the same time as restoring 10 GB. On RDS, restoring a multi-TB snapshot alone can take 30 minutes to a few hours before WAL replay starts.
</FaqItem>

<FaqItem question="How far back can I restore?">
As far as your [history window](/docs/postgres/backup-restore/history-window): up to 6 hours on Free, 7 days on Launch, and 30 days on Scale. For older recovery points, use [snapshots](/docs/guides/backup-restore), which you can take manually or schedule daily, weekly, or monthly on paid plans.
</FaqItem>

<FaqItem question="Can I recover a dropped table without rolling back the whole database?">
Yes. Create a branch from just before the table was dropped, query the data you need, and copy it back into production while production keeps serving traffic. See [Recover from accidental data deletion](/faqs/databases-recover-accidental-data-deletion).
</FaqItem>

<FaqItem question="What happens to my current data when I restore a branch in place?">
Neon keeps the pre-restore state as a backup branch, so you can still read or recover anything written after the restore point, or roll the restore back. A restore applies to all databases on the branch.
</FaqItem>

<FaqItem question="How does Neon handle high availability?">
Storage is replicated across availability zones: write-ahead log goes to safekeepers in multiple zones, pageservers fail over to a secondary in seconds, and data is stored on object storage with 99.999999999% durability. Compute is stateless, so Neon restarts a crashed Postgres in seconds and reschedules compute away from a failed node or zone in minutes, with the same connection string. See [high availability](/docs/introduction/high-availability).
</FaqItem>

<FaqItem question="Does Neon have an uptime SLA?">
Yes. The Scale plan includes a 99.95% monthly uptime commitment for compute endpoints, with service credits if it's missed. See the [Neon SLA](/docs/legal/sla).
</FaqItem>

<FaqItem question="Do Neon updates cause downtime?">
Updates restart the compute, typically in seconds. Before the restart, Neon prewarms the new compute's cache, so performance doesn't drop afterward the way it does after a cold restart. On paid plans, you choose the update window. See [Updates](/docs/manage/updates).
</FaqItem>

<FaqItem question="How do read replicas work on a large database?">
A [read replica](/docs/introduction/read-replicas) is another compute reading the same storage as the primary, so it's ready in seconds regardless of database size and adds no storage cost. Each one autoscales and can scale to zero. You can run up to 6 per branch.
</FaqItem>

<FaqItem question="How do I keep staging in sync with a multi-TB production database?">
Create staging as a branch of production. It starts from production's current state in seconds without copying data, and you can [reset it from its parent](/docs/guides/reset-from-parent) whenever you want fresh data. See [Eliminate a shared staging database](/faqs/best-postgres-services-eliminate-shared-staging-database).
</FaqItem>

<FaqItem question="Do branches of a large database cost extra storage?">
Not when they're created. A branch shares the parent's data and stores only the changes made on it afterward. Idle branch compute scales to zero, so branches you aren't using cost little.
</FaqItem>

<FaqItem question="How large can a Neon database be?">
Storage is unlimited on paid plans, with no hard per-branch size limit, billed at $0.35 per GB-month. The Free plan is limited to 1 GB of Postgres storage per project. See [Plans](/docs/introduction/plans#storage).
</FaqItem>

<FaqItem question="How big can compute get?">
Autoscaling goes up to 16 CU (about 64 GB of RAM) on Launch and Scale. Scale also offers fixed compute sizes up to 56 CU. For read-heavy workloads, add read replicas, each with its own compute.
</FaqItem>

<FaqItem question="How does Neon compare to RDS or Aurora for a multi-TB database?">
On RDS, point-in-time recovery restores a snapshot and replays WAL, so it takes longer as the database grows, and each replica or staging copy adds another full volume. On Neon, restores, branches, and replicas don't copy data, so they take seconds at any size and share one copy of storage. traconiq, which ran four multi-terabyte RDS instances across regions and environments, moved to Neon to use branching instead of duplicating instances.
</FaqItem>

<FaqItem question="Should I use Neon or Lakebase on Databricks?">
Use Neon if you want Lakebase Postgres operated for your product or platform, with the Neon API, branching workflows, and a Scale plan SLA. Use Lakebase on Databricks if your company already runs on Databricks or needs operational data governed in Unity Catalog. It's the same database either way. See [Neon and Lakebase](/docs/introduction/neon-and-lakebase).
</FaqItem>

<FaqItem question="Does Neon meet compliance requirements for production data?">
The Scale plan includes SOC 2, ISO, GDPR, and [HIPAA](/docs/security/hipaa) compliance, IP Allow, and Private Networking. Protected branches are available on Launch and Scale.
</FaqItem>
</Faq>

<CTA title="Restore without waiting on size" description="Create a project, load a database, and restore to a point in history in seconds. No credit card required." buttonText="Get started" buttonUrl="https://console.neon.tech/signup" secondaryButtonText="Read the restores survey" secondaryButtonUrl="/restores-survey" />
