---
title: 'Migrate your production Postgres to Neon'
subtitle: Moving a large or business-critical database? Tell us about it, and we'll help you get it to Neon with minimal downtime.
hero:
  label: Migration assistance
  image: /images/pages/migration-assistance/hero.svg
  alt: A source Postgres database replicating into Neon, with copy, replicate, and cut over steps on a timeline
  buttonText: Get migration help
  buttonUrl: '#migration-form'
  buttonTagName: Migration Assistance Hero
summary: >-
  Neon helps teams move production Postgres databases to Lakebase Postgres
  from Amazon RDS, Aurora, Supabase, Heroku, Google Cloud SQL, AlloyDB, Azure,
  and self-hosted Postgres. Most migrations use Postgres logical replication,
  so the source keeps serving traffic until cutover. Request help with your
  source database and size to get a migration plan. For larger migrations, the
  Neon team reviews the plan and cutover with you and can offer credits toward
  migration costs. Ibotta and Afresh run production workloads on Lakebase on
  Databricks, and DEV moved a 1.2 TB database from Heroku to Neon.
enableTableOfContents: true
seo:
  title: 'Migration Assistance: Move Production Postgres to Neon'
  description: >-
    Migrate a large or business-critical Postgres database from RDS, Aurora,
    Supabase, Heroku, or Cloud SQL to Neon. Get a migration plan and help with
    a near-zero downtime cutover.
image: '/images/social-previews/use-cases/large-databases-hero.jpg'
---

The Neon team has helped hundreds of companies move production Postgres to Neon and to [Lakebase Postgres](/lakebase) on Databricks, including multi-terabyte databases, with near-zero downtime. Whether you're on Amazon RDS, Aurora, Supabase, Heroku, Google Cloud SQL, AlloyDB, Azure, or self-hosted Postgres, we've run that migration before, and we're happy to help with yours.

Most moves use Postgres [logical replication](/docs/guides/logical-replication-guide). Neon copies your data, then streams every change until you're ready to switch, so your app keeps serving traffic the whole time.

Tell us which database you're on and how large it is, and we'll help you plan the move.

<MigrationForm />

| Customer | Result |
| --- | --- |
| [Ibotta](https://www.databricks.com/customers/ibotta/lakebase) | Serves ML recommendations and a client analytics API across a network that reaches 200M+ consumers; outages that happened about every other week dropped to zero after migrating to Lakebase |
| [Afresh](https://www.databricks.com/customers/afresh/lakebase) | Replaced Azure-hosted Postgres with Lakebase behind its store-level product suite, which serves 12,500+ grocery departments from one instance |
| [Retool](https://www.databricks.com/customers/retool/lakebase) | Runs more than 1 million Lakebase databases at 80% lower annual operating cost, with zero engineers working full-time on database upkeep |
| [PRADA Group](https://www.databricks.com/customers/pradagroup/lakebase) | Serves thousands of KPIs from Lakebase to stores, e-commerce, and dashboards about 130x faster, from about 2 seconds to 15 ms |
| [Novo Nordisk](https://www.databricks.com/customers/novo-nordisk/lakebase) | Replaced self-hosted Postgres silos with Lakebase and ingests clinical trial data 30x faster |
| [DEV](/blog/dev-from-heroku-to-neon) | Moved its 1.2 TB production database from Heroku to Neon |
| [Invenco](/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon) | Moved services from Aurora Serverless v2 one at a time with logical replication and minimal downtime, cutting database costs by 80% |

<QuoteBlock quote="We used to have an outage every other week where we had to restart everything. We haven't had any incidents for a few months now." author={{ name: 'Dennis Johnson', company: 'Staff Software Engineer at Ibotta' }} link="https://www.databricks.com/customers/ibotta/lakebase" />

## When to request migration assistance

Anyone can move a database to Neon on their own, at any time, with the [migration guides](/docs/import/migrate-intro) for your source:

| Source                                     | Guide                                                                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Amazon RDS and Aurora PostgreSQL           | [Logical replication from RDS](/docs/guides/logical-replication-rds-to-neon), [AWS DMS](/docs/import/migrate-aws-dms)                                         |
| Supabase                                   | [Migrate from Supabase](/docs/import/migrate-from-supabase), [logical replication from Supabase](/docs/guides/logical-replication-supabase-to-neon)          |
| Heroku Postgres                            | [Migrate from Heroku](/docs/import/migrate-from-heroku)                                                                                                       |
| Google Cloud SQL and AlloyDB               | [Logical replication from Cloud SQL](/docs/guides/logical-replication-cloud-sql), [logical replication from AlloyDB](/docs/guides/logical-replication-alloydb) |
| Azure Database for PostgreSQL              | [Migrate from Azure](/docs/import/migrate-from-azure-postgres)                                                                                                |
| Self-hosted Postgres                       | [Logical replication from Postgres](/docs/guides/logical-replication-postgres-to-neon), [pg_dump and pg_restore](/docs/import/migrate-from-postgres)         |
| Render, Railway, DigitalOcean              | [Render](/docs/import/migrate-from-render), [Railway](/docs/import/migrate-from-railway), [DigitalOcean](/docs/import/migrate-from-digital-ocean)            |
| MySQL, SQL Server, SQLite                  | [MySQL](/docs/import/migrate-mysql), [SQL Server](/docs/import/migrate-mssql), [SQLite](/docs/import/migrate-sqlite)                                         |
| PlanetScale, Turso, Firebase               | [PlanetScale](/docs/import/migrate-from-planetscale), [Turso](/docs/import/migrate-from-turso), [Firebase](/docs/import/migrate-from-firebase)               |

For Postgres databases under 10 GB, the [Import Data Assistant](/docs/import/import-data-assistant) imports your data from a connection string.

For more critical workloads, we're here to help. Request migration assistance when you're moving:

- A production database of hundreds of GB to multiple TB
- A workload with a short downtime window, or none at all
- A database with extensions, several databases, or many schemas
- Off Supabase, RDS, or Aurora, and you want a second pair of eyes on the cutover

Requesting help doesn't commit you to anything.

## What you get

- **A path that fits your database.** The migration method that matches your size and downtime window, with the guide for your provider
- **The Neon team alongside you for larger migrations.** Help with replication setup, extensions, compute sizing, and the cutover, before you touch production
- **Credits toward migration costs.** You run two databases while data copies and replicates. For qualifying migrations, Neon can offer credits to cover part of that overlap

## Your migration plan

Every plan starts from your workload. The Neon team builds Lakebase Postgres and has moved multi-terabyte production databases onto Neon and Databricks, so we've likely seen a setup like yours. A migration usually goes like this:

1. **We evaluate your workload.** Your source, database size, write volume, extensions, and how much downtime you can accept
2. **We pick the path with you.** If you need to stay online, we walk you through [logical replication](/docs/guides/logical-replication-guide), which copies your data and streams every change until cutover. If you have a maintenance window, [pgcopydb](/docs/import/pgcopydb) or [`pg_dump` and `pg_restore`](/docs/import/migrate-from-postgres) is simpler. For non-Postgres sources or transformations, [AWS DMS](/docs/import/migrate-aws-dms) is an option
3. **You set up Neon for production.** Pick the [AWS region](/docs/introduction/regions) closest to your application, the compute size, and the [plan](/docs/introduction/plans) your workload needs
4. **You copy and validate.** Load the schema, for example with [`pg_dump --schema-only`](/docs/import/migrate-schema-only), copy the data, and keep replicating while you test your application against Neon. The source stays live the whole time
5. **You cut over.** Stop writes on the source, let replication catch up, reset sequence values (logical replication doesn't copy them), and point your application at the Neon connection string

[Replicate from AWS RDS to Neon](/docs/guides/logical-replication-rds-to-neon) walks through every step for RDS. The same pattern applies to the other Postgres sources.

### Recommended methods by database size and downtime

The path we recommend depends mostly on how large your database is and how much downtime you can take.

| Method                                                        | Database size | Downtime                | Best for                                    |
| ------------------------------------------------------------- | ------------- | ----------------------- | ------------------------------------------- |
| [Logical replication](/docs/guides/logical-replication-guide) | Any size      | Near-zero               | Production Postgres workloads               |
| [pgcopydb](/docs/import/pgcopydb)                             | 10 GB and up  | Required                | Large Postgres databases, copied in parallel |
| [pg_dump and pg_restore](/docs/import/migrate-from-postgres)  | Any size      | Required                | Standard Postgres migrations                |
| [AWS DMS](/docs/import/migrate-aws-dms)                       | Any size      | Minimal                 | Multiple sources or custom transformations  |
| [Import Data Assistant](/docs/import/import-data-assistant)   | Under 10 GB   | Minimal                 | Quick Postgres imports                      |

[Neon data migration guides](/docs/import/migrate-intro) compares the methods in more detail.

## Frequently asked questions

<Faq>

<FaqItem question="Does Neon offer migration assistance?">
Yes. Teams moving a large or business-critical Postgres database can [request migration assistance](#migration-form) on this page. The Neon team helps you choose a migration path for your source and, for larger migrations, works through replication setup and the cutover with you. Qualifying migrations can get credits toward the cost of running both databases during the move. Requesting help doesn't commit you to anything.
</FaqItem>

<FaqItem question="Can I migrate a production Postgres database to Neon with near-zero downtime?">
Yes, from any Postgres source that supports logical replication, including Amazon RDS, Aurora, Supabase, Google Cloud SQL, AlloyDB, Azure Database for PostgreSQL, and self-hosted Postgres. Neon subscribes to a publication on the source, copies the existing data, and streams changes until you switch over. Downtime is the few moments it takes to stop writes, let replication catch up, and change the connection string. See the [logical replication guide](/docs/guides/logical-replication-guide).
</FaqItem>

<FaqItem question="How do I migrate from Amazon RDS or Aurora to Neon?">
Use logical replication for a near-zero downtime move: enable `rds.logical_replication` on the source, create a publication, and subscribe from Neon. [Replicate from AWS RDS to Neon](/docs/guides/logical-replication-rds-to-neon) has every command, and [AWS DMS](/docs/import/migrate-aws-dms) is an alternative. Invenco [moved from Aurora Serverless v2](/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon) one service at a time this way and cut its database costs by 80%.
</FaqItem>

<FaqItem question="How do I migrate from Supabase to Neon?">
Move the database with [logical replication](/docs/guides/logical-replication-supabase-to-neon) for near-zero downtime, or with [`pg_dump` and `pg_restore`](/docs/import/migrate-from-supabase) using `--no-owner` and `--no-acl`, because Supabase ties ownership and grants to its auth system. For users, [Migrate from Supabase Auth](/docs/auth/migrate/from-supabase) covers moving your users to Managed Better Auth.
</FaqItem>

<FaqItem question="How do I migrate from Heroku Postgres to Neon?">
Run `heroku pg:pull` against your Neon database's direct (unpooled) connection string. It uses `pg_dump` and `pg_restore` under the hood, so plan a maintenance window for writes ([Migrate from Heroku](/docs/import/migrate-from-heroku)). DEV [moved its 1.2 TB production database](/blog/dev-from-heroku-to-neon) from Heroku to Neon.
</FaqItem>

<FaqItem question="How long does a Postgres migration to Neon take?">
It depends on the database size, the method, and how much you test before cutover. With logical replication, the copy runs in the background while your application keeps using the source, so the time that matters is the cutover itself. SMASHSEND [moved from Amazon RDS in about 3 hours](/blog/smashsend-from-rds-to-neon) by importing a snapshot and shifting traffic gradually.
</FaqItem>

<FaqItem question="How large a database can I migrate to Neon?">
Storage on the [Launch and Scale plans](/docs/introduction/plans#storage) grows with your data at $0.35 per GB-month, with no volume to provision. DEV moved a 1.2 TB production database to Neon, and traconiq [moved a multi-TB dataset from Amazon RDS](/blog/why-traconiq-migrated-from-aws-rds-to-neon). For databases of several TB, request migration assistance first so we can plan capacity with you.
</FaqItem>

<FaqItem question="Will my application need code changes after migrating to Neon?">
Usually not, if you're coming from another Postgres. Neon uses the standard Postgres wire protocol, so your drivers, ORMs, and SQL keep working, and the main change is the connection string. Use the pooled connection string for your application and the direct one for migration tools and logical replication ([connection pooling](/docs/connect/connection-pooling)). Coming from MySQL, SQL Server, or SQLite, plan for changes where SQL dialects differ.
</FaqItem>

<FaqItem question="Do my Postgres extensions and version work on Neon?">
Neon supports Postgres 14 to 19 and a long list of [extensions](/docs/extensions/pg-extensions), including PostGIS, pgvector, and pg_stat_statements. Check the list for every extension your source uses before you migrate, and mention any missing ones when you request help.
</FaqItem>

<FaqItem question="Which Neon plan do I need for a production database?">
The Free plan includes 1 GB of storage per project, so production migrations run on the [Launch or Scale plan](/docs/introduction/plans). Choose Scale for the [99.95% monthly uptime SLA](/docs/legal/sla), SOC 2, ISO, and GDPR compliance, [HIPAA](/docs/security/hipaa) for an additional charge, IP Allow, or Private Networking.
</FaqItem>

<FaqItem question="What gets easier after moving a large database to Neon?">
Operations that slow down with database size stop scaling with it. [Instant restore](/docs/postgres/backup-restore/branch-restore) recovers a multi-TB database in seconds instead of replaying WAL, a [branch](/docs/introduction/branching) for staging starts in seconds and stores only its changes, and [read replicas](/docs/introduction/read-replicas) share storage with the primary. Compute [autoscales](/docs/introduction/autoscaling) without a maintenance window. [Postgres for large databases](/use-cases/large-databases) covers this in more detail.
</FaqItem>

<FaqItem question="Can I migrate to Neon from Google Cloud or Azure, or to Lakebase on Databricks?">
Yes. Neon runs on [AWS regions](/docs/introduction/regions), and you can replicate into it from Cloud SQL, AlloyDB, or Azure Database for PostgreSQL. If your company needs Lakebase Postgres inside Google Cloud or Azure, or next to its lakehouse data, [Lakebase on Databricks](/docs/introduction/neon-and-lakebase) is the same database on the Databricks Platform. Ibotta and Afresh run production workloads there.
</FaqItem>

<FaqItem question="Can I migrate from MySQL, SQL Server, or SQLite to Neon?">
Yes. [pgloader](/docs/import/migrate-mysql) converts the schema and copies data from MySQL, [SQL Server](/docs/import/migrate-mssql), and [SQLite](/docs/import/migrate-sqlite) into Postgres. Plan for application changes where SQL dialects differ, and tell us about the source when you request help.
</FaqItem>

</Faq>

<CTA title="Prefer to start on your own?" description="The migration guides cover every source and method, from a quick import to a near-zero downtime cutover." buttonText="Read the migration guides" buttonUrl="/docs/import/migrate-intro" secondaryButtonText="Large databases on Neon" secondaryButtonUrl="/use-cases/large-databases" />
