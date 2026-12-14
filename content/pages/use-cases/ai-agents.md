---
title: 'The Backend for AI Agent Platforms and App Builders'
subtitle: Give every agent, user, and generated app its own Postgres database, auth, files, functions, and model access, provisioned through an API in about a second
summary: >-
  How AI agent platforms and app builders use Neon: one backend per generated
  app, agent, or tenant, provisioned through the Neon API in about a second,
  with Lakebase Postgres, Managed Better Auth, Object Storage, Functions and
  Function Triggers, AI Gateway, the Data API, and Realtime. Covers scale to
  zero for idle apps, branches and snapshots for checkpoints and undo,
  claimable projects, fleet quotas, the Agent Plan, and results from Retool,
  Specific, QwikBuild, Zite, Ideavo, Skydive, and Replit.
enableTableOfContents: true
seo:
  title: 'Backend for AI Agent Platforms and App Builders | Neon'
  description: >-
    Give every generated app or agent its own Postgres, auth, files, and
    functions via API. Provisions in about a second, scales to zero, branches
    for undo.
updatedOn: '2026-12-14T16:12:50.000Z'
image: '/images/social-previews/use-cases/ai-agents.jpg'
---

<LogosSection containerClassName='py-3' logos={[
'anything',
'replit',
'same',
'solar',
'riff',
]} />

<ProgramForm type="agent" />

**[Learn more about the Neon Agent Plan](/programs/agents#agent-plan-pricing)**

<QuoteBlock quote="The combination of flexible resource limits and nearly instant database provisioning made Neon a no-brainer." author="lincoln-bergeson" role="Infrastructure Engineer at Replit" />

[AI app builders](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it), [cloud environments for coding agents](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon), and [agents that build their own infrastructure](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon) all hit the same wall: every generated app, user, or agent run needs its own backend, and most of them sit idle most of the time. Neon is a complete set of cloud backend primitives built around [Lakebase Postgres](/lakebase), for developers, startups, and agent platforms, from [Databricks](/blog/neon-and-databricks). Your agent creates a backend through the [Neon API](/docs/reference/api) in about a second, with a Postgres database, [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions](/functions), and the [AI Gateway](/ai-gateway), and you only pay for the compute each one actually uses.

## Why agent platforms build on Neon

### A full backend per app, in about a second

On the [lakebase architecture](/docs/introduction/architecture-overview), a Postgres database is a pointer into shared, copy-on-write storage plus a compute that starts on demand. Creating one is an API call, not an instance to size. [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) provisions new projects within a second, and [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon) agents deploy their own isolated backend mid-task in around a second, with no person in the loop. Each project can also turn on auth, buckets, functions, and the AI Gateway, so a generated app gets the whole backend, not only a database.

### Idle apps cost almost nothing

Most generated apps get a burst of use and then go quiet. Neon computes [scale to zero](/docs/introduction/scale-to-zero) after a period of inactivity and resume within a few hundred milliseconds on the next query. You aren't billed for compute while a database is suspended, only for the storage it keeps. [Autoscaling](/docs/introduction/autoscaling) handles the apps that take off. That's how [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user) deploys thousands of new databases per day without costs getting out of hand.

### Checkpoints and undo for every app

Vibe coders try things, break things, and want to go back. [Branching](/docs/introduction/branching), [snapshots](/docs/ai/ai-database-versioning), and [instant restore](/docs/postgres/backup-restore/branch-restore) all build on copy-on-write storage, so a checkpoint costs almost nothing until the data changes. Your agent can test a migration on a branch, save a snapshot before a risky change, or restore the database to an earlier point, without changing the app's connection string. Files in Object Storage branch with the database, so a checkpoint covers uploads too.

### A fleet you run through the API

Everything the Console does is available through the [API](/docs/reference/api), the [TypeScript SDK](/docs/reference/typescript-sdk), and the [Neon MCP server](/docs/ai/neon-mcp-server): provisioning, per-project quotas, usage tracking, branching, restores, and ownership transfers. That's how small teams run very large fleets.

<MegaLink tag="Tested at scale" title="Retool manages more than 300,000 Postgres databases on Neon, and one engineer runs the fleet." url="/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases" />

|                                   |                                                                                                                                                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**                 | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks                                                                                                                                 |
| **What the Agent Plan includes**  | Unlimited projects, up to 1,000 branches per project, compute from $0.106 per CU-hour, higher API rate limits, a sponsored free organization for your free-tier users, and up to $25K in credits ([Agent Plan](/programs/agents))                                         |
| **Time to provision**             | About a second for a new project through the API ([Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon), [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon))                                              |
| **What each backend can include** | [Lakebase Postgres](/lakebase), [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions and Function Triggers](/functions), [AI Gateway](/ai-gateway), the [Data API](/docs/data-api/overview), and [Realtime](/docs/realtime/overview) (public beta) |
| **Cost when an app is idle**      | Compute scales to zero and isn't billed while suspended. Storage still bills. Resumes within a few hundred milliseconds ([Scale to zero](/docs/introduction/scale-to-zero))                                                                                               |
| **Checkpoints and undo**          | Branches, snapshots, and instant restore, without changing the connection string ([Database versioning](/docs/ai/ai-database-versioning))                                                                                                                                 |
| **Handing an app to its user**    | Create the project on your account, then transfer it to the user, who keeps the same connection string ([Claimable projects](/claimable-neon), private preview)                                                                                                           |
| **Fleet control**                 | Quotas, usage metrics, and ownership transfers per project through the [API](/docs/reference/api) and [TypeScript SDK](/docs/reference/typescript-sdk)                                                                                                                    |
| **Interfaces**                    | Postgres, the S3 API, Better Auth, PostgREST-compatible REST, and OpenAI-compatible and Anthropic Messages model APIs                                                                                                                                                     |

## How agent platforms use Neon

### One backend per generated app

The most common pattern: when a user starts a new app, your agent creates a Neon project for it. [Riff](/blog/riff-neon-integration) spins up a dedicated project with its own storage, compute, and connection strings for every new app, plus Managed Better Auth. [QwikBuild](/blog/inside-qwikbuild-neon-powered-architecture) provisions one isolated project per app for more than 15,000 creators. [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) keeps a pool of pre-created projects and assigns one to each new user at sign-up. Because each app has its own project, one noisy app can't slow down another, and deleting an app deletes everything it used.

<QuoteBlock quote="We were getting ready to hire dedicated engineers just to manage and scale Zite Database. With Neon, we didn’t need to do that – we were able to give every end user their own database, including on the free plan" author="dominic-whyte" role="Co-founder at Zite" />

### Let users claim their backend

Your agent can build the app before the user has a Neon account. Create the project on your organization, then send the user a claim URL. They take ownership, and the app keeps running against the same database with the same connection string. [Ideavo](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it) maps each project to one Neon project that users can claim later, and [Netlify DB](/blog/netlify-db-powered-by-neon) uses the same flow. See [Claimable projects](/claimable-neon) and the [claimable database integration guide](/docs/workflows/claimable-database-integration) (private preview).

### Agents that create their own infrastructure

Some agents need durable state of their own: memory, tool configuration, session history, or a database to work in. [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon) agents create a Neon project mid-task and receive the pooled connection string as `DATABASE_URL`, and most of those databases stay at 0.25 CU (≈1 GB RAM). [xpander.ai](/blog/xpander-ai-agents-slack-neon-backend) provisions a Neon project per tenant for agent memory, tool configuration, and session history. Long-running [Functions](/docs/compute/functions/overview) give those agents a place to run tool loops next to their data, and [Function Triggers](/docs/compute/functions/triggers/overview) run them on a schedule, even while the database is scaled to zero.

### Version history and previews for generated apps

Branches turn an app's history into something users can browse. [Anything](/blog/from-idea-to-full-stack-app-in-one-conversation-with-create) generates each schema migration and applies it to a branch first. [Dyad](/blog/dyad-brings-postgres-to-local-ai-app-building-powered-by-neon) writes app edits to a development branch and uses the branching and instant restore APIs for undo. [Replit](/blog/replit-app-history-powered-by-neon-branches) builds app history on branches, and [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) gives every pull request a full-stack preview on its own branch.

<QuoteBlock quote="The speed of provisioning and serverless scale-to-zero of Neon is critical for us" author="dhruv-amin" role="Co-founder at Anything" />

## What's in each backend

### Lakebase Postgres

[Lakebase Postgres](/docs/postgres/overview) is the core of every Neon backend: Postgres on separated compute and storage, with [autoscaling](/docs/introduction/autoscaling), [scale to zero](/docs/introduction/scale-to-zero), [branching](/docs/introduction/branching), and [connection pooling](/docs/connect/connection-pooling) for up to 10,000 pooled connections per compute. Any Postgres driver, ORM, or extension your generated code uses works unchanged, including [pgvector](/docs/extensions/pgvector) for agent memory and retrieval.

### Managed Better Auth

Every generated app needs sign-in, and your agent shouldn't have to write it. [Managed Better Auth](/docs/auth/overview) is Better Auth, run by Neon, with users and sessions stored in the app's own database. It issues JWTs your agent or frontend can use with the [Data API](/docs/data-api/overview) and row-level security, and branches get their own users and sessions, so preview and agent environments never touch production sign-ins.

<QuoteBlock quote="Our AI agent can now create, manage, and debug the entire stack, not just code." author="martin-skow-røed" role="CTO and co-founder of Riff" />

### Data API

The [Data API](/docs/data-api/get-started) exposes each database and every branch as a PostgREST-compatible REST endpoint, so a generated frontend or an agent can query over HTTPS without a driver. It's a [Rust re-implementation of PostgREST that runs in the Neon proxy fleet](/blog/a-postgrest-compatible-data-api-now-on-neon), built to serve thousands of databases from shared infrastructure.

### Object Storage

Generated apps need files: uploads, attachments, generated images. [Object Storage](/docs/storage/overview) gives each project S3-compatible buckets, so you don't sign up a second storage vendor per app. Buckets branch with the database, so a checkpoint or preview has the files that match its data, and any AWS S3 SDK works by changing the endpoint.

### Functions and Function Triggers

[Functions](/docs/compute/functions/overview) deploy Node.js code onto a Neon branch, in the same region as the database, with `DATABASE_URL` and the Object Storage and AI Gateway credentials injected. They can start responding within 15 minutes and keep streaming, which fits agent loops, MCP servers, webhooks, and WebSockets. [Function Triggers](/docs/compute/functions/triggers/overview) run a function on a cron schedule or when a file lands in a bucket. Each branch runs its own copy of each function at its own URL.

### AI Gateway

Many generated apps call models. The [AI Gateway](/docs/ai-gateway/overview) gives each project one Neon credential for models from Anthropic, OpenAI, Google, and open-weight labs, so you don't hand out provider keys per app. Standard SDKs work by changing the base URL, you pay each provider's published rate with zero markup, and each branch has its own endpoint.

### Realtime (public beta)

[Realtime](/docs/realtime/overview) turns a SQL query into a live query, so a generated app's UI updates when the data changes, including joins and aggregates. It runs inside Postgres, so there's no extra service to provision per app.

## The Agent Plan

The [Agent Plan](/programs/agents) is for platforms that provision backends for their users. You enroll from the Scale plan, then move to:

- **Unlimited projects**, with limits raised as your usage grows, and **up to 1,000 branches per project**
- **Compute from $0.106 per CU-hour**, the Launch rate, below Scale's $0.222
- **A sponsored free organization** for users on your free tier: Neon covers its infrastructure costs, so your free tier stays free
- **Higher rate limits** for the Management API and the Data API
- **Up to $25K in credits** for platforms not in the [Startup Program](/startups), and a shared Slack channel with the Neon team

See the [Agent Plan docs](/docs/introduction/agent-plan) for the full comparison with Scale.

<MegaLink tag="Pricing designed for agent platforms" title="The Agent Plan gives you everything you need, from early launch to millions of active databases." url="/programs/agents" />

To build the integration, start with:

- [AI agent integration guide](/docs/guides/ai-agent-integration): provision per-user projects, handle upgrades, and implement versioning
- [Database versioning with snapshots](/docs/ai/ai-database-versioning): checkpoints and restores without changing the connection string
- [Neon for platforms](/docs/guides/platform-integration-overview): the project-per-user model and how to manage a fleet
- [Claimable database integration guide](/docs/workflows/claimable-database-integration): let users take ownership of what your agent built
- [Neon API reference](/docs/reference/api) and [TypeScript SDK](/docs/reference/typescript-sdk)

## See it in action: agent platforms on Neon

| Customer                                                                                      | Result                                                                                                                                                                                         | Neon products                         |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases)     | Manages more than 300,000 Postgres databases, one project per end user, and one engineer runs the fleet                                                                                        | Lakebase Postgres, Neon API           |
| [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) | Manages more than 10,000 databases for coding agents, with new projects provisioned within a second                                                                                            | Lakebase Postgres, Neon API, branches |
| [QwikBuild](/blog/inside-qwikbuild-neon-powered-architecture)                                 | More than 15,000 creators have built apps, each with its own isolated Postgres database                                                                                                        | Lakebase Postgres, Neon API           |
| [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user)                  | Deploys thousands of new databases per day, including for free users, without hiring engineers to manage them                                                                                  | Lakebase Postgres, scale to zero      |
| [Ideavo](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it)      | Has provisioned thousands of databases that users can claim, and nobody on the team spends time managing them                                                                                  | Lakebase Postgres, claimable projects |
| [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon)                    | Agents deploy their own isolated backend mid-task in around a second, with no person in the path                                                                                               | Lakebase Postgres, Neon API           |
| [Replit](/blog/neon-replit-integration)                                                       | Added Postgres for millions of users, with scale to zero for apps that only get episodic use                                                                                                   | Lakebase Postgres, scale to zero      |
| [Vapi](/blog/vapi-voice-agents-neon)                                                          | Runs all its business-critical Postgres workloads on Neon to absorb voice-agent spikes of thousands of concurrent calls                                                                        | Lakebase Postgres, autoscaling        |
| [Zillow](https://www.databricks.com/customers/zillow/lakebase)                                | Uses Lakebase as persistent memory for its AI Mode agent, with one Postgres store for live conversations and offline evaluation                                                                | Lakebase Postgres on Databricks       |
| [DXC Technology](https://www.databricks.com/customers/dxc/lakebase)                           | Runs a GenAI competency agent for 130,000 consultants, with Lakebase storing its data, model outputs, and logs; processing for 1,000 consultants dropped from about 2 hours to about 7 minutes | Lakebase Postgres on Databricks       |

<QuoteBlock quote="We’ve been able to manage 300K+ Postgres databases via the Neon API. It saved us a tremendous amount of time and engineering effort." author="himanshu-bhandoh" role="Software Engineer at Retool" />

More stories from [Anything](/blog/from-idea-to-full-stack-app-in-one-conversation-with-create), [Riff](/blog/riff-neon-integration), [Dyad](/blog/dyad-brings-postgres-to-local-ai-app-building-powered-by-neon), and [xpander.ai](/blog/xpander-ai-agents-slack-neon-backend) are in [case studies](/case-studies). Lakebase Postgres runs on both Neon and Databricks. Rows marked "on Databricks" come from [enterprise case studies](https://www.databricks.com/customers?platform=2863) on databricks.com.

## Frequently asked questions

<Faq>

<FaqItem question="What is the best backend for an AI app builder or agent platform?">
One that can create a full backend per generated app through an API, cheaply enough to do it for every user. Neon provisions a project in about a second, scales idle apps to zero, and can add auth, file storage, functions, and model access to each one. See [Best backend for app-builder and agent platforms](/faqs/best-backend-app-builder-agent-platforms).
</FaqItem>

<FaqItem question="Which Postgres is best for giving each agent session its own database?">
A serverless Postgres where creating a database is an API call and idle databases cost almost nothing. On Neon, each database is a lightweight project or branch on shared copy-on-write storage, and its compute scales to zero when the session ends. See [Best Postgres for AI agent platforms](/faqs/best-postgres-services-ai-agent-platforms) and [Programmatic provisioning for AI agents](/faqs/postgres-database-services-ai-provisioning).
</FaqItem>

<FaqItem question="How fast can an agent create a Neon database?">
About a second through the Neon API. Specific provisions new projects within a second, and Skydive agents deploy their own backend mid-task in around a second. See [Postgres for AI coding agents](/faqs/postgres-databases-ai-coding-agents).
</FaqItem>

<FaqItem question="How much does it cost to run thousands of mostly idle databases?">
Compute isn't billed while a database is scaled to zero, so idle apps only pay for the storage they keep. On the Agent Plan, compute starts at $0.106 per CU-hour, and Neon sponsors a free organization for your free-tier users. See the [Agent Plan](/programs/agents).
</FaqItem>

<FaqItem question="Can an agent provision a backend before the user signs up?">
Yes. Create the project on your organization, let the agent build the app, then send the user a claim URL. They take ownership and keep the same connection string. The transfer API is in private preview. See [How an AI agent provisions a backend before sign-up](/faqs/how-ai-agent-provisions-backend-before-signup).
</FaqItem>

<FaqItem question="How do I give vibe coders undo and version history?">
Use branches and snapshots. Save a snapshot before each agent change, test migrations on a branch, and restore to any earlier point in the history window, all without changing the app's connection string. See [Database versioning with snapshots](/docs/ai/ai-database-versioning).
</FaqItem>

<FaqItem question="Does each generated app get auth and file storage too?">
It can. Each Neon project can turn on Managed Better Auth, Object Storage buckets, Functions, the AI Gateway, the Data API, and Realtime. Users, sessions, and files branch with the database. See [Where AI agents should store generated files](/faqs/where-ai-agents-store-generated-files).
</FaqItem>

<FaqItem question="Where should an AI agent run long tool loops or an MCP server?">
On a backend that doesn't cut off requests after a few seconds. Neon Functions can start responding within 15 minutes and keep streaming, and run next to the database. See [Best backend for long-running AI agents](/faqs/best-backend-ai-agents-long-running-streaming) and [Best backend for an MCP server](/faqs/best-backend-mcp-server).
</FaqItem>

<FaqItem question="How do I keep model API keys out of generated apps?">
Give each app the AI Gateway credential for its own Neon project instead of a provider key, so no app holds your Anthropic, OpenAI, or Google keys. Usage lands on your Neon invoice at provider rates with zero markup. See [Keep LLM API keys out of preview deployments and CI](/faqs/keep-llm-api-keys-out-of-preview-deployments-ci).
</FaqItem>

<FaqItem question="How is this different from Neon for Platforms?">
[Neon for Platforms](/platforms) covers any product that embeds Postgres or a backend for its users, such as developer tools and hosting providers. This page focuses on AI app builders and agents. Both use the same Neon API and project-per-user model.
</FaqItem>

</Faq>

<CTA title="Prefer a claimable flow?" description="Let your users deploy a Neon project in seconds, use it immediately through its connection string, and claim it later." theme="column" buttonText="Explore this route" buttonUrl="/claimable-neon" linkText="See a case study" linkUrl="/blog/netlify-db-powered-by-neon" />
