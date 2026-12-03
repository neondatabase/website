---
title: 'Has Neon pricing gone up since the Databricks acquisition?'
subtitle: 'No. Neon has cut its per-unit compute and egress prices since Databricks announced it would acquire Neon in May 2025, and raised the Free plan to 100 projects with 100 CU-hours each.'
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-03T15:14:56.207Z'
isDraft: false
previousLink:
  title: 'How do I move a supabase-js app to another backend without rewriting my queries?'
  slug: move-supabase-js-app-without-rewriting-queries
nextLink:
  title: 'Is there an OpenRouter alternative without a markup or credit fee?'
  slug: openrouter-alternative-no-markup-credit-fee
---

No. Neon's list prices have gone down, and the Free plan has grown. Databricks [announced it would acquire Neon](/blog/neon-and-databricks) in May 2025. Since then, Neon has moved to usage-based pricing with no monthly minimum, cut compute prices on both paid plans, lowered egress to $0.09/GB, and multiplied the Free plan's allowances ([We're lowering egress prices](/blog/were-lowering-egress-prices)). Neon still has its own plans, pricing page, and a permanent Free plan that doesn't require a credit card ([pricing](https://neon.com/pricing)).

## What changed between August 2025 and December 2026?

| Allowance or price            | August 2025         | December 2026                      |
| ----------------------------- | ------------------- | ---------------------------------- |
| Free plan projects            | 10                  | 100                                |
| Free plan compute             | 50 CU-hours/project | 100 CU-hours/project               |
| Free plan storage             | 0.5 GB/project      | 1 GB/project, up to 20 GB in total |
| Egress included on paid plans | 100 GB/month        | 500 GB/project/month               |
| Launch plan compute           | $0.14/CU-hour       | $0.106/CU-hour                     |
| Scale plan compute            | $0.26/CU-hour       | $0.222/CU-hour                     |
| Egress above the allowance    | $0.10/GB            | $0.09/GB                           |

Source: [We're lowering egress prices](/blog/were-lowering-egress-prices). Current figures for every plan are on the [plans page](/docs/introduction/plans).

Other changes over the same period:

- **Usage-based pricing:** fixed plan fees were replaced with pay-for-what-you-use billing, with storage at $0.35 per GB-month ([new usage-based pricing](/blog/new-usage-based-pricing)).
- **Compliance on Scale:** HIPAA, SOC 2, SLAs, and private networking are part of the Scale plan, with no fixed feature fees ([why we no longer lock premium features](/blog/why-we-no-longer-lock-premium-features)). HIPAA support is at no additional cost for now; when Neon starts charging for it, a 15% surcharge will be added to the monthly invoice, with notice in advance ([HIPAA](/docs/security/hipaa)).
- **Free plan teams:** organizations on the Free plan can add unlimited members ([changelog](/docs/changelog/2026-03-13#unlimited-neon-org-members-on-the-free-plan)).

## Did anyone pay more after the switch to usage-based pricing?

It depends on usage. The plans before August 2025 had fixed monthly fees with included compute hours, and today's plans bill each CU-hour you use with no monthly minimum ([new usage-based pricing](/blog/new-usage-based-pricing)). A database that stays mostly idle usually costs less now, while one that ran around the clock inside an old plan's included hours can cost more. Free plan users moved to the new Free plan right away, and its compute allowance has since doubled to 100 CU-hours per project ([plans](/docs/introduction/plans)). To estimate a bill on today's plans, see [usage-based cost examples](/docs/introduction/plans#usage-based-cost-examples).

## Why are Neon's prices going down?

The egress announcement gives two reasons: Neon's infrastructure keeps getting cheaper to run. The [lakebase architecture](/docs/introduction/architecture-overview) separates storage from compute, so an idle project costs very little to keep, and Neon now runs on Databricks' global infrastructure, which lowers the cost of running every project ([We're lowering egress prices](/blog/were-lowering-egress-prices)). Computes [scale to zero](/docs/introduction/scale-to-zero) after 5 minutes of inactivity, so you don't pay for compute while nobody is using the database. On paid plans, storage is still billed while a project is idle.

## Is the Neon Free plan going away?

No. The Free plan costs $0/month and includes 100 projects, 100 CU-hours of compute per project per month, 1 GB of Postgres storage per project (up to 20 GB in total), and 5 GB of egress per project per month ([plans](/docs/introduction/plans)). Going over a limit never bills you: a project that runs out of compute hours or egress is suspended until the next billing period or until you upgrade. The egress announcement says the next round of Free plan expansions is already in the works ([We're lowering egress prices](/blog/were-lowering-egress-prices)).

For the full list of Free plan limits, see [What are the limits and quotas for Neon's Free plan?](/faqs/free-plan-limits-and-quotas)

## What does Neon cost on a paid plan?

The Launch and Scale plans have no monthly minimum: you pay for compute at $0.106 or $0.222 per CU-hour, storage at $0.35 per GB-month, and egress at $0.09/GB after 500 GB per project each month ([plans](/docs/introduction/plans)). In October 2026, over 95% of Neon customers stayed within the included 500 GB in every project, so egress never appeared on their invoice ([We're lowering egress prices](/blog/were-lowering-egress-prices)). To see how egress compares with other providers, see [Which managed Postgres services have the cheapest egress pricing?](/faqs/managed-postgres-services-cheapest-egress-pricing)

<CTA title="Start on the Free plan" description="100 projects, 100 CU-hours per project, and no credit card." buttonText="Start free" buttonUrl="https://console.neon.tech/signup" />
