---
title: Branching
subtitle: Branch your data the same way you branch your code
summary: >-
  Neon branching creates copy-on-write clones of your database instantly, with
  writes saved as deltas so parent branches see zero load or performance impact.
  Use branching to spin up isolated development or test environments pre-loaded
  with production data, or run parallel CI/CD pipelines. You can also recover
  from data loss by rolling back to any point within your history window.
enableTableOfContents: true
redirectFrom:
  - /docs/conceptual-guides/branches
  - /docs/conceptual-guides/branching
  - /docs/concepts/branching
  - /docs/guides/branching
  - /docs/introduction/point-in-time-restore
  - /docs/introduction/branches
  - /docs/branching
updatedOn: '2026-12-21T11:34:35.460Z'
---

With Neon, you can quickly branch your data for development, testing, and various other purposes, enabling you to improve developer productivity and optimize continuous integration and delivery (CI/CD) pipelines.

You can also rewind your data or create branches from the past to recover from mistakes or analyze historical states.

This page covers branching in Lakebase Postgres. For what one branch action does across the whole backend, see [Branch your backend](/docs/concepts/branch-your-backend).

<YoutubeIframe embedId="UuHnFlg66Io" title="Database branching in Neon" />

## What is a branch?

A branch is a copy-on-write clone of your data. You can create a branch from a current or past state. For example, you can create a branch that includes all data up to the current time or an earlier time.

<Admonition type="tip" title="working with sensitive data?">
Neon also supports schema-only branching. [Learn more](/docs/guides/branching-schema-only).
</Admonition>

A branch is isolated from its originating data, so you are free to play around with it, modify it, or delete it when it's no longer needed. Changes to a branch are independent. A branch and its parent can share the same data but diverge at the point of branch creation. Writes to a branch are saved as a delta. A new branch starts with its parent's tables, indexes, and planner statistics.

A branch also copies the current state of sequences and identity columns. A branch and its parent can therefore generate the same IDs, so don't rely on generated IDs alone to tell rows apart when you compare or combine data across branches.

Creating a branch does not increase load on the parent branch or affect it in any way, which means you can create a branch without impacting the performance of your production database.

Each Neon project is created with a [root branch](/docs/reference/glossary#root-branch), named `production` if you create the project in the Neon Console or `main` if you use the API or CLI. The first branch that you create is branched from the project's root branch. Subsequent branches can be branched from the root branch or from a previously created branch.

<Admonition type="tip" title="Using Managed Better Auth?">
Users, sessions, and auth configuration in the `neon_auth` schema branch with your data, so preview and test environments get isolated authentication state. See [Managed Better Auth](/docs/auth/overview) and [Branching authentication](/docs/auth/branching-authentication).
</Admonition>

<Admonition type="tip" title="Using Neon backend services?">
Object Storage, Functions, and AI Gateway all branch with your data too: each branch gets its own storage namespace, function deployment, and gateway endpoint, isolated from its parent. Realtime is enabled per branch, and child branches of a Realtime-enabled branch have it enabled too. The Data API is also configured per branch. See [Neon Object Storage](/docs/storage/overview), [Neon Functions](/docs/compute/functions/overview), [Neon AI Gateway](/docs/ai-gateway/overview), [Realtime](/docs/realtime/overview), and [Data API](/docs/data-api/overview).
</Admonition>

## Branching workflows

You can use Neon's branching feature in a variety of workflows.

### Development

You can create a branch of your production database that developers are free to play with and modify. By default, branches are created with all of the data that existed in the parent branch, eliminating the setup time required to deploy and maintain a development database.

![development environment branch](/docs/introduction/branching_dev_env.png)

The following video demonstrates creating a branch in the Neon Console. For step-by-step instructions, see [Create a branch](/docs/manage/branches#create-a-branch).

<video autoPlay playsInline muted loop width="800" height="600">
  <source type="video/mp4" src="/docs/introduction/create_branch.mp4"/>
</video>

You can integrate branching into your development workflows and toolchains using the Neon CLI, API, or GitHub Actions. If you use Vercel, you can use the [Neon-managed Vercel integration](/docs/guides/neon-managed-vercel-integration) to create a branch for each preview deployment.

Refer to the following guides for instructions:

<DetailIconCards>

<a href="/docs/guides/branching-neon-api" description="Learn how to instantly create and manage branches with the Neon API" icon="transactions">Branching with the Neon API</a>

<a href="/docs/guides/branching-neon-cli" description="Learn how to instantly create and manage branches with the Neon CLI" icon="cli">Branching with the Neon CLI</a>

<a href="/docs/guides/branching-github-actions" description="Automate branching with Neon's GitHub Actions for branching" icon="split-branch">Branching with GitHub Actions</a>

<a href="/docs/guides/neon-managed-vercel-integration" description="Connect your Vercel project and create a branch for each preview deployment" icon="split-branch">The Neon-Managed Vercel Integration</a>

</DetailIconCards>

### Testing

Testers can create branches for testing schema changes, validating new queries, or testing potentially destructive queries before deploying them to production. A branch is isolated from its parent branch but has all of the parent branch's data up to the point of branch creation, which eliminates the effort involved in hydrating a database. Tests can also run on separate branches in parallel, with each branch having dedicated compute resources.

![test environment branches](/docs/introduction/branching_test.png)

Refer to the following guide for instructions.

<DetailIconCards>

<a href="/docs/guides/branching-test-queries" description="Instantly create a branch to test queries before running them in production" icon="queries">Branching: Testing queries</a>

</DetailIconCards>

### Temporary environments

Create branches with TTL by [setting an expiration date](/docs/guides/branch-expiration). Perfect for temporary development and testing environments that need automatic deletion.

Branches with expiration work well for:

- CI/CD pipeline testing environments
- Feature development with known lifespans
- Automated testing scenarios
- AI-driven development workflows

## Restore and recover data

If you lose data due to an unintended deletion or some other event, you can use **[instant restore](/docs/postgres/backup-restore/branch-restore)** to recover: roll the branch back to any point in time that still falls within your project's **history window** (the retention you configure under **Settings → Postgres**). You can also create a new restore branch for historical analysis or any other reason.

![Recover from data loss using restore branching](/docs/introduction/branching_data_loss.png)

### History window

**Instant restore** (and Time Travel, branching from the past, and snapshots) need Neon to keep a log of data changes. The **history window** is the project-wide setting—on **Settings → Postgres** in the Console—that controls how long that change history is retained, which sets how far back **instant restore** and the other features can reach.

Neon retains a history of changes for your branches, with defaults of 6 hours on Free plan and 1 day on paid plans. Increasing the history window expands recovery options but also increases storage costs, as more history is kept. You can configure it up to 7 days on Launch or 30 days on Scale plans.

For limits, billing, and how to change the setting, see [History window](/docs/postgres/backup-restore/history-window).

Learn how to use these data recovery features:

<DetailIconCards>

<a href="/docs/postgres/backup-restore/branch-restore" description="Restore a branch to an earlier point in its history" icon="invert">Instant restore</a>

<a href="/docs/guides/reset-from-parent" description="Reset a branch to match its parent" icon="split-branch">Reset from parent</a>

<a href="/docs/postgres/backup-restore/time-travel-assist" description="Run SQL queries against your database's past state" icon="queries">Time Travel queries</a>

</DetailIconCards>
