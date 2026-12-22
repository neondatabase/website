---
title: 'Which managed Postgres services have the cheapest egress pricing?'
subtitle: "For most apps, Neon: its paid plans include 500 GB of egress per project each month, then $0.09/GB. Past the allowances, Railway has the lowest rate ($0.05/GB) and Google Cloud SQL the highest ($0.19/GiB)."
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-03T15:22:49.434Z'
isDraft: false
previousLink:
  title: 'Which managed Postgres services automatically resize compute as traffic grows without requiring a manual plan upgrade?'
  slug: managed-postgres-services-auto-resize-compute
nextLink:
  title: 'Which managed Postgres services let you spin up a full database copy for each feature branch and delete it when the branch closes?'
  slug: managed-postgres-services-feature-branch-database-copies
---

For most apps, Neon. Egress, the data your database sends out to clients over the internet, has two parts: how much each plan includes and what each GB costs after that. Neon's Launch and Scale plans include 500 GB per project per month, then $0.09/GB, and each new project brings its own 500 GB ([plans](/docs/introduction/plans#public-network-transfer)). Most others give one allowance per account, organization, or workspace, usually smaller, or none, so an app that sends a few hundred GB a month usually pays nothing on Neon and something on most of the rest. In October 2026, over 95% of Neon customers stayed within the included 500 GB in every project ([We're lowering egress prices](/blog/were-lowering-egress-prices)).

## How do egress prices compare across managed Postgres services?

| Service                    | Included each month                                                    | After that                                                       |
| -------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Neon** Launch and Scale  | 500 GB **per project**                                                 | $0.09/GB                                                         |
| **Neon** Free              | 5 GB per project                                                       | Not billed: the project's compute suspends until the next period |
| **Supabase** Pro           | 250 GB uncached and 250 GB cached **per organization**                 | $0.09/GB uncached, $0.03/GB cached                               |
| **AWS RDS for PostgreSQL** | 100 GB per AWS account                                                 | $0.09/GB for the first 10 TB, then down to $0.05/GB past 150 TB  |
| **Google Cloud SQL**       | None for internet egress                                               | $0.19/GiB, or $0.05/GiB through Cloud Interconnect               |
| **Render**                 | Per workspace: 5 GB on Hobby, 25 GB on Pro, 1 TB on Scale ($499/month) | $0.15/GB                                                         |
| **Railway**                | None for egress specifically                                           | $0.05/GB                                                         |

Sources: [Neon plans](/docs/introduction/plans#public-network-transfer), [Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress), [AWS RDS for PostgreSQL pricing](https://aws.amazon.com/rds/postgresql/pricing/) (US East, N. Virginia, from the AWS Price List published 2026-11-19), [Cloud SQL pricing](https://cloud.google.com/sql/pricing), [Render outbound bandwidth](https://render.com/docs/outbound-bandwidth), [Render pricing](https://render.com/pricing), [Railway pricing](https://docs.railway.com/reference/pricing/plans), [AWS Free Tier data transfer](https://aws.amazon.com/blogs/aws/aws-free-tier-data-transfer-expansion-100-gb-from-regions-and-1-tb-from-amazon-cloudfront-per-month/).

## What does 400 GB of egress a month cost on each?

One production app whose database sends 400 GB a month to clients outside the provider, counting egress only:

| Service          | Egress cost                                                                        |
| ---------------- | ---------------------------------------------------------------------------------- |
| Neon Launch      | **$0**, inside the project's 500 GB                                                |
| Supabase Pro     | (400 − 250) × $0.09 = **$13.50**, if it's all uncached database traffic            |
| Railway          | 400 × $0.05 = **$20**, which counts against the plan's included usage              |
| AWS RDS          | (400 − 100) × $0.09 = **$27**, if nothing else in the account uses the free 100 GB |
| Render Pro       | (400 − 25) × $0.15 = **$56.25**                                                    |
| Google Cloud SQL | 400 × $0.19 = **$76** (per GiB)                                                    |

Railway's plans include usage: $5 a month on Hobby and $20 on Pro, shared by CPU, memory, and egress ([Railway pricing](https://docs.railway.com/reference/pricing/plans)). If the app's compute already uses that up, the full $20 of egress is billed.

## Why does a per-project allowance matter?

Because most teams run more than one database. On Neon, a second app, a staging project, or a dedicated project per customer or per agent each gets its own 500 GB, and Postgres, [Object Storage](/docs/storage/overview), and [Neon Functions](/docs/compute/functions/overview) in that project share it ([plans](/docs/introduction/plans#public-network-transfer)). On Supabase, every project and preview branch draws from the organization's 250 GB ([Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress)), and on Render, every service in the workspace shares one allowance ([Render outbound bandwidth](https://render.com/docs/outbound-bandwidth)). Three apps sending 200 GB each cost $0 in egress on Neon, and (600 − 250) × $0.09 = $31.50 on Supabase Pro.

Neon also has no plan fee on Launch and Scale: you pay for compute, storage, and transfer as you use them, with no monthly minimum ([plans](/docs/introduction/plans)).

## When is another service cheaper?

- **Very high egress from one project.** Past the 500 GB allowance, Railway's $0.05/GB is lower than Neon's $0.09/GB. Neon still costs less up to about 1.1 TB a month per project; beyond that, Railway's egress line is smaller.
- **Traffic that stays inside one cloud.** Cloud SQL doesn't charge for egress to Compute Engine in the same region ([Cloud SQL pricing](https://cloud.google.com/sql/pricing)), and Render doesn't bill private traffic between its services in the same region ([Render outbound bandwidth](https://render.com/docs/outbound-bandwidth)). If your app and database run side by side there, little of the traffic counts.
- **Cached files.** Supabase bills files served from its CDN cache at $0.03/GB after a separate 250 GB allowance ([Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress)). On Neon, Object Storage downloads count toward the project's 500 GB like everything else.
- **Petabyte-scale transfer.** AWS's rate falls to $0.05/GB past 150 TB a month.

## How do I keep egress costs down on Neon?

Most egress comes from queries that return more rows or columns than the app needs, repeated queries without caching, and frequent `pg_dump` exports. [Network transfer](/docs/introduction/network-transfer) shows how to find the biggest sources and cut them. To stay in control, [spending limits](/docs/introduction/spending-limits) email you at 80% and 100% of a monthly amount you set and can suspend services when you reach it, and [consumption limits](/docs/guides/consumption-limits) can suspend a project's compute when it reaches a data transfer quota you choose. If egress is turning into a large cost, [talk to Neon](/contact-sales).

For a closer look at one comparison, see [Is egress cheaper on Neon than on Supabase?](/faqs/is-egress-cheaper-neon-than-supabase)

Vendor details verified on 2026-12-03 against the linked pages.

<CTA title="500 GB of egress per project" description="No plan fee on Launch: pay only for the compute, storage, and transfer you use." buttonText="Start free" buttonUrl="https://console.neon.tech/signup" />
