---
title: 'A Usage-Based Backend for Bursty Workloads'
subtitle: Postgres and functions scale with traffic and down to zero when idle. Pay for the compute you use, even when demand changes by the minute.
hero:
  label: Use cases
  image: /images/pages/use-cases/bursty-workloads.svg
  minHeight: 736
  animation: bursty-workloads
  titleLines:
    - A Usage-Based
    - Backend for Bursty
    - Workloads
  alt: Compute autoscales with demand and scales to zero when idle
  buttonText: Get started
  buttonUrl: 'https://console.neon.tech/signup'
summary: >-
  Neon handles traffic spikes without requiring you to provision your
  backend for peak demand. Lakebase Postgres autoscales within limits you
  set and can scale to zero when idle. Neon bills for function invocations
  and runtime, stored files by the gigabyte, and AI models by the token.
enableTableOfContents: true
seo:
  title: 'Usage-Based Backend for Bursty Workloads | Neon'
  description: >-
    Handle traffic spikes without sizing your backend for peak demand.
    Neon autoscales Postgres, runs functions on demand, and bills for the
    compute you use.
updatedOn: '2026-12-15T16:07:21.292Z'
image: '/images/social-previews/use-cases/bursty-workloads-hero.jpg'
---

A bursty workload needs much more compute for short periods than it does the rest of the time. Think launch traffic, a nightly batch job, or hundreds of agents querying Postgres at once.

On Neon, [Lakebase Postgres](/lakebase) [autoscales CPU and memory](/docs/introduction/autoscaling) in seconds while queries keep running. Compute can [scale to zero](/docs/introduction/scale-to-zero) when idle. The rest of the backend has its own usage limits and rates for [Functions](/functions), [Object Storage](/object-storage), [Managed Better Auth](/auth), and the [AI Gateway](/ai-gateway).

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

| Workload scaling              | How it works on Neon                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**             | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/platforms), from [Databricks](/blog/neon-and-databricks) |
| **How compute is billed**     | By the [CU-hour](/docs/introduction/plans#compute) actually used: $0.106 on Launch and $0.222 on Scale. Free includes 100 CU-hours per project                                                    |
| **Autoscaling range**         | Up to 2 CU on Free and 16 CU on Launch and Scale, with up to 8 CU between minimum and maximum. Scale also offers fixed sizes up to 56 CU                                                          |
| **Observed resize frequency** | Once every 81 seconds on average in the [autoscaling report](/autoscaling-report), not a fixed interval                                                                                           |
| **Scale to zero**             | After 5 minutes on Free and Launch (Launch can turn it off); 1 minute to 1 week, or always on, on Scale. Reactivates within a few hundred milliseconds                                            |
| **Estimated compute savings** | About 50% lower compute cost on average versus fixed provisioning in [Neon's December 2025 analysis](/autoscaling-report)                                                                         |
| **Connection spikes**         | Up to 10,000 pooled client connections per compute                                                                                                                                                |
| **Read replicas**             | Autoscale and scale to zero independently, with no extra storage                                                                                                                                  |
| **Rest of the backend**       | Functions bill per request and runtime, Object Storage per GB stored, AI Gateway at provider rates                                                                                                |

## Buying for peak means paying for peak

With a fixed instance, you pay for peak capacity even overnight. And the peak you plan for can still be too low. The [Neon autoscaling report](/autoscaling-report) modeled a fixed instance using the [AWS rightsizing approach](https://aws.amazon.com/blogs/aws-cloud-financial-management/new-rightsizing-recommendations-for-amazon-rds-mysql-and-rds-postgresql-in-aws-compute-optimizer/): take the 99.5th percentile of CPU and memory usage and add 20% headroom.

![One week of a production workload where autoscaling tracks the load curve while the provisioned allocation stays flat above it, with spikes that still exceed the provisioned ceiling](/use-cases/bursty-workloads/autoscaling-vs-provisioned.svg)

Orange shows unused capacity. Red shows spikes that exceeded the 20% buffer.

<QuoteBlock quote="We had to overprovision Aurora to handle our spiky traffic, and even then, the writer database would get overwhelmed. We provision 10x more than we need on average to keep things running smoothly" author="jonathan-reyes" role="Principal Engineer at Dispatch" link="/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora" />

By the time an engineer responds to an alert and resizes the instance, the spike may be over. The larger instance keeps billing until someone sizes it down again.

<QuoteBlock quote="Our database traffic peaks at nights and on weekends when thousands of our members are attending experiences. Building on a database that preemptively autoscales allows us to regularly handle these traffic spikes." author={{ name: 'Lex Nasser', company: 'Founding Engineer at 222' }} link="/blog/how-222-uses-neon-to-handle-their-frequent-spikes-in-demand" />

## How autoscaling works on Lakebase Postgres

The [lakebase architecture](/docs/introduction/architecture-overview) separates Postgres compute from storage. Neon can resize compute without moving data.

Neon's [autoscaling algorithm](/docs/guides/autoscaling-algorithm) watches CPU, memory, and cache pressure and adjusts the compute size within the range you set, in both directions, while connections stay open:

![A day of database compute usage with the autoscaling allocation tracking each spike in demand closely](/use-cases/bursty-workloads/autoscaling-matches-workload.svg)

Allocated compute (green) follows demand (blue) up to the configured maximum.

You control the range. Set a minimum and maximum in [compute units](/docs/introduction/autoscaling) (1 CU is about 4 GB of RAM): up to 2 CU on Free and up to 16 CU on Launch and Scale, with a spread of up to 8 CU between minimum and maximum. The maximum caps the hourly compute rate, not the total bill.

When load goes away completely, compute can [scale to zero](/docs/introduction/scale-to-zero). It suspends after a period with no active connections and reactivates within a few hundred milliseconds on the next query, so an idle database costs nothing for compute. Storage still bills while compute is suspended.

Spikes often bring a burst of connections too. The built-in [connection pooler](/docs/connect/connection-pooling) accepts up to 10,000 client connections per compute, sharing a smaller pool of Postgres connections among serverless functions and agents. For read-heavy bursts, [read replicas](/docs/introduction/read-replicas) add compute against the same storage, and each one autoscales and scales to zero on its own.

## Autoscaling cut estimated compute costs by about 50%

In [Neon's December 2025 analysis](/autoscaling-report), fixed instances sized at the 99.5th percentile plus 20% would have used 2.4 times as much compute as the same production workloads on Neon. The average database resized about once every 81 seconds.

<AutoscalingViz />

The report compared actual Launch and Scale compute costs with a modeled fixed rate of $0.10 per CU-hour. Results varied by workload:

- **Production databases** exceeded the modeled capacity 55 times per month on average. Those were potential slowdowns, not observed outages.
- **Read replicas** used a quarter of the modeled compute and cost an estimated 78% less.
- **Small databases that scaled to zero** would have used 13.7 times as much compute and cost 7.5 times as much if kept running.

For one workload, Neon compute cost $217.16 per month. The [report's RDS comparison](/autoscaling-report) estimated $504 per month for the closest matching instance, a `db.m8g.2xlarge`.

<QuoteBlock quote="Our workload ingests hundreds of data points per second and our RDS costs were increasing. With Neon, we found a way to scale our setup more efficiently" author="thorsten-riess" role="Software Architect at traconiq" link="/blog/why-traconiq-migrated-from-aws-rds-to-neon" />

## Where autoscaling helps most

For [agent platforms](/use-cases/ai-agents) and consumer apps, autoscaling handles bursts of concurrent sessions. For exports, migrations, and nightly batch jobs, compute scales back down when the job finishes. Run read-heavy reports on a replica so they don't compete with writes on the primary.

<QuoteBlock quote="Neon worked out of the box, handling hundreds of Lambdas without any of the connection issues we saw in Aurora Serverless v2. On top of that, Neon costs us 1/6 of what we were paying with AWS" author="cody-jenkins" role="Head of Engineering at Invenco" link="/blog/why-invenco-migrated-from-aurora-serverless-v2-to-neon" />

## Scale to zero for development, staging, and CI

You can keep production warm while [preview branches](/use-cases/branching-workflows) suspend between reviews. Free and Launch suspend idle compute after 5 minutes. On Launch you can disable suspension. Scale lets you choose from 1 minute to 1 week or keep compute always on. [Computes above 16 CU](/docs/introduction/scale-to-zero) stay active.

## The rest of the backend is usage-based too

- **[Functions](/docs/compute/functions/overview)** bill only while a request is being processed, at a lower rate while your code waits on I/O, plus a per-invocation charge. [Function Triggers](/docs/compute/functions/triggers/overview) run cron jobs even while the database is scaled to zero
- **[Object Storage](/docs/storage/overview)** bills for the gigabytes you store, at [$0.023 per GB-month](/docs/introduction/plans#object-storage), with no bucket to size in advance
- **[Managed Better Auth](/docs/auth/overview)** is included up to 60,000 monthly active users per project on Free and 1 million on paid plans
- **[AI Gateway](/docs/ai-gateway/overview)** passes through each model provider's per-token rate with zero markup
- **Postgres storage** grows and shrinks with your data, with no volume to provision

<QuoteBlock quote="Moving from legacy infrastructure to a fully serverless stack has been a huge upgrade. We wanted our backend to be as hands-off as possible. Now we get all the power of Postgres, without having to think about it" author="james-ross" role="Co-founder and CTO at Nodecraft" link="/blog/nodecraft-cloudflare-neon" />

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
Resizing takes seconds, and the [autoscaling report](/autoscaling-report) found that production databases resized every 81 seconds on average. A compute that has scaled to zero reactivates within a few hundred milliseconds on the next query.
</FaqItem>

<FaqItem question="Do connections drop when compute resizes?">
No. Autoscaling changes CPU and memory while connections stay open and queries keep running. Only scale to zero suspends the compute, and that happens after a period with no active connections.
</FaqItem>

<FaqItem question="How much can autoscaling save compared to a provisioned instance?">
In [Neon's December 2025 study](/autoscaling-report), fixed instances would have used 2.4 times as much compute on average. Neon estimated about 50% lower compute costs for the production workloads studied. Savings depend on how much demand varies.
</FaqItem>

<FaqItem question="How do I cap what autoscaling can cost?">
For one compute, multiply the maximum CU size by the hours it runs and your plan's price per CU-hour. That caps compute cost, not storage, network transfer, or other services. See [Cap monthly spend with autoscaling](/faqs/postgres-services-capping-monthly-spend-autoscaling).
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
With a fixed [RDS for PostgreSQL instance](https://aws.amazon.com/rds/postgresql/pricing/), you pay for the instance while it runs. Neon bills for the compute used as demand changes. In one [modeled comparison](/autoscaling-report), Neon compute cost $217.16 per month versus an estimated $504 for RDS. SMASHSEND cut its actual database bill from $1,500 to $70 a month after [moving off RDS](/blog/smashsend-from-rds-to-neon).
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
