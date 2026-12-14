---
title: 'A Usage-Based Backend for Bursty Workloads'
subtitle: Traffic moves constantly, and your backend should too. On Neon, the database and functions scale with load and down to zero when idle, and every service bills only for what you use.
summary: >-
  How Neon handles bursty and spiky workloads: why sizing a provisioned
  instance for peak traffic wastes compute and still fails during spikes, how
  Lakebase Postgres autoscales CPU and memory in seconds and scales to zero
  when idle, what the autoscaling report found across every production database
  on Neon, how scale to zero keeps non-production branches nearly free, and how
  Functions, Object Storage, Managed Better Auth, and the AI Gateway bill by
  usage too. Includes customer results from SMASHSEND, Invenco, Vapi, 222, and
  traconiq, plan limits, and an FAQ.
enableTableOfContents: true
seo:
  title: 'Autoscaling Postgres for Bursty, Spiky Workloads | Neon'
  description: >-
    Stop sizing Postgres for peak traffic. Neon resizes compute in seconds,
    scales to zero when idle, and bills by usage. 2.4x less compute on average.
updatedOn: '2026-12-14T16:16:52.000Z'
image: '/images/social-previews/use-cases/bursty-workloads.jpg'
---

![Neon autoscaling allocating compute above a spiky database load curve, with a panel reporting that resources were adjusted by four compute units](/use-cases/bursty-workloads/autoscaling-hero.svg 'priority')

Most apps don't have steady traffic. A launch, a marketing email, an agent that fans out hundreds of queries, or a nightly batch job can multiply load in minutes, and then it drops back to almost nothing. On a provisioned database you pick one instance size, so you either pay for the peak around the clock or run out of headroom when the spike arrives. On Neon, compute is purely usage-based: [Lakebase Postgres](/lakebase) [autoscales](/docs/introduction/autoscaling) CPU and memory in seconds while queries keep running, [scales to zero](/docs/introduction/scale-to-zero) when nobody is using it, and bills for the compute you actually used.

The rest of the backend works the same way. Neon is a complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/platforms), from [Databricks](/blog/neon-and-databricks), and [Functions](/functions), [Object Storage](/object-storage), [Managed Better Auth](/auth), and the [AI Gateway](/ai-gateway) all bill by usage too. This page covers why provisioning for peak fails, how autoscaling works, what it saves across every production database on Neon, and the results customers have seen. The numbers come from the [compute autoscaling report](/autoscaling-report).

| Customer                                                                       | Result                                                                                                                                   |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [SMASHSEND](/blog/smashsend-from-rds-to-neon)                                  | Cut its database bill by 95%, from $1,500 to $70 a month, after moving a bursty workload off RDS, where it paid in full even when idle   |
| [Invenco](/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon)        | Pays about 1/6 of its Aurora Serverless v2 bill, and handles hundreds of Lambdas without connection issues                               |
| [Vapi](/blog/vapi-voice-agents-neon)                                           | Absorbs spikes of thousands of concurrent voice agent calls; moved from Supabase for real-time autoscaling                               |
| [222](/blog/how-222-uses-neon-to-handle-their-frequent-spikes-in-demand)       | Handles night and weekend peaks from thousands of members, and charted on the App Store at its iOS launch without database work          |
| [traconiq](/blog/why-traconiq-migrated-from-aws-rds-to-neon)                   | Ingests hundreds of records per second from thousands of vehicles into several TB of Postgres, after leaving RDS over rising costs       |
| [Retool on Databricks](https://www.databricks.com/customers/retool/lakebase)   | Runs more than 1 million Lakebase databases with 80% lower annual operating costs, driven by scale to zero and API-driven provisioning   |
| [Ibotta on Databricks](https://www.databricks.com/customers/ibotta/lakebase)   | Replaced always-on serving compute that sat idle overnight; serving compute costs fell 90%, latency 3 to 10x, and outages to zero        |
| [Procore on Databricks](https://www.databricks.com/customers/procore/lakebase) | Sustained about 8,000 queries per second at 32 concurrent clients with no errors in load testing, with 3 to 4 ms lookups at 100M records |

More teams building this way are in [case studies](/case-studies). Lakebase Postgres runs on both Neon and Databricks. Rows marked "on Databricks" come from [enterprise case studies](https://www.databricks.com/customers?platform=2863) on databricks.com.

<QuoteBlock quote="Neon’s serverless model is a perfect fit for us. Some of our AI voice agents handle thousands of calls in an instant, and then traffic drops off just as fast. With Neon, we don’t have to think about scaling—it just happens" author="tejas-siripurapu" role="Founding Engineer at Vapi.ai" link="/blog/vapi-voice-agents-neon" />

## Buying for peak means paying for peak

Database load is never flat. A typical production database peaks mid-day, drops overnight and on weekends, and spikes whenever a migration, bulk export, or index build runs.

A provisioned database can't follow any of that. You pick a CPU and memory configuration when you create the instance, and that allocation stays until someone changes it. So sizing comes down to guessing the largest load you'll see and paying for it 24 hours a day.

AWS at least gives you a formula. Its [RDS rightsizing tool](https://aws.amazon.com/blogs/aws-cloud-financial-management/new-rightsizing-recommendations-for-amazon-rds-mysql-and-rds-postgresql-in-aws-compute-optimizer/) takes the P99.5 of CPU and memory utilization over a lookback window and adds 20%. Follow it and most of what you bought sits idle most of the time.

![One week of a production workload where autoscaling tracks the load curve while the provisioned allocation stays flat above it, with spikes that still exceed the provisioned ceiling](/use-cases/bursty-workloads/autoscaling-vs-provisioned.svg)

The orange area is compute that was paid for and delivered nothing. The red spikes are worse: they're the moments the workload needed more than the instance had, even at the size AWS recommends. Provisioning at P99.5 + 20% means provisioning below the top 0.5% of your load, and spikes are often larger than a 20% buffer.

<QuoteBlock quote="We had to overprovision Aurora to handle our spiky traffic, and even then, the writer database would get overwhelmed. We provision 10x more than we need on average to keep things running smoothly" author="jonathan-reyes" role="Principal Engineer at Dispatch" link="/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora" />

There's a second problem: you can't buy exactly what you need. If your workload calls for 4.8 CPUs and 19 GB of RAM, no such instance exists, so you round up to the next one and pay for the gap.

## Resizing by hand doesn't fit how software runs now

The provisioned model assumes someone is watching. Traffic grows, an alert fires, an engineer sizes up the instance, and the workload takes a maintenance window or a failover to get there. Traffic falls back and, in practice, nobody sizes it down again.

That loop was always slow. It's harder to justify now that one agent-driven feature can multiply query volume overnight, a product can go from hundreds of requests to hundreds of thousands in an afternoon after a post goes viral, and most teams don't have anyone whose job is to watch database metrics. What you need is narrower than a sizing strategy: queries stay fast when load arrives, and you stop paying when it leaves.

<QuoteBlock quote="Our database traffic peaks at nights and on weekends when thousands of our members are attending experiences. Building on a database that preemptively autoscales allows us to regularly handle these traffic spikes." author={{ name: 'Lex Nasser', company: 'Founding Engineer at 222' }} link="/blog/how-222-uses-neon-to-handle-their-frequent-spikes-in-demand" />

## How autoscaling works on Lakebase Postgres

In a conventional Postgres setup, the process and its disk live on the same machine. Changing CPU or memory means moving to a different machine, which is why resizing is disruptive and rare.

Lakebase Postgres is built on the [lakebase architecture](/docs/introduction/architecture-overview), which splits the two. Compute is a stateless Postgres process. Storage is a separate distributed engine on object storage that holds your data independently of any compute. Because the compute doesn't own the data, it can be resized without moving anything.

Neon's [autoscaling algorithm](/docs/guides/autoscaling-algorithm) watches CPU, memory, and cache pressure and adjusts the compute size within the range you set, in both directions, while connections stay open:

![A day of database compute usage with the autoscaling allocation tracking each spike in demand closely](/use-cases/bursty-workloads/autoscaling-matches-workload.svg)

The green is the compute Neon allocated. The blue is what the workload used. Allocation follows the shape of the load instead of drawing a flat line above it, which removes both the waste and the ceiling.

You control the range. Set a minimum and maximum in [compute units](/docs/introduction/autoscaling) (1 CU is about 4 GB of RAM): up to 2 CU on Free and up to 16 CU on Launch and Scale, with a spread of up to 8 CU between minimum and maximum. The maximum is also your cost ceiling, since compute never scales past it.

When load goes away completely, compute can [scale to zero](/docs/introduction/scale-to-zero). It suspends after a period with no active connections and reactivates within a few hundred milliseconds on the next query, so an idle database costs nothing for compute. Storage still bills while compute is suspended.

Spikes often bring a burst of connections too. The built-in [connection pooler](/docs/connect/connection-pooling) accepts up to 10,000 client connections per compute, so serverless functions and agents that open many short-lived connections don't hit Postgres connection limits. For read-heavy bursts, [read replicas](/docs/introduction/read-replicas) add compute against the same storage, and each one autoscales and scales to zero on its own.

## What it adds up to

Neon ran the AWS rightsizing algorithm against the autoscaling history of every production database on the platform to work out what the same workloads would have cost on a provisioned instance. The average production database adjusts its compute size about once every 81 seconds, and used 2.4x less compute than its provisioned equivalent.

<AutoscalingViz />

Factoring in each plan's price against a conservative estimate for provisioned databases, that works out to about 50% lower compute cost. The gap widens at the extremes:

- **55 degradations a month avoided**: the number of times the average production database scaled above what a P99.5 + 20% instance would have had. On a provisioned platform, each one is a slow query, a timeout, or a page
- **4x less compute on read replicas**: Neon read replicas autoscale independently against the same storage, and cost 78% less than a provisioned replica
- **7.5x cheaper for idle databases**: small workloads that scale to zero would use 13.7x more compute if they ran around the clock

One real customer workload makes it concrete. A production database costing $217.16 a month on Neon needed a `db.m8g.2xlarge` to cover its peaks on RDS, at $504 a month, and would still have hit about 73 performance degradations a month at the AWS-recommended size. The [full autoscaling report](/autoscaling-report) covers the methodology, the per-workload examples, and the conservative assumptions behind these numbers.

<QuoteBlock quote="Our workload ingests hundreds of data points per second and our RDS costs were increasing. With Neon, we found a way to scale our setup more efficiently" author="thorsten-riess" role="Software Architect at traconiq" link="/blog/why-traconiq-migrated-from-aws-rds-to-neon" />

## Where autoscaling helps most

Every workload benefits, but the savings grow with how uneven the load is. The teams that see the biggest difference tend to have one of these patterns:

- **Agent and LLM traffic**: usage arrives in bursts that follow user sessions rather than a daily curve, and volume can change by an order of magnitude from one week to the next
- **Consumer apps with sharp peaks**: evenings, weekends, launches, and campaigns put most of the week's traffic into a few hours
- **Scheduled and batch work**: nightly ETL, exports, index builds, and migrations need far more compute than the steady state, for a short time
- **Serverless and edge backends**: many short-lived functions open connections at once, which the pooler absorbs
- **Analytics and ad hoc queries**: run them on a read replica that scales up for the query and back down after, without touching primary performance

<QuoteBlock quote="Neon worked out of the box, handling hundreds of Lambdas without any of the connection issues we saw in Aurora Serverless v2. On top of that, Neon costs us 1/6 of what we were paying with AWS" author="cody-jenkins" role="Head of Engineering at Invenco" link="/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon" />

## Scale to zero for everything that isn't production

The burstiest workloads are often the ones nobody thinks of as workloads: development databases used during work hours, staging that wakes up for a release, [preview branches](/use-cases/branching-workflows) that get a few minutes of traffic per review, and CI runs that last a few minutes. On a provisioned platform, each of these is an instance billing around the clock. On Neon, each is a branch whose compute suspends when idle, so it costs close to nothing between uses.

Scale to zero is configurable by plan. Free and Launch suspend compute after 5 minutes of inactivity, and Launch lets you turn it off. Scale lets you set anything from 1 minute to 1 week, or keep compute always on. A common setup is to keep production always on with a minimum size that covers baseline traffic, and let every other branch scale to zero. See [the difference between pausing and scale to zero](/faqs/difference-between-pausing-and-scale-to-zero).

## The rest of the backend is usage-based too

Database compute is where fixed allocation wastes the most, but the parts of your app around the database don't reintroduce the problem:

- **[Functions](/docs/compute/functions/overview)** bill only while a request is being processed, at a lower rate while your code waits on I/O, plus a per-invocation charge. [Function Triggers](/docs/compute/functions/triggers/overview) run cron jobs even while the database is scaled to zero
- **[Object Storage](/docs/storage/overview)** bills for the gigabytes you store, at [$0.023 per GB-month](/docs/introduction/plans#object-storage), with no bucket to size in advance
- **[Managed Better Auth](/docs/auth/overview)** is included up to 60,000 monthly active users per project on Free and 1 million on paid plans
- **[AI Gateway](/docs/ai-gateway/overview)** passes through each model provider's per-token rate with zero markup
- **Postgres storage** grows and shrinks with your data, with no volume to provision

You describe what your application needs, and Neon decides how much of it to run at any given moment.

<QuoteBlock quote="Moving from legacy infrastructure to a fully serverless stack has been a huge upgrade. We wanted our backend to be as hands-off as possible. Now we get all the power of Postgres, without having to think about it" author="james-ross" role="Co-founder and CTO at Nodecraft" link="/blog/nodecraft-cloudflare-neon" />

## Bursty workloads on Neon at a glance

|                               |                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **What is Neon?**             | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks              |
| **How compute is billed**     | By the [CU-hour](/docs/introduction/plans#compute) actually used: $0.106 on Launch and $0.222 on Scale. Free includes 100 CU-hours per project         |
| **Autoscaling range**         | Up to 2 CU on Free and 16 CU on Launch and Scale, with up to 8 CU between minimum and maximum. Scale also offers fixed sizes up to 56 CU               |
| **How often compute resizes** | About once every 81 seconds for the average production database                                                                                        |
| **Scale to zero**             | After 5 minutes on Free and Launch (Launch can turn it off); 1 minute to 1 week, or always on, on Scale. Reactivates within a few hundred milliseconds |
| **Compute savings**           | On average, [2.4x less compute](/autoscaling-report) and about 50% lower compute cost than provisioned                                                 |
| **Connection spikes**         | Up to 10,000 pooled client connections per compute                                                                                                     |
| **Read replicas**             | Autoscale and scale to zero independently, with no extra storage                                                                                       |
| **Rest of the backend**       | Functions bill per request and runtime, Object Storage per GB stored, AI Gateway at provider rates                                                     |

## Frequently asked questions

<Faq>

<FaqItem question="What is a bursty workload?">
A bursty workload is one whose load changes sharply and unpredictably: launches, campaigns, agent sessions, batch jobs, or weekend peaks that need many times the usual compute for a short time, followed by long quiet stretches. A fixed instance size fits it badly, because it's either too big most of the time or too small during the spike.
</FaqItem>

<FaqItem question="What's the best Postgres for spiky traffic?">
A Postgres that resizes compute automatically and bills by usage, so you don't size for the peak. On Neon, Lakebase Postgres [autoscales](/docs/introduction/autoscaling) in seconds while queries keep running, scales to zero when idle, and pools up to 10,000 connections per compute. See [Databases that scale automatically in serverless environments](/faqs/databases-automatically-scale-serverless-environments).
</FaqItem>

<FaqItem question="How does Neon autoscaling work?">
Compute and storage are separate, so Neon can resize the Postgres compute without moving data. The [autoscaling algorithm](/docs/guides/autoscaling-algorithm) watches CPU, memory, and cache pressure and adjusts the compute size within the minimum and maximum you set, in both directions, without dropping connections.
</FaqItem>

<FaqItem question="How fast does Neon scale up?">
Resizing takes seconds, and the average production database on Neon adjusts its size about once every 81 seconds. A compute that has scaled to zero reactivates within a few hundred milliseconds on the next query.
</FaqItem>

<FaqItem question="Do connections drop when compute resizes?">
No. Autoscaling changes CPU and memory while connections stay open and queries keep running. Only scale to zero suspends the compute, and that happens after a period with no active connections.
</FaqItem>

<FaqItem question="How much can autoscaling save compared to a provisioned instance?">
Across every production database on Neon, the average used 2.4x less compute than an instance sized with the AWS rightsizing formula, for about 50% lower compute cost. Idle databases that scale to zero are about 7.5x cheaper. See the [compute autoscaling report](/autoscaling-report).
</FaqItem>

<FaqItem question="How do I cap what autoscaling can cost?">
Set the maximum of the autoscaling range. Compute never scales past it, so the maximum CU size times the hours it runs is your ceiling. Paid plans also have spending notifications. See [Cap monthly spend with autoscaling](/faqs/postgres-services-capping-monthly-spend-autoscaling).
</FaqItem>

<FaqItem question="What does scale to zero mean?">
When a database has no active connections for a set time, Neon suspends its compute, and compute isn't billed while it's suspended; storage still bills. The next query wakes it within a few hundred milliseconds. See [the difference between pausing and scale to zero](/faqs/difference-between-pausing-and-scale-to-zero).
</FaqItem>

<FaqItem question="Should I use scale to zero in production?">
It depends on your traffic. For production apps that need the fastest possible first query, keep compute always on (on Scale, or by turning off scale to zero on Launch) and set a minimum size that covers baseline traffic, then let autoscaling handle the spikes. For development, staging, preview, and CI branches, scale to zero keeps them nearly free.
</FaqItem>

<FaqItem question="How do I handle connection spikes from serverless functions?">
Use the pooled connection string. Neon's built-in [connection pooler](/docs/connect/connection-pooling) accepts up to 10,000 client connections per compute and reuses a small set of Postgres connections, so many short-lived functions can connect at once. See [Avoid connection limits in serverless applications](/faqs/databases-avoid-connection-limits-serverless-applications).
</FaqItem>

<FaqItem question="Can read replicas autoscale?">
Yes. [Read replicas](/docs/introduction/read-replicas) are separate computes that read the same storage as the primary, with no data copied. Each one autoscales and scales to zero on its own, so you can run analytics or read-heavy bursts without affecting the primary.
</FaqItem>

<FaqItem question="How does Neon compare to Aurora Serverless v2 for bursty traffic?">
Both resize compute automatically. On Neon, compute bills by the CU-hour you use, the built-in pooler accepts up to 10,000 connections per compute, and the rest of the backend (files, auth, functions) branches with the database. Invenco moved from Aurora Serverless v2 to Neon, handles hundreds of Lambdas without connection issues, and pays about 1/6 of its previous bill. See [Why Invenco migrated from Aurora Serverless v2 to Neon](/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon).
</FaqItem>

<FaqItem question="How does Neon compare to a provisioned RDS instance?">
On RDS you choose an instance size and pay for it around the clock. On Neon, compute follows the load and bills by usage. In one workload from the autoscaling report, a database costing $217.16 a month on Neon needed a $504-a-month RDS instance to cover its peaks, and still would have hit about 73 slowdowns a month. SMASHSEND cut its database bill from $1,500 to $70 a month after [moving off RDS](/blog/smashsend-from-rds-to-neon).
</FaqItem>

<FaqItem question="Are the other Neon backend services usage-based too?">
Yes. [Functions](/docs/compute/functions/overview) bill only while a request runs, plus per invocation. [Object Storage](/docs/storage/overview) bills per GB stored. [Managed Better Auth](/docs/auth/overview) is included up to 60,000 monthly active users on Free and 1 million on paid plans, the [AI Gateway](/docs/ai-gateway/overview) charges provider rates with zero markup, and the Data API has no separate charge.
</FaqItem>

<FaqItem question="Can I run cron and batch jobs without keeping the database awake?">
Yes. [Function Triggers](/docs/compute/functions/triggers/overview) run a function on a cron schedule even while the database is scaled to zero. When the job queries Postgres, compute wakes up, autoscales for the work, and suspends again afterward. See [Run cron jobs for a Postgres app without a server](/faqs/best-way-run-cron-jobs-postgres-scale-to-zero).
</FaqItem>

<FaqItem question="Is Neon a good fit for AI agent workloads?">
Yes. Agent traffic follows user sessions and tool calls, so it arrives in bursts. Autoscaling covers the spikes, the pooler absorbs many parallel connections, and scale to zero keeps quiet periods cheap. See [the backend for AI agent platforms](/use-cases/ai-agents).
</FaqItem>

<FaqItem question="What are the autoscaling limits on each plan?">
Free [autoscales up to 2 CU](/docs/introduction/plans#autoscaling) (8 GB of RAM). Launch and Scale autoscale up to 16 CU (64 GB of RAM), and Scale also offers fixed sizes up to 56 CU. On every plan, the maximum can be up to 8 CU above the minimum.
</FaqItem>

<FaqItem question="Can I try autoscaling for free?">
Yes. The Free plan includes 100 CU-hours per project across 100 projects, autoscaling up to 2 CU, and scale to zero after 5 minutes. See [Cheapest ways to run Postgres for low traffic](/faqs/cheapest-ways-run-postgres-database-low-traffic).
</FaqItem>

</Faq>

<CTA title="Stop sizing instances" description="Create a project, set a minimum and a maximum, and let Neon handle everything in between. No credit card required." buttonText="Get started" buttonUrl="https://console.neon.tech/signup" secondaryButtonText="Read the autoscaling report" secondaryButtonUrl="/autoscaling-report" />
