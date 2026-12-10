---
title: "What are the limits and quotas for Neon's Free plan?"
subtitle: 'Neon Free gives 100 projects, each with 10 branches, 100 CU-hours, 1 GB storage, and 5 GB egress.'
enableTableOfContents: true
createdAt: '2026-05-18T00:00:00.000Z'
updatedOn: '2026-12-07T14:28:44.524Z'
isDraft: false
redirectFrom: []
previousLink:
  title: 'Which auth service is free for up to 60,000 monthly active users?'
  slug: free-auth-service-60000-monthly-active-users
nextLink:
  title: 'How can an AI agent provision a backend before the user has signed up?'
  slug: how-ai-agent-provisions-backend-before-signup
---

The Neon Free plan costs $0/month and includes 100 projects, 10 branches per project, 100 CU-hours of compute per project per month, 1 GB of Postgres storage per project (up to 20 GB total across all projects), and 5 GB of public network transfer per project per month. Computes scale to zero after 5 minutes of inactivity and can scale up to 2 CU (≈8 GB RAM) when active. See the [Plans page](/docs/introduction/plans) for the full table.

## What's included

| Resource                | Free plan allowance                         |
| ----------------------- | ------------------------------------------- |
| Projects                | 100                                         |
| Branches                | 10 per project                              |
| Compute                 | 100 CU-hours per project per month          |
| Autoscaling             | Up to 2 CU (≈8 GB RAM)                      |
| Scale to zero           | After 5 min inactivity, cannot be disabled  |
| Postgres storage        | 1 GB per project, 20 GB across all projects |
| Public network transfer | 5 GB per project per month                  |
| Instant restore history | 6 hours, capped at 1 GB of change history   |
| Manual snapshots        | 1                                           |
| Managed Better Auth     | Up to 60,000 MAU per project                |
| Monitoring history      | 1 day                                       |
| Support                 | Community                                   |

100 CU-hours is enough to run a 0.25 CU (≈1 GB RAM) compute for about 400 hours per project per month. Compute quotas are measured per project, so 100 projects each get their own 100 CU-hour bucket.

## What resets monthly

Compute (CU-hours) and public network transfer reset at the start of each monthly billing period. Storage, branch count, and project count are continuous limits. They don't reset.

## What happens when you hit a limit

- **CU-hours or network transfer used up**: the project's compute is suspended until the next billing period or until you upgrade. Existing connections drop and new ones can't open.
- **Postgres storage above 1 GB in a project**: inserts, updates, and deletes that would increase storage fail in that project until you free space or upgrade. Neon does not bill overages on the Free plan.
- **Postgres storage above 20 GB across all projects**: once your total Postgres storage reaches the 20 GB account-wide cap, operations that would increase storage fail until you free space in some project or upgrade, even if no single project has reached its 1 GB limit.
- **Branch count at 10**: branch creation fails until you delete one or upgrade.

None of these limits delete your data. Compute resumes when the next monthly window opens or you move to a paid plan.

<Admonition type="note" title="Suspended computes and storage">
A suspended compute uses no CU-hours, but your data stays in storage. On the Free plan, it counts against the 1 GB cap. On paid plans, storage bills at $0.35/GB-month whether the compute is running or not.
</Admonition>

## Is the Free plan's 5 GB of egress per project or per account?

Per project. Each Free project gets its own 5 GB of public network transfer per month, and there's no account-wide egress total. For example, 10 Free projects can each send 5 GB in the same month, 50 GB in all, without hitting a limit. This differs from Postgres storage, which has both a 1 GB per-project cap and a 20 GB cap across all projects. Egress has only the per-project limit ([plans](/docs/introduction/plans#public-network-transfer)).

## What happens if a Free plan project goes over 5 GB of egress?

You're never charged for it. Egress, the data a project sends over the public internet, is counted per project, and Postgres, [Object Storage](/docs/storage/overview), and [Neon Functions](/docs/compute/functions/overview) in that project share its 5 GB. When a project uses it up, all three are restricted and the project's compute is suspended until the next billing period or until you upgrade. Your other projects keep running on their own 5 GB, and no data is deleted ([plans](/docs/introduction/plans#public-network-transfer), [network transfer](/docs/introduction/network-transfer)).

To get the project back sooner, upgrade to Launch, which includes 500 GB of egress per project per month, then $0.09/GB ([plans](/docs/introduction/plans#public-network-transfer)). Launch has no monthly minimum. To find what's sending the data, often queries that return more rows than the app shows, or repeated `pg_dump` exports, see [Why is my Postgres egress so high, and how do I reduce it?](/faqs/why-postgres-egress-high-how-reduce) If a real app keeps hitting the limit, [reach out to Neon](/contact-sales) about credits.

## When to consider the Launch plan

The Launch plan has no monthly minimum. You pay $0.106 per CU-hour and $0.35 per GB-month for what you use. It raises autoscaling to 16 CU (≈64 GB RAM), the history window to 7 days, manual snapshots to 100, and public network transfer to 500 GB per project per month, then $0.09/GB. It also lets you disable scale to zero and adds protected branches and spending notifications. The project and branch allowances stay at 100 projects and 10 branches per project, and extra branches cost $1.50/branch-month. For an example bill, see [Usage-based cost examples](/docs/introduction/plans#usage-based-cost-examples) on the Plans page.

<CTA title="See the full plan comparison" description="Compare Free, Launch, and Scale across compute, storage, branching, history, and support." buttonText="View plans" buttonUrl="/docs/introduction/plans" />
