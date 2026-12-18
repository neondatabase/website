---
title: You can now set spending limits on Neon
description: >-
  Set a monthly dollar limit for your Neon organization and suspend services
  when you reach it
excerpt: >-
  Neon organizations can now set a monthly spending limit that suspends Postgres
  compute, Functions, and Object Storage when it's reached. Set it from the
  Console, the CLI, the API, or your coding agent. Below are five example apps,
  from a side project to a high-traffic platform, with what each costs per month
  and where we'd set the limit.
date: '2026-12-17T12:00:00'
category: product
categories:
  - product
authors:
  - carlota-soto
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/neon-spending-limits/cover.jpg
  alt: Neon billing card with a $100 monthly limit, $42.13 spent so far, and Suspend projects selected
isFeatured: false
seo:
  title: Neon spending limits and monthly cost examples - Neon
  description: >-
    Neon spending limits cap your monthly bill and can suspend services at the
    limit. See what Neon costs for five example apps, from $16 to $2,000 a month.
  keywords: []
  noindex: false
  ogTitle: You can now set spending limits on Neon
  ogDescription: >-
    Cap your monthly Neon bill from the Console, CLI, API, or your coding agent.
    Five example apps with monthly costs and a suggested limit.
  image: https://cdn.neonapi.io/public/images/pages/blog/neon-spending-limits/social.jpg
---

As of today, you can set a monthly [spending limit](/docs/introduction/spending-limits) for your Neon organization. Neon could already [email you](/docs/introduction/spending-limits#notifications) when spending approached an amount you chose; now, it can also suspend your projects when you reach the limit, and keep them suspended until you raise it or the next month begins.

![Neon spending limit settings with a $100 monthly limit and Suspend projects selected](https://cdn.neonapi.io/public/images/pages/blog/neon-spending-limits/spending-limit-setup.png)

## How it works

A spending limit is a monthly dollar amount for your whole organization. It covers total usage across all its projects for the [calendar month](/docs/introduction/spending-limits#how-neon-counts-spending). Each limit runs in one of two modes: notifications only (only email alerts), or suspend services when the limit is reached.

You can set a limit from the [Console](/docs/introduction/spending-limits#manage-a-spending-limit-in-the-console), the [Neon CLI](/docs/introduction/spending-limits#manage-a-spending-limit-with-the-neon-cli), the [API](/docs/introduction/spending-limits#manage-a-spending-limit-with-the-neon-api), or the [Neon MCP Server](/docs/ai/neon-mcp-server). E.g. with the Neon MCP Server connected, a prompt like this is enough:

```text filename="Prompt your agent" shouldWrap
Set a $25 monthly spending limit on my Neon organization.
Suspend services when the limit is reached.
```

The agent calls `set_organization_spending_limit`. It can also read the current limit and usage with `get_organization_spending_limit`, or turn suspension off with `disable_organization_spending_limit`.

In the Console, open Billing for your organization, select Set spending limit on the Spending limit card, enter a monthly amount, and choose Suspend projects or Only send email alerts.

With the Neon CLI:

```bash
# Set a $25 limit (new limits suspend services by default)
neon orgs spending-limit set --amount 25 --org-id <org_id>
```

```bash
# Notifications only
neon orgs spending-limit set --amount 25 --suspend-on-limit=false --org-id <org_id>
```

```bash
# Check the limit, current usage, and status
neon orgs spending-limit get --org-id <org_id>
```

And with the API:

```bash shouldWrap
curl -X PUT "https://console.neon.tech/api/v2/organizations/$ORG_ID/billing/spending_limit" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"spending_limit_cents": 2500, "spending_limit_enabled": true}'
```

With suspension on, once Neon detects that your usage for the month has reached the limit,

- Postgres compute will suspend: you won't be able to connect, read, or write, and you can't create or restore snapshots
- Functions will stop, and you can't deploy or invoke them: scheduled triggers that come due during the suspension don't run later
- Object Storage reads, writes, and deletes will be blocked
- AI Gateway won't be affected, since it already has its own limit (your [prepaid credit balance](/docs/ai-gateway/prepaid-credits))

<Admonition type="important">
A spending limit isn't a guaranteed maximum. Neon can take 1 to 2 hours to detect that you've reached it, and storage keeps billing while services are suspended. Set the limit below the most you're willing to spend. The pricing examples below show where we'd set it for five types of app.
</Admonition>

Most blocked requests will fail with a [`SPENDING_LIMIT_EXCEEDED` error](/docs/introduction/spending-limits#errors-while-services-are-suspended), so you can tell a suspension apart from an outage. To stop the suspension, raise the limit or remove it, and services [start coming back immediately](/docs/introduction/spending-limits#restore-services).

<Admonition type="tip" title="Our recommendation">
Suspension can take your app offline. We recommend it only for organizations that hold side projects, or that you use only for development and testing. For production apps, use notifications only.
</Admonition>

## What running an entire backend costs on Neon, and where to set the limit: five use case examples

To show how this works in practice, here are five example apps. For each one, we estimated the monthly cost and suggested a limit and mode we'd set.

The rule we follow for the limit:

- **Set it about 1.5x your expected bill, so a normal month doesn't trigger it.** Neon [emails you at 80%](/docs/introduction/spending-limits#notifications) of the limit, so at 1.5x the first email arrives when you're about 20% over a normal month. With suspension on, the same headroom keeps a busy week from taking your app offline.
- **Set your limit below the most you'd be willing to pay.** Neon can take a while to detect that you've reached it, and you can go over the limit during that time. Database storage and object storage also keep billing for the rest of the month, even while services are suspended.

Side note: AI Gateway model usage isn't included in the examples below, because it draws from [prepaid credits](/docs/ai-gateway/prepaid-credits).

### Side project or MVP

<Admonition type="note" title="The setup">
An app with its first users, used a few hours a day. Users sign in, upload files, and a few webhooks run in the background. One project with a production branch that scales to zero when idle, plus short-lived preview branches.
</Admonition>

| **Service**                             | **Usage**                                                                                                                                 | **Monthly cost (Launch plan)** |
| :-------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- |
| Lakebase Postgres (compute and storage) | 1 GB database, active about 9 hours a day, mostly at 0.25 to 1 CU (≈1 to 4 GB RAM), peaking at 2 CU (≈8 GB RAM), for 140 CU-hours a month | $15.19                         |
| Neon Object Storage                     | 2 GB of files                                                                                                                             | $0.05                          |
| Neon Functions                          | 100,000 function calls of about 0.25 s                                                                                                    | $0.39                          |
| Managed Better Auth, egress             | 1,000 monthly active users (email and social sign-in), 10 GB of egress                                                                    | $0                             |
| **Total**                               |                                                                                                                                           | **about $16/month**            |

**The limit we'd set: $25, suspend services**

- Nobody is paying us yet, so a surprise would hurt us more than a few hours offline
- At a peak of 2 CU, the database costs about $0.21 an hour, so the detection delay adds well under a dollar

### SaaS with paying users

<Admonition type="note" title="The setup">
A small B2B SaaS with steady traffic during the day and background jobs at night. The production database stays on around the clock. One project with an always-on production branch, plus a staging branch kept all month that scales to zero when nobody is testing.
</Admonition>

| **Service**                             | **Usage**                                                                                                                 | **Monthly cost (Launch plan)** |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Lakebase Postgres (compute and storage) | 5 GB database, always on, mostly at 0.25 CU (≈1 GB RAM) with short bursts to 0.5 CU (≈2 GB RAM), for 190 CU-hours a month | $21.89                         |
| Object Storage                          | 25 GB of files                                                                                                            | $0.58                          |
| Functions                               | 1 million API calls and background jobs of about 0.25 s                                                                   | $3.90                          |
| Managed Better Auth, egress             | 10,000 MAU, 50 GB of egress                                                                                               | $0                             |
| **Total**                               |                                                                                                                           | **about $26/month**            |

**The limit we'd set: $40 on Launch, email notifications only**

- Customers depend on this app, so we'd never want it suspended
- It's also hard to overspend much here: most of the bill is one small database that stays on all month, and [autoscaling](/docs/introduction/autoscaling) caps how much compute it can use. The parts that grow with traffic are cheap; twice as many API calls adds about $4 in Functions, and 25 GB more files adds about $0.60
- An email at $32 (80%) and again at $40 gives us plenty of warning if something unusual happens, like a runaway background job

### AI agent app, a backend per user

<Admonition type="note" title="The setup">
An AI agent app where each user's agent deploys its own isolated backend for memory, tool results, and files. The architecture is [one project per creator](/docs/guides/ai-agent-integration) with 100 projects, each with a Neon backend that scales to zero when the agent is idle. Functions run the agent loop. Each project also keeps a dev branch all month for versioning.
</Admonition>

| **Service**                       | **Usage**                                                                                                                                                  | **Monthly cost (Launch plan)** |
| :-------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- |
| Lakebase Postgres (100 databases) | 100 separate Postgres databases of 100 MB each (10 GB in total), each active about an hour a day at 0.25 CU (≈1 GB RAM), for 720 CU-hours a month in total | $79.82                         |
| Object Storage                    | 50 GB of files                                                                                                                                             | $1.15                          |
| Functions                         | 50,000 agent runs of about 20 s (mostly waiting on model APIs) plus 1 million API calls of about 0.25 s                                                    | $12.96                         |
| Managed Better Auth, egress       | 100 creators, 5,000 MAU, 200 GB of egress                                                                                                                  | $0                             |
| **Total**                         |                                                                                                                                                            | **about $94/month**            |

**The limit we'd set: $150 on Launch, email notifications only**

- Agent workloads are the hardest to predict, because the agents decide how much they run
- Most of this bill is compute: 100 databases that are each active about an hour a day. If a prompt change or a loop that won't stop keeps them awake for one more hour a day, the bill goes up by about $80. An email at $120 (80%) would catch that within days, without taking every user's agent offline
- Functions are a smaller risk: doubling every agent run adds about $13

### Production SaaS at scale

<Admonition type="note" title="The setup">
A production app with sustained traffic all day, a growing user base, and a team shipping changes through pull requests. One project with an autoscaling production branch, a staging branch kept all month, and a preview branch for each open pull request.
</Admonition>

| **Service**                             | **Usage**                                                                                                                                   | **Monthly cost (Scale plan)** |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Lakebase Postgres (compute and storage) | 500 GB database, always on, autoscaling from 3 to 7 CU (≈12 to 28 GB RAM) and averaging about 4 CU (≈16 GB RAM), for 3,000 CU-hours a month | $841                          |
| Object Storage                          | 1 TB of files                                                                                                                               | $23                           |
| Functions                               | 10 million API calls of about 0.25 s                                                                                                        | $45.58                        |
| Managed Better Auth, egress             | 250,000 MAU, 750 GB of egress                                                                                                               | $22.50                        |
| **Total**                               |                                                                                                                                             | **about $932/month**          |

**The limit we'd set: $1,500 on Scale, email notifications only**

- Most of the bill is one always-on database that autoscales between 3 and 7 CU. If it averages one CU more than usual, about 5 CU instead of 4, that adds about $160 a month. If it ran at its 7 CU maximum all month, compute would cost about $470 more
- The rest grows with traffic: twice as many API calls adds about $45 in Functions, twice the egress adds about $70, and 100 GB more data adds about $35 in storage
- The 80% email arrives at $1,200, about 30% above a normal month of about $930. Ordinary growth won't set it off, but running near the 7 CU maximum would

### High-traffic platform

<Admonition type="note" title="The setup">
A consumer platform with a 1 TB database, heavy file traffic, and a busy API, with compliance and SLA needs. One project on the Scale plan with an autoscaling production branch, a staging branch kept all month, and a preview branch for each open pull request.
</Admonition>

| **Service**                             | **Usage**                                                                                                                                  | **Monthly cost (Scale plan)** |
| :-------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------- |
| Lakebase Postgres (compute and storage) | 1 TB database, always on, autoscaling from 6 to 14 CU (≈24 to 56 GB RAM) and averaging about 8 CU (≈32 GB RAM), for 6,000 CU-hours a month | $1,682                        |
| Object Storage                          | 3 TB of files                                                                                                                              | $69                           |
| Functions                               | 50 million API calls of about 0.25 s                                                                                                       | $227.92                       |
| Managed Better Auth, egress             | 750,000 MAU, 1 TB of egress                                                                                                                | $45                           |
| **Total**                               |                                                                                                                                            | **about $2,024/month**        |

**The limit we'd set: $3,000 on Scale, email notifications only**

- This limit is a budget alarm
- Most of the bill is one always-on 1 TB database that autoscales between 6 and 14 CU. If it averages one CU more than usual, about 9 CU instead of 8, that adds about $160 a month. If it ran at its 14 CU maximum all month, compute would cost about $940 more
- Traffic is the other big variable: twice as many API calls adds about $230 in Functions, and twice the egress adds about $90
- The 80% email arrives at $2,400, so a lasting increase shows up before the bill does, while a normal month stays below it

## FAQ

### Does Neon have a spending cap?

Yes. Organization admins on [paid plans](/docs/introduction/plans) can set a monthly [spending limit](/docs/introduction/spending-limits) in the [Console](/docs/introduction/spending-limits#manage-a-spending-limit-in-the-console), with the [Neon CLI](/docs/introduction/spending-limits#manage-a-spending-limit-with-the-neon-cli), with the [Management API](/docs/introduction/spending-limits#manage-a-spending-limit-with-the-neon-api), or through the [Neon MCP Server](/docs/ai/neon-mcp-server). With suspension on, Neon suspends Postgres compute, Functions, and Object Storage when the organization's usage for the month reaches the limit. It isn't a guaranteed maximum: detection takes 1 to 2 hours, and [storage](/docs/introduction/plans#storage) continues to bill while services are suspended.

### Will a spending limit take my production app offline?

Only if suspension is on. New limits suspend services by default, so for production, [turn suspension off](/docs/get-started/production-checklist#use-spending-limits-for-notifications-only-in-production) when you set the limit and you'll get [emails at 80% and 100%](/docs/introduction/spending-limits#notifications) instead. Limits created before suspension was available [stay notification-only](/docs/introduction/spending-limits#about-spending-limits).

### Does the spending limit include AI Gateway?

No. [AI Gateway](/docs/ai-gateway/overview) uses your [prepaid credit balance](/docs/ai-gateway/prepaid-credits) as its own limit, and it keeps working while other services are suspended.

### What's the difference between spending limits and consumption limits?

[A spending limit](/docs/introduction/spending-limits#spending-limits-and-consumption-limits) is a dollar amount for a whole organization. [Consumption limits](/docs/guides/consumption-limits) are set per project with the API, on compute, storage, or data transfer, and are built for platforms that need a quota per customer. You can use both.

### How much should I set my spending limit to?

Start from your [normal monthly bill](/docs/introduction/monitor-usage) and set the limit at about 1.5x that amount. Neon [emails you at 80%](/docs/introduction/spending-limits#notifications) of the limit, so the first email arrives when you're about 20% over a normal month, and a busy week won't trigger suspension. Then check that the limit is below the most you'd be willing to pay. The [five example apps](/pricing#backend-cost-examples) above show where we'd set it for bills from $16 to about $2,000 a month.

### Should I turn on suspension?

Turn it on for side projects and for organizations you use only for development and testing, where a few hours offline costs less than a surprise bill. [Leave it off for production apps](/docs/get-started/production-checklist#use-spending-limits-for-notifications-only-in-production): customers depend on them, and the emails at 80% and 100% give you time to react. In our five examples, only the side project uses suspension.

### Can I set different limits for production and development?

No. Each [organization](/docs/manage/organizations) has [one limit and one mode](/docs/introduction/spending-limits#about-spending-limits), and it covers every project in the organization. If an organization runs anything in production, use notifications only. To cap a single project, use per-project [consumption limits](/docs/guides/consumption-limits).

### How far over the limit can I go?

Neon takes 1 to 2 hours to detect that you've reached the limit, and you keep paying for whatever runs in that time. For a small app, that's very little: the side project example peaks at 2 CU, which costs about [$0.21 an hour](/docs/introduction/plans#compute). [Storage](/docs/introduction/plans#storage) also keeps billing after services are suspended, so the larger your database and files, the more room you should leave below the most you'd pay.

### What happens to my data when services are suspended?

[Nothing is deleted](/docs/introduction/spending-limits#what-happens-when-you-reach-the-limit). Your databases, branches, and objects stay in place, and most blocked requests fail with a [`SPENDING_LIMIT_EXCEEDED` error](/docs/introduction/spending-limits#errors-while-services-are-suspended), so you can tell a suspension apart from an outage. Raise the limit, switch to notifications only, or remove the limit, and services [start coming back](/docs/introduction/spending-limits#restore-services) as soon as you save.

### When does the limit reset?

At [midnight UTC on the first day of each calendar month](/docs/introduction/spending-limits#how-neon-counts-spending). Suspended services [recover automatically](/docs/introduction/spending-limits#restore-services), which can take up to about 15 minutes.

Read the [spending limits docs](/docs/introduction/spending-limits) for the full details, or [set a limit now](https://console.neon.tech).
