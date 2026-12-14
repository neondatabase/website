---
title: 'The Neon Agent Plan'
subtitle: Pricing, limits, and incentives for platforms whose agents create a backend for every app, user, or session
summary: >-
  The Neon Agent Plan is a plan for AI agent platforms and app builders that
  provision a Neon project for every generated app or user: unlimited projects,
  up to 1,000 branches per project, compute from $0.106 per CU-hour (the Launch
  rate), a sponsored free organization for free-tier users, higher Management
  API and Data API rate limits, up to $25K in credits, and a shared Slack
  channel. Accounts enroll from the Scale plan. Covers pricing, how Agent
  differs from Scale, how it works, how to apply, and FAQs.
enableTableOfContents: true
seo:
  title: 'Neon Agent Plan: Pricing for AI Agent Platforms'
  description: >-
    For platforms that provision a backend per app: unlimited projects, compute
    from $0.106/CU-hour, a sponsored free tier, and up to $25K in credits.
updatedOn: '2026-12-12T16:42:00.000Z'
image: '/images/social-previews/use-cases/ai-agents.jpg'
---

<ProgramForm type="agent" />

If your agents generate apps from prompts, every app needs a backend: a database, sign-in, file storage, server code, and often a model API. Your users want to build apps, not manage any of that.

Neon is a complete set of cloud backend primitives built around [Lakebase Postgres](/lakebase), for developers, startups, and agent platforms, from [Databricks](/blog/neon-and-databricks). Platforms like [Replit and v0](/blog/postgresql-timeline-replit-v0) already provision on Neon, and the Agent Plan prices it for fleets of thousands to millions of small backends.

**What the Agent Plan gives agent platforms:**

- **A full backend per app, instantly:** a new project is ready in about a second through the [Neon API](/docs/reference/api), and your users never wait for infrastructure
- **Every backend service your apps need:** [Managed Better Auth](/docs/auth/overview) and the [Data API](/docs/data-api/overview) at no added charge, plus [Object Storage](/docs/storage/overview), [Functions](/docs/compute/functions/overview), the [AI Gateway](/docs/ai-gateway/overview), and [Realtime](/docs/realtime/overview) (public beta), billed by usage
- **Checkpoints and undo:** branches and [snapshots](/docs/ai/ai-database-versioning) let users roll back to a working version of their app, and Object Storage files branch with the database
- **Low cost per app:** computes [scale to zero](/docs/introduction/scale-to-zero) when an app goes idle and resume within a few hundred milliseconds, so idle apps only pay for storage
- **Granular API controls:** track and limit usage per project for flexible quotas and invoicing ([Consumption metrics](/docs/guides/consumption-metrics))

<LogosSection containerClassName='py-3' logos={[
'anything',
'replit',
'same',
'solar',
'riff',
]} />

<QuoteBlock quote="The speed of provisioning and serverless scale-to-zero of Neon is critical for us. We can serve users iterating on quick ideas efficiently while also supporting them as they scale, without making them think about database setup." author="dhruv-amin" role="Co-founder at Anything" />

## Agent Plan pricing

Agent plan pricing and limits differ from [Scale](/docs/introduction/plans). You enroll from Scale, then move to Agent for Launch-rate compute, unlimited projects, and fleet-oriented limits.

|                                 | Agent Plan                                                                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Projects                        | **Unlimited** <br/> _We incrementally raise your limit to accommodate growing usage._                                              |
| Branches per Project            | **Up to 1,000** <br/> _Agents use branches to quickly toggle between application states._                                          |
| Compute                         | from **$0.106 per CU-hour** <br/> _Same as Launch; lower than Scale_                                                               |
| Storage                         | **$0.35 per GB-month** <br/> _Same as Launch/Scale_                                                                                |
| Instant Restore (PITR)          | **$0.2 per GB-month** <br/> _Up to 7-day history window (Scale allows up to 30 days)_                                              |
| Public network transfer         | **100 GB per project included**, then $0.09/GB <br/> _Scale includes 500 GB_                                                       |
| Managed Better Auth             | **Included** <br/> _Sign-up, sign-in, and user management, stored in each app's database_                                          |
| Management API                  | **Higher Rate Limits Available** <br/> _API for instant provisioning and management of databases_                                  |
| Data API (PostgREST-compatible) | **Higher Rate Limits Available**                                                                                                   |
| Support                         | **Shared Slack Channel**                                                                                                           |
| <br/>**Agent Incentives**       |                                                                                                                                    |
| **Your Free Tier is Free**      | Neon pays for projects used in your free tier. Unlimited projects; we incrementally raise your limit to accommodate growing usage. |
| **General Use Credits**         | Up to $25K in credits for those not eligible for the [Startup Program](/startups).                                                 |
| **Co-Marketing**                | Blog and Social promotions, hackathons and more.                                                                                   |

### How Agent differs from Scale

| Feature                      | Agent                                                                      | Scale          |
| ---------------------------- | -------------------------------------------------------------------------- | -------------- |
| Projects                     | Unlimited. We incrementally raise your limit to accommodate growing usage. | 1,000          |
| Compute                      | $0.106/CU-hour                                                             | $0.222/CU-hour |
| Max fixed compute            | 16 CU                                                                      | 56 CU          |
| Read replicas                | Up to 3                                                                    | Unlimited      |
| Root branches                | 5                                                                          | 25             |
| Instant restore window       | Up to 7 days                                                               | Up to 30 days  |
| Public network included      | 100 GB/project                                                             | 500 GB/project |
| Automated snapshot schedules | Available upon request                                                     | Available      |

For the full comparison, see the [Agent Plan docs](/docs/introduction/agent-plan#agent-vs-scale).

<QuoteBlock quote="Integrating Neon was a no-brainer. It gives every Riff app a production-grade Postgres database in seconds, with zero overhead. Our AI agent can now create, manage, and debug the entire stack, not just code." author="martin-skow-røed" role="CTO and co-founder of Riff" />

## How it works

<FeatureList icons={['agent', 'speedometer', 'database', 'branching', 'scale', 'api', 'lock']}>

### Your agent creates an app

A vibe coder describes an app and your agent builds it, full-stack. Real apps need a backend, not only UI scaffolds and code snippets: somewhere to store data, sign users in, keep files, run server code, and call models. Neon lets your agent give every app it builds that backend from the first prompt.

### The app gets a backend in about a second

Your platform calls the [Neon API](/docs/reference/api) and gets back a new project with a live Postgres database and its connection string. Your user never leaves your product or signs up for another service. [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) provisions new projects within a second this way.

### Your agent adds the services the app needs

Every project starts with [Lakebase Postgres](/lakebase). From there, your agent turns on what the app needs, through the API or a [`neon.ts`](/docs/reference/neon-ts) file:

- [Managed Better Auth](/docs/auth/overview) for sign-up and sign-in, with users stored in the app's database
- [Object Storage](/docs/storage/overview) for uploads and generated files, through any S3 SDK
- [Functions](/docs/compute/functions/overview) for APIs, webhooks, and agent loops next to the data, with [Function Triggers](/docs/compute/functions/triggers/overview) for cron jobs and new uploads
- [AI Gateway](/docs/ai-gateway/overview) for models from Anthropic, OpenAI, Google, and open-weight labs with one Neon credential, so the app never holds your provider keys
- The [Data API](/docs/data-api/overview) for querying over HTTPS, and [Realtime](/docs/realtime/overview) (public beta) for live queries in the UI

These services are available on all Neon plans and bill by usage. See [Neon for AI agent platforms](/use-cases/ai-agents) for how platforms combine them.

### Branches and snapshots give users undo

[Branching](/docs/introduction/branching) and [snapshots](/docs/ai/ai-database-versioning) build version history into your product. Your agent can save the app's state before a risky change, test a migration on a branch, and roll back if it breaks, without changing the app's connection string. Object Storage buckets branch with the database, so the files match the data on every branch.

### Costs stay low as more apps are created

Spinning up a new RDS instance every few seconds would blow your budget on the first invoice. Neon computes [scale to zero](/docs/introduction/scale-to-zero) when an app goes idle and resume within a few hundred milliseconds on the next query. You aren't billed for compute while a database is suspended, only for the storage it keeps.

### Quotas keep you in control

The Neon API reports compute time, storage, and network transfer per project and branch. You can enforce quotas through the API to match your own free and paid plans ([Consumption metrics](/docs/guides/consumption-metrics)).

### Standard interfaces, no lock-in

Your agent already knows the interfaces: Postgres with full SQL and extensions, the S3 API, Better Auth, and OpenAI-compatible model APIs. Generated code works with any driver, ORM, or SDK, and users can [claim their project](/claimable-neon) (private preview) and take it with them.

</FeatureList>

## Agent platforms on Neon

| Customer                                                                                      | Result                                                                                                        |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases)     | Manages more than 300,000 Postgres databases, one project per end user, and one engineer runs the fleet       |
| [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) | Manages more than 10,000 databases for coding agents, with new projects provisioned within a second           |
| [QwikBuild](/blog/inside-qwikbuild-neon-powered-architecture)                                 | More than 15,000 creators have built apps, each with its own isolated Postgres database                       |
| [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user)                  | Deploys thousands of new databases per day, including for free users, without hiring engineers to manage them |
| [Ideavo](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it)      | Has provisioned thousands of databases that users can claim, and nobody on the team spends time managing them |
| [Replit](/blog/neon-replit-integration)                                                       | Added Postgres for millions of users, with scale to zero for apps that only get episodic use                  |

More stories are in [case studies](/case-studies).

## How to apply

<Steps>

## Move to the Scale plan

Your account must be on the [Scale plan](/docs/introduction/plans) with a credit card on file before you apply.

## Fill out the application form

Use the [form at the top of this page](#agent-form). Tell us what your platform builds and how many databases you expect to create.

## Get moved to the Agent Plan

Once you're accepted, a Neon admin moves your account to the Agent Plan and, if you need one, helps you set up a sponsored free organization for your free-tier users.

## Manage your fleet through the API

From there, you create and manage projects for your users through the [Neon API](/docs/reference/api) or the [TypeScript SDK](/docs/reference/typescript-sdk).

</Steps>

## Documentation

- [Agent Plan docs](/docs/introduction/agent-plan): plan details, the sponsored free organization, and the full comparison with Scale
- [AI agent integration guide](/docs/guides/ai-agent-integration): provision per-user projects, handle upgrades, and implement versioning
- [Database versioning with snapshots](/docs/ai/ai-database-versioning): checkpoints and restores without changing the connection string
- [Neon for platforms](/docs/guides/platform-integration-overview): the project-per-user model and how to manage a fleet
- [Claimable database integration guide](/docs/workflows/claimable-database-integration): let users take ownership of what your agent built (private preview)

<QuoteBlock quote="The combination of flexible resource limits and nearly instant database provisioning made Neon a no-brainer." author="lincoln-bergeson" role="Infrastructure Engineer at Replit" />

## Frequently asked questions

<Faq>

<FaqItem question="What is the Neon Agent Plan?">
A Neon plan for AI agent platforms and app builders that create a backend for every generated app or user. It includes unlimited projects, up to 1,000 branches per project, compute from $0.106 per CU-hour, higher Management API and Data API rate limits, a sponsored free organization for your free-tier users, up to $25K in credits, and a shared Slack channel with the Neon team.
</FaqItem>

<FaqItem question="Who is the Agent Plan for, and how do I apply?">
Platforms whose agents or users create Neon projects at scale: AI app builders, cloud environments for coding agents, and agents that create their own backends. Your account must be on the [Scale plan](/docs/introduction/plans) with a credit card on file. Apply with the [form at the top of this page](#agent-form), and once you're accepted, a Neon admin moves your account to the Agent Plan.
</FaqItem>

<FaqItem question="What does each app's backend include on the Agent Plan?">
Every project starts with [Lakebase Postgres](/lakebase). [Managed Better Auth](/docs/auth/overview) and the [Data API](/docs/data-api/overview) are included at no added charge. [Object Storage](/docs/storage/overview), [Functions](/docs/compute/functions/overview) and Function Triggers, the [AI Gateway](/docs/ai-gateway/overview), and [Realtime](/docs/realtime/overview) (public beta) are available on all Neon plans and bill by usage. Your agent turns on only what each app needs, through the API or a [`neon.ts`](/docs/reference/neon-ts) file.
</FaqItem>

<FaqItem question="How much does the Agent Plan cost compared to Scale?">
Compute is $0.106 per CU-hour on Agent and $0.222 on Scale. Storage is $0.35 per GB-month on both. Agent includes 100 GB of public network transfer per project, against 500 GB on Scale, and caps fixed compute at 16 CU, read replicas at 3, root branches at 5, and the instant restore window at 7 days. See [How Agent differs from Scale](#how-agent-differs-from-scale).
</FaqItem>

<FaqItem question="Is my platform's free tier really free?">
Yes. Neon sponsors a separate free organization that hosts backends for your free-tier users, and you aren't charged for usage in it. Individual projects there have resource limits similar to Neon's Free plan. See the [Agent Plan docs](/docs/introduction/agent-plan).
</FaqItem>

<FaqItem question="What happens when one of my users upgrades to a paid plan?">
Transfer their project from the sponsored free organization to your paid organization with the [transfer projects API](/docs/reference/api/organizations/transfer-projects-from-org-to-org). The project keeps its data, branches, and configuration. Then raise its quotas to match the user's new tier. See [Handling user upgrades](/docs/guides/ai-agent-integration#handling-user-upgrades).
</FaqItem>

<FaqItem question="How do I bill my users for what they use?">
The Neon API reports compute time, storage, and network transfer per project, so you can map each user's project to their usage and invoice them. You can also set per-project quotas through the API to enforce the limits of your own plans. See [Consumption metrics](/docs/guides/consumption-metrics).
</FaqItem>

<FaqItem question="Is there a limit on how many projects I can create?">
No fixed limit. Projects are unlimited on the Agent Plan, and Neon raises your limit incrementally as your usage grows. Scale has a limit of 1,000 projects.
</FaqItem>

<FaqItem question="How fast can my agent create a new backend?">
About a second for a new project through the [Neon API](/docs/reference/api). [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) provisions new projects within a second, and [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon) agents deploy their own backend mid-task in around a second. See [Programmatic provisioning for AI agents](/faqs/postgres-database-services-ai-provisioning).
</FaqItem>

<FaqItem question="What does an idle app cost?">
Only its storage. Computes [scale to zero](/docs/introduction/scale-to-zero) when an app goes idle, aren't billed while suspended, and resume within a few hundred milliseconds on the next query. Usage-billed services such as Functions and the AI Gateway only bill when the app uses them.
</FaqItem>

<FaqItem question="What do the $25K in credits cover?">
Up to $25K in general-use credits for paid usage, for platforms not already in the [Startup Program](/startups). They cover compute, storage, and data transfer.
</FaqItem>

<FaqItem question="How do I give users checkpoints and undo?">
Use branches and snapshots. Your agent can snapshot a database before each change, test migrations on a branch, and restore later without changing the connection string. Object Storage buckets branch with the database, so a branch has the files that match its data. The Agent Plan includes up to 1,000 branches per project. See [Database versioning with snapshots](/docs/ai/ai-database-versioning).
</FaqItem>

<FaqItem question="Can users take ownership of the backend my agent created?">
Yes. Create the project on your organization, then send the user a claim URL. They keep the same connection string. The transfer API is in private preview. See [Claimable projects](/claimable-neon) and [How an AI agent provisions a backend before sign-up](/faqs/how-ai-agent-provisions-backend-before-signup).
</FaqItem>

<FaqItem question="What is the best backend for AI agent platforms and app builders?">
One where a full backend is an API call away and costs almost nothing while idle. See [Best backend for app-builder and agent platforms](/faqs/best-backend-app-builder-agent-platforms), [Best Postgres services for AI agent platforms](/faqs/best-postgres-services-ai-agent-platforms), and [Neon for AI agent platforms](/use-cases/ai-agents).
</FaqItem>

</Faq>

<CTA title="Apply for the Agent Plan" description="Tell us what your platform builds. Accounts on the Scale plan can apply today." buttonText="Apply now" buttonUrl="#agent-form" />
