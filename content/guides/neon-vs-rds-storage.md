---
title: 'Neon vs Amazon RDS: Storage'
subtitle: Why the RDS bill stays the same after you delete data, how to shrink an RDS volume, and what lowers a storage bill on Neon.
breadcrumbTitle: Storage
parentGuide: neon-vs-rds
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- **Deleting data doesn't lower an RDS bill.** RDS charges for the volume you allocated, and Postgres usually keeps the space from deleted rows inside its own files.
- **An RDS volume can't shrink in place.** You need a blue/green deployment with a smaller volume, or a migration to a new instance. Either way, reclaim the space inside Postgres first.
- **On Neon, there's no volume.** You pay for the size of your data plus restore history. Dropping a table or partition lowers the billed size right away. A plain `DELETE` doesn't, until the table is rewritten.
- **RDS storage is cheaper per GB**, at $0.115 in a single zone against $0.35 on Neon. Free space, Multi-AZ, and full copies for staging and development can reverse that.

<Admonition type="note">
Features and prices in this guide were checked against the Neon and AWS documentation on January 1, 2027. RDS prices are for gp3 storage in US East (N. Virginia). Confirm the current rates on the [Neon pricing](/pricing) page and on the <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS for PostgreSQL pricing</a> page before you decide.
</Admonition>

## We archived half our Postgres data. Why didn't our RDS bill go down?

Say you move 500 GB of old events to S3, delete the rows, and wait for a smaller invoice. It doesn't come, for two separate reasons.

**Postgres kept the space.** A `DELETE` marks rows as dead. `VACUUM` then makes their space reusable for new rows in the same table, but <a href="https://www.postgresql.org/docs/current/routine-vacuuming.html" target="_blank" rel="nofollow noopener noreferrer">doesn't return it to the operating system</a>, except when pages at the very end of the table are empty. The table file stays about as large as it was. That leftover space is called bloat.

**RDS bills the volume.** Even if Postgres hands back every byte, AWS <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">charges for the storage you provision</a>. A 1,500 GB volume costs the same with 1,000 GB in it as with 500 GB.

Fix them in that order, because bloat counts as used space when you shrink the volume.

## How to find out what you're paying for and not using

Allocated storage is on the instance's page in the RDS console. Free space is the <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-metrics.html" target="_blank" rel="nofollow noopener noreferrer">`FreeStorageSpace`</a> metric in CloudWatch, in bytes. Allocated minus free is what's in use.

Then ask Postgres how much of that is your databases:

```sql
SELECT pg_size_pretty(sum(pg_database_size(datname))) AS database_size
FROM pg_database
WHERE datname <> 'rdsadmin'; -- internal to RDS
```

If the volume has much more in use than this query returns, check `TransactionLogsDiskUsage` in CloudWatch. A replication slot that nobody reads can hold back a lot of write-ahead log (WAL).

To see how much of a large table is empty, use `pgstattuple`:

```sql
CREATE EXTENSION IF NOT EXISTS pgstattuple;

SELECT pg_size_pretty(table_len) AS table_size,
       round(dead_tuple_percent::numeric, 1) AS dead_percent,
       round(approx_free_percent::numeric, 1) AS free_percent
FROM pgstattuple_approx('events');
```

Look at `free_percent` as well as dead rows. Once autovacuum has run, the dead rows are gone and their space shows up as free, still inside the file.

## How to reclaim space inside Postgres

These work on any Postgres, including RDS and Neon:

| Method                        | What it does                               | What to watch for                                                                                                                                                                                                                                                                                                               |
| :---------------------------- | :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Drop a partition or table** | Frees its space immediately                | <a href="https://www.postgresql.org/docs/current/ddl-partitioning.html" target="_blank" rel="nofollow noopener noreferrer">Much faster than a bulk `DELETE`</a>, with nothing to vacuum. The old data needs its own partition. Detaching a partition doesn't free space until you drop it                                       |
| **`VACUUM FULL`**             | Rewrites the table without the empty space | <a href="https://www.postgresql.org/docs/current/sql-vacuum.html" target="_blank" rel="nofollow noopener noreferrer">Blocks reads and writes</a> on the table until it finishes, and needs room for the new copy                                                                                                                |
| **`pg_repack`**               | Rewrites the table while it stays in use   | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Appendix.PostgreSQL.CommonDBATasks.pg_repack.html" target="_blank" rel="nofollow noopener noreferrer">Supported on RDS</a>. Needs a primary key or a not-null unique constraint, short exclusive locks, and more free space than the table's size without bloat |
| **`REPACK (CONCURRENTLY)`**   | The same idea, built into Postgres 19      | Available on Neon ([guide](/guides/postgres-19-repack-plan-advice)). RDS's newest version is <a href="https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-release-calendar.html" target="_blank" rel="nofollow noopener noreferrer">Postgres 18</a>                                                  |

If you delete old data on a schedule, partition the table by date. Each cleanup becomes a `DROP TABLE`, with no bloat to clean up.

After this step, `FreeStorageSpace` goes up on RDS, and the bill is still the same. The volume comes next.

## Can you shrink an RDS volume?

Not in place. AWS's documentation says you <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html" target="_blank" rel="nofollow noopener noreferrer">can't reduce storage after it's allocated</a>, and gives two ways around it: a blue/green deployment, or a new, smaller instance that you migrate the data to yourself.

With a blue/green deployment, RDS builds a second copy of your database (green) with the smaller volume, keeps it in sync with production (blue), and switches over when you're ready. The switchover downtime is <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html" target="_blank" rel="nofollow noopener noreferrer">usually under one minute</a>, and your endpoint stays the same. Plan for these limits:

- **There's a minimum size.** The new volume must be <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-creating.html" target="_blank" rel="nofollow noopener noreferrer">at least 1.2 times the storage in use</a>. With 500 GB in use, you can go down to 600 GB. AWS suggests going slightly above the minimum.
- **Production needs spare room during the change.** Replication <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-creating.html" target="_blank" rel="nofollow noopener noreferrer">pauses while RDS rewrites the storage</a>, so AWS tells you to monitor storage on the blue instance.
- **Logical replication gets in the way.** The blue instance <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-considerations.html" target="_blank" rel="nofollow noopener noreferrer">can't be a self-managed publisher or subscriber</a>, which affects you if you stream changes to another system.
- **Point-in-time recovery starts over.** The new instance can't restore to a time before the green environment was created. To keep that ability, AWS says to <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-considerations.html" target="_blank" rel="nofollow noopener noreferrer">keep the old instance</a> for the length of your recovery window, and you pay for its compute and storage until you delete it.
- **gp3 is slower under 400 GiB.** Baseline performance drops <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">from 12,000 IOPS to 3,000</a>, so check your workload before going below that size.

If you're going to migrate anyway, compare it with [moving to Neon](/docs/guides/logical-replication-rds-to-neon). Logical replication copies live rows, so the bloat stays behind, and there's no target volume to size.

## How much free space should you keep on RDS?

Keep at least 15% of the volume free, and enough to rewrite your largest table if you rely on `VACUUM FULL` or `pg_repack`. AWS recommends investigating when <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html" target="_blank" rel="nofollow noopener noreferrer">85% or more of the disk is consistently in use</a>.

Running out is worse than overpaying. An instance that fills its volume goes into the `storage-full` state and <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Troubleshooting.html" target="_blank" rel="nofollow noopener noreferrer">might no longer be available</a>. Three RDS behaviors then lead to oversized volumes:

- **Growth is limited.** You can change storage <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html" target="_blank" rel="nofollow noopener noreferrer">up to four times in 24 hours</a>, each after the previous change finishes optimizing. AWS warns that autoscaling can't fully prevent a full disk during a large data load.
- **Autoscaling only grows.** It adds space when free space falls to 10% for five minutes. After one large backfill, you pay for the bigger volume until you replace it, so set the maximum storage threshold with care.
- **Copies inherit the size.** An instance restored from a backup <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">can't have less storage</a> than the original. A small development instance still gets production's full volume.

## How does storage billing differ on Neon?

Neon bills the data you store, not a volume. On paid plans there's [no fixed storage limit](/docs/introduction/plans#unlimited-storage), nothing to allocate, and no free space to maintain. **Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres.**

[Three storage charges](/docs/introduction/plans#storage) matter here, all metered by actual use:

- **Your production branch:** its logical data size, at $0.35/GB-month. That's the same number `pg_database_size` returns, added up across databases.
- **Child branches,** such as staging: the changes made since the branch was created, or the branch's data size if that's smaller, at the same rate.
- **Restore history:** the changes kept for [instant restore](/docs/postgres/backup-restore/branch-restore), at $0.20/GB-month. You set [how long to keep them](/docs/postgres/backup-restore/history-window), up to 7 days on the Launch plan and 30 on the Scale plan.

### What lowers the bill on Neon, and what doesn't

Neon runs real Postgres, so bloat works the same way, and it counts toward your data size. If you run a `DELETE` and check the number, it won't have moved:

| Action                            | Billed data size                                    | Restore history          |
| :-------------------------------- | :-------------------------------------------------- | :----------------------- |
| `DROP TABLE`, or drop a partition | Goes down immediately                               | Adds very little         |
| `TRUNCATE`                        | Goes down immediately                               | Adds very little         |
| `DELETE`                          | No change                                           | Adds the deletes         |
| `VACUUM`, including autovacuum    | Usually no change. The space is reused for new rows | Adds a little            |
| `VACUUM FULL` or `pg_repack`      | Goes down by the empty space in the table           | Adds the rewritten table |

History is temporary. Changes [stop being billed](/docs/postgres/backup-restore/history-window) when they're older than your history window, so a large `DELETE` followed by `VACUUM FULL` raises the history charge for that long. Snapshots are [billed separately](/docs/introduction/plans#snapshots), and one taken before the cleanup still holds the old data until you delete it.

Once the space is reclaimed, there's no volume to shrink, so the bill follows. [Reduce your storage](/docs/introduction/reduce-storage) has the queries and steps.

## Is RDS storage cheaper than Neon?

Per GB, yes. gp3 costs $0.115/GB-month in a single zone and $0.23 in Multi-AZ, and Neon costs $0.35. What matters is what you pay per GB of data you have.

This example is the 1 TB app from the [main comparison](/guides/neon-vs-rds#cost-examples). Each RDS instance has a 1,500 GB volume. Neon keeps 150 GB of restore history, and its staging and development branches hold 70 GB of changes between them. Both figures stay the same after the cleanup. The last column is the same app after archiving 500 GB and reclaiming the space:

| Monthly storage cost                           | 1,000 GB of data       | After archiving 500 GB |
| :--------------------------------------------- | :--------------------- | :--------------------- |
| **RDS, production in a single zone**           | $172.50 ($0.17 per GB) | $172.50 ($0.35 per GB) |
| **RDS, production in Multi-AZ**                | $345 ($0.35 per GB)    | $345 ($0.69 per GB)    |
| **RDS, Multi-AZ production, staging, and dev** | $690 ($0.69 per GB)    | $690 ($1.38 per GB)    |
| **Neon, production with restore history**      | $380 ($0.38 per GB)    | $205 ($0.41 per GB)    |
| **Neon, production, staging, and dev**         | $404.50 ($0.40 per GB) | $229.50 ($0.46 per GB) |

If you then shrink all three RDS volumes to the 600 GB minimum, RDS storage costs $276 a month: $138 for production and $69 for each copy.

So RDS storage costs less for a single production database with a reasonably full volume. In a single zone, it still costs less in this example after half the data is gone ($172.50 against $205). RDS automated backups are also <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">free up to the size of your database storage</a>, while Neon charges for restore history. Before history, the price per used GB is equal when an RDS volume is about 33% full in a single zone, or 66% full in Multi-AZ.

Neon storage costs less once you count full copies for other environments, or when a Multi-AZ volume stays large after the data is gone.

## Should storage decide between Neon and RDS?

Storage should weigh heavily if:

- You archive or expire data regularly, and want the bill to follow.
- Your data grows in bursts, and you allocate for the peak.
- You keep several full-size copies of production.

It shouldn't decide on its own if one database fills its volume and grows predictably. In the example above, storage is $690 of a $3,879 RDS bill, about 18%. Compute is the larger part, so look at how your load changes during the day. If production traffic is very steady and your team is heavily invested in the AWS ecosystem, RDS can be the better fit.

To plan a production move, including what to archive before you copy, [tell us about your database](/migration-assistance).

## Frequently asked questions

<Faq>

<FaqItem question="Do you pay for RDS storage while the instance is stopped?">

Yes. AWS <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">charges for provisioned storage</a> while an instance is stopped, and starts it again after seven days. On Neon, a compute that scales to zero stops compute charges, and you keep paying for the data you store.

</FaqItem>

<FaqItem question="How soon does the Neon bill drop after I delete data?">

Storage is [metered hourly](/docs/introduction/plans#storage), so the charge falls within the same month once your data size goes down. Dropping or truncating a table does that immediately. After a `DELETE`, you also need `VACUUM FULL` or `pg_repack`. Restore history from the cleanup is billed until it's older than your history window.

</FaqItem>

<FaqItem question="Can a Neon database run out of disk space?">

Not on a paid plan, where storage has [no hard limit](/docs/introduction/plans#unlimited-storage) and grows with your data. On the Free plan, writes that need more space fail when a branch reaches 1 GB.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds" title="Neon vs Amazon RDS" description="The full comparison, with a worked cost example" icon="database">Neon vs Amazon RDS</a>
<a href="/guides/neon-vs-rds-backup-restore" title="Backup and restore" description="What happens when a database fails, and how long recovery takes" icon="invert">Backup and restore</a>
<a href="/guides/neon-vs-rds-compute" title="Compute" description="Size compute for a large database" icon="scale-up">Compute</a>
<a href="/guides/neon-vs-rds-branching" title="Staging and branching" description="What staging and preview environments cost" icon="split-branch">Staging and branching</a>
<a href="/guides/neon-vs-rds-pricing" title="Pricing" description="Compare the two bills line by line" icon="wallet">Pricing</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
