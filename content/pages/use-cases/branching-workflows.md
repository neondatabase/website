---
title: 'Branching Workflows for Your Whole Backend'
subtitle: Give every developer, pull request, preview, test run, and coding agent its own copy of production, without copying data
hero:
  label: Use cases
  image: /images/pages/use-cases/branching-workflows.svg
  minHeight: 736
  animation: branching-workflows
  titleLines:
    - Branching Workflows
    - for Your Whole Backend
  alt: A pull request preview and CI tests run on separate branches while production continues on main
  buttonText: Get started
  buttonUrl: 'https://console.neon.tech/signup'
summary: >-
  A Neon branch gives each pull request, preview, CI run, or coding agent
  an isolated copy of your backend. Files, auth, functions, and the AI
  Gateway endpoint branch with Lakebase Postgres without duplicating
  storage. Automate creation and cleanup with the Neon CLI, GitHub Actions,
  Vercel, or neon.ts.
enableTableOfContents: true
seo:
  title: 'Backend Branching for Pull Requests and CI | Neon'
  description: >-
    Give every pull request, CI run, and coding agent an isolated backend.
    Branch Postgres, files, auth, and functions together without copying data.
updatedOn: '2026-12-15T16:07:21.292Z'
image: '/images/social-previews/use-cases/branching-workflows-hero.jpg'
---

A [Neon branch](/docs/introduction/branching) gives a developer, pull request, preview, CI run, or coding agent an isolated copy of your backend. It starts with a copy-on-write clone of [Lakebase Postgres](/lakebase), ready in seconds whether the database holds 1 GB or several TB.

Your [files](/object-storage), [auth](/auth) users, [functions](/functions), and [AI Gateway](/ai-gateway) endpoint branch with the data. Test a change against the branch's own connection string, then apply the tested change to production. The [database branching guide](/branching) walks through these workflows.

| Customer                                                                                         | Result                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| [Bitso](/blog/bitso-branching-workflow)                                                          | Hundreds of developers and microservices, with an isolated Postgres database behind every sandbox                      |
| [Mindvalley](/blog/how-mindvalley-minimizes-time-to-launch-with-neon-branches)                   | A team of 100 developers moved off shared dev/test databases to branches that spin up in seconds                       |
| [Neo.Tax](/blog/from-days-to-minutes-how-neo-tax-accelerated-their-development-lifecycle)        | Test data for a change went from multiple days of handwritten fixtures to minutes; resetting a branch takes one second |
| [Magic Circle](/blog/how-magic-circle-scaled-up-to-2m-games-with-cloudfare-and-neon)             | Ships new games in under a week with a branch per pull request, on an infrastructure bill below $500                   |
| [Shepherd](/blog/adopting-neon-branching-in-ci-cd-pipelines-a-practical-story-by-shepherd)       | Short-lived test branches for every pull request, created and deleted by GitHub Actions                                |
| [Dispatch](/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora) | A custom Kubernetes operator creates a branch for each ephemeral environment, with production still on Aurora          |
| [Proposales](/blog/frictionless-development-experience-with-neon-branching)                      | Moved development off RDS and Docker to Neon branches, lowering cost                                                   |
| [ketteQ](/blog/database-branching-for-postgres-with-neon)                                        | A branch per customer scenario, with hundreds of branches running simulations against production data                  |

More teams building this way are in [case studies](/case-studies#fast-moving-teams). Lakebase Postgres runs on both Neon and Databricks, and [branches](https://docs.databricks.com/aws/en/oltp/projects/branches) work the same way in both. See [enterprise case studies](https://www.databricks.com/customers?platform=2863) on databricks.com.

<QuoteBlock quote="Neon’s branching gave us the last missing piece in our RISE (Robust Isolated Staging Environment): true database isolation. The services that touched schema changes or write-heavy paths could never share a database safely. Now every sandbox gets its own isolated Postgres DB whenever required" author="joe-horsnell" role="Principal Platform Engineer at Bitso" link="/blog/bitso-branching-workflow" />

| Branching                       | How it works on Neon                                                                                                                                                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What is Neon?**               | A complete set of cloud backend primitives built around Lakebase Postgres, for developers, [startups](/startups), and [agent platforms](/platforms), from [Databricks](/blog/neon-and-databricks)                                                                       |
| **What a branch is**            | A [copy-on-write clone](/docs/introduction/branching) of a Postgres database at a point in time, with its own compute and connection string                                                                                                                             |
| **Time to create**              | Seconds, independent of database size                                                                                                                                                                                                                                   |
| **What branches with the data** | [Object Storage](/object-storage) buckets, [Managed Better Auth](/auth) users and config, [Functions](/functions), the [AI Gateway](/ai-gateway) endpoint, the Data API, and Realtime (public beta)                                                                     |
| **Branch storage billing**      | Changes since creation, capped at the branch's logical data size                                                                                                                                                                                                        |
| **Branches per project**        | 10 on Free and Launch, 25 on Scale; up to 5,000 on paid plans at $1.50 per extra branch-month                                                                                                                                                                           |
| **Restore window**              | A [history window](/docs/postgres/backup-restore/history-window) of up to 6 hours or 1 GB of changes on Free, up to 7 days on Launch, and up to 30 days on Scale                                                                                                        |
| **Automation**                  | [Neon API](/docs/reference/api), [CLI](/docs/cli), [TypeScript SDK](/docs/reference/typescript-sdk), [MCP server](/docs/ai/neon-mcp-server), [GitHub](/docs/guides/neon-github-integration), [Vercel](/docs/guides/vercel-overview)                                     |
| **Related features**            | [Schema diff](/docs/guides/schema-diff), [reset from parent](/docs/guides/reset-from-parent), [schema-only branches](/docs/guides/branching-schema-only), [data anonymization](/docs/workflows/data-anonymization), [branch expiration](/docs/guides/branch-expiration) |

## Why copying databases doesn't scale

A shared staging database makes parallel migrations hard to test. A dump and restore gives each team its own environment, but takes minutes or hours, duplicates storage, and leaves teams testing against stale data between refreshes.

<QuoteBlock quote="Getting realistic data into our verification environments was largely unfeasible, it was time-consuming, expensive, and a beast to maintain. You need to process hefty backups, transfer costs stack up, and there’s a lot of manual oversight required just to move that data." author="jonathan-reyes" role="Principal Engineer at Dispatch" link="/blog/how-dispatch-speeds-up-development-with-neon-while-keeping-workloads-on-aurora" />

## How Neon branches Postgres in seconds

A branch points to its parent's schema and rows at a particular moment. The two branches share unchanged pages, but writes on the child stay separate. Tests and migrations use the child's [compute](/docs/introduction/autoscaling), not production CPU or memory.

The [lakebase architecture](https://www.databricks.com/blog/what-is-a-lakebase) separates Postgres compute from versioned storage. The write-ahead log (WAL) orders changes to that storage. Starting a compute against an existing version gives you a working database without copying it.

![Standard database architecture with compute and storage on one machine, next to the lakebase architecture with stateless compute over shared copy-on-write storage](/use-cases/branching-workflows/lakebase-architecture.jpg)

Go deeper: [Lakebase Postgres architecture overview](/docs/introduction/architecture-overview) and [Instantly copy TB-size datasets: the magic of copy-on-write](/blog/instantly-copy-tb-size-datasets-the-magic-of-copy-on-write).

## What branches with Postgres

- **[Object Storage](/docs/storage/overview)**: S3-compatible buckets branch with the database. A child branch inherits the parent's objects without copying them, and uploads or deletes on the child never touch the parent
- **[Managed Better Auth](/docs/auth/branching-authentication)**: each branch gets its own users, sessions, configuration, and Auth URL, so you can test sign-up, password reset, and OAuth flows on a preview
- **[Functions](/docs/compute/functions/overview)**: each branch runs its own deployment of your functions at branch-specific URLs, against that branch's data
- **[AI Gateway](/docs/ai-gateway/overview)**: each branch has its own gateway endpoint, so a preview can try a different model without touching production traffic
- **[Data API](/docs/data-api/overview)** and **[Realtime](/docs/realtime/overview)** (public beta): each branch gets its own Data API URL, and child branches of a Realtime-enabled branch have Realtime enabled

With [`neon.ts`](/docs/reference/neon-ts), the services and per-branch settings live in one file, so every new branch is configured the same way. See [Give each preview deployment its own backend](/faqs/how-to-give-each-preview-deployment-full-backend).

## Branching workflows for development, previews, and CI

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

Coding agents make the same kinds of changes developers do, faster and in parallel. Point each agent session at its own branch, so it can run migrations, upload files, and change sign-up flows against real data while production stays untouched. Apply the tested migrations to production and delete the test branches. See [Run multiple AI coding agents in parallel with Git worktrees and Neon branching](/guides/git-worktrees-neon-branching), [Isolated subagents with Neon branching](/guides/isolated-subagents-neon-branching), and [Build full-stack apps with coding agents](/use-cases/full-stack-apps).

### Branches for restore and debugging

![A restored production branch created from a point in history before an incident on the production branch](/use-cases/branching-workflows/branch-per-restore.jpg)

The same mechanism works backwards. Neon keeps change history for each project within a [history window](/docs/postgres/backup-restore/history-window) (up to 6 hours or 1 GB of changes on Free, up to 7 days on Launch, up to 30 days on Scale), so you can create a branch from a moment in the past and get the exact schema and data as of then, without rolling production back:

- **Recover lost data**: branch from just before a table was dropped, pull out the rows you need, and copy them back into production
- **Debug a migration**: branch from before the migration ran and compare, or re-run it in isolation
- **Audit a past state**: inspect a historical point for an incident review or compliance check while production keeps serving traffic

[Instant restore](/docs/postgres/backup-restore/branch-restore) rolls back Postgres, but [leaves buckets and files unchanged](/docs/storage/buckets#bucket-branching). See [Use branches to restore instantly](/branching/recovery-workflows), [Inside branch-based restores in Lakebase Postgres](/blog/inside-branch-based-restores-in-lakebase-postgres), and [I dropped a table in production, now what?](/blog/recover-production-database).

## Branching demos and guides

### Demo apps

The [Branch Explorer](https://branch-explorer.vercel.app/) forks a Neon branch to copy its Postgres database and its Object Storage files together, then lets you browse tables, rows, and files, change a fork, and switch back to the untouched parent. The [source is on GitHub](https://github.com/neon-solutions/branch-explorer).

[Snapshots as Checkpoints](https://snapshots-as-checkpoints-demo.vercel.app/) steps through a coding agent session where every prompt creates a checkpoint you can restore, schema and data included. Its [source is on GitHub](https://github.com/neondatabase/snapshots-as-checkpoints-demo) too. Replit uses the same idea in production: read how [Replit App History](/blog/replit-app-history-powered-by-neon-branches) gives users time travel for code and data with Neon branches.

More apps built on Neon are at [build-on-neon.vercel.app](https://build-on-neon.vercel.app/).

### Guides

- **Testing:** [end-to-end tests with Playwright](/guides/e2e-playwright-tests-with-neon-branching) or [Cypress](/guides/e2e-cypress-tests-with-neon-branching), [load tests with k6](/guides/k6-load-test-neon-branching), and testing [Flask](/guides/flask-test-on-branch) or [Laravel](/guides/laravel-test-on-branch) apps on a branch
- **Pull requests and previews:** [automated branching with GitHub Actions](/guides/neon-github-actions-authomated-branching), [GitHub Codespaces with a branch per pull request](/guides/github-codespaces-neon-branching), [Netlify preview deployments](/guides/preview-deploys-netlify), [reviewing schema changes with Bytebase](/guides/bytebase-neon-schema-review), and [why branch-per-PR isn't the same as a staging database](/guides/branch-per-pr-vs-staging-database)
- **Agents:** [cloud agents on Cloudflare Sandboxes](/guides/cloudflare-sandbox-neon-branching), [forking a running app with boxd](/guides/boxd-fork-neon-branching), [triaging pull requests with OpenCode](/guides/opencode-neon-github-actions), and [Vercel agents and evals on disposable branches](/guides/vercel-eve-neon)
- **Files and app features:** [cleaning up orphaned S3 objects](/guides/clean-up-orphaned-s3-objects-neon-branching) and [Google Docs-style version history](/guides/google-docs-style-version-history-neon-branching)

### From the blog

- [Add files to your branches](/blog/add-files-to-your-branches), on Object Storage branching
- [Auth that just works in Vercel previews](/blog/auth-that-just-works-in-vercel-previews) and [branchable identity in your database](/blog/neon-auth-branchable-identity-in-your-database)
- [Branching with or without PII](/blog/branching-environments-anonymized-pii)
- [Your Neon branches can now expire automatically](/blog/expire-neon-branches-automatically)
- [A practical guide to database branching](/blog/practical-guide-to-database-branching) and [branching as the new standard for relational databases](/blog/branching-as-the-new-standard-for-relational-databases)

## Automate branch creation and cleanup

Branching becomes a workflow once nobody has to think about it. Every operation is available through the [Neon API](/docs/guides/branching-neon-api), the [CLI](/docs/guides/branching-neon-cli), the [TypeScript SDK](/docs/reference/typescript-sdk), and the [Neon MCP server](/docs/ai/neon-mcp-server), so the branch lifecycle can follow the events your team and your pipeline already react to.

### On your machine

The CLI gives you a branch-first dev loop that mirrors Git. Run [`neon link`](/docs/cli/link) once to connect a folder to a Neon project, then run [`neon checkout`](/docs/cli/checkout) whenever you'd run `git checkout -b`:

```bash
neon link
neon checkout add-search --create
```

`checkout --create` makes the branch and points the CLI at it, then pulls the branch's connection string and service credentials into your `.env` file with [`neon env pull`](/docs/cli/env), so your app always talks to the branch you're working on. Coding agents can run the same commands, using `link`'s [non-interactive mode](/docs/cli/link#non-interactive-mode). Read [A branch-first dev loop for Neon](/blog/branch-first-dev-loop) for the full walkthrough.

### In CI and previews

- **GitHub:** the [GitHub integration](/docs/guides/neon-github-integration) connects a repository to a Neon project, and the [Create Branch action](/docs/guides/branching-github-actions) creates a branch when a pull request opens (it can also return the branch's Auth URL). The [schema diff action](/docs/guides/schema-diff#schema-diff-github-action) comments each pull request's schema changes, and the delete action removes the branch when the pull request closes
- **Vercel:** both the [Vercel-Managed and Neon-Managed integrations](/docs/guides/vercel-overview) create a branch for every preview deployment and provision Managed Better Auth on it when auth is enabled on production. The Neon-Managed integration deletes the branch when its Git branch is deleted, while Vercel-Managed cleanup follows Vercel's deployment retention, so [clean up preview branches](/docs/guides/vercel-branch-cleanup) yourself if you need them gone sooner
- **Any other CI:** call the API or CLI from [CircleCI](/docs/guides/branching-circleci), GitLab, or your own scripts

### Branch expiration, archiving, and protection

- **TTLs:** set an [expiration time](/docs/guides/branch-expiration) on a branch, or add a `branch` policy to [`neon.ts`](/docs/reference/neon-ts) that gives every new branch a TTL and a parent, so branches delete themselves
- **Archiving:** Neon [archives inactive branches](/docs/guides/branch-archiving) older than 14 days to cheaper storage and unarchives them on first access
- **Scale to zero:** idle branch compute [suspends after 5 minutes](/docs/introduction/scale-to-zero) by default, so a forgotten branch doesn't add compute cost
- **Protection:** on paid plans, [protected branches](/docs/guides/protected-branches) keep production safe from accidental changes and deletes

Deleting branches still matters. A child branch accumulates storage as it diverges from its parent, so cleanup keeps both the branch list and the bill predictable.

<QuoteBlock quote="Database branching is the best quality-of-life improvement to my tech stack that I can think of in recent years. Second to maybe only Copilot" author={{ name: 'Miguel Hernandez', company: 'Backend Tech Lead at Neo.Tax' }} link="/blog/from-days-to-minutes-how-neo-tax-accelerated-their-development-lifecycle" />

## What branches cost

Branches are cheap to keep around because they share storage and their compute scales to zero when idle.

- **Storage**: a new child branch uses no storage. It's [billed on the data it changes](/docs/introduction/plans#storage) since creation, capped at its logical data size
- **Compute**: each branch's compute is billed only while it runs, at [$0.106 per CU-hour on Launch](/docs/introduction/plans#compute), and suspends when idle
- **Branch allowance**: [10 branches per project](/docs/introduction/plans#branches) on Free and Launch, 25 on Scale. Paid plans can go up to 5,000 per project, at $1.50 per extra branch-month, metered hourly

As an example, take 10 development and test databases with 8 GB of RAM and 50 GB of data each, used about 4 hours a day:

- **On [AWS RDS for PostgreSQL](https://aws.amazon.com/rds/postgresql/pricing/)**, 10 on-demand db.m5.large instances in us-east-1 bill around the clock: 10 × 730 hours × $0.178 = $1,299.40 for compute, plus 10 full copies of the data at 10 × 50 GB × $0.115 (gp3) = $57.50. That's **about $1,357 a month**.
- **On the Neon Launch plan**, 10 branches of 2 CU (about 8 GB of RAM) bill only while they run: 10 × 4 hours × 30.4 days × 2 CU × $0.106 = $257.79, plus one shared copy of the data at 50 GB × $0.35 = $17.50 and whatever the branches change. That's **about $275 a month, roughly 80% less**.

Prices are list rates as of December 2026. Neon also bills change history for instant restore on the root branch, which depends on your write volume and history window.

## Frequently asked questions

<Faq>

<FaqItem question="What does it mean to branch your whole backend?">
On Neon, a branch copies more than the database. One branch operation gives you a copy of your [Lakebase Postgres](/lakebase) data, your [Object Storage](/docs/storage/overview) files, your [Managed Better Auth](/docs/auth/branching-authentication) users and settings, your [Functions](/docs/compute/functions/overview) at their own URLs, and your own [AI Gateway](/docs/ai-gateway/overview) endpoint, plus the Data API and Realtime (public beta). Each pull request, preview, test run, or agent gets a full, isolated backend instead of just a database. See [Give each preview deployment its own backend](/faqs/how-to-give-each-preview-deployment-full-backend).
</FaqItem>

<FaqItem question="What is a Neon branch?">
A [branch](/docs/introduction/branching) is a copy-on-write clone of your backend at a point in time, the way a Git branch works for code. It starts as a pointer to the parent's data, gets its own compute and connection string, and only stores the changes you make on it. See [Postgres platforms with database branching like Git](/faqs/postgres-platforms-database-branching-git).
</FaqItem>

<FaqItem question="How long does it take to create a branch?">
Seconds, no matter how large the database is. Because branches are copy-on-write, creating one copies no data, so a 1 GB database and a multi-TB database branch in about the same time. Files in Object Storage work the same way: a branch sees the parent's objects without copying them.
</FaqItem>

<FaqItem question="Does a branch cost extra storage?">
Not when you create it. A new branch shares the parent's storage and adds nothing. As you write to it, you're [billed for the changes](/docs/introduction/plans#storage) or the branch's logical data size, whichever is lower, so a short-lived branch that changes a few tables costs close to nothing. Its compute scales to zero when idle.
</FaqItem>

<FaqItem question="How long should a branch live?">
As long as the task it's for. Neon branches are meant to be short-lived: create one for a pull request, a test run, an agent session, or an experiment, and delete it when the work is done. Set an [expiration time](/docs/guides/branch-expiration) so branches delete themselves, and Neon [archives inactive branches](/docs/guides/branch-archiving) after 14 days. Keep long-lived branches for production and, if you want one, staging.
</FaqItem>

<FaqItem question="How do I create and delete branches from a script?">
Every branch operation is in the [Neon API](/docs/guides/branching-neon-api), the [CLI](/docs/guides/branching-neon-cli), and the [TypeScript SDK](/docs/reference/typescript-sdk). From a terminal or a script, `neon checkout my-branch --create` creates a branch and pulls its credentials into your `.env` file, and `neon branches delete my-branch` removes it. Add a `branch` policy to [`neon.ts`](/docs/reference/neon-ts) to give every new branch the same parent and TTL.
</FaqItem>

<FaqItem question="Can coding agents create and delete their own branches?">
Yes. An agent can create a branch for each task through the [Neon MCP server](/docs/ai/neon-mcp-server), the CLI, or the API, change the schema, files, and auth on it without touching production, and delete it when it's done. See [Run multiple AI coding agents in parallel with Neon branching](/guides/git-worktrees-neon-branching) and [Isolated subagents with Neon branching](/guides/isolated-subagents-neon-branching).
</FaqItem>

<FaqItem question="Does creating a branch slow down production?">
No. Each branch has its own compute, so queries, migrations, and load tests on a branch don't use the parent's CPU or memory. Writes on the branch are stored separately and never change the parent's data or files.
</FaqItem>

<FaqItem question="How do I give every pull request its own backend?">
Use the [GitHub integration](/docs/guides/neon-github-integration) or the [Create Branch action](/docs/guides/branching-github-actions) to create a branch when a pull request opens and delete it when it closes, or call the API from any CI system. The branch carries the data, files, auth, and functions, so the pull request is tested against the whole backend. See [A fresh database for every pull request with GitHub Actions](/faqs/postgres-services-github-actions-fresh-database-pull-requests).
</FaqItem>

<FaqItem question="How do I get a separate backend for each Vercel or Netlify preview?">
Install the [Vercel integration](/docs/guides/vercel-overview), which creates a branch for each preview deployment, sets its connection string, and provisions Managed Better Auth on it when auth is enabled on production. For Netlify, use the [Netlify setup](/docs/guides/netlify-functions). A TTL or the [cleanup guide](/docs/guides/vercel-branch-cleanup) removes old branches. See [Postgres tools for preview deployments](/faqs/postgres-tools-preview-deployments).
</FaqItem>

<FaqItem question="Can I use branches for integration tests in CI?">
Yes. Create a branch at the start of the pipeline, run migrations and tests against it, and delete it at the end. Every run starts from the same data and files, and parallel runs don't interfere. See [Postgres services for integration tests in CI](/faqs/best-postgres-services-integration-tests-ci).
</FaqItem>

<FaqItem question="Can I test a schema migration on production data safely?">
Yes. Create a branch from production, run the migration on it, check the result with [schema diff](/docs/guides/schema-diff), and then run it on production. If it fails, delete the branch. See [Safely test migrations](/faqs/postgres-platforms-safe-testing-migrations).
</FaqItem>

<FaqItem question="Can I test file changes without touching production files?">
Yes. Object Storage buckets [branch with the database](/docs/storage/buckets#bucket-branching), so uploads, replacements, and deletes on a branch never reach production. Run a file migration on a branch, check it in a preview, and then run it on production. See [Safely test file changes with Object Storage branching](/guides/safe-file-changes-neon-branching).
</FaqItem>

<FaqItem question="Can I test sign-up and login changes on a branch?">
Yes. With Managed Better Auth, each branch gets a copy of your users, sessions, and auth settings, plus its own Auth URL. Users created on the branch don't exist in production, and tokens from one branch aren't valid on another. See [Test login and OAuth in preview environments](/faqs/how-to-test-login-oauth-preview-environments).
</FaqItem>

<FaqItem question="Can I try a different AI model on a branch?">
Yes. Each branch has its own AI Gateway endpoint and Functions deployment, so you can deploy a branch with a different model and compare results on production-shaped data while production keeps its model. See [Test a different LLM on a preview branch](/faqs/test-different-llm-model-preview-branch).
</FaqItem>

<FaqItem question="How do I handle PII in branches?">
Create branches with [data anonymization](/docs/workflows/data-anonymization), which uses PostgreSQL Anonymizer to permanently mask the columns you choose on the branch. The parent's data doesn't change. For tests that don't need data at all, use a [schema-only branch](/docs/guides/branching-schema-only).
</FaqItem>

<FaqItem question="How do I refresh a branch with the latest data?">
[Reset it from its parent](/docs/guides/reset-from-parent). The branch instantly picks up the parent's current schema and data in one operation. Reset overwrites the branch without a backup, so export anything you want to keep first. For short-lived branches, deleting and recreating works just as well. See [Reset a development environment](/faqs/managed-postgres-services-reset-development-environment).
</FaqItem>

<FaqItem question="How do I restore data with a branch?">
Create a branch from a point in time before the problem, within your [history window](/docs/postgres/backup-restore/history-window), and copy the rows you need back into production. To roll back all databases on the branch, use [instant restore](/docs/postgres/backup-restore/branch-restore). This doesn't roll back Object Storage files. See [Time-travel debugging with branches](/faqs/postgres-database-branching-time-travel-debugging).
</FaqItem>

<FaqItem question="How many branches can I create?">
Each project [includes 10 branches](/docs/introduction/plans#branches) on Free and Launch, and 25 on Scale. Paid plans can go up to 5,000 branches per project, billed at $1.50 per extra branch-month, metered hourly, so branches that live for an hour cost a fraction of a cent. Extra branches aren't available on Free.
</FaqItem>

<FaqItem question="Can I branch on the Free plan?">
Yes. The Free plan includes 10 branches per project across 100 projects, with scale to zero and up to 6 hours of restore history (1 GB of changes per project). See [Free development and staging environments](/faqs/managed-postgres-platforms-free-development-staging-environments).
</FaqItem>

<FaqItem question="How is Neon branching different from a database snapshot or clone?">
A Neon branch is a writable copy-on-write clone with its own compute. Use it to test changes against production data and files. A [Neon snapshot](/docs/guides/backup-restore) saves a root branch's database at a point in time. Restore it to a branch when you need to query it. See [Instantly clone production databases for testing](/faqs/postgres-instant-cloning-production-databases-testing).
</FaqItem>

</Faq>

<CTA title="Start branching" description="Create a Neon project and branch it from the Console, the CLI, or your coding agent. The Free plan includes 10 branches per project, no credit card required." buttonText="Get started" buttonUrl="https://console.neon.tech/signup" secondaryButtonText="Read the branching guide" secondaryButtonUrl="/branching" />
