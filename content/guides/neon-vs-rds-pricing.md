---
title: 'Neon vs Amazon RDS: Pricing'
subtitle: A method for comparing the two bills, with worked examples at 1 TB and 3 TB, and a way to estimate your Neon bill from the RDS one you already have.
breadcrumbTitle: Pricing
parentGuide: neon-vs-rds
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- **1 TB app:** a production database with a daily peak, plus staging and development, costs about $3,879 a month on RDS and $1,150 on Neon.
- **3 TB app:** the same setup with more data and more load costs about $8,447 on RDS and $3,029 on Neon.
- **One steady database:** with flat load and no other environments, RDS costs less.
- **How to compare:** price a month of running the whole app. Size RDS for the peak and bill it for every hour, and bill Neon for the compute used. Count free disk space, staging, and development.

<Admonition type="note">
Prices were checked against the AWS and Neon price lists on January 1, 2027. RDS prices are on-demand rates for US East (N. Virginia), and Neon prices are for the Scale plan unless stated. Confirm current rates on the [Neon pricing](/pricing) and <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS for PostgreSQL pricing</a> pages before you decide.
</Admonition>

You have an RDS bill with a few years of decisions in it: an instance sized for your busiest hour, a volume with room to grow, and a staging copy that nobody wants to shrink. Neon's pricing page has a rate per CU-hour. This guide gets you from one to the other.

## Why the list prices mislead

Both price pages look simple: a rate for compute and a rate for storage. The rates measure different things. RDS charges for the capacity you reserve, whether or not you use it. Neon charges for the compute your database ran at and the data it stored.

If you line up an RDS instance with a Neon compute of the same size and run both for 730 hours, you assume flat load, a full disk, and no staging. Few production apps look like that. The comparison also leaves out the three things that separate the bills: hours below peak, free disk space, and environments that sit idle.

## RDS and Neon prices, line by line

| Part of the bill              | Amazon RDS for Postgres                                                                                                                                                                                                                  | Neon                                                                                                                                                        |
| :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Compute**                   | <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">Per instance-hour</a>. `db.m8g.4xlarge` (16 vCPU, 64 GB) is $1.344 in a single zone and $2.688 in Multi-AZ                   | [Per CU-hour](/docs/introduction/plans#compute): $0.106 on Launch, $0.222 on Scale. 1 CU has ≈4 GB RAM                                                      |
| **Storage**                   | <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">Allocated volume</a>: gp3 is $0.115/GB-month, or $0.23 in Multi-AZ                                                           | [Data stored](/docs/introduction/plans#storage): $0.35/GB-month                                                                                             |
| **Backups, restore history**  | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html" target="_blank" rel="nofollow noopener noreferrer">Free up to 100% of provisioned storage</a> in the region, then $0.095/GB-month | [Change history](/docs/introduction/plans#instant-restore) at $0.20/GB-month. Optional [snapshots](/docs/introduction/plans#snapshots) at $0.09/GB-month    |
| **Read replicas**             | <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html" target="_blank" rel="nofollow noopener noreferrer">Another instance</a> at the same rates, plus its volume                                           | [Compute only](/docs/introduction/read-replicas). Replicas read the same storage                                                                            |
| **Staging and development**   | An instance and a volume each                                                                                                                                                                                                            | [Branches](/docs/introduction/plans#branches): 25 per project on Scale, then $1.50/branch-month. You pay for compute while in use, and storage for changes  |
| **Connection pooling**        | <a href="https://aws.amazon.com/rds/proxy/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS Proxy</a>: $0.015 per vCPU-hour of the instance, or $175.20 a month for 16 vCPU                                               | [Included](/docs/connect/connection-pooling), up to 10,000 pooled connections                                                                               |
| **Data transfer to your app** | <a href="https://aws.amazon.com/ec2/pricing/on-demand/" target="_blank" rel="nofollow noopener noreferrer">Free in the same zone</a>, $0.01/GB in each direction across zones                                                            | [500 GB per project included](/docs/introduction/plans#public-network-transfer), then $0.09/GB. Private Networking is $0.01/GB in both directions, on Scale |
| **Data transfer to internet** | <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">100 GB a month free</a> across your AWS account, then $0.09/GB for the first 10 TB                                           | The same allowance and rate as above                                                                                                                        |

RDS has the lower storage price per GB, and Neon charges for restore history that RDS usually includes. What decides the total is how much of each you pay for.

## How to compare RDS and Neon pricing

Compare what each one charges to run the same app for a month:

1. **Write down the load.** List how many hours a day the database needs each amount of compute. An average alone isn't enough, because RDS is priced on the peak and Neon on the sum.
2. **Size RDS for the peak.** Take the 99.5th percentile of load, add 20% headroom (<a href="https://docs.aws.amazon.com/compute-optimizer/latest/ug/rightsizing-preferences.html" target="_blank" rel="nofollow noopener noreferrer">AWS's default rightsizing settings</a>), and round up to an instance class you can buy. Multiply by 730 hours.
3. **Add up CU-hours for Neon.** Multiply each compute size by the hours spent at it. Keep the [autoscaling](/docs/introduction/autoscaling) range within 8 CU, and the maximum at 16 CU or less.
4. **Price the disk and the data.** On RDS, use the allocated volume, including free space. On Neon, use the data stored, plus restore history.
5. **Add every environment.** On RDS, staging and development are instances with their own volumes, and one restored from production <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html" target="_blank" rel="nofollow noopener noreferrer">can't have less storage</a>. On Neon, they're branches that [scale to zero](/docs/introduction/scale-to-zero).
6. **Apply discounts and state your assumptions.** Show the single-zone and reserved totals too, so a reader can find the one that matches their setup.

Step 2 has the largest effect. Neon's [autoscaling report](/autoscaling-report) applied that rule to production databases on Neon, and the average one would need 2.4x the compute on a provisioned service.

## How much does RDS cost for a 1 TB or 3 TB database? (#worked-examples)

Here is the method applied to two apps with a daily peak. Both keep a staging environment sized like production on RDS, and a smaller one for development:

| Assumption                              | 1 TB app                                                     | 3 TB app                                                      |
| :-------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------------------ |
| **Load per day**                        | 2 CU for 9 hours, 4 CU for 11, 8 CU for 3, 10 CU for 1       | 8 CU for 9 hours, 10 CU for 9, 12 CU for 4, 15 CU for 2       |
| **Average, and CU-hours a month**       | 4 CU, 2,920                                                  | 10 CU, 7,300                                                  |
| **Peak plus 20%**                       | 12 vCPU, 48 GB                                               | 18 vCPU, 72 GB                                                |
| **RDS production**                      | `db.m8g.4xlarge`, Multi-AZ                                   | `db.m8g.8xlarge` (32 vCPU, 128 GB), Multi-AZ                  |
| **RDS staging and development**         | `db.m8g.4xlarge` and `db.m8g.xlarge`, single zone, 730 hours | `db.m8g.8xlarge` and `db.m8g.2xlarge`, single zone, 730 hours |
| **RDS volume, per environment**         | 1,500 GB of gp3                                              | 4,500 GB of gp3                                               |
| **Neon data and restore history**       | 1,000 GB and 150 GB                                          | 3,000 GB and 450 GB                                           |
| **Neon staging, 176 hours a month**     | 2 CU, 50 GB changed                                          | 4 CU, 150 GB changed                                          |
| **Neon development, 176 hours a month** | 0.5 CU, 20 GB changed                                        | 1 CU, 60 GB changed                                           |

The 176 hours are 8 hours a day on 22 workdays. Sizing counts 1 CU as ≈1 vCPU and ≈4 GB RAM, the same as the [autoscaling report](/autoscaling-report). RDS backups stay within the free allowance, and data transfer and support plans aren't included.

### 1 TB app: $3,879 on RDS, $1,150 on Neon

| Monthly cost             | RDS           | Neon          |
| :----------------------- | :------------ | :------------ |
| Production compute       | $1,962.24     | $648.24       |
| Production storage       | $345.00       | $350.00       |
| Backups, restore history | Included      | $30.00        |
| Staging                  | $1,153.62     | $95.64        |
| Development              | $417.78       | $26.54        |
| **Total**                | **$3,878.64** | **$1,150.42** |

Production storage costs about the same on both sides. The lower rate on RDS is spent on the free space and the second zone. The gap comes from compute and from the two extra environments. The [main guide](/guides/neon-vs-rds#cost-examples) shows the arithmetic for each line.

### 3 TB app: $8,447 on RDS, $3,029 on Neon

| Monthly cost             | RDS           | Neon          |
| :----------------------- | :------------ | :------------ |
| Production compute       | $3,924.48     | $1,620.60     |
| Production storage       | $1,035.00     | $1,050.00     |
| Backups, restore history | Included      | $90.00        |
| Staging                  | $2,479.74     | $208.79       |
| Development              | $1,008.06     | $60.07        |
| **Total**                | **$8,447.28** | **$3,029.46** |

The peak needs 18 vCPU, and the next `db.m8g` size above 16 vCPU has 32, so RDS bills for 32 all month. Neon runs between 8 and 16 CU and bills for an average of 10. The development environment costs more than $1,000 on RDS because more than half of it is a 4.5 TB volume that development barely uses. **Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres**, and the cost of each extra environment follows the same pattern.

### One steady database: RDS costs less

Take a 500 GB database that needs 3 CU at all hours, on a 600 GB volume, with no staging. A `db.m8g.xlarge` covers it:

| Setup            | Monthly cost |
| :--------------- | :----------- |
| RDS, single zone | $314         |
| Neon Launch plan | $417         |
| RDS, Multi-AZ    | $629         |
| Neon Scale plan  | $671         |

With no quiet hours, little free space, and one environment, there's nothing for usage-based billing to remove. If this is your production database, and your team is heavily invested in the AWS ecosystem, RDS fits better.

## Is Neon cheaper than RDS with reserved instances or a single zone?

For the two multi-environment apps, yes, under each of these changes:

| If you change                                   | RDS, 1 TB | Neon, 1 TB | RDS, 3 TB | Neon, 3 TB |
| :---------------------------------------------- | :-------- | :--------- | :-------- | :--------- |
| Nothing                                         | $3,879    | $1,150     | $8,447    | $3,029     |
| RDS production in a single zone                 | $2,725    | $1,150     | $5,968    | $3,029     |
| One-year reserved instances, no upfront payment | $2,826    | $1,150     | $6,343    | $3,029     |
| Single zone and reserved                        | $1,996    | $1,150     | $4,510    | $3,029     |
| RDS staging and development stopped after hours | $2,948    | $1,150     | $6,586    | $3,029     |
| Neon Launch plan                                | $3,879    | $761       | $8,447    | $2,081     |

Production on its own is closer. A single-zone, reserved instance with its volume costs $830 for the 1 TB app, against $1,028 on Neon, and $1,832 for the 3 TB app, against $2,761. For the 3 TB app, a single zone costs less even on demand, at $2,480. A single zone also gives you less: Neon replicates storage [across Availability Zones](/docs/introduction/high-availability) on every plan.

The Launch plan has the lower compute rate. It doesn't include the uptime SLA, Private Networking, or a history window longer than 7 days ([plans](/docs/introduction/plans)), so price production on Scale if you need them.

### The break-even point for compute

To check your own database quickly, divide its average load by the vCPUs you provision. Neon compute costs less when the result is below these values:

| RDS `db.m8g` pricing           | Cost per vCPU-hour | Break-even on Scale | Break-even on Launch |
| :----------------------------- | :----------------- | :------------------ | :------------------- |
| Multi-AZ, on demand            | $0.168             | 76%                 | At any load          |
| Multi-AZ, one-year reserved    | $0.113             | 51%                 | At any load          |
| Single zone, on demand         | $0.084             | 38%                 | 79%                  |
| Single zone, one-year reserved | $0.056             | 25%                 | 53%                  |

The 1 TB app averages 25% of its instance, the 3 TB app 31%, and the steady database 75%. This covers compute only, so storage and environments still need their own lines.

## How to estimate your Neon bill from your RDS bill

Start with the inventory. In AWS Cost Explorer, filter to RDS and group by <a href="https://docs.aws.amazon.com/cost-management/latest/userguide/ce-filtering.html" target="_blank" rel="nofollow noopener noreferrer">usage type</a> to list every instance and volume, including the ones people forgot. Then collect a typical month of <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-metrics.html" target="_blank" rel="nofollow noopener noreferrer">CloudWatch metrics</a> for each and convert them:

| Neon line           | What to read on RDS                        | How to convert it                                                                                                    |
| :------------------ | :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **Compute**         | `CPUUtilization`, hour by hour             | CPU % × vCPUs ÷ 0.9 is the CU for that hour. Raise it to your memory floor if it's lower, add up the hours, × $0.222 |
| **Storage**         | `pg_database_size`, not the volume size    | GB × $0.35                                                                                                           |
| **Restore history** | `TransactionLogsGeneration`, in bytes/s    | Average × 86,400 × days in your history window ÷ 10⁹ is the GB kept, × $0.20                                         |
| **Environments**    | Hours each one is in use, and data changed | Size in CU × hours × $0.222, plus GB changed × $0.35                                                                 |
| **Data transfer**   | `NetworkTransmitThroughput`                | GB a month above 500, × $0.09. The metric includes replication and monitoring traffic, so treat it as an upper limit |

The conversions follow how [autoscaling works](/docs/guides/autoscaling-algorithm). It keeps CPU load at or below 90%, so an instance at 30% of 16 vCPU needs about 5.3 CU. It also tries to fit your frequently used data in a cache of up to 75% of RAM, which sets the memory floor: 24 GB of hot data needs 8 CU, even when the CPU is idle. Use whichever number is higher.

To get the storage figure, run this on each RDS instance:

```sql
SELECT pg_size_pretty(sum(pg_database_size(datname)))
FROM pg_database;
```

As an example for history, a database that writes 250 KB of transaction logs a second keeps about 151 GB over 7 days, or $30 a month.

This gives you an estimate. To measure it, [replicate your RDS database](/docs/guides/logical-replication-rds-to-neon) into a Neon project, run your workload on a branch, and read the CU-hours and [working set size](/docs/introduction/monitoring-page#working-set-size) in the Console. If you're planning a production migration, the Neon team can [work through the sizing with you](/migration-assistance).

## Costs people miss

On RDS:

- **Old Postgres versions.** After standard support ends, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/extended-support-charges.html" target="_blank" rel="nofollow noopener noreferrer">Extended Support</a> is billed per vCPU, on the standby too. Postgres 13 costs $0.10 per vCPU-hour, which is $2,336 a month for a Multi-AZ `db.m8g.4xlarge`. Postgres 14 <a href="https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-release-calendar.html" target="_blank" rel="nofollow noopener noreferrer">follows on March 1, 2027</a>.
- **Read replicas.** One `db.m8g.4xlarge` replica of the 1 TB app adds $1,153.62 a month in a single zone. On Neon, a replica adds only its CU-hours.
- **Stopped instances.** You still pay for storage, and RDS <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">starts them again after seven days</a>.
- **Extra IOPS.** A gp3 volume of 400 GiB or more <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_Storage.html" target="_blank" rel="nofollow noopener noreferrer">includes 12,000 IOPS</a>. Above that, each one costs $0.02 a month, or $0.04 in Multi-AZ.

On Neon:

- **Query results sent to your app.** They count as [network transfer](/docs/introduction/network-transfer), even when the app runs on AWS. An app that reads 1,500 GB a month pays $90. Over Private Networking it's about $15, plus what AWS charges for the <a href="https://aws.amazon.com/privatelink/pricing/" target="_blank" rel="nofollow noopener noreferrer">VPC endpoint</a>.
- **A long history window on a write-heavy database.** At 30 days, you keep a month of changes. Set the [window](/docs/postgres/backup-restore/history-window) to what you'd use.
- **Connections that keep a branch awake.** A monitoring agent or a cron job can stop staging from scaling to zero. At 2 CU for all 730 hours, staging compute costs $324 instead of $78.
- **Branches nobody deletes.** Each one is billed for its changes, up to the full data size. Set an [expiration](/docs/guides/branch-expiration) on temporary ones.

## Frequently asked questions

<Faq>

<FaqItem question="How much does RDS for Postgres cost per month for a 1 TB database?">

About $1,154 in a single zone or $2,307 in Multi-AZ, for a `db.m8g.4xlarge` with a 1.5 TB gp3 volume at on-demand rates in US East (N. Virginia). Add a staging copy and a smaller development instance, and the total is about $3,879. A smaller or larger instance changes the figure more than the storage does.

</FaqItem>

<FaqItem question="How much does a multi-TB Postgres database cost on Neon?">

A 3 TB production database that averages 10 CU costs about $2,761 a month on the Scale plan: $1,621 of compute, $1,050 of storage, and $90 of restore history. Staging and development branches add about $269. At other sizes, storage is $350 per TB, and compute depends on your load.

</FaqItem>

<FaqItem question="Can I lower my RDS bill by stopping staging at night?">

Yes. Running staging and development only during working hours takes the 1 TB example from $3,879 to $2,948. You need a schedule to stop and start them, and you keep paying for their volumes. A Neon branch does this without a schedule, because its compute [scales to zero](/docs/introduction/scale-to-zero) when nobody is using it.

</FaqItem>

<FaqItem question="How many CUs do I need to replace a db.m8g.4xlarge?">

Size for your load, not for the instance. A `db.m8g.4xlarge` has 16 vCPU and 64 GB of RAM, the same RAM as 16 CU, but its average load is usually well below that. In the 1 TB example, the database averages 4 CU and peaks at 10. Set the autoscaling minimum to fit your frequently used data in memory, and the maximum to cover the peak.

</FaqItem>

<FaqItem question="Does Neon charge for I/O or IOPS?">

No. There's no I/O line on a Neon invoice ([invoice metrics](/docs/introduction/plans#invoice-metrics)). You pay for compute, storage, restore history, and network transfer above the allowance, so a read-heavy month changes the bill only through compute and transfer.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds" title="Neon vs Amazon RDS" description="The full comparison, with a worked cost example" icon="database">Neon vs Amazon RDS</a>
<a href="/guides/neon-vs-rds-backup-restore" title="Backup and restore" description="What happens when a database fails, and how long recovery takes" icon="invert">Backup and restore</a>
<a href="/guides/neon-vs-rds-storage" title="Storage" description="Why the RDS bill stays the same after you delete data" icon="data">Storage</a>
<a href="/guides/neon-vs-rds-compute" title="Compute" description="Size compute for a large database" icon="scale-up">Compute</a>
<a href="/guides/neon-vs-rds-branching" title="Staging and branching" description="What staging and preview environments cost" icon="split-branch">Staging and branching</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
