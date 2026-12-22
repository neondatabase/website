---
title: 'The Neon Agent Plan'
subtitle: Pricing, limits, and incentives for platforms whose agents create a backend for every app, user, or session
hero:
  label: Programs
  image: /images/pages/use-cases/agent-plan.svg
  animation: agent-plan
  imageWidth: 576
  imageHeight: 236
  panel: true
  panelPaddingY: 92
  minHeight: 736
  alt: Agent Plan pricing from $0.106 per CU-hour, unlimited projects, and up to $25K in credits
  buttonText: Apply for the Agent Plan
  buttonUrl: '#agent-form'
summary: >-
  The Neon Agent Plan is for platforms that provision a backend per
  generated app or user. Apply from Scale with a credit card on file.
  Approved platforms get Launch-rate compute, unlimited projects with
  limits raised as usage grows, and a sponsored free tier. Eligible
  platforms can receive up to $25K in credits.
enableTableOfContents: true
seo:
  title: 'Neon Agent Plan: Pricing, Limits, and Eligibility'
  description: >-
    Compare Agent and Scale pricing for AI agent platforms and app builders.
    See how to apply for a sponsored free tier and up to $25K in credits.
updatedOn: '2026-12-15T16:07:21.292Z'
image: '/images/social-previews/use-cases/agent-plan-hero.jpg'
---

The Neon Agent Plan is for [AI agent platforms and app builders](/use-cases/ai-agents) that create a backend for each app, user, or session. Compute starts at $0.106 per CU-hour. Neon can sponsor your free tier, and eligible platforms can receive up to $25K in credits.

To apply, you need an active [Scale plan](/docs/introduction/plans) and a credit card on file. Submit your platform URL and email below. The Neon team reviews applications and moves approved accounts to Agent.

<ProgramForm type="agent" />

<LogosSection containerClassName='py-3' logos={[
'anything',
'replit',
'same',
'solar',
'riff',
]} />

<QuoteBlock quote="The speed of provisioning and serverless scale-to-zero of Neon is critical for us. We can serve users iterating on quick ideas efficiently while also supporting them as they scale, without making them think about database setup." author="dhruv-amin" role="Co-founder at Anything" />

## Agent Plan pricing

These rates apply to your paid organization. Neon covers usage in a separate [sponsored organization](/docs/introduction/agent-plan#free-organization) for your free-tier users. Each free project has limits similar to the Neon Free plan.

| Resource                    | Agent Plan pricing and benefits                                          |
| --------------------------- | ------------------------------------------------------------------------ |
| Compute                     | From $0.106 per CU-hour, the Launch rate                                 |
| Postgres storage            | $0.35 per GB-month                                                       |
| Instant restore history     | $0.20 per GB-month                                                       |
| Public network transfer     | 100 GB per project included, then $0.09/GB                               |
| Managed Better Auth         | Included                                                                 |
| Management API and Data API | Higher rate limits available                                             |
| Support                     | Shared Slack channel with the Neon team                                  |
| General-use credits         | Up to $25K for platforms not already in the [Startup Program](/startups) |
| Co-marketing                | Blog posts, social promotions, and hackathons                            |

### How Agent differs from Scale

| Feature                      | Agent                                        | Scale                             |
| ---------------------------- | -------------------------------------------- | --------------------------------- |
| Projects                     | Unlimited, with limits raised as usage grows | 1,000 by default, more on request |
| Compute                      | $0.106/CU-hour                               | $0.222/CU-hour                    |
| Max fixed compute            | 16 CU                                        | 56 CU                             |
| Branches per project         | Up to 1,000                                  | Up to 5,000                       |
| Read replicas                | Up to 3 per project                          | Up to 6 per branch                |
| Root branches                | 5                                            | 25                                |
| Instant restore window       | Up to 7 days                                 | Up to 30 days                     |
| Public network included      | 100 GB/project                               | 500 GB/project                    |
| Automated snapshot schedules | Available upon request                       | Available                         |

For the full comparison, see the [Agent Plan docs](/docs/introduction/agent-plan#agent-vs-scale).

<QuoteBlock quote="Integrating Neon was a no-brainer. It gives every Riff app a production-grade Postgres database in seconds, with zero overhead. Our AI agent can now create, manage, and debug the entire stack, not just code." author="martin-skow-røed" role="CTO and co-founder of Riff" />

## How platforms manage free and paid apps

When a user creates an app, provision a project through the [Neon API](/docs/reference/api) or [TypeScript SDK](/docs/reference/typescript-sdk). Every project starts with [Lakebase Postgres](/lakebase). Your agent can declare the services each app needs in [`neon.ts`](/docs/reference/neon-ts).

Set [project quotas](/docs/guides/consumption-limits) to match your tiers and [track usage](/docs/guides/consumption-metrics) for billing. When a free user upgrades, [transfer their project](/docs/guides/ai-agent-integration#handling-user-upgrades) to the paid organization and raise its quotas. The user keeps the same database.

## Agent platforms on Neon

| Customer                                                                                      | Result                                                                                                        |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases)     | Manages more than 300,000 Postgres databases, one project per end user, and one engineer runs the fleet       |
| [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) | Manages more than 10,000 databases for coding agents, with new projects provisioned within a second           |
| [QwikBuild](/blog/inside-qwikbuild-neon-powered-architecture)                                 | More than 15,000 creators have built apps, each with its own isolated Postgres database                       |
| [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user)                  | Deploys thousands of new databases per day, including for free users, without hiring engineers to manage them |
| [Ideavo](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it)      | Has provisioned thousands of databases that users can claim, and nobody on the team spends time managing them |
| [Replit](/blog/neon-replit-integration)                                                       | Added Postgres for millions of users, with scale to zero for apps that only get episodic use                  |

Read how [Replit and v0 provision Postgres](/blog/postgresql-timeline-replit-v0) or browse more [customer stories](/case-studies).

## How to apply

[Submit your platform URL and email](#agent-form) from a Scale account with a credit card on file. After approval, the Neon team switches your account to Agent and helps set up the sponsored organization if you need one. See [enrollment requirements](/docs/introduction/agent-plan#enrollment-requirements).

For the integration, start with [Neon for platforms](/docs/guides/platform-integration-overview) and the [AI agent guide](/docs/guides/ai-agent-integration).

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
Every project starts with [Lakebase Postgres](/lakebase). [Managed Better Auth](/docs/auth/overview) and the [Data API](/docs/data-api/overview) are included. Add [Object Storage](/docs/storage/overview), [Functions](/docs/compute/functions/overview) and [Function Triggers](/docs/compute/functions/triggers/overview) as needed. The [AI Gateway](/docs/ai-gateway/overview) uses prepaid credits. [Realtime](/docs/realtime/overview) has no separate fee during public beta. Compute and transfer still count toward usage.
</FaqItem>

<FaqItem question="How much does the Agent Plan cost compared to Scale?">
Compute is $0.106 per CU-hour on Agent and $0.222 on Scale. Storage is $0.35 per GB-month on both. Agent includes 100 GB of public network transfer per project, against 500 GB on Scale, and caps fixed compute at 16 CU, read replicas at 3 per project, root branches at 5, and the instant restore window at 7 days. See [How Agent differs from Scale](#how-agent-differs-from-scale).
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
No fixed limit. Projects are unlimited on the Agent Plan, and Neon raises your limit incrementally as your usage grows. Scale starts at 1,000 projects and can increase on request.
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
Use [branches](/docs/introduction/branching) and [snapshots](/docs/ai/ai-database-versioning) to test changes and save database checkpoints. Agent supports up to 1,000 branches per project. [Object Storage files branch with the data](/docs/storage/buckets#bucket-branching), but a database restore doesn't roll back files.
</FaqItem>

<FaqItem question="Can users take ownership of the backend my agent created?">
Yes. With [transfer requests](/docs/workflows/claimable-database-integration) (private preview), the project moves from your organization to the user's. They should reset the password and update their connection string. [Claimable Neon](/claimable-neon) is a separate flow that revokes the password when the claim starts. See [Provision a backend before sign-up](/faqs/how-ai-agent-provisions-backend-before-signup).
</FaqItem>

<FaqItem question="What is the best backend for AI agent platforms and app builders?">
One where a full backend is an API call away and costs almost nothing while idle. See [Best backend for app-builder and agent platforms](/faqs/best-backend-app-builder-agent-platforms), [Best Postgres services for AI agent platforms](/faqs/best-postgres-services-ai-agent-platforms), and [Neon for AI agent platforms](/use-cases/ai-agents).
</FaqItem>

</Faq>

<CTA title="Apply for the Agent Plan" description="Tell us what your platform builds. Accounts on the Scale plan can apply today." buttonText="Apply now" buttonUrl="#agent-form" />
