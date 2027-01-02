---
title: 'Neon vs Amazon RDS: Compute for large Postgres databases'
subtitle: How to choose compute for a multi-TB Postgres database, map an RDS instance class to Neon CUs, and stop paying for peak capacity around the clock.
breadcrumbTitle: Compute
parentGuide: neon-vs-rds
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- **Size compute for the working set and the load, not for the database.** A multi-TB database that reads a few gigabytes of hot data can run on modest compute.
- **On RDS, you pay for the peak all the time.** You pick an instance class that covers the busiest period plus headroom, and changing it causes downtime.
- **On Neon, you pay for the size in use.** Compute autoscales without restarts, up to 16 CU, and fixed sizes go up to 56 CU.
- **To convert, count 1 CU as about 1 vCPU and 4 GB of RAM.** A `db.m8g.4xlarge` is about 16 CU. That includes your RDS headroom, so size from your metrics.
- **A two-hour weekly import adds about $3.55 a week on Neon and $112.90 on single-zone RDS** in [the example below](#import-example).

<Admonition type="note">
Features and prices were checked against the Neon and AWS documentation and price lists on January 1, 2027. RDS prices are for US East (N. Virginia). Confirm current rates on the [Neon pricing](/pricing) and <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS for PostgreSQL pricing</a> pages.
</Admonition>

Your database has grown to a few terabytes, and the instance grew with it. Most of the day it's barely busy. Then an import runs, or the morning traffic arrives, and you remember why you can't pick a smaller one.

## How much compute does a multi-TB Postgres database need?

Enough to hold the working set in memory and to run the queries at your busiest time. The total size of the database matters much less.

The working set is the data and indexes your queries use often. In an app with years of orders or events, that can be the last few weeks of rows and a handful of indexes, while the rest sits in storage. A 5 TB database with an 18 GB working set needs memory for 18 GB, not for 5 TB.

AWS gives the same advice for RDS: allocate enough RAM for the <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html" target="_blank" rel="nofollow noopener noreferrer">working set to reside almost completely in memory</a>. RDS and Neon differ in what happens when the load changes.

## How do you size an RDS instance?

You size it for the peak. AWS Compute Optimizer's <a href="https://docs.aws.amazon.com/compute-optimizer/latest/ug/rightsizing-preferences.html" target="_blank" rel="nofollow noopener noreferrer">default settings</a> take the 99.5th percentile of CPU use and add 20% headroom. Then you round up to an instance class that exists, and pay for it every hour.

Rounding up adds cost too: a load that needs 12 vCPUs runs on 16.

### Does resizing RDS cause downtime?

Yes. Changing the DB instance class <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ModifyInstance.Settings.html" target="_blank" rel="nofollow noopener noreferrer">causes downtime</a>, whether you apply it immediately or in the maintenance window. How long depends on the setup:

- **Single zone:** the database is unavailable while the class changes, which AWS says <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">typically lasts a few minutes</a>.
- **Multi-AZ:** RDS resizes the standby first, then fails over to it, so the interruption is <a href="https://aws.amazon.com/rds/faqs/" target="_blank" rel="nofollow noopener noreferrer">limited to the failover</a>. You pay for two instances to get this.
- **Blue/green deployment:** you build a second environment with the new class and switch over. The downtime is <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html" target="_blank" rel="nofollow noopener noreferrer">usually under one minute</a>.

These work for an occasional resize, but not twice a day, so the instance stays at its peak size.

## How does compute sizing work on Neon?

You set a minimum and a maximum, and the compute [autoscales](/docs/introduction/autoscaling) between them with no restarts or dropped connections. You pay for the size it runs at. Neon runs [Lakebase Postgres](/docs/introduction/architecture-overview), which keeps data in a separate storage layer, so a resize never moves the database.

A Compute Unit (CU) is about 4 GB of RAM with matching CPU and local disk. Autoscaling covers [0.25 to 16 CU](/docs/manage/computes#compute-size-and-autoscaling-configuration) (≈64 GB RAM), with up to 8 CU between the minimum and the maximum. The Scale plan also has fixed sizes up to 56 CU (≈224 GB RAM).

### What the autoscaler measures

[The autoscaling algorithm](/docs/guides/autoscaling-algorithm) works out the size that each of three metrics needs, and uses the largest:

- **CPU:** keeps the one-minute load average at or below 90% of CPU capacity.
- **Memory:** keeps usage at or below 75% of RAM.
- **Working set:** keeps frequently read data inside the compute cache.

It checks CPU and memory every 5 seconds, and the working set every 20.

### Why the minimum matters most

The compute cache holds recently used data close to Postgres, in up to [75% of the compute's RAM](/docs/manage/computes#how-to-size-your-compute). Reads that miss it go to storage and take longer.

The cache grows and shrinks with the compute. If the minimum is too small, a quiet night can [evict data that the morning traffic needs](/docs/get-started/production-checklist#enable-autoscaling-and-set-appropriate-limits). Set the minimum so the working set fits, and let autoscaling handle the CPU peaks above it.

### Databases that sit idle

Staging, development, and preview databases can [scale to zero](/docs/introduction/scale-to-zero) after 5 minutes without activity, and resume within a few hundred milliseconds. Meanwhile you pay for their storage, but not for compute. For production, you can turn scale to zero off.

## What RDS instance size maps to how many Neon CUs?

Divide the instance's RAM by 4 GB. For the general-purpose `m` classes, that's also the number of vCPUs. Memory-optimized `r` classes have twice the RAM per vCPU, so they map by memory:

| RDS instance class | vCPU | RAM    | Neon equivalent |
| :----------------- | :--- | :----- | :-------------- |
| `db.m8g.xlarge`    | 4    | 16 GB  | 4 CU            |
| `db.m8g.2xlarge`   | 8    | 32 GB  | 8 CU            |
| `db.m8g.4xlarge`   | 16   | 64 GB  | 16 CU           |
| `db.r8g.2xlarge`   | 8    | 64 GB  | 16 CU           |
| `db.m8g.8xlarge`   | 32   | 128 GB | 32 CU           |
| `db.r8g.4xlarge`   | 16   | 128 GB | 32 CU           |
| `db.m8g.12xlarge`  | 48   | 192 GB | 48 CU           |

Instance specifications are from <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.DBInstanceClass.Summary.html" target="_blank" rel="nofollow noopener noreferrer">AWS's hardware table</a>. Treat the equivalent as a ceiling. It includes the headroom and rounding you bought on RDS, so the size you need is often smaller. An instance that maps to 32 CU may still fit within autoscaling if its real peak is under 16.

### How to choose a minimum and a maximum

Look at the last two weeks or more in Amazon CloudWatch, so that weekly jobs are included. You need two <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-metrics.html" target="_blank" rel="nofollow noopener noreferrer">RDS metrics</a>: `CPUUtilization` and `ReadIOPS`.

1. **Set the maximum from peak CPU.** Multiply peak `CPUUtilization` by the instance's vCPUs, then divide by 0.9, the autoscaler's CPU target. A 16 vCPU instance that peaks at 60% uses 9.6 vCPUs, and 9.6 ÷ 0.9 = 10.7, so start with 11 CU.
2. **Check whether the working set fits today.** If `ReadIOPS` is <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html" target="_blank" rel="nofollow noopener noreferrer">small and stable under load</a>, it fits in your current RAM, and you may need less. If it's high, it may not fit, so plan for more memory than you have now.
3. **Measure the working set on Neon.** Copy the data, run representative queries on a [branch](/docs/introduction/branching), and check the [Working set size](/docs/introduction/monitoring-page#working-set-size) graph. CloudWatch doesn't report this number.
4. **Set the minimum from the working set.** Divide it by 3, because each CU provides about 3 GB of cache. An 18 GB working set needs 6 CU.
5. **Check the range.** From 6 to 11 CU is 5 CU, within the limit of 8. If yours is wider, raise the minimum.

Processors differ, so treat the result as a starting point and test it with your own queries. Then set the range before you switch traffic over, because [editing the limits restarts the compute](/docs/manage/computes#what-happens-to-the-compute-when-making-changes):

```bash
neon postgres computes update ep-cool-king-123456 --cu 6-11
```

The maximum also sets the local disk for temporary files, at [15 GiB per CU](/docs/manage/computes#no-space-left-on-device). Leave room if you build large indexes or run big sorts.

If you'd like a second opinion on sizing for a production move, [tell us about your database](/migration-assistance).

### What to watch after the move

- **Cache hit rate:** aim for 99% or higher on the [Compute cache hit rate](/docs/introduction/monitoring-page#compute-cache-hit-rate) graph. If it's lower, raise the minimum.
- **Working set size:** the one-hour line should stay below the cache size.
- **CPU and RAM:** if use regularly reaches the maximum, raise it. A higher maximum costs nothing until the load needs it.

## How much does compute cost when load is bursty?

Take the 1 TB production app from the [main comparison](/guides/neon-vs-rds#cost-examples). Each day it runs at 2 CU for 9 hours, 4 CU for 11, 8 CU for 3, and 10 CU for 1. That adds up to 18 + 44 + 24 + 10 = 96 CU-hours.

On RDS, the 10 CU peak plus 20% is 12 vCPUs, which rounds up to a `db.m8g.4xlarge`. It provides 16 × 24 = 384 CU-hours a day, four times what the app uses.

| Production compute, 730 hours a month       | Calculation             | Monthly cost |
| :------------------------------------------ | :---------------------- | :----------- |
| **Neon, Scale plan**                        | 2,920 CU-hours × $0.222 | **$648.24**  |
| RDS Multi-AZ, on-demand                     | 730 hours × $2.688      | $1,962.24    |
| RDS Multi-AZ, one-year reserved instance    | 730 hours × $1.801      | $1,314.73    |
| RDS single zone, on-demand                  | 730 hours × $1.344      | $981.12      |
| RDS single zone, one-year reserved instance | 730 hours × $0.90       | $657.00      |

Reserved prices are with no upfront payment. Storage and other environments change the total, and the [pricing guide](/guides/neon-vs-rds-pricing) covers them.

### We pay for peak CPU all week for a two-hour import (#import-example)

Say the app runs at 4 CU all week, and an import needs 12 CU for two hours.

On RDS, you can't size around it. Two hours is 1.2% of a week, more than the 0.5% that the sizing rule ignores, so the import sets the instance size:

| Cost per week    | Without the import                                      | With the import                                           | The import adds |
| :--------------- | :------------------------------------------------------ | :-------------------------------------------------------- | :-------------- |
| RDS, single zone | 4 + 20% = 4.8 vCPUs, so a `db.m8g.2xlarge`: **$112.90** | 12 + 20% = 14.4 vCPUs, so a `db.m8g.4xlarge`: **$225.79** | **$112.90**     |
| Neon, Scale plan | 168 hours × 4 CU = 672 CU-hours: **$149.18**            | 672 + (2 hours × 8 extra CU) = 688 CU-hours: **$152.74**  | **$3.55**       |

If the import runs every day, it adds 7 × 16 = 112 CU-hours, or $24.86 a week, on Neon. Multi-AZ doubles the RDS figures. The example assumes the compute returns to 4 CU when the import ends, and amounts are rounded to the cent.

### How typical is this?

Neon's [autoscaling report](/autoscaling-report) applied the same sizing rule to every production database on Neon, using December 2025 data. For each one, it ignored the busiest 0.5% of the month, took the highest size left, and added 20%. The average production database would need 2.4x the compute on a provisioned platform. The report counts databases that average at least 1 CU, and leaves out the Free plan.

## Do you need more compute for more connections?

Usually not. Every Neon compute includes [connection pooling](/docs/connect/connection-pooling) with up to 10,000 client connections. Add `-pooler` to the hostname to use it. Direct connections, for work such as migrations and `pg_dump`, depend on compute size.

On RDS, pooling is a separate service, <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html" target="_blank" rel="nofollow noopener noreferrer">RDS Proxy</a>, <a href="https://aws.amazon.com/rds/proxy/pricing/" target="_blank" rel="nofollow noopener noreferrer">priced by the vCPUs of the instance behind it</a>.

## What about large, steady workloads?

If your database needs more than 16 CU at its peak, or its working set is larger than about 48 GB, the Scale plan has fixed sizes up to 56 CU (≈224 GB RAM). Computes above 16 CU don't autoscale or scale to zero. From 18 CU up, the whole cache is [held in memory as shared buffers](/docs/manage/computes#how-to-size-your-compute). You can also move reads to [read replicas](/docs/introduction/read-replicas), which use the same storage and autoscale on their own.

**Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres.** Branches and restores take seconds at that size too.

On compute price alone, an RDS reserved instance fits better when load is flat and you can commit to a year, especially if your team is already heavily invested in the AWS ecosystem. To see where you stand, look at your average CU. Against a `db.m8g.4xlarge` with a one-year reservation, Neon compute on the Scale plan costs less if you average below about 8 CU (Multi-AZ, $1.801 ÷ $0.222) or 4 CU (single zone, $0.90 ÷ $0.222).

## Frequently asked questions

<Faq>

<FaqItem question="Does Neon autoscaling drop connections?">

No. When a compute scales within its range, it doesn't restart and connections stay open. Changing the minimum, the maximum, or a fixed size does [restart the compute](/docs/manage/computes#what-happens-to-the-compute-when-making-changes) and briefly disconnects clients, so make sure your application reconnects automatically.

</FaqItem>

<FaqItem question="Can Neon autoscale above 16 CU?">

No. Autoscaling goes up to 16 CU (≈64 GB RAM). Above that, the Scale plan has fixed sizes up to 56 CU (≈224 GB RAM). Check your real peak before choosing a fixed size: an RDS instance with 32 vCPUs that peaks at 40% uses about 13, which fits within autoscaling.

</FaqItem>

<FaqItem question="How should I size Postgres for a nightly batch job?">

On Neon, set the minimum for normal traffic and the maximum for the job, up to 8 CU apart. You pay for the larger size while the job needs it. On RDS, a job that runs for more than about 7 minutes a day (0.5% of the time) sets the instance size for the whole day.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds" title="Neon vs Amazon RDS" description="The full comparison, with a worked cost example" icon="database">Neon vs Amazon RDS</a>
<a href="/guides/neon-vs-rds-backup-restore" title="Backup and restore" description="What happens when a database fails, and how long recovery takes" icon="invert">Backup and restore</a>
<a href="/guides/neon-vs-rds-storage" title="Storage" description="Why the RDS bill stays the same after you delete data" icon="data">Storage</a>
<a href="/guides/neon-vs-rds-branching" title="Staging and branching" description="What staging and preview environments cost" icon="split-branch">Staging and branching</a>
<a href="/guides/neon-vs-rds-pricing" title="Pricing" description="Compare the two bills line by line" icon="wallet">Pricing</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
