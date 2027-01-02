---
title: 'Neon vs Amazon RDS: Staging and branching for large databases'
subtitle: What a production-sized staging environment costs on each, how to refresh it, and how to give every pull request or coding agent its own copy without exposing customer data.
breadcrumbTitle: Staging and branching
parentGuide: neon-vs-rds
author: carlota-soto
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2027-01-01T00:00:00.000Z'
updatedOn: '2027-01-02T14:37:33.872Z'
---

## TL;DR

- **Cost:** for a 1 TB app, a production-sized staging environment costs [about $1,154 a month on RDS](#staging-cost), or $409 if you stop it outside working hours. On Neon, it's a branch that costs about $96.
- **Size:** an RDS copy pays for a full volume, so its cost grows with the database. A Neon branch pays for the data you change on it.
- **Pull requests and coding agents:** each one can have its own branch of production, usually ready in about a second at any size. Twenty of them cost about $133 a month in the example below.
- **Refreshing staging:** on Neon, one command resets the branch to production's current data and keeps the connection string. On RDS, you restore a new instance.
- **Customer data:** use an anonymized branch or a schema-only branch (both in beta) when people or agents shouldn't see real records.

<Admonition type="note">
Features and prices in this guide were checked against the Neon and AWS documentation and price lists on January 1, 2027. RDS prices are on-demand rates for US East (N. Virginia). Confirm the current rates on the [Neon pricing](/pricing) page and on the <a href="https://aws.amazon.com/rds/postgresql/pricing/" target="_blank" rel="nofollow noopener noreferrer">RDS for PostgreSQL pricing</a> page before you decide.
</Admonition>

Most staging databases start as a good copy of production. Then production moves on. Refreshing a 1 TB copy takes planning, so it gets postponed. In the meantime, migrations get tested on data that no longer looks like production, and the slow backfill or the unexpected null shows up on release day.

Staging drifts because copying a large database is slow and expensive. When production runs on Neon, a copy is a branch, and that changes both.

## How do teams build staging on RDS?

The usual way is to restore a production snapshot. RDS <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html" target="_blank" rel="nofollow noopener noreferrer">always restores to a new instance</a>, and that page describes two things that matter for a large database:

- **The data loads after the instance is available.** Blocks arrive from Amazon S3 in the background or when a query first asks for them, so early queries and migration timings can be slower than in production.
- **The storage can't be smaller than the original.** You pay for a full volume, even if staging only touches a few tables.

To refresh staging, you do it again: restore another instance, run your masking scripts, point staging at it, and delete the old one.

Teams have good ways to lower the cost, and each has a limit:

- **Use a smaller instance.** You can <a href="https://docs.aws.amazon.com/cli/latest/reference/rds/restore-db-instance-from-db-snapshot.html" target="_blank" rel="nofollow noopener noreferrer">choose another instance class</a> when you restore. The volume stays the same size, and performance tests no longer match production.
- **Stop it when nobody is working.** You don't pay for instance hours while it's stopped, but <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">you still pay for storage</a>. RDS starts it again after seven days, and AWS says a start can take from minutes to hours.
- **Load a subset of the data.** AWS DMS can <a href="https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.CustomizingTasks.Filters.html" target="_blank" rel="nofollow noopener noreferrer">filter rows</a> as it copies them. This costs the least, but you maintain the filters, and a migration that's fast on 50 GB can still be slow on 1 TB.

## How does a Neon branch work?

A [branch](/docs/introduction/branching) starts as a reference to production's data at one moment, and nothing is copied until you change something. This is called copy-on-write, and it's why a branch of 5 TB is ready about as fast as a branch of 5 GB.

- **It has its own compute.** Queries on staging don't use production's CPU or memory, and creating a branch [adds no load](/docs/introduction/branching) to production. You choose the compute's size, and it can [scale to zero](/docs/introduction/scale-to-zero) when it's idle.
- **It pays for changes only.** Storage for a child branch is [the data changed since it was created](/docs/introduction/plans#storage), and never more than the size of the data itself.
- **It's isolated.** Writes, dropped tables, and failed migrations stay on the branch.

**Neon gives you the developer experience of a brand-new project, even when you're running a terabyte of production Postgres.**

### How do you refresh staging from production?

A branch keeps the data it had when you created it, so it doesn't follow production on its own. To bring it up to date, [reset it from its parent](/docs/guides/reset-from-parent):

```bash
neon branches reset staging --parent
```

The reset replaces the branch's data and schema with production's current state. Connections drop briefly, and the connection string stays the same. You can run it every night, or before each release.

Everything you changed on staging is lost, so keep test accounts and staging settings in a script that runs after the reset. If staging has child branches, add `--preserve-under-name` to move them to a backup branch.

## What does staging cost for a multi-TB Postgres app? (#staging-cost)

On RDS, staging costs an instance plus a full volume. On Neon, it costs the compute hours you use plus the data you change. This is the staging part of the [1 TB example in the main guide](/guides/neon-vs-rds#cost-examples), with the RDS workarounds included:

| Staging for a 1 TB app                               | Compute | Storage | Monthly total |
| :--------------------------------------------------- | :------ | :------ | :------------ |
| RDS, same size as production, always on              | $981.12 | $172.50 | **$1,153.62** |
| RDS, same size, stopped outside working hours        | $236.54 | $172.50 | **$409.04**   |
| RDS, smaller instance, always on                     | $245.28 | $172.50 | **$417.78**   |
| RDS, smaller instance, stopped outside working hours | $59.14  | $172.50 | **$231.64**   |
| Neon branch on the Scale plan                        | $78.14  | $17.50  | **$95.64**    |

<details>
<summary>See the assumptions and the math</summary>

- **Working hours:** 8 hours a day on 22 workdays, or 176 hours a month. A full month is 730 hours.
- **RDS compute:** production-sized is a single-zone `db.m8g.4xlarge` at $1.344 an hour. Smaller is a `db.m8g.xlarge` at $0.336 an hour.
- **RDS storage:** 1,500 GB of gp3 × $0.115 = $172.50. The volume is 1.5 times the data, the same as production's.
- **Neon:** 176 hours × 2 CU × $0.222 = $78.14, plus 50 GB of changes × $0.35 = $17.50.

</details>

A development environment adds another $417.78 on RDS (the smaller instance, always on). On Neon, it's a second branch for $26.54: 176 hours × 0.5 CU × $0.222 = $19.54, plus 20 GB of changes × $0.35 = $7.

**At 5 TB, the difference grows.** The RDS volume becomes 7,500 GB, or $862.50 a month, before any compute. Production-sized staging costs $1,843.62 always on, and $1,099.04 if you stop it outside working hours. The Neon branch still costs $95.64 if the team does the same work on it, or $165.64 if it changes 250 GB instead of 50.

### What do 20 pull request branches cost?

About $133 a month on the Scale plan. Assume 20 pull requests are open at any time, and each branch runs 1 CU (≈4 GB RAM) for one hour per workday and changes 5 GB:

| Part of the bill | Math                                   | Monthly cost |
| :--------------- | :------------------------------------- | :----------- |
| Compute          | 20 branches × 22 hours × 1 CU × $0.222 | $97.68       |
| Changed data     | 20 branches × 5 GB × $0.35             | $35.00       |
| Extra branches   | 23 in total, and the plan includes 25  | $0           |
| **Total**        |                                        | **$132.68**  |

The 23 are production, staging, development, and the 20 pull requests. Past 25, each extra branch costs [$1.50 a month, prorated hourly](/docs/introduction/plans#extra-branches).

On RDS, 20 restored copies would cost $3,450 a month in storage alone (20 × $172.50), so sharing one staging database is the practical choice there.

Environments are only part of the bill. If your production traffic is very steady and your team is heavily invested in the AWS ecosystem, RDS can still be the better fit. The [main guide](/guides/neon-vs-rds#cost-examples) compares the full cost.

## How do you set up staging and pull request branches?

These commands use the [Neon CLI](/docs/cli/branches) and assume that your production branch is named `production`.

### Create a staging branch

```bash
neon branches create --name staging --parent production --cu 0.5-4
```

The `--cu` option sets the autoscaling range. Staging gets its own connection string, which stays the same when you reset it.

### Create a branch for every pull request

Create the branch when a pull request opens, and delete it when it closes. Add an expiration date, so the branch is cleaned up even if a workflow fails:

```bash
# Expires in 7 days. On macOS, use: date -u -v+7d +%Y-%m-%dT%H:%M:%SZ
neon branches create --name preview/pr-123 --parent production \
  --expires-at "$(date -u -d '+7 days' +%Y-%m-%dT%H:%M:%SZ)"
```

[Automate branching with GitHub Actions](/docs/guides/branching-github-actions) has a complete workflow, and [Branch expiration](/docs/guides/branch-expiration) covers the limits, including the 30-day maximum. To decide whether you still need a shared staging branch, see [Branch-per-PR is not the same as a staging database](/guides/branch-per-pr-vs-staging-database). If many branches run at once, check the [limit on active computes](/docs/manage/computes#concurrently-active-compute-limit) per project, which you can ask to raise on the Scale plan.

Shepherd, a commercial insurance startup, replaced its testing database with branches created in CI:

> "Branching saves us both money and developer time. We no longer have to set up an actual testing database instance and make sure the data is always synced with production. We now spin up an ephemeral branch when we need to and then tear it down via the create/delete Github Actions"
>
> Angelina Quach, Software Engineer at Shepherd ([case study](/blog/adopting-neon-branching-in-ci-cd-pipelines-a-practical-story-by-shepherd))

### Rehearse a migration before you run it in production

Create a branch, run the migration on it, and review what changed:

```bash
neon branches create --name rehearsal --parent production --cu 8
neon connection-string rehearsal --psql -- -f migration.sql
neon diff --branch rehearsal
```

The migration runs on all of your data, so you find the duplicate row that breaks a unique index, or the backfill that takes an hour. Use production's compute size, so the timing is useful. [`neon diff`](/docs/cli/diff) then shows the schema changes against production.

A rehearsal has no live traffic, so it won't show you queries waiting on a lock. Review the locks separately, and delete the branch when you're done, because rewriting a large table adds to its storage.

## How do you keep customer data out of staging?

A regular branch contains everything production does, including customer records. Choose the type of branch based on who will use it:

| Option                                                                  | What's on the branch                                  | Status and plans                                       | Good for                                          |
| :---------------------------------------------------------------------- | :---------------------------------------------------- | :----------------------------------------------------- | :------------------------------------------------ |
| [Anonymized branch](/docs/workflows/data-anonymization)                 | Production's data, with the columns you choose masked | Beta. Postgres 14 to 18                                | Realistic tests without personal data             |
| [Schema-only branch](/docs/guides/branching-schema-only)                | Tables and indexes, with no rows                      | Beta. Up to 20 GB per branch on Scale, 3 GB on Launch  | Teams that can't use production data at all       |
| Regular branch of a [protected branch](/docs/guides/protected-branches) | All of production's data, with new role passwords     | Paid plans. 5 protected branches on Scale, 2 on Launch | People who already have access to production data |

**Anonymized branches** mask the data once, when you create the branch or rerun the masking. Plan for three things on a large database:

- The branch can't accept connections while masking runs.
- Masked rows count as changed data, so they add to the branch's storage.
- You can't reset an anonymized branch. To refresh it, create a new one and update the connection string. Schema-only branches can't be reset either, because they have no parent.

**Protecting production** gives child branches new passwords, so a leaked staging password doesn't open production. It doesn't hide any data. To limit what each person or service can read, create [Postgres roles](/docs/manage/database-access) with access to only the tables they need.

On RDS, you build this step yourself. You can run a masking script after each restore, or use <a href="https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.CustomizingTasks.TableMapping.SelectionTransformation.Transformations.html" target="_blank" rel="nofollow noopener noreferrer">AWS DMS masking rules</a> while you copy the data.

## How do you give a coding agent a copy of the production database?

Create a branch for the task and give the agent that branch's connection string. The agent works with production's schema and data at full size, and if it drops a table, it drops it on its own branch. The isolation depends on which credentials it has:

1. Protect the production branch, so the passwords on the agent's branch don't work on production.
2. Give the agent the branch's connection string only. A [Neon API key](/docs/manage/api-keys) can manage other branches in the project, so keep it in the tool that creates the branches.
3. Start from an anonymized or schema-only branch if the agent, or its model provider, shouldn't see customer data.
4. Set an expiration, so the branch is deleted if the task is abandoned.

[Isolated subagents with Neon branching](/guides/isolated-subagents-neon-branching) has an example with several agents in parallel.

## Plan your move from RDS

A branch shares storage with its parent, so all of this starts with production on Neon. You can move with [logical replication](/docs/guides/logical-replication-rds-to-neon) while RDS keeps serving traffic. For a large database, [plan the migration with the Neon team](/migration-assistance).

## Frequently asked questions

<Faq>

<FaqItem question="How long does it take to create a staging copy of a multi-TB Postgres database?">

On Neon, usually about a second, because a [branch](/docs/introduction/branching) doesn't copy the data. On RDS, you restore a snapshot to a new instance, and its data <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html" target="_blank" rel="nofollow noopener noreferrer">keeps loading from Amazon S3</a> after the instance is available. The more data you have, the longer that takes.

</FaqItem>

<FaqItem question="Does a staging branch slow down production?">

No. Creating a branch adds no load to production, and queries on the branch run on its own compute. A heavy report or a failed migration on staging doesn't use production's CPU, memory, or connections.

</FaqItem>

<FaqItem question="Do I pay for storage twice when I branch a 1 TB database?">

No. You pay for the 1 TB once, on the production branch. Each child branch pays $0.35 per GB-month for [the data changed since it was created](/docs/introduction/plans#storage). A branch with 50 GB of changes adds $17.50 a month.

</FaqItem>

<FaqItem question="Can I stop an RDS staging instance to save money?">

Yes, for up to seven days at a time. You stop paying for instance hours, but <a href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html" target="_blank" rel="nofollow noopener noreferrer">storage and backups are still billed</a>, and RDS starts the instance again after the seventh day. In the 1 TB example, stopping staging outside working hours lowers it from $1,153.62 to $409.04 a month.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-rds" title="Neon vs Amazon RDS" description="The full comparison, with a worked cost example" icon="database">Neon vs Amazon RDS</a>
<a href="/guides/neon-vs-rds-backup-restore" title="Backup and restore" description="What happens when a database fails, and how long recovery takes" icon="invert">Backup and restore</a>
<a href="/guides/neon-vs-rds-storage" title="Storage" description="Why the RDS bill stays the same after you delete data" icon="data">Storage</a>
<a href="/guides/neon-vs-rds-compute" title="Compute" description="Size compute for a large database" icon="scale-up">Compute</a>
<a href="/guides/neon-vs-rds-pricing" title="Pricing" description="Compare the two bills line by line" icon="wallet">Pricing</a>
</DetailIconCards>

<MigrationHelp/>

<NeedHelp/>
