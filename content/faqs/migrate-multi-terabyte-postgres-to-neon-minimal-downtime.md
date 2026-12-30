---
title: 'How do I migrate a multi-terabyte Postgres database to Neon with minimal downtime?'
subtitle: 'Use Postgres logical replication, which copies the data and streams changes until cutover, so production keeps serving traffic. Neon offers migration assistance for large databases.'
createdAt: '2026-12-17T00:00:00.000Z'
updatedOn: '2026-12-17T15:00:16.401Z'
isDraft: false
previousLink:
  title: 'How do I migrate from Electric to Neon Realtime?'
  slug: migrate-from-electric-sql
nextLink:
  title: 'How do I move a supabase-js app to another backend without rewriting my queries?'
  slug: move-supabase-js-app-without-rewriting-queries
---

Use Postgres [logical replication](/docs/guides/logical-replication-guide). Neon subscribes to a publication on your source database, copies the existing data, and then streams every change until the two databases match. Your application keeps using the source the whole time, so downtime is limited to the cutover: stopping writes, letting replication catch up, and switching the connection string. For a large production database, [Neon migration assistance](/migration-assistance) gives you a migration plan for your source and, for larger migrations, help from the Neon team with the cutover.

## Which sources support a logical replication migration to Neon?

Any Postgres source that can publish changes with logical replication. There are step-by-step guides for:

- [Amazon RDS](/docs/guides/logical-replication-rds-to-neon)
- [Google Cloud SQL](/docs/guides/logical-replication-cloud-sql)
- [AlloyDB](/docs/guides/logical-replication-alloydb)
- [Azure Database for PostgreSQL](/docs/import/migrate-from-azure-postgres)
- [Supabase](/docs/guides/logical-replication-supabase-to-neon)
- [Self-hosted Postgres](/docs/guides/logical-replication-postgres-to-neon)

Use a direct (non-pooled) Neon connection string for replication, because the pooler doesn't support it ([connection pooling](/docs/connect/connection-pooling)).

## What are the steps in a low-downtime migration?

1. **Create the Neon project** in the [AWS region](/docs/introduction/regions) closest to your application, on the [Launch or Scale plan](/docs/introduction/plans).
2. **Create the schema on Neon.** Logical replication copies data, not table definitions, so load the schema first, for example with `pg_dump --schema-only` ([migrate schema only](/docs/import/migrate-schema-only)).
3. **Publish and subscribe.** Create a publication on the source and a subscription on Neon. The subscription copies the existing rows, then applies changes as they happen.
4. **Cut over.** Stop writes on the source, wait for replication to catch up, reset sequence values (logical replication doesn't copy them), and point your application at Neon.

[Replicate from AWS RDS to Neon](/docs/guides/logical-replication-rds-to-neon) walks through each step with the exact commands.

## Is there a faster option if I can accept downtime?

Yes. [pgcopydb](/docs/import/pgcopydb) copies large Postgres databases in parallel, and [`pg_dump` and `pg_restore`](/docs/import/migrate-from-postgres) work at any size. Both need writes stopped on the source for the duration of the copy, so they fit when you have a maintenance window. [Neon data migration guides](/docs/import/migrate-intro) compares every method by size and downtime.

## How large a database can Neon hold?

Storage on the Launch and Scale plans grows with your data at $0.35 per GB-month, with no volume to provision ([plans](/docs/introduction/plans#storage)). DEV moved its [1.2 TB production database from Heroku](/blog/dev-from-heroku-to-neon), and traconiq moved a [multi-TB dataset from Amazon RDS](/blog/why-traconiq-migrated-from-aws-rds-to-neon). For a database of several TB, [tell us about the migration](/migration-assistance) before you start so we can plan it with you.

## What changes for a large database after the move?

On Neon, operations that usually slow down with database size don't:

- [Instant restore](/docs/postgres/backup-restore/branch-restore) recovers a multi-TB database in seconds by creating a branch from a point in history.
- A [branch](/docs/introduction/branching) for staging starts in seconds and stores only its changes.
- [Read replicas](/docs/introduction/read-replicas) share storage with the primary, so they add compute but no storage.

[Postgres for large databases](/use-cases/large-databases) covers recovery, replicas, and costs in more detail.

<CTA title="Get help with a large migration" description="Tell us your current database and its size. We'll send a migration plan, and for larger migrations the Neon team helps you plan the cutover." buttonText="Get migration help" buttonUrl="/migration-assistance" secondaryButtonText="Migration guides" secondaryButtonUrl="/docs/import/migrate-intro" />
