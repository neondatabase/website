---
title: 'Neon vs Amazon RDS for Postgres: In-Depth Comparison (2027)'
subtitle: Compare Lakebase Postgres on Neon with Amazon RDS for production databases, including multi-TB ones. Covers compute, storage, recovery, staging, high availability, and a worked cost example.
breadcrumbTitle: Neon vs Amazon RDS
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- Pick **Neon** if your production database has traffic that changes during the day, holds enough data that copies and restores are slow, or needs staging and development environments. Compute follows the load, and a branch or a restore takes seconds at any size. On RDS, a restore takes longer as the database grows.
- Pick **Amazon RDS** if you run a single production database with very steady traffic, especially if your team is already heavily invested in the AWS ecosystem.
- For a 1 TB production app with a staging and a development environment, Neon costs [about $1,150 a month and RDS about $3,879](#cost-examples).
- You can move a production database from RDS with logical replication. RDS keeps serving traffic during the copy, and the downtime is a reboot to turn on replication, if needed, and the cutover.

<Admonition type="note">
Features and prices in this guide were checked against the Neon and AWS documentation and price lists on January 1, 2027. RDS prices are on-demand rates for US East (N. Virginia). Confirm the current rates on the [Neon pricing](/pricing) page and on the <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS for PostgreSQL pricing</a> page before you decide.
</Admonition>

Amazon RDS and Neon both run managed Postgres on AWS. Your SQL, drivers, and ORM work on either one. They differ in what happens as the database grows.

On RDS, a database is an instance with a storage volume attached. You choose the size of both, and every copy of the database is another instance with another volume. That's easy to manage at 20 GB. At 1 TB, resizing, restoring, and setting up staging all become projects to plan.

Neon runs [Lakebase Postgres](/docs/introduction/architecture-overview), which separates compute from storage. **Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres.** You can branch the database for a pull request, restore it to a minute ago, or add a read replica, and none of those operations copies the data.

## How is Neon different?

### 1. Compute follows your load

A Neon compute [autoscales](/docs/introduction/autoscaling) between a minimum and a maximum size that you set, with no restarts, and you pay for the size it ran at. The range can span up to 8 CU and reach 16 CU (≈64 GB RAM). The Scale plan also has fixed sizes up to 56 CU (≈224 GB RAM) ([plans](/docs/introduction/plans)).

An RDS instance stays the size you chose, so teams choose one that covers the busiest hour plus headroom and pay for it all day. Moving to another instance class <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ModifyInstance.Settings.html" target="_blank" rel="nofollow noopener noreferrer">causes downtime</a>, so resizing for a daily peak isn't practical.

To choose a minimum and a maximum for your database, see [Neon vs Amazon RDS: compute](/guides/neon-vs-rds-compute).

### 2. Storage grows and shrinks with your data

On Neon, there is no volume to provision. You pay for the data you store, so when you drop old tables or partitions, the bill goes down too.

On RDS, you allocate a volume and pay for all of it, including the free space. Storage autoscaling can grow the volume for you, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html" target="_blank" rel="nofollow noopener noreferrer">up to four times in 24 hours</a>, but a volume can't shrink in place. To get a smaller one, you create a <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html" target="_blank" rel="nofollow noopener noreferrer">blue/green deployment</a> or migrate to a new instance.

If you've already archived data and your RDS bill didn't move, see [Neon vs Amazon RDS: storage](/guides/neon-vs-rds-storage).

### 3. Recovery doesn't depend on database size

A hosted database can fail in three ways, and each one needs a different kind of protection:

| What fails                                                 | On Neon                                                                                                                                                                    | On Amazon RDS                                                                                                                                                                                                                                                                                 |
| :--------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A region** (rare)                                        | Data is replicated [across zones](/docs/introduction/high-availability). You can [replicate to a project in another region](/docs/guides/logical-replication-neon-to-neon) | You can set up <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReplicateBackups.html" target="_blank" rel="nofollow noopener noreferrer">backup copies</a> or a replica in another region                                                                                |
| **The server**: Postgres crashes, or a machine dies        | Compute is replaced automatically. Nothing to restore                                                                                                                      | A standby takes over if you pay for Multi-AZ. Otherwise RDS tries to recover the instance, and if it can't, you <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.DBInstance.Status.html" target="_blank" rel="nofollow noopener noreferrer">restore from a backup</a> |
| **The data**: a dropped table, a bad migration, corruption | [Instant restore](/docs/postgres/backup-restore/branch-restore) to an earlier moment, in seconds at any size                                                               | Restore a backup to a new instance. Takes longer as the database grows                                                                                                                                                                                                                        |

**Server failures are routine on Neon.** Compute runs Postgres, but the durable copy of your data lives in separate storage. Computes start, stop, and resize as part of normal operation, so replacing a failed one is the same operation, on the same connection string. On RDS, the data is attached to the server, so you protect it with a second server or with a backup.

**When the data is wrong, a standby doesn't help.** It has the same dropped table or the same bad values. AWS states that Multi-AZ deployments <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">don't fail over</a> in response to "database corruption errors." The only fix is to go back to an earlier state, and this is where the two services differ most.

On RDS, going back is a traditional backup and restore, and it takes longer the more data you have and the more you write:

1. **Create a new instance.** RDS <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">never restores in place</a>.
2. **Load the snapshot** from Amazon S3 onto the new volume.
3. **Replay the changes** made since that snapshot. RDS takes <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">one full snapshot a day</a>.
4. **Wait for the data to finish loading.** The instance is marked "available" before this is done, and the volume reaches <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">full performance only when loading completes</a>. AWS loads up to 4 TiB an hour on gp3 and io2 Block Express volumes, so a 16 TiB volume takes four hours at best.
5. **Repoint your application** at the new instance, or copy the lost rows back.

On Neon, there's nothing to rebuild. Lakebase Postgres doesn't overwrite old versions of your data, so the earlier state is already in storage. A restore creates a [branch](/docs/introduction/branching) at that moment, which is a metadata operation. No data is copied, so [restoring 100 TB takes as long as restoring 10 GB](/blog/inside-branch-based-restores-in-lakebase-postgres). You can [query the past state](/docs/postgres/backup-restore/time-travel-assist) before you commit to it, and your connection string stays the same.

Instant restore reaches back up to 7 days on the Launch plan and 30 on the Scale plan, and [snapshots](/docs/guides/backup-restore) cover longer periods. RDS keeps automated backups for <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html" target="_blank" rel="nofollow noopener noreferrer">up to 35 days</a>. [Neon vs Amazon RDS: backup and restore](/guides/neon-vs-rds-backup-restore) walks through each kind of failure, including how to recover one table without losing newer writes.

### 4. Staging is a branch of production

A Neon [branch](/docs/introduction/branching) is a copy-on-write copy of the database. It has the same data as production, it's usually ready in about a second, and it stores only what you change. Its compute has its own size and scales to zero when nobody is using it. That makes it practical to give each pull request, migration rehearsal, or coding agent its own copy of a 1 TB database.

On RDS, staging is a second instance with its own volume. A new instance <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.PostgreSQL.html" target="_blank" rel="nofollow noopener noreferrer">can take up to 20 minutes</a> to become available, and one restored from production <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">can't have less storage</a> than production. If you stop it to save money, RDS <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">starts it again after seven days</a>, and you pay for its storage in the meantime.

[Neon vs Amazon RDS: staging and branching](/guides/neon-vs-rds-branching) covers what environments cost and how to set them up.

### 5. Read replicas share storage

A [read replica](/docs/introduction/read-replicas) on Neon is another compute reading the same storage. It takes a few seconds to create, adds no storage cost, and can autoscale and scale to zero.

An RDS read replica is a separate instance with its own copy of the data, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html" target="_blank" rel="nofollow noopener noreferrer">billed at the same rates as any other instance</a>.

## Feature-by-feature comparison

### Compute and connections

| Feature                     | Neon                                                                                         | Amazon RDS for Postgres                                                                                                                                                                                                                                                                              |
| :-------------------------- | :------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sizing**                  | Autoscales in a range of up to 8 CU, to a maximum of 16 CU. Fixed sizes up to 56 CU on Scale | An instance class you choose                                                                                                                                                                                                                                                                         |
| **Changing size**           | Automatic within the range, with no restart                                                  | Manual, with <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ModifyInstance.Settings.html" target="_blank" rel="nofollow noopener noreferrer">downtime</a>                                                                                                                      |
| **Idle databases**          | Compute can [scale to zero](/docs/introduction/scale-to-zero), and storage is still billed   | Billed every hour. A stopped instance <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">restarts after seven days</a>                                                                                       |
| **Connection pooling**      | [Built in](/docs/connect/connection-pooling), up to 10,000 connections                       | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html" target="_blank" rel="nofollow noopener noreferrer">RDS Proxy</a>, a separate service <a href="https://aws.amazon.com/rds/proxy/pricing/" target="_blank" rel="nofollow noopener noreferrer">priced per vCPU-hour</a> |
| **Newest Postgres version** | [Postgres 19](/docs/reference/compatibility)                                                 | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-release-calendar.html" target="_blank" rel="nofollow noopener noreferrer">Postgres 18</a>                                                                                                                    |

### Storage and recovery

| Feature                   | Neon                                                                                                                         | Amazon RDS for Postgres                                                                                                                                                                                                    |
| :------------------------ | :--------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What you pay for**      | Data stored, at $0.35/GB-month                                                                                               | Volume allocated, at $0.115/GB-month on gp3, or $0.23 in Multi-AZ                                                                                                                                                          |
| **Growing**               | Automatic                                                                                                                    | Manual, or storage autoscaling, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html" target="_blank" rel="nofollow noopener noreferrer">up to four changes in 24 hours</a>         |
| **Shrinking**             | Automatic when you drop tables or partitions. After a `DELETE`, [reclaim the space](/docs/introduction/reduce-storage) first | Not in place. Requires a <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html" target="_blank" rel="nofollow noopener noreferrer">blue/green deployment</a> or a migration |
| **Point-in-time restore** | In seconds, on the same branch and connection string                                                                         | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">To a new instance</a>, which reaches full performance after its data loads from S3       |
| **Restore window**        | Up to 7 days on Launch, 30 on Scale                                                                                          | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html" target="_blank" rel="nofollow noopener noreferrer">Up to 35 days</a>                                |
| **Cost of restore data**  | $0.20/GB-month of change history                                                                                             | Automated backups are free up to the size of your database storage                                                                                                                                                         |

### Environments

| Feature                  | Neon                                                                        | Amazon RDS for Postgres                          |
| :----------------------- | :-------------------------------------------------------------------------- | :----------------------------------------------- |
| **Copy of production**   | A branch, in about a second at any size                                     | A new instance restored from a backup            |
| **Storage for the copy** | Only the data you change                                                    | A full volume, at least as large as the original |
| **Compute for the copy** | Any size, and can scale to zero                                             | An instance billed while it runs                 |
| **Included**             | 10 branches per project on Launch, 25 on Scale, then $1.50 per branch-month | None. Each environment is billed as an instance  |

### Availability and security

| Feature                          | Neon                                                                                                                                              | Amazon RDS for Postgres                                                                                                                                                                                                       |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data durability**              | Changes are replicated [across Availability Zones](/docs/introduction/high-availability) on every plan, and stored in object storage              | Across Availability Zones <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html" target="_blank" rel="nofollow noopener noreferrer">with Multi-AZ</a>, at about twice the price  |
| **If the database server fails** | Compute is replaced automatically, typically in [seconds to a few minutes](/docs/introduction/high-availability), with the same connection string | With Multi-AZ, fails over to a standby, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html" target="_blank" rel="nofollow noopener noreferrer">typically in 60 to 120 seconds</a> |
| **Private access**               | Connects to your VPC through AWS PrivateLink with [Private Networking](/docs/guides/neon-private-networking), on Scale                            | Runs in your VPC                                                                                                                                                                                                              |
| **Compliance**                   | SOC 2, ISO 27001, GDPR, and [HIPAA](/docs/security/hipaa) on Scale                                                                                | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/RDS-compliance.html" target="_blank" rel="nofollow noopener noreferrer">AWS compliance programs</a>, including SOC, PCI, FedRAMP, and HIPAA                   |
| **Regions**                      | [8 AWS regions](/docs/introduction/regions)                                                                                                       | Most AWS regions                                                                                                                                                                                                              |

The two approaches to availability are different. RDS Multi-AZ pays for a second instance that waits for a failure and <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html" target="_blank" rel="nofollow noopener noreferrer">can't serve reads</a>. On Neon, storage is replicated across zones on every plan and computes hold no durable data, so a failed compute is replaced without a standby to pay for. [High availability](/docs/introduction/high-availability) covers each type of failure.

## How much does Neon cost compared to RDS? (#cost-examples)

For a production app with 1 TB of data, a daily traffic peak, and staging and development environments, Neon costs about 70% less than RDS:

| Platform   | Setup                                     | Monthly total    |
| :--------- | :---------------------------------------- | :--------------- |
| Neon       | Scale plan, one project with two branches | **About $1,150** |
| Amazon RDS | Three instances, production in Multi-AZ   | **About $3,879** |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** production runs at 2 CU for 9 hours a day, 4 CU for 11 hours, 8 CU for 3 hours, and 10 CU (≈40 GB RAM) for 1 hour, which averages 4 CU, or 2,920 CU-hours over 730 hours. Staging and development are used 8 hours a day on 22 workdays (176 hours).
- **Neon:** production uses 2,920 CU-hours × $0.222 = $648.24, plus 1,000 GB × $0.35 = $350 of storage and 150 GB × $0.20 = $30 of restore history. The staging branch uses 176 hours × 2 CU × $0.222 = $78.14, plus 50 GB of changes × $0.35 = $17.50. The development branch uses 176 hours × 0.5 CU × $0.222 = $19.54, plus 20 GB × $0.35 = $7. Both fit inside the 25 branches included per project.
- **RDS:** the 10 CU peak plus 20% headroom is 12 vCPU and 48 GB, so production needs a `db.m8g.4xlarge` (16 vCPU, 64 GB): $2.688 × 730 hours = $1,962.24 in Multi-AZ, plus 1,500 GB × $0.23 = $345 of gp3 storage. Staging is the same instance in a single zone: $1.344 × 730 = $981.12, plus 1,500 GB × $0.115 = $172.50. Development is a `db.m8g.xlarge`: $0.336 × 730 = $245.28, plus $172.50 of storage. Automated backups are free up to the size of your database storage.
- **Not included:** data transfer and support plans.

</details>

| If you change                                                    | RDS    | Neon   |
| :--------------------------------------------------------------- | :----- | :----- |
| Nothing                                                          | $3,879 | $1,150 |
| RDS production in a single zone                                  | $2,725 | $1,150 |
| One-year reserved instances, no upfront payment                  | $2,826 | $1,150 |
| RDS production in a single zone, and one-year reserved instances | $1,996 | $1,150 |
| RDS staging and development stopped outside working hours        | $2,948 | $1,150 |
| Neon Launch plan                                                 | $3,879 | $761   |

### How to compare the cost of Neon and RDS

Compare what each service charges to run the same app for a month. Pricing one RDS instance against one Neon compute, both running 24/7, leaves out the three things that make the bills different: load that changes during the day, free space on the volume, and environments other than production.

| Part of the bill        | On RDS                                                                | On Neon                                                      |
| :---------------------- | :-------------------------------------------------------------------- | :----------------------------------------------------------- |
| Production compute      | An instance sized for peak load plus headroom, charged for every hour | CU-hours used, at the size autoscaling chose                 |
| Storage                 | The volume you allocate, including free space                         | The data you store, plus restore history                     |
| Staging and development | An instance and a volume each, charged all month                      | Branches: compute while in use, and storage for changed data |

To size the RDS instance, take the 99.5th percentile of load, add 20% (<a href="https://docs.aws.amazon.com/compute-optimizer/latest/ug/rightsizing-preferences.html" target="_blank" rel="nofollow noopener noreferrer">AWS's default rightsizing settings</a>), and round up to the next instance class. Neon's [autoscaling report](/autoscaling-report) applied that rule to every production database on Neon and found that the average one would need 2.4x the compute on a provisioned service.

RDS storage costs less per GB ($0.115 in a single zone, against $0.35 on Neon). RDS can be the cheaper choice for a single database with flat load, a nearly full volume, and no other environments.

For more scenarios and a line-by-line price table, see [Neon vs Amazon RDS: pricing](/guides/neon-vs-rds-pricing).

## Customers who moved from RDS

traconiq stores several terabytes of vehicle telemetry and ran four RDS instances across regions and environments:

> "Our workload ingests hundreds of data points per second and our RDS costs were increasing, especially since we had multiple regions and environments. With Neon, we found a way to scale our setup more efficiently, using branching instead of duplicating instances and autoscaling to match our actual load."
>
> Thorsten Rieß, Software Architect at traconiq ([case study](/blog/why-traconiq-migrated-from-aws-rds-to-neon))

SMASHSEND moved from RDS in a few hours:

> "We moved from AWS RDS to Neon in literally hours, and the benefits have already been massive. Built-in pooling fixed our background job failures, branching lets us test safely, and we cut our database bill from $1,500 to $70 a month"
>
> Jorge Ferreiro, Founder of SMASHSEND ([case study](/blog/smashsend-from-rds-to-neon))

## When to choose Neon vs RDS

Choose **Neon** if:

- Your load changes during the day or the week, and you're paying for peak capacity around the clock.
- Your database is hundreds of gigabytes or several terabytes, and restores, copies, or storage changes take planning.
- You want staging, previews, and migration rehearsals to run on production data.
- You drop or archive old data and want the storage bill to go down with it.
- Your team, or its coding agents, should be able to create a database environment without a ticket.

Choose **Amazon RDS** if:

- Your production traffic is very steady, so an instance you size once stays well used, and you can commit to reserved instances.
- Your team is heavily invested in the AWS ecosystem, and manages its databases with the same AWS tools, permissions, and contracts as everything else.
- You require a dedicated standby instance, or automated backups that go back more than 30 days.

## How to migrate from RDS to Neon

For a production database, use logical replication. RDS keeps serving traffic while Neon copies the data and streams changes, and you switch over when the two match:

1. Turn on `rds.logical_replication` in the RDS parameter group and reboot the instance. Plan this step ahead, since it's a restart of production.
2. Create a Neon project in the region closest to your application, and load the schema.
3. Create a publication on RDS and a subscription on Neon. Neon copies the existing rows, then applies changes as they happen.
4. Use a branch of the new database to test your application and queries against the full dataset.
5. Stop writes on RDS, wait for replication to catch up, reset the sequences, and change the connection string.

[Replicate data from Amazon RDS](/docs/guides/logical-replication-rds-to-neon) has the commands for each step, and [How do I migrate a multi-terabyte Postgres database to Neon?](/faqs/migrate-multi-terabyte-postgres-to-neon-minimal-downtime) covers larger databases. To plan a production migration with the Neon team, [tell us about your database](/migration-assistance).

## Frequently asked questions

<Faq>

<FaqItem question="Can Neon replace RDS for a production database?">

Yes. Neon runs production Postgres databases of several terabytes, including [traconiq's](/blog/why-traconiq-migrated-from-aws-rds-to-neon), which moved from RDS. For production, use the [Scale plan](/docs/introduction/plans), which includes an uptime SLA, Private Networking, IP Allow, and HIPAA support.

</FaqItem>

<FaqItem question="Is Neon cheaper than RDS?">

Often, for an app with variable load and more than one environment. In the [cost example](#cost-examples), a 1 TB app with staging and development costs about $1,150 a month on Neon and $3,879 on RDS. RDS can cost less for a single database with flat load, especially in one Availability Zone with a reserved instance, and its storage is cheaper per GB. To compare the two for your app, price a month of real load and include every environment, not one instance against one compute running 24/7.

</FaqItem>

<FaqItem question="Does Neon work for databases over 1 TB?">

Yes. Paid plans have no fixed storage limit ([plans](/docs/introduction/plans)). Branches, restores, and read replicas don't copy data, so they take about as long at 5 TB as at 5 GB. See [Postgres for large databases](/use-cases/large-databases).

</FaqItem>

<FaqItem question="Can I shrink RDS storage?">

Not in place. An RDS volume can grow but not shrink, so you need a <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html" target="_blank" rel="nofollow noopener noreferrer">blue/green deployment</a> with a smaller volume, which must be at least 1.2 times the storage in use, or a migration to a new instance. On Neon, storage is billed on the data you keep, so dropping old tables or partitions lowers the bill without a migration.

</FaqItem>

<FaqItem question="Can I connect to Neon privately from my VPC?">

Yes, on the Scale plan. [Private Networking](/docs/guides/neon-private-networking) connects your VPC to Neon through AWS PrivateLink, so traffic doesn't cross the public internet. The database itself runs in Neon's infrastructure, not in your AWS account.

</FaqItem>

<FaqItem question="How much downtime does a migration from RDS need?">

With [logical replication](/docs/guides/logical-replication-rds-to-neon), two short interruptions: a reboot of the RDS instance to turn on logical replication, if it isn't on already, and the cutover. The initial copy takes longer for a larger database, but RDS serves traffic the whole time.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds-backup-restore" title="Backup and restore" description="What happens when a database fails, and how long recovery takes" icon="invert">Backup and restore</a>
<a href="/guides/neon-vs-rds-storage" title="Storage" description="Why the RDS bill stays the same after you delete data" icon="data">Storage</a>
<a href="/guides/neon-vs-rds-compute" title="Compute" description="Size compute for a large database" icon="scale-up">Compute</a>
<a href="/guides/neon-vs-rds-branching" title="Staging and branching" description="What staging and preview environments cost" icon="split-branch">Staging and branching</a>
<a href="/guides/neon-vs-rds-pricing" title="Pricing" description="Compare the two bills line by line" icon="wallet">Pricing</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
