---
title: 'Embedded Postgres and Backends for Platforms'
subtitle: Give every user, workspace, or generated app its own Postgres database, or a full backend, through the Neon API
summary: >-
  How SaaS products, developer tools, and hosting providers embed Neon for
  their users: a dedicated Lakebase Postgres database per user, provisioned
  through the API in about a second, with scale to zero for idle tenants,
  per-project quotas, invoice-aligned consumption metrics, claimable databases
  for onboarding without sign-up, and Managed Better Auth, Object Storage,
  Functions, the Data API, AI Gateway, and Realtime on the same project
  boundaries. Includes results from Retool, Zite, Replit, Netlify DB, Koyeb,
  Encore, and Strapi, and FAQs.
enableTableOfContents: true
seo:
  title: 'Embedded Postgres for Platforms: A Database per User | Neon'
  description: >-
    Give each user their own Postgres database or full backend via API.
    Provisions in about a second, scales to zero, with quotas and usage metrics
    per project.
updatedOn: '2026-12-12T16:48:00.000Z'
image: '/images/social-previews/platforms.jpg'
---

![Databases deployed across a fleet, with active databases lit up in green and idle ones dimmed as they scale to zero](/images/pages/platforms/databases-deployed.svg 'square priority')

<Admonition type="note" title="Summary">
Neon is a complete set of cloud backend primitives built around [Lakebase Postgres](/lakebase), for developers, startups, and agent platforms, from [Databricks](/blog/neon-and-databricks). Platforms use it to give every user their own Postgres database, or a full backend. You provision through the API, integrate it into your product, and your users never create a Neon account unless you want them to.

- **Instant:** databases provision in about a second and resume from scale to zero within a few hundred milliseconds
- **Isolated:** every user gets a dedicated Neon project with its own connection string
- **Cheap at idle:** inactive computes suspend automatically and aren't billed while suspended, so idle tenants only pay for storage
- **API-first:** provision, set quotas, track usage, and transfer ownership programmatically across tens or hundreds of thousands of projects
- **A full backend when you need it:** add [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions](/functions), and the [AI Gateway](/ai-gateway) on the same project boundaries
- **Claimable when you need it:** spin up a database with no sign-up, then let the user claim it into their own Neon account later

This page covers the embedded model for SaaS products, developer tools, and hosting providers. If you're building an AI app builder or agent product, see [Neon for AI agent platforms](/use-cases/ai-agents) and the [Agent Plan](/programs/agents).
</Admonition>

## Built to scale Postgres fleets

Neon is the Postgres layer platforms use when every user, workspace, or generated app needs its own database. What you get:

- Dedicated connection strings for every user or project, each in its own secure, isolated Neon [project](/docs/manage/projects)
- High connection capacity, with [pooled endpoints](/docs/connect/connection-pooling) that support up to 10,000 connections
- Full Postgres compatibility, with no proprietary query layer
- [Branching](/docs/introduction/branching) and [instant restore](/docs/postgres/backup-restore/branch-restore) for copies and rollbacks, without manual backups
- [Multi-region placement](/docs/introduction/regions) on AWS, [autoscaling](/docs/introduction/autoscaling), and [high availability](/docs/introduction/high-availability) on the same model

With pay-per-use pricing and automatic scale to zero, inactive databases in your fleet don't add compute cost. See [pricing](/pricing) for details.

|                                |                                                                                                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**              | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks                                                                                                                                 |
| **Tenancy model**              | One Neon project per user, workspace, or app, each with its own Postgres database and connection string ([Multitenancy](/docs/guides/multitenancy))                                                                                                                       |
| **Time to provision**          | About a second through the [Neon API](/docs/reference/api) or [TypeScript SDK](/docs/reference/typescript-sdk)                                                                                                                                                            |
| **Cost when a tenant is idle** | Compute scales to zero after 5 minutes by default and isn't billed while suspended. Storage still bills. Resumes within a few hundred milliseconds                                                                                                                        |
| **Per-tenant limits**          | Quotas for active time, compute time, data written, data transfer, and branch size, set per project ([Consumption limits](/docs/guides/consumption-limits))                                                                                                               |
| **Usage for billing**          | Invoice-aligned consumption metrics per project and per branch, hourly, daily, or monthly ([Consumption metrics](/docs/guides/consumption-metrics))                                                                                                                       |
| **Beyond the database**        | [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions and Function Triggers](/functions), the [Data API](/docs/data-api/overview), [AI Gateway](/ai-gateway), and [Realtime](/docs/realtime/overview) (public beta), on the same project and branch |
| **Integration paths**          | Embedded through the API, [claimable databases](#claimable-databases-for-frictionless-onboarding), or [OAuth](/docs/guides/oauth-integration) to existing Neon accounts                                                                                                   |

<QuoteBlock quote="We’ve been able to manage 300K+ Postgres databases via the Neon API. It saved us a tremendous amount of time and engineering effort." author="himanshu-bhandoh" role="Software Engineer at Retool" link="/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases" />

## From a database per user to a backend per user

Many platforms start by giving each user a Postgres database. As their product grows, users also need sign-in, file storage, server code, and model access. Neon offers each of those on the same project and branch boundaries as the database, so a fleet can grow from "a Postgres per user" into "a backend per user" without changing the provisioning model you already run:

- [Managed Better Auth](/docs/auth/overview): Better Auth, run by Neon, with users and sessions stored in each tenant's own database
- [Object Storage](/docs/storage/overview): S3-compatible buckets per project that branch with the database
- [Functions](/docs/compute/functions/overview): long-running Node.js code deployed next to each tenant's data, with [Function Triggers](/docs/compute/functions/triggers/overview) for cron jobs and new uploads
- [Data API](/docs/data-api/get-started): a PostgREST-compatible REST endpoint for every database and branch
- [AI Gateway](/docs/ai-gateway/overview): one Neon credential per project for models from Anthropic, OpenAI, Google, and open-weight labs, at provider rates with zero markup
- [Realtime](/docs/realtime/overview) (public beta): live SQL queries without a separate realtime service

You can adopt only the pieces each product needs, through the API or a [`neon.ts`](/docs/reference/neon-ts) file per project. The fleet controls, quotas, and claim flows below keep applying either way.

## Instant provisioning and scale to zero

Neon databases provision in about a second and automatically suspend when idle, with no compute cost until the next query. That's what makes dedicated Postgres per user viable: isolation without the cost of idle infrastructure.

- Provisioning time: about 1 second
- Suspend latency: configurable (default is 5 minutes)
- Resume latency (cold start): within a few hundred milliseconds ([Scale to zero](/docs/introduction/scale-to-zero))

[Read about the benefits of database-per-user architectures](/docs/guides/multitenancy)

<QuoteBlock quote="We were getting ready to hire dedicated engineers just to manage and scale Zite Database. With Neon, we didn’t need to do that. We were able to give every end user their own database, including on the free plan" author={{ name: 'Dominic Whyte', company: 'Co-founder at Zite' }} link="/blog/how-zite-provisions-isolated-postgres-databases-for-every-user" />

## API-first fleet management

Neon's API is built for platforms that manage large fleets of Postgres databases with minimal engineering effort. It has been shaped in collaboration with partners running at the edge of scale and automation. Via the Neon API, you can:

- Provision new databases instantly
- Set per-project resource limits to support free, pro, and enterprise plans
- Scale compute up or down per user or tier
- Automatically suspend inactive databases to reduce costs
- Monitor usage across thousands of projects
- Update quotas and configurations without downtime

<MegaLink tag="Case Study" title="Retool uses the Neon API to manage over 300,000 databases with just one engineer, handling everything from provisioning to quota enforcement." url="/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases" />

## Built-in quotas and billing controls

Platforms that ship free, pro, and enterprise tiers need hard caps per user, not just observability. Neon exposes those caps on the project itself through the `quota` object on [Create project](/docs/reference/api/projects/create-project) and [Update project](/docs/reference/api/projects/update-project). Set them when you provision a tenant, then raise or lower them when the user changes plan, without downtime.

| Quota                  | Scope                          | What it caps                                                                     |
| ---------------------- | ------------------------------ | -------------------------------------------------------------------------------- |
| `active_time_seconds`  | Project, per billing period    | How long computes can stay active, excluding idle scale-to-zero time             |
| `compute_time_seconds` | Project, per billing period    | CPU-seconds across all computes in the project, weighted by compute size         |
| `written_data_bytes`   | Project, per billing period    | Total data written across all branches                                           |
| `data_transfer_bytes`  | Project, per billing period    | Egress through the Neon proxy                                                    |
| `logical_size_bytes`   | Branch, lifetime of the branch | Maximum size of any one branch. Only that branch's compute is suspended when hit |

You can also size each endpoint from the same API surface, as project defaults, on branch create, or when creating or updating an endpoint.

| Setting                    | What it controls                                          |
| -------------------------- | --------------------------------------------------------- |
| `autoscaling_limit_min_cu` | Minimum compute size when the endpoint wakes              |
| `autoscaling_limit_max_cu` | Hard ceiling for autoscaling under load                   |
| `suspend_timeout_seconds`  | How long an idle endpoint stays warm before scale-to-zero |

Together, quotas and endpoint settings let you encode your pricing tiers in API calls:

- Give free-tier users tight active-time, compute-time, write, and egress ceilings
- Raise the same fields when a user upgrades, or set a quota to `0` to remove the limit
- Force a suspend for abuse or unpaid accounts by dropping a quota to a near-zero threshold
- Pair monthly quotas with per-endpoint autoscaling and suspend timeouts so each tier gets a different compute envelope

[Configure consumption limits](/docs/guides/consumption-limits) covers setting quotas on create or update, querying current usage against them, and resetting a suspended project.

<MegaLink tag="Case Study" title="Koyeb’s Database Instance Types show how to use Neon’s quota controls to define compute, storage, write, and data transfer limits per plan." url="https://www.koyeb.com/docs/databases#database-instance-types" />

## Tracking usage at scale

Platforms that bill their own users, or that need to watch a large fleet, get invoice-aligned consumption data from the Neon API. The v2 consumption endpoints return the same line items Neon bills on, at hourly, daily, or monthly granularity, without waking suspended computes when you poll.

| Endpoint              | Path                                   | What it returns                                                                | Plan availability                |
| --------------------- | -------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------- |
| Project metrics       | `GET /consumption_history/v2/projects` | Usage-based metrics per project, cursor-paginated across the org               | Launch, Scale, Agent, Enterprise |
| Branch metrics (beta) | `GET /consumption_history/v2/branches` | The same usage-based metrics broken down by branch across one or more projects | Launch, Scale, Agent, Enterprise |

Project metrics cover the full billing surface. Branch metrics omit snapshot storage and extra-branch counts, and are meant for attributing compute and storage to CI branches, previews, or development environments inside a project.

| Metric                           | What it measures                                             | Useful for                                       |
| -------------------------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| `compute_unit_seconds`           | CPU time weighted by compute size                            | Passing through compute cost per user or project |
| `root_branch_bytes_month`        | Storage on root branches                                     | Primary database storage per tenant              |
| `child_branch_bytes_month`       | Delta storage on child branches                              | Preview, CI, and developer branch cost           |
| `instant_restore_bytes_month`    | Point-in-time history storage                                | History-window cost per project                  |
| `snapshot_storage_bytes_month`   | Snapshot storage (project endpoint only)                     | Backup and snapshot line items                   |
| `public_network_transfer_bytes`  | Egress over the public internet                              | Data-transfer quotas and billing                 |
| `private_network_transfer_bytes` | Egress over private networks                                 | PrivateLink and similar paths                    |
| `extra_branches_month`           | Child branches beyond plan allowance (project endpoint only) | Enforcing or billing for branch headroom         |

You can use these to:

- Monitor total usage across all projects for a billing period, then page through the fleet with cursor-based pagination
- Filter to specific projects or branches when you only need a subset of the fleet
- Break metrics down by hour, day, or month (hourly for the last 7 days, daily for the last 60 days, monthly for the last year)
- Power usage-based billing, free-tier enforcement, and internal dashboards from the same numbers that appear on a Neon invoice
- Poll on your own schedule. Consumption data refreshes about every 15 minutes, and polling does not wake idle computes

[Learn how to query consumption metrics via the API](/docs/guides/consumption-metrics), including request parameters, pagination, and a worked usage-dashboard example.

## Claimable databases for frictionless onboarding

Not every platform wants users to sign up anywhere before they get a database. The [claimable database flow](/docs/guides/platform-integration-overview#claimable-database-flow) is the flavor of this use case for plugins, CLIs, and platforms that want instant Postgres with deferred ownership.

How it works: your users get a Neon connection string immediately, with no sign-up. If they don't claim it, the database expires after 72 hours. When they're ready, they claim ownership into their own Neon account. There are two ways to run it:

- **Transfer requests from your organization** (private preview): you create the project, then send the user a claim URL. Claiming doesn't change the database password, so their app keeps working, and they should reset the password afterward ([integration guide](/docs/workflows/claimable-database-integration))
- **[Claimable Neon](/docs/reference/claimable-neon)**: instant projects with no account at all, through `npx neon@latest claim create` or the API. Claimable Neon revokes the database password at claim, so the app needs a new `DATABASE_URL`

That pattern fits:

- Framework plugins and CLI tools
- Demo environments and trial experiences
- Educational platforms handing out databases to students
- Development tools that need instant database access
- SaaS products that want deferred account creation

### Example: Netlify DB

With [Netlify DB](/blog/netlify-db-powered-by-neon), developers and agents can provision a production-ready Postgres database from a Netlify project in one click or one CLI command, with no external sign-up. If they want to, they claim the database into a Neon account.

<video autoPlay playsInline muted loop width="704" height="400" style={{ marginLeft: 0, marginRight: 'auto', width: '100%', height: 'auto' }}>

  <source src="https://cdn.neonapi.io/public/videos/pages/blog/netlify-db-powered-by-neon/netlify-db-clip-449bd1a2.mp4" type="video/mp4" />
</video>

_Netlify DB provisioning a Postgres database from a Netlify project, powered by Neon's claimable database flow. [Read the launch post](/blog/netlify-db-powered-by-neon)._

<Admonition type="info" title="Implement claimable databases">
- [Platform integration overview: claimable database flow](/docs/guides/platform-integration-overview#claimable-database-flow): when this path fits vs embedded Postgres, OAuth, or the Agent plan
- [Claimable database integration guide](/docs/workflows/claimable-database-integration): create a project, issue a transfer request, and hand off ownership
- [Claimable Neon](/docs/reference/claimable-neon): reference for the claimable Neon project flow
</Admonition>

<QuoteBlock quote="Our users were asking for preview environments that already had their data in place. Neon’s branching was exactly what we needed: it lets us copy databases very quickly so teams can validate changes end to end immediately" author={{ name: 'Marcus Kohlberg', company: 'Founder at Encore' }} link="/blog/where-agents-meet-infrastructure-encore-leap-and-neon" />

## See it in action: platforms on Neon

| Platform                                                                                  | Result                                                                                                                           |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) | Manages more than 300,000 Postgres databases, one project per end user, and one engineer runs the fleet                          |
| [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user)              | Deploys thousands of new databases per day, including for free users, without hiring engineers to manage them                    |
| [Replit](/blog/neon-replit-integration)                                                   | Added Postgres for millions of users, with scale to zero for apps that only get episodic use                                     |
| [Netlify DB](/blog/netlify-db-powered-by-neon)                                            | Provisions Postgres from a Netlify project in one click or one CLI command, with no sign-up, through the claimable database flow |
| [Koyeb](https://www.koyeb.com/docs/databases#database-instance-types)                     | Defines compute, storage, write, and data transfer limits per database instance type with Neon quotas                            |
| [Encore](/blog/where-agents-meet-infrastructure-encore-leap-and-neon)                     | Gives every preview environment a branch with its data in place, so teams validate migrations and API changes end to end         |
| [Strapi](/blog/meet-fimo-ai-the-ai-native-cms-from-strapi)                                | Runs two branches per Fimo app, one for development and one for production, and uses snapshots for promotion and rollback        |

More stories are in [case studies](/case-studies).

## Built for your platform, not ours

We are not trying to own your user experience. We are here to power it. You can integrate Neon behind the scenes, whether you manage projects directly via API, use the [claimable database flow](/docs/guides/platform-integration-overview#claimable-database-flow), or connect existing Neon accounts through [OAuth](/docs/guides/oauth-integration). You decide how the database shows up in your UI. We take care of the rest.

## Frequently asked questions

<Faq>

<FaqItem question="What is embedded Postgres for platforms?">
A model where your product creates and manages a Postgres database for each of its users, behind your own UI. On Neon, each user gets a dedicated project with its own connection string, provisioned through the API, and the user never needs a Neon account unless you want them to have one.
</FaqItem>

<FaqItem question="Should I use a database per user or a shared database with tenant IDs?">
A database per user gives each tenant isolation, its own restore point, and its own limits, and it's simple to delete or hand over. It used to be expensive because idle databases still ran. On Neon, idle tenants scale to zero and only pay for storage, so a database per user becomes practical at large scale. See [Multitenancy](/docs/guides/multitenancy).
</FaqItem>

<FaqItem question="How many databases can a platform run on Neon?">
Hundreds of thousands. Retool manages more than 300,000 Postgres databases on Neon, one per end user, and one engineer runs the fleet. Zite deploys thousands of new databases per day.
</FaqItem>

<FaqItem question="How much does an idle tenant cost?">
Only its storage. Computes scale to zero after 5 minutes of inactivity by default, aren't billed while suspended, and resume within a few hundred milliseconds on the next query. See [Scale to zero](/docs/introduction/scale-to-zero) and [Pricing](/pricing).
</FaqItem>

<FaqItem question="How do I enforce free, pro, and enterprise limits per user?">
Set quotas on each project for active time, compute time, data written, data transfer, and branch size, and set autoscaling limits and suspend timeouts per compute. Raise them through the API when a user upgrades. See [Configure consumption limits](/docs/guides/consumption-limits).
</FaqItem>

<FaqItem question="How do I bill my users for their database usage?">
Use the v2 consumption endpoints. They return the same line items Neon bills on, per project or per branch, at hourly, daily, or monthly granularity, and polling doesn't wake suspended computes. See [Consumption metrics](/docs/guides/consumption-metrics).
</FaqItem>

<FaqItem question="Can I give each user auth, file storage, and functions too?">
Yes. Each project can add Managed Better Auth, Object Storage, Functions and Function Triggers, the Data API, the AI Gateway, and Realtime (public beta), on the same project and branch as the database. You keep the same provisioning model and quotas.
</FaqItem>

<FaqItem question="Can users get a database without signing up for Neon?">
Yes, with the claimable database flow. Users get a connection string immediately, and an unclaimed database expires after 72 hours. They can claim it into their own Neon account later. See [Claimable databases](#claimable-databases-for-frictionless-onboarding).
</FaqItem>

<FaqItem question="Can users connect their existing Neon accounts instead?">
Yes. Use the [OAuth integration](/docs/guides/oauth-integration) to act on a user's own Neon account with their permission, instead of hosting the project on yours. The [platform integration overview](/docs/guides/platform-integration-overview) compares the embedded, claimable, and OAuth paths.
</FaqItem>

<FaqItem question="Is there a plan for platforms that create many projects?">
Platforms that provision projects for AI-generated apps or agents can apply for the [Agent Plan](/programs/agents), with unlimited projects, Launch-rate compute, and a sponsored free tier. For other platforms, [talk to us](/contact-sales) about volume and limits.
</FaqItem>

</Faq>

<CTA title="Pick the integration path that fits" description="Our team can also help with a proof of concept." buttonText="Claimable database flow" buttonUrl="/docs/guides/platform-integration-overview#claimable-database-flow" secondaryButtonText="Talk to us" secondaryButtonUrl="/contact-sales" />
