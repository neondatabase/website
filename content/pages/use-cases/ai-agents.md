---
title: 'The Backend for AI Agent Platforms and App Builders'
subtitle: Give each generated app its own Postgres database in about a second. Add auth, files, functions, and model access through the Neon API.
hero:
  label: Use cases
  image: /images/pages/use-cases/ai-agents.svg
  animation: ai-agents
  imageWidth: 656
  imageHeight: 544
  minHeight: 736
  alt: A generated app calls the Neon API, which creates a Neon project with Postgres, auth, files, functions, and models in about a second
  buttonText: Explore the Agent Plan
  buttonUrl: '/programs/agents'
summary: >-
  AI agent platforms and app builders can use the Neon API to give each
  generated app its own backend. Start with Lakebase Postgres, then add
  auth, storage, functions, and model access. Use branches for previews,
  snapshots for database checkpoints, and project transfers for handoff.
  Specific manages more than 10,000 databases for coding agents.
enableTableOfContents: true
seo:
  title: 'Backend for AI Agent Platforms and App Builders | Neon'
  description: >-
    Give each AI-generated app its own backend through the Neon API.
    Provision Postgres in about a second, then add auth, storage, functions,
    and model access.
updatedOn: '2026-12-15T16:07:21.292Z'
image: '/images/social-previews/use-cases/ai-agents-hero.jpg'
---

[AI app builders](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it) can give each generated app its own backend without asking users to sign up for another service. Your platform creates a project through the [Neon API](/docs/reference/api), gets a [Lakebase Postgres](/lakebase) database in about a second, and enables the services the app needs.

Use a separate project for each app or tenant. For a temporary preview or [coding agent session](/use-cases/branching-workflows), branch the existing project instead.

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

| Agent platforms                    | How it works on Neon                                                                                                                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**                  | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/platforms), from [Databricks](/blog/neon-and-databricks)                                                                         |
| **[Agent Plan](/programs/agents)** | Unlimited projects, up to 1,000 branches per project, compute from $0.106 per CU-hour, higher API rate limits, a sponsored free tier, and up to $25K in credits for eligible platforms                                                                                    |
| **Time to provision**              | About a second through the API for [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) and [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon)                                                           |
| **What each backend can include**  | [Lakebase Postgres](/lakebase), [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions and Function Triggers](/functions), [AI Gateway](/ai-gateway), the [Data API](/docs/data-api/overview), and [Realtime](/docs/realtime/overview) (public beta) |
| **Cost when an app is idle**       | [Suspended compute](/docs/introduction/scale-to-zero) costs nothing. Storage still bills. Compute resumes within a few hundred milliseconds.                                                                                                                              |
| **Checkpoints and undo**           | [Database versioning](/docs/ai/ai-database-versioning) with branches, snapshots, and instant restore                                                                                                                                                                      |
| **Handing an app to its user**     | [Transfer a project from your organization](/docs/workflows/claimable-database-integration) (private preview) or use [Claimable Neon](/claimable-neon)                                                                                                                    |
| **Fleet control**                  | Quotas, usage metrics, and ownership transfers per project through the [API](/docs/reference/api) and [TypeScript SDK](/docs/reference/typescript-sdk)                                                                                                                    |
| **Interfaces**                     | Postgres, the S3 API, Better Auth, PostgREST-compatible REST, and OpenAI-compatible and Anthropic Messages model APIs                                                                                                                                                     |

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

See more [Neon customer stories](/case-studies). Lakebase Postgres runs on Neon and Databricks. Rows marked “on Databricks” link to [enterprise case studies](https://www.databricks.com/customers?platform=2863).

## How agent platforms use Neon

### One backend per generated app

[Riff](/blog/riff-neon-integration) creates a project with Managed Better Auth for every new app. [QwikBuild](/blog/inside-qwikbuild-neon-powered-architecture) provisions one isolated project per app for more than 15,000 creators. [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) assigns each new user a project from a pre-created pool.

Compute [scales to zero](/docs/introduction/scale-to-zero) for idle apps and [autoscales](/docs/introduction/autoscaling) for busy ones. Use the [Neon MCP server](/docs/ai/neon-mcp-server) to give coding agents access to project and branch operations.

<QuoteBlock quote="We were getting ready to hire dedicated engineers just to manage and scale Zite Database. With Neon, we didn’t need to do that – we were able to give every end user their own database, including on the free plan" author="dominic-whyte" role="Co-founder at Zite" />

### Let users claim their backend

[Ideavo](/blog/the-agent-builds-the-app-the-user-claims-the-database-how-ideavo-does-it) and [Netlify DB](/blog/netlify-db-powered-by-neon) let users start before they have a Neon account. With a [transfer request](/docs/workflows/claimable-database-integration) (private preview), your organization owns the project until the user claims it. The connection string works until the user resets the password.

With [Claimable Neon](/docs/reference/claimable-neon), the agent can start without an account. Unclaimed projects expire after 72 hours. Starting a claim revokes the database password, so the app needs a new `DATABASE_URL`.

### Agents that create their own infrastructure

Some agents need durable state of their own: memory, tool configuration, session history, or a database to work in. [Skydive](/blog/inside-skydive-building-virtual-coworkers-powered-by-neon) agents create a Neon project mid-task and receive the pooled connection string as `DATABASE_URL`, and most of those databases stay at 0.25 CU (≈1 GB RAM). [xpander.ai](/blog/xpander-ai-agents-slack-neon-backend) provisions a Neon project per tenant for agent memory, tool configuration, and session history. Long-running [Functions](/docs/compute/functions/overview) give those agents a place to run tool loops next to their data, and [Function Triggers](/docs/compute/functions/triggers/overview) run them on a schedule, even while the database is scaled to zero.

### Version history and previews for generated apps

Branches turn an app's history into something users can browse. [Anything](/blog/from-idea-to-full-stack-app-in-one-conversation-with-create) generates each schema migration and applies it to a branch first. [Dyad](/blog/dyad-brings-postgres-to-local-ai-app-building-powered-by-neon) writes app edits to a development branch and uses the branching and instant restore APIs for undo. [Replit](/blog/replit-app-history-powered-by-neon-branches) builds app history on branches, and [Specific](/blog/how-specific-provisions-thousands-of-databases-for-coding-agents-using-neon) gives every pull request a full-stack preview on its own branch.

<QuoteBlock quote="The speed of provisioning and serverless scale-to-zero of Neon is critical for us" author="dhruv-amin" role="Co-founder at Anything" />

## What's in each backend

### Lakebase Postgres

[Lakebase Postgres](/docs/postgres/overview) is the core of every Neon backend: Postgres with [separate compute and storage](/docs/introduction/architecture-overview), with [autoscaling](/docs/introduction/autoscaling), [scale to zero](/docs/introduction/scale-to-zero), [branching](/docs/introduction/branching), and [connection pooling](/docs/connect/connection-pooling) for up to 10,000 pooled connections per compute. Use standard Postgres drivers and ORMs, plus [supported extensions](/docs/extensions/pg-extensions) such as [pgvector](/docs/extensions/pgvector) for agent memory and retrieval.

### Managed Better Auth

[Managed Better Auth](/docs/auth/overview) is Better Auth, run by Neon, with users and sessions stored in the app's own database. It issues JWTs your agent or frontend can use with the [Data API](/docs/data-api/overview) and row-level security, and branches get their own users and sessions, so preview and agent environments never touch production sign-ins.

<QuoteBlock quote="Our AI agent can now create, manage, and debug the entire stack, not just code." author="martin-skow-røed" role="CTO and co-founder of Riff" />

### Data API

The [Data API](/docs/data-api/get-started) exposes each database and every branch as a PostgREST-compatible REST endpoint, so a generated frontend or an agent can query over HTTPS without a driver. It's a [Rust re-implementation of PostgREST that runs in the Neon proxy fleet](/blog/a-postgrest-compatible-data-api-now-on-neon), built to serve thousands of databases from shared infrastructure.

### Object Storage

[Object Storage](/docs/storage/overview) gives apps S3-compatible buckets for uploads, attachments, and generated images. A preview branch inherits the parent's files. [Restoring Postgres doesn't roll back files](/docs/storage/buckets#bucket-branching).

### Functions and Function Triggers

[Functions](/docs/compute/functions/overview) deploy Node.js code onto a Neon branch, in the same region as the database, with `DATABASE_URL` and the Object Storage and AI Gateway credentials injected. They must start responding within 15 minutes and can then keep streaming while data flows, which fits agent loops, MCP servers, webhooks, and WebSockets. [Function Triggers](/docs/compute/functions/triggers/overview) run a function on a cron schedule or when a file lands in a bucket. Each branch runs its own copy of each function at its own URL.

### AI Gateway

The [AI Gateway](/docs/ai-gateway/overview) gives each project one Neon credential for models from Anthropic, OpenAI, Google, and open-weight labs, so you don't hand out provider keys per app. Point your SDK at the branch endpoint and pay provider rates with zero markup using [prepaid credits](/docs/ai-gateway/prepaid-credits).

### Realtime (public beta)

[Realtime](/docs/realtime/overview) turns a SQL query into a live query, so a generated app's UI updates when the data changes, including joins and aggregates. It runs inside Postgres, so there's no extra service to provision per app.

## The Agent Plan

Platforms on Scale can [apply for the Agent Plan](/programs/agents). Compute starts at $0.106 per CU-hour, compared with $0.222 on Scale. Neon can sponsor a separate organization for free-tier users. Platforms outside the [Startup Program](/startups) can qualify for up to $25K in credits. [Compare Agent and Scale](/docs/introduction/agent-plan#agent-vs-scale).

The [AI agent integration guide](/docs/guides/ai-agent-integration) covers provisioning, version history, and upgrades. For other ways to embed Postgres, see the [platform integration overview](/docs/guides/platform-integration-overview).

## Frequently asked questions

<Faq>

<FaqItem question="What is the best backend for an AI app builder or agent platform?">
One that can create a full backend per generated app through an API, cheaply enough to do it for every user. Neon provisions a project in about a second, scales idle apps to zero, and can add auth, file storage, functions, and model access to each one. See [Best backend for app-builder and agent platforms](/faqs/best-backend-app-builder-agent-platforms).
</FaqItem>

<FaqItem question="Which Postgres is best for giving each agent session its own database?">
A serverless Postgres where creating a database is an API call and idle databases cost almost nothing. On Neon, each database is a lightweight project or branch on shared copy-on-write storage, and its compute can scale to zero after a period of inactivity. See [Best Postgres for AI agent platforms](/faqs/best-postgres-services-ai-agent-platforms) and [Programmatic provisioning for AI agents](/faqs/postgres-database-services-ai-provisioning).
</FaqItem>

<FaqItem question="How fast can an agent create a Neon database?">
About a second through the Neon API. Specific provisions new projects within a second, and Skydive agents deploy their own backend mid-task in around a second. See [Postgres for AI coding agents](/faqs/postgres-databases-ai-coding-agents).
</FaqItem>

<FaqItem question="How much does it cost to run thousands of mostly idle databases?">
Compute isn't billed while a database is scaled to zero, so idle apps only pay for the storage they keep. On the Agent Plan, compute starts at $0.106 per CU-hour, and Neon sponsors a free organization for your free-tier users. See the [Agent Plan](/programs/agents).
</FaqItem>

<FaqItem question="Can an agent provision a backend before the user signs up?">
Yes. Use a [transfer request](/docs/workflows/claimable-database-integration) from your organization (private preview) or [Claimable Neon](/docs/reference/claimable-neon) for a project that starts without an account. The two flows handle passwords differently. See [How an AI agent provisions a backend before sign-up](/faqs/how-ai-agent-provisions-backend-before-signup).
</FaqItem>

<FaqItem question="How do I give vibe coders undo and version history?">
Test migrations on [branches](/docs/introduction/branching). Take a [snapshot](/docs/ai/ai-database-versioning) of the root branch before a change, or use [instant restore](/docs/postgres/backup-restore/branch-restore) within the history window. Restoring the database leaves Object Storage files unchanged.
</FaqItem>

<FaqItem question="Does each generated app get auth and file storage too?">
It can. Each Neon project can turn on Managed Better Auth, Object Storage buckets, Functions, the AI Gateway, the Data API, and Realtime. Users, sessions, and files branch with the database. See [Where AI agents should store generated files](/faqs/where-ai-agents-store-generated-files).
</FaqItem>

<FaqItem question="Where should an AI agent run long tool loops or an MCP server?">
On a backend that doesn't cut off requests after a few seconds. Neon Functions run next to the database and can keep streaming while data flows if they start responding within 15 minutes. See [Best backend for long-running AI agents](/faqs/best-backend-ai-agents-long-running-streaming) and [Best backend for an MCP server](/faqs/best-backend-mcp-server).
</FaqItem>

<FaqItem question="How do I keep model API keys out of generated apps?">
Give each app the AI Gateway credential for its own Neon project instead of a provider key, so no app holds your Anthropic, OpenAI, or Google keys. Usage draws on prepaid credits at provider rates with zero markup. See [Keep LLM API keys out of preview deployments and CI](/faqs/keep-llm-api-keys-out-of-preview-deployments-ci).
</FaqItem>

<FaqItem question="How is this different from Neon for Platforms?">
[Neon for Platforms](/platforms) covers any product that embeds Postgres or a backend for its users, such as developer tools and hosting providers. This page focuses on AI app builders and agents. Both use the same Neon API and project-per-user model.
</FaqItem>

</Faq>

<CTA title="Prefer a claimable flow?" description="Let your users deploy a Neon project in seconds, use it immediately through its connection string, and claim it later." theme="column" buttonText="Explore this route" buttonUrl="/claimable-neon" linkText="See a case study" linkUrl="/blog/netlify-db-powered-by-neon" />
