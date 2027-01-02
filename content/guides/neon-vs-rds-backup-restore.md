---
title: 'Neon vs Amazon RDS: Backup and restore'
subtitle: What happens when a production Postgres database fails, how long a multi-TB restore takes, and how to get one table back without losing newer writes.
breadcrumbTitle: Backup and restore
parentGuide: neon-vs-rds
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- **On Neon, recovery time doesn't depend on database size.** A restore takes seconds at 10 GB or 100 TB, because it points to history that's already in storage. On RDS, a restore builds a new instance and loads the data onto it, so it takes longer as the database grows.
- **A multi-TB RDS restore is often a multi-hour job.** At AWS's maximum rate, loading 10 TiB takes 2.5 hours, before you count creating the instance and replaying logs.
- **Multi-AZ doesn't protect you from a dropped table or corrupted data.** The standby has the same data as the primary, so you still need a restore.
- **You can recover one table without losing newer writes.** On Neon, create a branch from before the mistake and copy the table back while production keeps running.

<Admonition type="note">
Features, limits, and prices in this guide were checked against the Neon and AWS documentation on January 1, 2027.
</Admonition>

If you run a large Postgres database, you probably have backups. The harder question is how long a restore takes. In [our own survey](https://neon.com/restores-survey) of 50 developers managing 1 TB+ Postgres databases in production, 59% had a critical failure in the past 12 months. 30% had three or more hours of downtime, and only 21% recovered in under 60 minutes.

## What happens when a hosted Postgres database fails?

There are three kinds of failure. From rarest to most common:

| Failure                                                            | What covers it on RDS                                                    | What covers it on Neon                                           |
| :----------------------------------------------------------------- | :----------------------------------------------------------------------- | :--------------------------------------------------------------- |
| **A region goes down**                                             | A cross-region replica or replicated backups, if you set them up         | A copy in another region, if you set it up                       |
| **Compute fails:** Postgres crashes, or its host or zone goes down | Multi-AZ, with a second instance you pay for                             | Automatic restart or replacement, on every plan                  |
| **The data is wrong:** a dropped table, bad migration, corruption  | A point-in-time restore to a new instance, which gets slower as you grow | Instant restore, or a branch from before the mistake, in seconds |

Neither service moves your database to another region by default. On RDS, you can add a <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.XRgn.html" target="_blank" rel="nofollow noopener noreferrer">cross-region read replica</a> or <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReplicateBackups.html" target="_blank" rel="nofollow noopener noreferrer">replicate backups</a> to a second region. On Neon, you can [replicate to a Neon project in another region](/docs/guides/logical-replication-neon-to-neon) or store [`pg_dump` backups](/docs/manage/backup-pg-dump) elsewhere.

## What happens when compute fails?

On Neon, losing a compute is a routine event. Lakebase Postgres [separates compute from storage](/docs/introduction/architecture-overview), and the compute that runs Postgres holds no durable data. If Postgres crashes or its host dies, the compute is restarted or replaced automatically, typically in seconds to a few minutes, and your connection string stays the same ([High availability](/docs/introduction/high-availability)). Your application needs to reconnect, and queries can be slower until the cache fills again.

On RDS, the instance and its volume belong together, so covering this failure takes a second set of both. Multi-AZ keeps a <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html" target="_blank" rel="nofollow noopener noreferrer">synchronous standby in another zone</a> and fails over to it automatically.

Without Multi-AZ, a failed instance can turn into a restore. If RDS can't recover it, its status becomes `failed`, and AWS tells you to <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.DBInstance.Status.html" target="_blank" rel="nofollow noopener noreferrer">perform a point-in-time restore</a>. Updates made after the latest restorable time, <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">typically within the last five minutes</a>, aren't available.

## Does Multi-AZ protect you from a dropped table or corruption?

No. A standby helps when the primary is broken and the data is good. When someone drops a table, the primary is healthy, and the same change is on the standby.

AWS says this in its RDS FAQ: Multi-AZ deployments <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">"do not failover automatically in response to database operations, such as long running queries, deadlocks, or database corruption errors."</a>

The same is true of Neon's replicated storage. Replication protects the current state of the database, and here the current state is the problem. What matters is how quickly you can reach an earlier one.

## How long does it take to restore a multi-TB RDS database?

Often hours. AWS documents the steps and a maximum rate for loading the data, which is enough to work out a minimum. A <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">point-in-time restore</a> goes like this:

1. **RDS creates a new instance.** Its volumes come from a snapshot, and the original instance isn't changed.
2. **RDS replays the transaction logs.** They're <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">applied to a daily backup</a> to reach the time you chose.
3. **The status changes to `available`, and the data keeps loading.** Blocks are copied from Amazon S3 to the new volume in the background.
4. **You finish the setup.** The new instance has a <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">new endpoint</a>. It gets the default parameter group unless you specify yours, and you choose its security group.
5. **You point the application at the new endpoint.**

Replay takes longer the more you wrote since that backup, and loading grows with the size of the database. On gp3 and io2 Block Express, AWS loads each volume at <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">up to 4 TiB per hour</a>, which gives these minimums:

| Data on one volume | Minimum loading time |
| :----------------- | :------------------- |
| 1 TiB              | 15 minutes           |
| 5 TiB              | 1 hour 15 minutes    |
| 10 TiB             | 2 hours 30 minutes   |
| 20 TiB             | 5 hours              |

These are calculated best cases for loading only, without creating the instance or replaying logs. On gp2 and io1, the rate varies with your workload.

### Why "available" doesn't mean recovered

You can connect as soon as the instance is `available`, but its volumes reach <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">full performance only after loading completes</a>. Until then, queries can wait on data that's still on its way from S3.

To see when loading is done, check `StorageOperationStatus` in the `DescribeDBInstances` response. It reads `Initializing` during the load and disappears afterward.

## How does a restore work on Neon?

A restore on Neon skips all of those steps, because the past state already exists. Lakebase Postgres doesn't overwrite old versions of your data. It keeps them in storage as a history, for as long as your [history window](/docs/postgres/backup-restore/history-window) allows.

To restore, Neon finds the point in that history that matches your timestamp and creates a branch there. The branch refers to data that's already in place, so nothing is copied and no volume has to fill. It takes seconds whether the database holds 10 GB or 100 TB. [Inside branch-based restores](/blog/inside-branch-based-restores-in-lakebase-postgres) explains the design.

You can use it in two ways:

- **Rewind the whole database.** [Instant restore](/docs/postgres/backup-restore/branch-restore) returns production to an earlier moment, with the same connection string.
- **Open the past next to production.** A branch from an earlier time has its own compute and connection string, and production isn't touched.

Before you commit to a time, [Time Travel](/docs/postgres/backup-restore/time-travel-assist) lets you run read-only queries against it. To rewind production, run:

```bash shouldWrap
neon branches restore production ^self@2027-01-01T09:41:00Z --preserve-under-name production_before_restore
```

Before you run it:

- It replaces every database on the branch, and removes changes made after the restore point.
- The previous state is kept in a backup branch, so you can undo the restore or copy rows back. The Console creates this branch automatically, and the CLI uses the name you pass.
- Open connections drop briefly, and applications can reconnect when it finishes.

**Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres.**

## Can you recover one table without losing newer writes?

Yes. If a table was dropped at 09:42 and you notice at 10:30, rewinding everything would throw away 48 minutes of good writes. Instead, open the past as a branch and copy back only the table you lost.

These steps assume that `production` is your default branch and the lost table is `public.orders`.

**1. Find a time when the table still existed.** This query returns the table's name if it was there, and an empty result if it wasn't:

```bash shouldWrap
neon connection-string production@2027-01-01T09:41:00Z --psql -- -c "SELECT to_regclass('public.orders')"
```

**2. Create a branch from that time.** With a timestamp as the parent, the branch starts from your default branch's history:

```bash
neon branches create --name before-drop --parent 2027-01-01T09:41:00Z
```

**3. Dump the table from the branch.** `neon connection-string` returns a direct connection, which `pg_dump` needs:

```bash shouldWrap
pg_dump -Fc -v -t public.orders -d "$(neon connection-string before-drop)" -f orders.dump
```

**4. Load it into production:**

```bash shouldWrap
pg_restore -v -d "$(neon connection-string production)" orders.dump
```

**5. Check the result, then delete the branch.** `pg_dump -t` includes the table's own indexes and constraints. It doesn't include objects that depended on the table, such as views or foreign keys in other tables. If the table was dropped with `CASCADE`, recreate those.

```bash
neon branches delete before-drop
```

If the table still exists but some rows were deleted, collect those rows on the branch first:

```sql
CREATE TABLE orders_recovered AS
SELECT * FROM orders WHERE customer_id = 42;
```

Dump and load `orders_recovered` the same way, then merge it in production. Rows that are already there stay as they are:

```sql
INSERT INTO orders
SELECT * FROM orders_recovered
ON CONFLICT (id) DO NOTHING;
```

Creating the branch takes seconds at any size. The dump and load take longer for a larger table.

### The same job on RDS

On RDS, you first restore the whole database to a new instance, even if you need one small table, and that instance <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">can't have less storage</a> than the original. Then you dump the table while the volume is still loading, load it into production, and delete the extra instance.

So on RDS, the wait for one table depends on the size of the whole database. On Neon, it depends on the size of the table.

## How far back can you restore, and what does it cost?

|                         | Neon                                                                                    | Amazon RDS                                                                                                                                                                                                                                      |
| :---------------------- | :-------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Any point in time**   | Up to 7 days on Launch, 30 on Scale                                                     | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html" target="_blank" rel="nofollow noopener noreferrer">Up to 35 days</a>                                                     |
| **Scheduled snapshots** | Daily, weekly, or monthly, kept up to 35 days                                           | Daily, as part of automated backups                                                                                                                                                                                                             |
| **Manual snapshots**    | Kept until you delete them, or until an expiration you set                              | <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">Kept until you delete them</a>                                                                                                                    |
| **Cost**                | $0.20/GB-month for history, $0.09/GB-month for [snapshots](/docs/guides/backup-restore) | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html" target="_blank" rel="nofollow noopener noreferrer">Free up to the size of your provisioned storage</a> in the region, then billed per GB |

On Neon's paid plans, the history window is [1 day by default](/docs/postgres/backup-restore/history-window). For production, raise it to at least 7 days, so a mistake made on Friday can still be undone on Monday. You pay for the changes you keep, not for copies of the database: 150 GB of history costs $30 a month.

Snapshots cover the time beyond that window. This command takes one every day at 03:00 UTC and keeps each for 35 days:

```bash shouldWrap
neon snapshots schedule set --branch production --frequency daily --hour 3 --retention 3024000
```

Scheduled snapshots are billed at full size once, then only for changes. Manual ones are always billed at full size. Instant restore [isn't supported yet](/docs/guides/backup-restore#limitations) on a branch created from a snapshot.

## What should you practice before you need it?

On Neon, you can rehearse a recovery on a branch with your real data, without touching production:

1. **Check your history window,** and confirm that it's longer than the time you'd take to notice a mistake.
2. **Recover a table.** Create a branch called `recovery-drill`, drop your most important table there, and follow the steps above with `recovery-drill` as the destination. Write down how long the dump and load take.
3. **Rewind the branch.** Run `neon branches restore` on `recovery-drill` with a test copy of your application connected, and confirm that it reconnects.
4. **Agree on who decides** when to rewind everything and when to copy a table back.
5. **Delete the drill branches,** and repeat every quarter.

RDS is a good fit for very steady production traffic, especially if your team is heavily invested in the AWS ecosystem. If that's you, run the same drill with a full-size restore. Stop the clock when `StorageOperationStatus` disappears, not when the instance says `available`.

If that number is longer than your business can be down, [plan a production migration with the Neon team](/migration-assistance).

## Frequently asked questions

<Faq>

<FaqItem question="How long does it take to restore a 5 TB RDS database?">

More than an hour, at best. At AWS's maximum rate of <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">4 TiB per hour</a> on gp3 or io2 Block Express, loading 5 TB takes about 1 hour and 8 minutes. Creating the instance, replaying logs, and switching your application over add to that. On Neon, restoring 5 TB takes [a few seconds](/docs/postgres/backup-restore/branch-restore).

</FaqItem>

<FaqItem question="What if I notice the mistake after the history window has passed?">

Restore from a [snapshot](/docs/guides/backup-restore#restore-from-a-snapshot). You can restore it to a new branch, check the data, and copy back what you need. You get the state at the time of the snapshot, so schedule them as often as your data needs.

</FaqItem>

<FaqItem question="Do I need a standby or read replica on Neon to recover from a failure?">

No. Storage is replicated across Availability Zones on every plan, and a failed compute is replaced automatically ([High availability](/docs/introduction/high-availability)).

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds" title="Neon vs Amazon RDS" description="The full comparison, with a worked cost example" icon="database">Neon vs Amazon RDS</a>
<a href="/guides/neon-vs-rds-storage" title="Storage" description="Why the RDS bill stays the same after you delete data" icon="data">Storage</a>
<a href="/guides/neon-vs-rds-compute" title="Compute" description="Size compute for a large database" icon="scale-up">Compute</a>
<a href="/guides/neon-vs-rds-branching" title="Staging and branching" description="What staging and preview environments cost" icon="split-branch">Staging and branching</a>
<a href="/guides/neon-vs-rds-pricing" title="Pricing" description="Compare the two bills line by line" icon="wallet">Pricing</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
