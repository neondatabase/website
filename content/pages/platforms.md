---
title: 'Embedded Postgres and Backends for Platforms'
subtitle: Give every user, workspace, or generated app its own Postgres database, or a full backend, through the Neon API
hero:
  label: Platforms
  image: /images/pages/use-cases/platforms.svg
  animation: platforms
  imageWidth: 576
  imageHeight: 225
  panel: true
  panelPaddingY: 97.5
  minHeight: 736
  alt: Users, workspaces, and generated apps on your platform each get a Neon project with Postgres or a full backend through the Neon API
  buttonText: Get started
  buttonUrl: '/docs/guides/platform-integration-overview'
summary: >-
  Platforms can embed a Postgres database or a full backend per user,
  workspace, or generated app. Use the Neon API to provision projects,
  set per-tenant quotas, and track usage for billing. Hand off ownership
  with a claim link or connect existing Neon accounts with OAuth.
  Retool manages more than 300,000 databases through the Neon API.
enableTableOfContents: true
seo:
  title: 'Embedded Postgres and Backends for Platforms | Neon'
  description: >-
    Give each user or workspace an isolated Postgres database or a full
    backend. Use the Neon API to set quotas and track usage per tenant.
updatedOn: '2026-12-15T16:07:21.292Z'
image: '/images/social-previews/use-cases/platforms-hero.jpg'
---

Embedded Postgres lets you offer a database inside your product, under your brand and pricing. Create a [Neon project](/docs/manage/projects) per user or workspace through the [Neon API](/docs/reference/api). Each tenant gets an isolated [Lakebase Postgres](/lakebase) database and connection string. You set quotas and meter usage without running the database fleet.

<LogosSection containerClassName='py-3' logos={[
'retool',
'replit',
'encore',
'hasura',
]} />

<QuoteBlock quote="We’ve been able to manage 300K+ Postgres databases via the Neon API. It saved us a tremendous amount of time and engineering effort." author="himanshu-bhandoh" role="Software Engineer at Retool" link="/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases" />

| Platform                                                                                  | Result                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Retool](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) | Manages more than 300,000 Postgres databases, one project per end user, and one engineer runs the fleet                                                                                 |
| [Retool on Databricks](https://www.databricks.com/customers/retool/lakebase)              | Runs more than 1 million Lakebase databases for Retool Database, one per customer organization, with 80% lower annual operating costs and provisioning cut from minutes to milliseconds |
| [Zite](/blog/how-zite-provisions-isolated-postgres-databases-for-every-user)              | Deploys thousands of new databases per day, including for free users, without hiring engineers to manage them                                                                           |
| [Replit](/blog/neon-replit-integration)                                                   | Added Postgres for millions of users, with scale to zero for apps that only get episodic use                                                                                            |
| [Netlify DB](/blog/netlify-db-powered-by-neon)                                            | Provisions Postgres from a Netlify project in one click or one CLI command, with no sign-up, through the claimable database flow                                                        |
| [Koyeb](https://www.koyeb.com/docs/databases#database-instance-types)                     | Defines compute, storage, write, and data transfer limits per database instance type with Neon quotas                                                                                   |
| [Encore](/blog/where-agents-meet-infrastructure-encore-leap-and-neon)                     | Gives every preview environment a branch with its data in place, so teams validate migrations and API changes end to end                                                                |
| [Strapi](/blog/meet-fimo-ai-the-ai-native-cms-from-strapi)                                | Runs two branches per Fimo app, one for development and one for production, and uses snapshots for promotion and rollback                                                               |

More stories are in [case studies](/case-studies). Lakebase Postgres runs on both Neon and Databricks. Rows marked "on Databricks" come from [enterprise case studies](https://www.databricks.com/customers?platform=2863) on databricks.com.

| Embedded Postgres              | How it works on Neon                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**              | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/use-cases/ai-agents), from [Databricks](/blog/neon-and-databricks)                                                               |
| **Tenancy model**              | [One project per user, workspace, or app](/docs/guides/multitenancy), each with its own Postgres database and connection string                                                                                                                                           |
| **Time to provision**          | About a second through the [Neon API](/docs/reference/api) or [TypeScript SDK](/docs/reference/typescript-sdk)                                                                                                                                                            |
| **Cost when a tenant is idle** | Compute scales to zero after 5 minutes by default and isn't billed while suspended. Storage still bills. Resumes within a few hundred milliseconds                                                                                                                        |
| **Per-tenant limits**          | [Set quotas](/docs/guides/consumption-limits) for active time, compute time, writes, transfer, and branch size                                                                                                                                                            |
| **Usage for billing**          | [Consumption metrics](/docs/guides/consumption-metrics) per project and per branch, hourly, daily, or monthly                                                                                                                                                             |
| **Beyond the database**        | [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions and Function Triggers](/functions), the [Data API](/docs/data-api/overview), [AI Gateway](/ai-gateway), and [Realtime](/docs/realtime/overview) (public beta), on the same project and branch |
| **Integration paths**          | [Embedded through the API](#embedded-postgres-through-the-neon-api), [claimable databases](#claimable-databases-with-no-sign-up), [OAuth](#oauth-for-existing-neon-accounts), and the [AI agent integration](#ai-agent-and-app-builder-platforms)                         |

## From Postgres to an entire backend

You can add services to the same project and branch without changing how you provision each tenant:

- [Managed Better Auth](/docs/auth/overview): Better Auth, run by Neon, with users and sessions stored in each tenant's own database
- [Object Storage](/docs/storage/overview): S3-compatible buckets per project that branch with the database
- [Functions](/docs/compute/functions/overview): long-running Node.js code deployed next to each tenant's data, with [Function Triggers](/docs/compute/functions/triggers/overview) for cron jobs and new uploads
- [Data API](/docs/data-api/get-started): a PostgREST-compatible REST endpoint for every database and branch
- [AI Gateway](/docs/ai-gateway/overview): one Neon credential per project for models from Anthropic, OpenAI, Google, and open-weight labs, at provider rates with zero markup
- [Realtime](/docs/realtime/overview) (public beta): live SQL queries without a separate realtime service

You add only the pieces each product needs, through the API or a [`neon.ts`](/docs/reference/neon-ts) file per project, and the same quotas, usage metrics, and claim flows keep applying.

## Four ways to embed Postgres in your product

There are four integration paths. Pick the one that matches who owns the Neon project and whether your users have a Neon account:

| Path                                                         | Best for                                                                | Who owns the project                    | User needs a Neon account? |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------- | -------------------------- |
| [Embedded Postgres](#embedded-postgres-through-the-neon-api) | SaaS and developer platforms that offer Postgres as a feature           | You                                     | No                         |
| [Claimable databases](#claimable-databases-with-no-sign-up)  | Plugins, CLIs, and platforms that want instant Postgres with no sign-up | Depends on the claim flow               | Only to claim it           |
| [OAuth](#oauth-for-existing-neon-accounts)                   | Tools that manage or monitor existing Neon accounts                     | The user                                | Yes                        |
| [AI agent integration](#ai-agent-and-app-builder-platforms)  | AI app builders and codegen platforms                                   | You, with optional transfer to the user | No                         |

The [platform integration guide](/docs/guides/platform-integration-overview) includes a decision tree.

### Embedded Postgres through the Neon API

You create one Neon project per user through the [Neon API](/docs/reference/api) or [TypeScript SDK](/docs/reference/typescript-sdk), store its connection string, and manage it on the user's behalf. Project creation returns in under a second, every user's data is isolated, and you set per-user limits and track usage for billing. This is how Retool, Zite, and Koyeb run their fleets.

<DetailIconCards>

<a href="/docs/guides/embedded-postgres" description="Provision and manage a Postgres database per user" icon="import">Embedded Postgres guide</a>

<a href="/docs/guides/consumption-limits" description="Set per-user quotas for your free and paid tiers" icon="transactions">Consumption limits</a>

<a href="/docs/reference/api" description="Create projects, set quotas, and read usage" icon="database">Neon API reference</a>

</DetailIconCards>

### Claimable databases with no sign-up

Users can start without a Neon account and claim their project later. The two flows have different expiration and credential rules:

- **[Transfer requests from your organization](/docs/workflows/claimable-database-integration)** (private preview): you own the project until the user claims it. The link expires after 24 hours by default. Claiming doesn't change the database password, so ask the user to reset it and update `DATABASE_URL` afterward.
- **[Claimable Neon](/docs/reference/claimable-neon)**: unclaimed projects expire after 72 hours. Create one without an account through `npx neon@latest claim create` or the API. Starting a claim revokes the database password, so the app needs a new `DATABASE_URL`.

This fits framework plugins and CLI tools, demo and trial environments, educational platforms handing out databases to students, and SaaS products that want deferred account creation. [Netlify DB](/blog/netlify-db-powered-by-neon) uses it to provision Postgres from a Netlify project in one click or one CLI command:

<video autoPlay playsInline muted loop width="704" height="400" style={{ marginLeft: 0, marginRight: 'auto', width: '100%', height: 'auto' }}>

  <source src="https://cdn.neonapi.io/public/videos/pages/blog/netlify-db-powered-by-neon/netlify-db-clip-449bd1a2.mp4" type="video/mp4" />
</video>

_Netlify DB provisioning a Postgres database from a Netlify project, powered by Neon's claimable database flow. [Read the launch post](/blog/netlify-db-powered-by-neon)._

<DetailIconCards>

<a href="/docs/workflows/claimable-database-integration" description="Create a project, issue a transfer request, and hand off ownership" icon="import">Claimable database guide</a>

<a href="/docs/reference/claimable-neon" description="Instant Neon projects with no account, claimed later" icon="transactions">Claimable Neon reference</a>

</DetailIconCards>

### OAuth for existing Neon accounts

If your users already have Neon accounts, use OAuth to act on their behalf with their permission. Your app creates, reads, and modifies their projects within the scopes they grant, and they keep full ownership. This fits database management tools, monitoring platforms, and CI/CD integrations. [Hasura Cloud](https://hasura.io/) uses OAuth to provision Neon databases from Hasura projects.

<DetailIconCards>

<a href="/docs/guides/oauth-integration" description="Request scopes and act on a user's Neon account" icon="check">OAuth integration guide</a>

<a href="https://github.com/neondatabase/neon-branches-visualizer" description="A working OAuth integration you can run" icon="github">Example OAuth app</a>

</DetailIconCards>

### AI agent and app-builder platforms

If your agents create an app, and a backend, for every prompt, use the agent integration. It adds database versioning with snapshots and branches, transfers between your free and paid organizations, and the [Agent Plan](/programs/agents) pricing. See [Neon for AI agent platforms](/use-cases/ai-agents) for the full picture.

<DetailIconCards>

<a href="/docs/guides/ai-agent-integration" description="Provision per-user projects and implement versioning" icon="openai">AI agent integration guide</a>

<a href="/docs/introduction/agent-plan" description="Unlimited projects and a sponsored free tier" icon="database">Agent Plan</a>

<a href="/docs/ai/ai-database-versioning" description="Checkpoints and restores without changing the connection string" icon="branching">Database versioning</a>

</DetailIconCards>

## Running a database per tenant

### Provisioning and idle costs

On the [lakebase architecture](/docs/introduction/architecture-overview), compute starts on demand against shared storage. Create a project at sign-up in about a second, or assign one from a pool as Retool does.

By default, idle computes [scale to zero](/docs/introduction/scale-to-zero) after 5 minutes and resume within a few hundred milliseconds on the next query. You pay for storage but not suspended compute. That makes a [database per user](/docs/guides/multitenancy) practical even on your free tier.

<QuoteBlock quote="We were getting ready to hire dedicated engineers just to manage and scale Zite Database. With Neon, we didn’t need to do that. We were able to give every end user their own database, including on the free plan" author={{ name: 'Dominic Whyte', company: 'Co-founder at Zite' }} link="/blog/how-zite-provisions-isolated-postgres-databases-for-every-user" />

### Isolation and scaling

Choose an [AWS region](/docs/introduction/regions) for each tenant's project. Set [autoscaling limits](/docs/introduction/autoscaling) per compute and use a [pooled endpoint](/docs/connect/connection-pooling) for up to 10,000 client connections per compute. One tenant's connections don't count against another's.

Each tenant gets [high availability](/docs/introduction/high-availability), [branching](/use-cases/branching-workflows) for previews, and [instant restore](/docs/postgres/backup-restore/branch-restore) for recovery without rolling back other tenants.

<MegaLink tag="Case Study" title="Retool uses the Neon API to manage over 300,000 databases with just one engineer, handling everything from provisioning to quota enforcement." url="/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases" />

### Quotas for your own free and paid tiers

Platforms that ship free, pro, and enterprise tiers need hard caps per user, not just observability. Neon exposes those caps on the project itself through the `quota` object on [Create project](/docs/reference/api/projects/create-project) and [Update project](/docs/reference/api/projects/update-project). Set them when you provision a tenant, then raise or lower them when the user changes plan, without downtime.

| Quota                  | Scope                          | What it caps                                                             |
| ---------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| `active_time_seconds`  | Project, per billing period    | How long computes can stay active, excluding idle scale-to-zero time     |
| `compute_time_seconds` | Project, per billing period    | CPU-seconds across all computes in the project, weighted by compute size |
| `written_data_bytes`   | Project, per billing period    | Total data written across all branches                                   |
| `data_transfer_bytes`  | Project, per billing period    | Egress through the Neon proxy                                            |
| `logical_size_bytes`   | Branch, lifetime of the branch | Blocks writes on that branch when exceeded. Reads still work.            |

You can also size each endpoint from the same API surface, as project defaults, on branch create, or when creating or updating an endpoint.

| Setting                    | What it controls                                          |
| -------------------------- | --------------------------------------------------------- |
| `autoscaling_limit_min_cu` | Minimum compute size when the endpoint wakes              |
| `autoscaling_limit_max_cu` | Hard ceiling for autoscaling under load                   |
| `suspend_timeout_seconds`  | How long an idle endpoint stays warm before scale-to-zero |

When a user upgrades, raise the quotas and autoscaling limits for their tier. A quota of `0` removes that limit. An update replaces the entire `quota` object, so [include the limits you want to keep](/docs/guides/consumption-limits#update-an-existing-project).

<MegaLink tag="Case Study" title="Koyeb’s Database Instance Types show how to use Neon’s quota controls to define compute, storage, write, and data transfer limits per plan." url="https://www.koyeb.com/docs/databases#database-instance-types" />

### Usage data for billing your users

Platforms that bill their own users, or that need to watch a large fleet, get invoice-aligned consumption data from the Neon API. The v2 consumption endpoints return the same line items Neon bills on, at hourly, daily, or monthly granularity, without waking suspended computes when you poll.

| Endpoint              | Path                                   | What it returns                                                                | Plan availability                |
| --------------------- | -------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------- |
| Project metrics       | `GET /consumption_history/v2/projects` | Usage-based metrics per project, cursor-paginated across the org               | Launch, Scale, Agent, Enterprise |
| Branch metrics (beta) | `GET /consumption_history/v2/branches` | The same usage-based metrics broken down by branch across one or more projects | Launch, Scale, Agent, Enterprise |

Use project metrics for billing. Branch metrics help attribute usage to previews and CI runs, but omit snapshot storage, Object Storage volume, and extra branch counts.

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

[Query consumption metrics](/docs/guides/consumption-metrics) by project or branch, or paginate through your fleet. Data refreshes about every 15 minutes. Request hourly data for the last 7 days, daily for 60 days, or monthly for a year.

<QuoteBlock quote="Our users were asking for preview environments that already had their data in place. Neon’s branching was exactly what we needed: it lets us copy databases very quickly so teams can validate changes end to end immediately" author={{ name: 'Marcus Kohlberg', company: 'Founder at Encore' }} link="/blog/where-agents-meet-infrastructure-encore-leap-and-neon" />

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
Use [project consumption metrics](/docs/guides/consumption-metrics) for invoice line items. Branch metrics break down usage within a project but exclude snapshot storage, Object Storage volume, and extra branches. Polling doesn't wake suspended computes.
</FaqItem>

<FaqItem question="Can I give each user auth, file storage, and functions too?">
Yes. Each project can add Managed Better Auth, Object Storage, Functions and Function Triggers, the Data API, the AI Gateway, and Realtime (public beta), on the same project and branch as the database. You keep the same provisioning model and quotas.
</FaqItem>

<FaqItem question="Can users get a database without signing up for Neon?">
Yes. You can host a project in your organization and [transfer it later](/docs/workflows/claimable-database-integration) (private preview), or use [Claimable Neon](/docs/reference/claimable-neon) without an account. Only the latter has a 72-hour expiration for unclaimed projects.
</FaqItem>

<FaqItem question="Can users connect their existing Neon accounts instead?">
Yes. Use the [OAuth integration](/docs/guides/oauth-integration) to act on a user's own Neon account with their permission, instead of hosting the project on yours. The [platform integration overview](/docs/guides/platform-integration-overview) compares the embedded, claimable, and OAuth paths.
</FaqItem>

<FaqItem question="Is there a plan for platforms that create many projects?">
Platforms that provision projects for AI-generated apps or agents can apply for the [Agent Plan](/programs/agents), with unlimited projects, Launch-rate compute, and a sponsored free tier. For other platforms, [talk to us](/contact-sales) about volume and limits.
</FaqItem>

<FaqItem question="What is the best database for a platform that gives each user their own Postgres?">
One where creating a database is an API call, idle databases cost almost nothing, and you can cap and meter each one. Neon provisions a project in about a second, scales idle computes to zero, and exposes per-project quotas and invoice-aligned usage metrics, which is why Retool, Zite, Replit, and Koyeb build on it.
</FaqItem>

<FaqItem question="How fast can I create a database for a new user?">
About a second. A new Neon project is a pointer into shared, copy-on-write storage plus a compute that starts on demand, so there's no instance to size or wait for. You can create it the moment a user signs up, or keep a pool of pre-created projects as Retool does.
</FaqItem>

<FaqItem question="How do I offer a free tier on my platform without losing money?">
Combine scale to zero with quotas. Idle free users only cost storage, because their computes suspend after 5 minutes by default. Per-project quotas on active time, compute time, data written, data transfer, and branch size cap what each free user can consume. Zite gives every end user their own database, including on its free plan.
</FaqItem>

<FaqItem question="What happens when a user hits their quota?">
Neon suspends a project's computes until the next billing period or until you raise the quota. A [branch size quota](/docs/guides/consumption-limits#branch-size-quota) only blocks writes on that branch. Reads still work, and the limit doesn't reset each month.
</FaqItem>

<FaqItem question="How do I move a user to a higher tier?">
Update the project's quotas and its compute's autoscaling limits through the [Update project](/docs/reference/api/projects/update-project) API. The change applies without downtime, and you can set a quota to `0` to remove the limit.
</FaqItem>

<FaqItem question="Will I run into connection limits with thousands of databases?">
Connection limits apply per compute. Each user's project has its own compute, so one tenant's connections don't count against another's. Within a project, the [connection pooler](/docs/connect/connection-pooling) accepts up to 10,000 client connections per compute.
</FaqItem>

<FaqItem question="Can I choose the region for each user's database?">
Yes. You set the region when you create each project, so you can place a user's data close to them or meet data residency requirements. Neon runs on AWS. See [Regions](/docs/introduction/regions).
</FaqItem>

<FaqItem question="Can I give my users branches or preview environments?">
Yes. Every project supports [branching](/docs/introduction/branching), so you can offer users a copy of their database for previews, testing, or rollback. Encore gives every preview environment a branch with its data in place, and Strapi runs a development and a production branch for each Fimo app.
</FaqItem>

<FaqItem question="How do I remove or hand over a user's database?">
To remove it, delete the project through the API, and everything in it goes away. To hand it over, transfer the project to the user's Neon account with a claim URL, or move it between your own organizations with the transfer projects API. See the [claimable database guide](/docs/workflows/claimable-database-integration).
</FaqItem>

<FaqItem question="Does the connection string keep working after a user claims a database?">
It depends on the flow. With transfer requests from your organization (private preview), claiming doesn't change the database password, so the app keeps working, and the user should reset the password afterward. [Claimable Neon](/docs/reference/claimable-neon) revokes the database password at claim, so the app needs a new `DATABASE_URL`.
</FaqItem>

<FaqItem question="Do my users see Neon?">
Only if you want them to. With the embedded path, projects live in your Neon organization and you decide how the database shows up in your UI. With claimable databases or OAuth, users interact with their own Neon account.
</FaqItem>

<FaqItem question="How does this compare to running RDS or Aurora per tenant?">
A provisioned instance per tenant bills for its compute around the clock, even when the tenant is idle, and takes minutes to create. On Neon, a tenant's database is ready in about a second, its compute scales to zero when idle, and quotas and usage metrics are built in, so a database per tenant stays affordable as most of your users go quiet.
</FaqItem>

<FaqItem question="What is the Built On Databricks partner program?">
A nomination-only program for large platforms that use Lakebase Postgres on Neon for a commercial product, with a dedicated Neon project per customer, app, or agent. See [Built On Databricks](/docs/guides/platform-integration-overview#built-on-databricks-partner-program) in the platform integration overview.
</FaqItem>

</Faq>

<CTA title="Pick the integration path that fits" description="Our team can also help with a proof of concept." buttonText="Platform integration overview" buttonUrl="/docs/guides/platform-integration-overview" secondaryButtonText="Talk to us" secondaryButtonUrl="/contact-sales" />
