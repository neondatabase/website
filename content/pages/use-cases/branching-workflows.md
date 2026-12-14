---
title: 'Branching Workflows for Your Whole Backend'
subtitle: Give every developer, pull request, preview, test run, and coding agent its own copy of production, without copying data
summary: >-
  How teams use Neon branching as their development workflow: a copy-on-write
  branch of Lakebase Postgres per developer, pull request, preview deployment,
  CI run, and coding agent, created in seconds at any database size. Covers how
  branching works on the lakebase architecture, how files, Managed Better Auth,
  Functions, and the AI Gateway branch with the data, how to automate branches
  with GitHub Actions, Vercel, the CLI, and neon.ts, instant restore, how to
  keep production on another Postgres provider, what branches cost, and
  customer results from Bitso, Mindvalley, Neo.Tax, Dispatch, and others.
enableTableOfContents: true
seo:
  title: 'Postgres Branching Workflows: A Database per PR | Neon'
  description: >-
    Copy production Postgres in seconds, at any size, without duplicating
    storage. A branch per PR, preview, CI run, or agent, with files, auth, and
    functions.
updatedOn: '2026-12-14T15:13:00.000Z'
image: '/images/social-previews/use-cases/branching-workflows.jpg'
---

![Timeline showing preview, test, and dev branches created from a production branch and deleted when work finishes](/use-cases/branching-workflows/branch-timeline.jpg 'priority')

Every pull request, preview deployment, CI run, and coding agent session needs a database that looks like production, and most teams can't afford to copy one that often. On Neon, a [branch](/docs/introduction/branching) is a copy-on-write clone of your [Lakebase Postgres](/lakebase) database: it's ready in seconds whether the parent holds 1 GB or several TB, it gets its own [compute](/docs/introduction/autoscaling) and connection string, and it only bills for the data that changes. Your [files](/object-storage), [auth](/auth) users, [functions](/functions), and [AI Gateway](/ai-gateway) endpoint branch with it, so each environment is a full copy of your backend, not just the database.

Neon is a complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/platforms), from [Databricks](/blog/neon-and-databricks). Branching is one of the main reasons teams pick it. You can adopt it for development and testing even if production stays on [RDS, Aurora, or another Postgres](#keep-production-where-it-is).

This page covers how teams use branches day to day, how branching works, how to automate it, what it costs, and the results customers have seen. For a long-form walkthrough of every pattern, see [Mastering database branching workflows](/branching).

| Customer                                                                                  | Result                                                                                                                 |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Bitso](/blog/bitso-branching-workflow)                                                   | Hundreds of developers and microservices, with an isolated Postgres database behind every sandbox                      |
| [Mindvalley](/blog/how-mindvalley-minimizes-time-to-launch-with-neon-branches)            | A team of 100 developers moved off shared dev/test databases to branches that spin up in seconds                       |
| [Neo.Tax](/blog/from-days-to-minutes-how-neo-tax-accelerated-their-development-lifecycle) | Test data for a change went from multiple days of handwritten fixtures to minutes; resetting a branch takes one second |
| [Magic Circle](/blog/how-magic-circle-scaled-up-to-2m-games-with-cloudfare-and-neon)      | Ships new games in under a week with a branch per pull request, on an infrastructure bill below $500                   |

<QuoteBlock quote="Neon’s branching gave us the last missing piece in our RISE (Robust Isolated Staging Environment): true database isolation. The services that touched schema changes or write-heavy paths could never share a database safely. Now every sandbox gets its own isolated Postgres DB whenever required" author="joe-horsnell" role="Principal Platform Engineer at Bitso" link="/blog/bitso-branching-workflow" />

## Why copying databases doesn't scale

Code handles parallel work well. Engineers open pull requests, previews get built for review, CI runs on every commit, and agents work on several changes at once. Most databases don't keep up. Teams run one production database and a shared staging database, and getting an isolated environment means a dump and restore that takes minutes or hours, duplicates storage, and is stale by the time it finishes.

So teams compromise. They test migrations against partial or outdated data, coordinate over Slack about who is using staging, and avoid schema changes that feel risky. Past a few hundred gigabytes, copying stops being practical, and non-production databases stop resembling production. Always-on dev and test instances also bill around the clock, even when they're used for a few hours a day.

<QuoteBlock quote="Getting realistic data into our verification environments was largely unfeasible, it was time-consuming, expensive, and a beast to maintain. You need to process hefty backups, transfer costs stack up, and there’s a lot of manual oversight required just to move that data." author="jonathan-reyes" role="Principal Engineer at Dispatch" link="/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora" />

## How Neon branches Postgres in seconds

A branch starts as a pointer. When you create one, Neon records a reference to the parent's data at a point in time and copies nothing. The child sees the parent's schema and rows as of that moment, and only the changes you make on the child (migrations, inserts, dropped tables) are written separately.

- **Creation time doesn't grow with database size**, because no data is copied
- **A branch stays cheap until it diverges**, because both branches read the same pages until one of them writes
- **The parent isn't affected**: a branch has its own compute, so tests and migrations on it don't load production

This isn't possible on a standard Postgres instance, where the Postgres process and its disk live on one machine and a second environment needs a second machine with a full copy of the data. Lakebase Postgres is a [lakebase](https://www.databricks.com/blog/what-is-a-lakebase), a type of OLTP database that splits the two. Compute is a stateless Postgres process. Storage is a separate, distributed engine on object storage that writes copy-on-write and keeps every change as a new version, ordered by the write-ahead log (WAL). Starting a new compute against an existing version of the data is cheap, and branches, instant restore, and fast restarts are all built on that.

![Standard database architecture with compute and storage on one machine, next to the lakebase architecture with stateless compute over shared copy-on-write storage](/use-cases/branching-workflows/lakebase-architecture.jpg)

Go deeper: [Lakebase Postgres architecture overview](/docs/introduction/architecture-overview) and [Instantly copy TB-size datasets: the magic of copy-on-write](/blog/instantly-copy-tb-size-datasets-the-magic-of-copy-on-write).

## The whole backend branches, not just the database

A Neon project is a backend, and the other Neon products are scoped to the same branch as your data. One branch operation forks the database, the files, the users, and the code that runs against them:

- **[Object Storage](/docs/storage/overview)**: S3-compatible buckets branch with the database. A child branch inherits the parent's objects without copying them, and uploads or deletes on the child never touch the parent
- **[Managed Better Auth](/docs/auth/branching-authentication)**: each branch gets its own users, sessions, configuration, and Auth URL, so you can test sign-up, password reset, and OAuth flows on a preview
- **[Functions](/docs/compute/functions/overview)**: each branch runs its own deployment of your functions at branch-specific URLs, against that branch's data
- **[AI Gateway](/docs/ai-gateway/overview)**: each branch has its own gateway endpoint, so a preview can try a different model without touching production traffic
- **[Data API](/docs/data-api/overview)** and **[Realtime](/docs/realtime/overview)** (public beta): each branch gets its own Data API URL, and child branches of a Realtime-enabled branch have Realtime enabled

With [`neon.ts`](/docs/reference/neon-ts), the services and per-branch settings live in one file, so every new branch is configured the same way. See [Give each preview deployment its own backend](/faqs/how-to-give-each-preview-deployment-full-backend).

## Branching workflows you can build today

![The Mastering Database Branching Workflows guide on neon.com](/use-cases/branching-workflows/branching-guide.jpg)

### One branch per developer

![Two developer branches created from the production branch, each isolated from the other](/use-cases/branching-workflows/branch-per-developer.jpg)

Each engineer gets their own branch, created from production or from an anonymized copy of it. Nobody steps on anyone else's schema changes, and everyone works against realistic data instead of a fixtures file. Because branches don't duplicate storage and idle compute scales to zero, this stays affordable as the team grows. If production holds PII, create developer branches with [data anonymization](/docs/workflows/data-anonymization), which masks sensitive columns on the branch and leaves the parent unchanged. When a branch drifts, [reset it from its parent](/docs/guides/reset-from-parent) to pick up the latest data.

### Test file changes on a branch

![A media-migration branch created from production, carrying both the database and the files in Object Storage](/use-cases/branching-workflows/branch-files.jpg)

File changes usually have no undo. Replacing product images, moving objects to a new key prefix, or deleting attachments for closed accounts all touch files your users see. With [Object Storage](/docs/storage/overview), buckets [branch with the database](/docs/storage/buckets#bucket-branching): a branch sees every object that existed in the parent's buckets when it was created, and uploads, replacements, and deletes on the branch never reach production. Run the migration script on the branch, check the result in a preview of your app, then run it on production. See [Safely test file changes with Object Storage branching](/guides/safe-file-changes-neon-branching).

### Test sign-up and login changes on a preview

![A preview branch created from production, with its own database and its own Managed Better Auth users and sessions](/use-cases/branching-workflows/branch-auth.jpg)

Auth changes are hard to test without real users. With [Managed Better Auth](/docs/auth/branching-authentication), users, sessions, configuration, and OAuth providers live in your database, so a preview branch starts with a copy of them and its own Auth URL. Users created on the preview don't exist in production, tokens from one branch aren't valid on another, and changing an email template or a sign-in method on the preview leaves production alone. When auth is enabled on production, the [Vercel integration](/docs/guides/vercel-overview) provisions it on each preview branch automatically. See [Test login and OAuth in preview environments](/faqs/how-to-test-login-oauth-preview-environments) and [Testing auth changes safely with Vercel and Neon branching](/guides/vercel-neon-auth-branching).

### Try a new model on a branch

![A model-eval branch created from production, with its own database and its own AI Gateway endpoint](/use-cases/branching-workflows/branch-model.jpg)

A model change alters output, tool calling, and cost all at once, and a handful of hand-written prompts won't show how it behaves on real data. Each branch gets its own [AI Gateway](/docs/ai-gateway/overview) endpoint and its own [Functions](/docs/compute/functions/overview) deployment, so you can deploy the branch with a different model ID and run it against production-shaped data and files while production keeps its model. The same works for a new embedding model or chunking strategy: re-embed on the branch and compare search results with production. See [Test a different LLM on a preview branch](/faqs/test-different-llm-model-preview-branch) and [Test embedding and chunking changes on production data](/faqs/test-embedding-model-chunking-changes-production-data).

### Test scheduled jobs and functions on a branch

![A cron-test branch created from production, with its own database and its own Functions deployment](/use-cases/branching-workflows/branch-jobs.jpg)

A branch runs its own deployment of your [Functions](/docs/compute/functions/overview) at branch-specific URLs, against the branch's data. [Function Triggers](/docs/compute/functions/triggers/overview) come along too, but inherited triggers start disabled, so cloning production doesn't double-run the nightly email or the billing sync. Enable the trigger you want on the branch, set its cron to run every minute, and check the rows it changed. Jobs that call outside services still need a guard: read `NEON_BRANCH` and skip external calls when the job isn't on production. See [Test scheduled jobs on a preview branch without double-running them](/faqs/test-scheduled-jobs-preview-branch-without-double-running).

### One branch per pull request

![A staging branch created from production, with a pull request branch created from staging](/use-cases/branching-workflows/branch-per-pull-request.jpg)

Create a branch when the pull request opens and delete it when it merges or closes. Each change gets a database to run its migrations against, so migration bugs show up in review instead of in production. Use [schema diff](/docs/guides/schema-diff) to compare the branch with its parent before merging. Teams with a staging branch usually create PR branches from staging, and from production otherwise.

<QuoteBlock quote="Developers already face significant delays when working on a PR—running CI tests, ensuring everything is ready for preview, it all adds up. Time to launch is crucial for us: when we tried Neon and saw that spinning up a new branch takes seconds, we were blown away" author="alex-co" role="Head of Platform Engineering at Mindvalley" link="/blog/how-mindvalley-minimizes-time-to-launch-with-neon-branches" />

### One branch per preview deployment

A preview only shows what a change will look like if the data behind it looks like production. Give each preview its own branch, so its schema changes, test records, uploads, and test users stay contained, then delete the branch when the preview goes away. The [Vercel](/docs/guides/vercel-overview) and [Netlify](/docs/guides/netlify-functions) integrations create and remove a branch with each deployment. See [Isolated Postgres databases for preview deployments](/faqs/isolated-postgres-databases-preview-deployments-vercel-netlify).

### One branch per test run

Instead of a shared test database and destructive cleanup between runs, create a branch at the start of the pipeline, run migrations and tests against it, and delete it at the end. Every run starts from the same data, so results are repeatable and no run inherits leftover rows or schema drift from the last one. Because branches are ready in seconds, this holds up when pipelines run often or in parallel. For tests that only need the schema, a [schema-only branch](/docs/guides/branching-schema-only) copies the structure without the data.

<QuoteBlock quote="Branching saves us both money and developer time. We no longer have to set up an actual testing database instance and make sure the data is always synced with production. We now spin up an ephemeral branch when we need to and then tear it down via the create/delete Github Actions" author={{ name: 'Angelina Quach', company: 'Software Engineer at Shepherd' }} link="/blog/adopting-neon-branching-in-ci-cd-pipelines-a-practical-story-by-shepherd" />

### One branch per coding agent

Coding agents make the same kinds of changes developers do, faster and in parallel. Point each agent session at its own branch, so it can run migrations, upload files, and change sign-up flows against real data while production stays untouched. Merge what works and delete the rest. See [Run multiple AI coding agents in parallel with Git worktrees and Neon branching](/guides/git-worktrees-neon-branching), [Isolated subagents with Neon branching](/guides/isolated-subagents-neon-branching), and [Build full-stack apps with coding agents](/use-cases/full-stack-apps).

### Branches for restore and debugging

![A restored production branch created from a point in history before an incident on the production branch](/use-cases/branching-workflows/branch-per-restore.jpg)

The same mechanism works backwards. Neon keeps change history for each project within a [history window](/docs/postgres/backup-restore/history-window) (6 hours on Free, up to 7 days on Launch, up to 30 days on Scale), so you can create a branch from a moment in the past and get the exact schema and data as of then, without rolling production back:

- **Recover lost data**: branch from just before a table was dropped, pull out the rows you need, and copy them back into production
- **Debug a migration**: branch from before the migration ran and compare, or re-run it in isolation
- **Audit a past state**: inspect a historical point for an incident review or compliance check while production keeps serving traffic

To roll the whole branch back instead, use [instant restore](/docs/postgres/backup-restore/branch-restore). See [Use branches to restore instantly](/branching/recovery-workflows) and [I dropped a table in production, now what?](/blog/recover-production-database).

### Keep production where it is

You don't have to migrate production to use branching. Teams like [Dispatch](/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora) (production on Aurora), [Proposales](/blog/frictionless-development-experience-with-neon-branching) (production on RDS), and [Mindvalley](/blog/how-mindvalley-minimizes-time-to-launch-with-neon-branches) (production on Cloud SQL) run development and testing on Neon:

1. Create one Neon project for development and testing
2. Load a copy or subset of production data into its root branch, on a schedule
3. Create child branches from that root for developers, pull requests, previews, and CI
4. Apply tested changes back to production, and let automation delete the branches

The root branch is the only place you load data, and every child branch picks it up instantly. See [Seed a test environment with production data](/faqs/postgres-seed-test-environment-production-data).

<QuoteBlock quote="Neon’s branching paradigm has been great for us. It lets us create isolated environments without having to move huge amounts of data around. This has lightened the load on our ops team, now it’s effortless to spin up entire environments." author="jonathan-reyes" role="Principal Engineer at Dispatch" link="/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora" />

## Automate branch creation and cleanup

Branching becomes a workflow once nobody has to think about it. Every operation is available through the [Neon API](/docs/guides/branching-neon-api), the [CLI](/docs/guides/branching-neon-cli), the [TypeScript SDK](/docs/reference/typescript-sdk), and the [Neon MCP server](/docs/ai/neon-mcp-server), so the branch lifecycle can follow the events your pipeline already reacts to:

- **[GitHub integration](/docs/guides/neon-github-integration)** and **[GitHub Actions](/docs/guides/branching-github-actions)**: create a branch when a pull request opens and delete it when it closes
- **[Vercel integration](/docs/guides/vercel-overview)**: a branch for every preview deployment, with [automatic cleanup](/docs/guides/vercel-branch-cleanup)
- **[Branch expiration](/docs/guides/branch-expiration)**: set a time to live (TTL) on a branch, or on every new branch with a `branch` policy in `neon.ts`, so branches delete themselves
- **[Protected branches](/docs/guides/protected-branches)** (paid plans): keep production safe from accidental changes and deletes
- **[Scale to zero](/docs/introduction/scale-to-zero)**: idle branch compute suspends after 5 minutes by default, so forgotten branches don't add compute cost

A one-line example with the CLI:

```bash
neon branches create --name pr-123 --parent staging
```

Deleting branches matters more than it sounds. A child branch accumulates storage as it diverges from its parent, so cleanup keeps both the branch list and the bill predictable.

<QuoteBlock quote="Database branching is the best quality-of-life improvement to my tech stack that I can think of in recent years. Second to maybe only Copilot" author={{ name: 'Miguel Hernandez', company: 'Backend Tech Lead at Neo.Tax' }} link="/blog/from-days-to-minutes-how-neo-tax-accelerated-their-development-lifecycle" />

## What branches cost

- **Storage**: a new child branch uses no storage. It's billed on the data it changes since creation, capped at its logical data size ([Storage](/docs/introduction/plans#storage))
- **Compute**: each branch's compute is billed only while it runs, and suspends when idle ($0.106 per CU-hour on Launch)
- **Branch allowance**: 10 branches per project on Free and Launch, 25 on Scale. Paid plans can go up to 5,000 per project, at $1.50 per extra branch-month, metered hourly ([Plans](/docs/introduction/plans#branches))

As an example, take 10 development and test databases with 8 GB of RAM and 50 GB of data each, used about 4 hours a day. On AWS RDS on-demand pricing in us-east-1 (db.m5.large at $0.178 per hour, gp2 storage at $0.115 per GB-month), they cost about $1,357 a month, because they run around the clock. On the Neon Launch plan, 10 branches of 2 CU (8 GB of RAM) that run 4 hours a day use 2,432 CU-hours ($258), and they share one 50 GB copy of the data ($17.50, plus whatever the branches change). That's about $275 a month, roughly 80% less.

## Why teams branch on Neon

- **It works at any size**: branch creation takes seconds whether the database holds 1 GB or several TB
- **Production data, without the copy**: every branch starts from real data, or from an anonymized version of it
- **The full backend comes along**: files, auth users, functions, and the AI Gateway endpoint branch with the data
- **It's automatable**: the API, CLI, SDK, MCP server, GitHub, and Vercel all create and delete branches
- **It costs little when idle**: branches share storage, and their compute scales to zero

|                                 |                                                                                                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**               | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks                                                                                                                               |
| **What a branch is**            | A copy-on-write clone of a Postgres database at a point in time, with its own compute and connection string ([Branching](/docs/introduction/branching))                                                                                                                 |
| **Time to create**              | Seconds, independent of database size                                                                                                                                                                                                                                   |
| **What branches with the data** | [Object Storage](/object-storage) buckets, [Managed Better Auth](/auth) users and config, [Functions](/functions), the [AI Gateway](/ai-gateway) endpoint, the Data API, and Realtime (public beta)                                                                     |
| **Branch storage billing**      | Changes since creation, capped at the branch's logical data size                                                                                                                                                                                                        |
| **Branches per project**        | 10 on Free and Launch, 25 on Scale; up to 5,000 on paid plans at $1.50 per extra branch-month                                                                                                                                                                           |
| **Restore window**              | 6 hours on Free, up to 7 days on Launch, up to 30 days on Scale ([History window](/docs/postgres/backup-restore/history-window))                                                                                                                                        |
| **Automation**                  | [Neon API](/docs/reference/api), [CLI](/docs/cli), [TypeScript SDK](/docs/reference/typescript-sdk), [MCP server](/docs/ai/neon-mcp-server), [GitHub](/docs/guides/neon-github-integration), [Vercel](/docs/guides/vercel-overview)                                     |
| **Related features**            | [Schema diff](/docs/guides/schema-diff), [reset from parent](/docs/guides/reset-from-parent), [schema-only branches](/docs/guides/branching-schema-only), [data anonymization](/docs/workflows/data-anonymization), [branch expiration](/docs/guides/branch-expiration) |

## See it in action: teams branching on Neon

| Customer                                                                                         | How they branch                                                                                            |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| [Bitso](/blog/bitso-branching-workflow)                                                          | An isolated Postgres database for every sandbox, across hundreds of developers and microservices           |
| [Mindvalley](/blog/how-mindvalley-minimizes-time-to-launch-with-neon-branches)                   | Branches for development and testing across a team of 100 developers, with production still on Cloud SQL   |
| [Neo.Tax](/blog/from-days-to-minutes-how-neo-tax-accelerated-their-development-lifecycle)        | A branch per ticket, linked to local development and end-to-end tests, reset from the parent in one second |
| [Shepherd](/blog/adopting-neon-branching-in-ci-cd-pipelines-a-practical-story-by-shepherd)       | Short-lived test branches for every pull request, created and deleted by GitHub Actions                    |
| [Dispatch](/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora) | A custom Kubernetes operator creates a branch for each ephemeral environment; production stays on Aurora   |
| [Proposales](/blog/frictionless-development-experience-with-neon-branching)                      | Moved development off RDS and Docker to Neon branches, lowering cost, with production still on RDS         |
| [ketteQ](/blog/database-branching-for-postgres-with-neon)                                        | A branch per customer scenario, with hundreds of branches running simulations against production data      |
| [Magic Circle](/blog/how-magic-circle-scaled-up-to-2m-games-with-cloudfare-and-neon)             | A branch per pull request while shipping new games in under a week                                         |

More teams building this way are in [case studies](/case-studies#fast-moving-teams).

## Frequently asked questions

<Faq>

<FaqItem question="What is database branching?">
A database branch is an isolated copy of a database at a point in time that you can change without affecting the original, the way a Git branch works for code. On Neon, a [branch](/docs/introduction/branching) is a copy-on-write clone of a Postgres database with its own compute and connection string. See [Postgres platforms with database branching like Git](/faqs/postgres-platforms-database-branching-git).
</FaqItem>

<FaqItem question="How long does it take to create a branch?">
Seconds, and the time doesn't grow with database size. A branch copies no data when it's created; it points at the parent's data and only writes the changes you make. A 1 GB database and a multi-TB database branch in about the same time.
</FaqItem>

<FaqItem question="Does a branch duplicate my storage?">
No. A new child branch uses no storage. As you write to it, Neon records the changes, and you're billed for those changes or the branch's logical data size, whichever is lower. See [Storage](/docs/introduction/plans#storage).
</FaqItem>

<FaqItem question="Does creating a branch slow down production?">
No. Each branch has its own compute, so queries, migrations, and load tests on a branch don't use the parent's CPU or memory. Writes on the branch are stored separately and never change the parent's data.
</FaqItem>

<FaqItem question="What else branches with the database?">
On Neon, the rest of the backend is scoped to the branch too. [Object Storage](/docs/storage/overview) buckets and objects, [Managed Better Auth](/docs/auth/branching-authentication) users and sessions, [Functions](/docs/compute/functions/overview) deployments, the [AI Gateway](/docs/ai-gateway/overview) endpoint, the Data API URL, and Realtime (public beta) all branch with the data. See [Object storage that branches with Postgres](/faqs/best-object-storage-branches-with-postgres).
</FaqItem>

<FaqItem question="How do I give every pull request its own database?">
Use the [GitHub integration](/docs/guides/neon-github-integration) or [GitHub Actions](/docs/guides/branching-github-actions) to create a branch when a pull request opens and delete it when it closes, or call the API from any CI system. See [A fresh database for every pull request with GitHub Actions](/faqs/postgres-services-github-actions-fresh-database-pull-requests).
</FaqItem>

<FaqItem question="How do I get a separate database for each Vercel or Netlify preview?">
Install the [Vercel integration](/docs/guides/vercel-overview), which creates a branch for each preview deployment and sets its connection string, or use the [Netlify](/docs/guides/netlify-functions) setup. Each preview gets its own data, and a TTL or the [cleanup guide](/docs/guides/vercel-branch-cleanup) removes old branches. See [Postgres tools for preview deployments](/faqs/postgres-tools-preview-deployments).
</FaqItem>

<FaqItem question="Can I use branches for integration tests in CI?">
Yes. Create a branch at the start of the pipeline, run migrations and tests against it, and delete it at the end. Every run starts from the same data, and parallel runs don't interfere. See [Postgres services for integration tests in CI](/faqs/best-postgres-services-integration-tests-ci).
</FaqItem>

<FaqItem question="Can I test a schema migration on production data safely?">
Yes. Create a branch from production, run the migration on it, check the result with [schema diff](/docs/guides/schema-diff), and then run it on production. If it fails, delete the branch. See [Safely test migrations](/faqs/postgres-platforms-safe-testing-migrations).
</FaqItem>

<FaqItem question="Can I replace a shared staging database with branches?">
Yes. Keep staging as a long-lived branch if you want one, and give each developer and pull request its own branch from it, so nobody waits for staging or breaks it for others. See [Eliminate a shared staging database](/faqs/best-postgres-services-eliminate-shared-staging-database).
</FaqItem>

<FaqItem question="How do I handle PII in development branches?">
Create branches with [data anonymization](/docs/workflows/data-anonymization), which uses PostgreSQL Anonymizer to permanently mask the columns you choose on the branch. The parent's data doesn't change. For tests that don't need data at all, use a [schema-only branch](/docs/guides/branching-schema-only).
</FaqItem>

<FaqItem question="How do I refresh a branch with the latest data?">
[Reset it from its parent](/docs/guides/reset-from-parent). The branch instantly picks up the parent's current schema and data in one operation. Reset overwrites the branch without a backup, so commit or export any changes you want to keep first. See [Reset a development environment](/faqs/managed-postgres-services-reset-development-environment).
</FaqItem>

<FaqItem question="Can I use Neon branches if production runs on RDS, Aurora, or Cloud SQL?">
Yes. Load a copy or subset of production into a Neon project's root branch on a schedule, then create child branches from it for development, previews, and CI. Dispatch, Proposales, and Mindvalley work this way. See [Keep production where it is](#keep-production-where-it-is).
</FaqItem>

<FaqItem question="Can coding agents work on their own branches?">
Yes. Give each agent session its own branch, through the [Neon MCP server](/docs/ai/neon-mcp-server), the CLI, or the API, so it can change the schema, files, and auth without touching production. See [Run multiple AI coding agents in parallel with Neon branching](/guides/git-worktrees-neon-branching).
</FaqItem>

<FaqItem question="How do I restore data with a branch?">
Create a branch from a point in time before the problem, within your [history window](/docs/postgres/backup-restore/history-window), and copy the rows you need back into production. To roll the whole branch back, use [instant restore](/docs/postgres/backup-restore/branch-restore). See [Time-travel debugging with branches](/faqs/postgres-database-branching-time-travel-debugging).
</FaqItem>

<FaqItem question="How do I clean up old branches automatically?">
Set a TTL with [branch expiration](/docs/guides/branch-expiration), or add a `branch` policy to [`neon.ts`](/docs/reference/neon-ts) that gives every new branch a TTL. The GitHub and Vercel integrations also delete branches when the pull request closes or the preview is removed.
</FaqItem>

<FaqItem question="How many branches can I create?">
Each project includes 10 branches on Free and Launch, and 25 on Scale. Paid plans can go up to 5,000 branches per project, billed at $1.50 per extra branch-month, metered hourly. Extra branches aren't available on Free. See [Plans](/docs/introduction/plans#branches).
</FaqItem>

<FaqItem question="Can I branch on the Free plan?">
Yes. The Free plan includes 10 branches per project across 100 projects, with scale to zero and a 6-hour history window for restores. See [Free development and staging environments](/faqs/managed-postgres-platforms-free-development-staging-environments).
</FaqItem>

<FaqItem question="How is Neon branching different from a database snapshot or clone?">
A snapshot or clone copies the data, so it takes longer and uses more storage as the database grows. A Neon branch copies nothing at creation and shares storage with its parent, so it's ready in seconds and only grows as it changes. It also comes with its own compute you can query right away. See [Instantly clone production databases for testing](/faqs/postgres-instant-cloning-production-databases-testing).
</FaqItem>

</Faq>

<CTA title="Start branching" description="Create a Neon project and branch it from the Console, the CLI, or your coding agent. The Free plan includes 10 branches per project, no credit card required." buttonText="Get started" buttonUrl="https://console.neon.tech/signup" secondaryButtonText="Read the branching guide" secondaryButtonUrl="/branching" />
