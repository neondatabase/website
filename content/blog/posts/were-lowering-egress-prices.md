---
title: 'We''re lowering egress prices'
description: 'As Neon gets more efficient, we''ll keep dropping prices and expanding our free plan'
excerpt: >-
  Egress on every Neon paid plan now costs $0.09/GB, down from $0.10/GB. Each
  project still includes 500 GB of egress per month before any charge
  applies...
date: '2026-12-01T09:00:00'
category: company
categories:
  - company
authors:
  - brad-van-vugt
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/were-lowering-egress-prices/cover.jpg
  alt: 'We''re lowering egress prices'
isFeatured: false
seo:
  title: 'We''re lowering egress prices - Neon'
  description: 'Neon egress now costs $0.09/GB on paid plans, after 500 GB included per project per month. The Free plan includes 5 GB per project and never bills for egress.'
  keywords: []
  noindex: false
  ogTitle: 'We''re lowering egress prices - Neon'
  ogDescription: 'Neon egress now costs $0.09/GB on paid plans, after 500 GB included per project per month. The Free plan includes 5 GB per project and never bills for egress.'
  image: null
---

Egress on every Neon paid plan now costs $0.09/GB, down from $0.10/GB. Each project still includes 500 GB of egress per month before any charge applies. This egress is included in every project, so an organization with ten projects will have 500 GB of egress included in _each one_.

<Admonition type="important" title="Most Neon customers never pay for egress">
In October 2026, over 95% of Neon customers stayed within the included 500 GB in every project, so egress never even showed up on their invoice. We want to keep it that way. Egress should never be the reason for an unexpected invoice. If it's turning into a large cost  for you, [talk to us](https://neon.com/contact-sales). We'll look at solutions and help to get your costs under control.
</Admonition>

## Making Neon accessible to more developers

The egress price cut is the latest in a series of price drops and Free plan expansions we've been rolling out this past year. We keep doing this because our infrastructure efficiency continues to scale. The [lakebase architecture](https://neon.com/docs/introduction/architecture-overview) separates storage from compute, so idle projects cost us very little to keep around, plus Neon also now runs on Databricks' global infrastructure, which lowers what it costs us to run every project.

**Evolution of Neon pricing: more allowances, less costs**

<div className="table-wrapper">
  <table>
    <thead>
      <tr>
        <th></th>
        <th>2025</th>
        <th>December 2026</th>
      </tr>
    </thead>
    <tbody>
      <tr className="bg-gray-new-10">
        <td colSpan={3}><strong>Allowances</strong></td>
      </tr>
      <tr>
        <td>Free plan projects</td>
        <td>10</td>
        <td>100 <span className="font-medium text-green-45">(10x)</span></td>
      </tr>
      <tr>
        <td>Free plan compute</td>
        <td>50 CU-hours/project</td>
        <td>100 CU-hours/project <span className="font-medium text-green-45">(2x)</span></td>
      </tr>
      <tr>
        <td>Free plan storage</td>
        <td>0.5 GB/project</td>
        <td>1 GB/project, 20 GB total <span className="font-medium text-green-45">(2x)</span></td>
      </tr>
      <tr>
        <td>Egress included on paid plans</td>
        <td>100 GB/month</td>
        <td>500 GB/project/month <span className="font-medium text-green-45">(5x)</span></td>
      </tr>
      <tr className="bg-gray-new-10">
        <td colSpan={3}><strong>Prices</strong></td>
      </tr>
      <tr>
        <td>Storage on paid plans</td>
        <td>$1.75/GB-month</td>
        <td>$0.35/GB-month <span className="font-medium text-green-45">(−80%)</span></td>
      </tr>
      <tr>
        <td>Launch plan compute</td>
        <td>$0.14/CU-hour</td>
        <td>$0.106/CU-hour <span className="font-medium text-green-45">(−24%)</span></td>
      </tr>
      <tr>
        <td>Scale plan compute</td>
        <td>$0.26/CU-hour</td>
        <td>$0.222/CU-hour <span className="font-medium text-green-45">(−15%)</span></td>
      </tr>
      <tr>
        <td>Egress above the allowance</td>
        <td>$0.10/GB</td>
        <td>$0.09/GB <span className="font-medium text-green-45">(−10%)</span></td>
      </tr>
    </tbody>
  </table>
</div>

### Lowering storage prices and increased storage allowances

Last year, as we replaced fixed plan fees with [usage-based pricing](https://neon.com/blog/new-usage-based-pricing), storage dropped from $1.75 to $0.35 per GB-month. On the Free plan, storage went from 0.5 GB shared across your account to 0.5 GB in every project.

### Removing add-on fees for enterprise features

We also made HIPAA, SOC 2, SLAs, private networking, and other features which were locked behind an "Enterprise" tier [part of the Scale plan](https://neon.com/blog/why-we-no-longer-lock-premium-features). A small healthcare startup that needs HIPAA from day one pays in proportion to its workload, not an enterprise-sized minimum.

### Doubling the compute allowance on the Free plan

Free plan compute [doubled from 50 to 100 CU-hours per project](https://neon.com/docs/changelog/2025-09-19#free-plan-compute-hours-100) each month. Since computes suspend after 5 minutes of inactivity, most side projects and prototypes now get through the month without running out.

### Lowering compute prices

As Neon got running on Databricks' infrastructure, we [cut compute prices by up to 25%](https://neon.com/blog/major-compute-price-reduction-on-neon) on paid plans. The Launch plan went from $0.14 to $0.106 per CU-hour, and the Scale plan from $0.26 to $0.222. Compute is usually the largest line on a Neon bill, so this cut lowered most customers' bills more than any other change on this list.

### Increasing the projects on the Free plan up to 100

The Free plan project limit went from 10 to 20 in August, then [rose most weeks](https://neon.com/blog/why-so-many-projects-in-the-neon-free-plan) through November and December until it reached 100. Each project gets its own compute, storage, and egress allowance. You can give every idea, client demo, or agent experiment its own project without deciding which old one to delete first.

### Getting unlimited members on the Free plan

Organizations on the Free plan [can now add unlimited members](https://neon.com/docs/changelog/2026-03-13#unlimited-neon-org-members-on-the-free-plan), with no credit card required. Small teams can work together in one organization before anyone has to think about billing.

### Including 5x more egress

Included egress on paid plans [went from 100 GB to 500 GB](https://neon.com/blog/more-data-transfer-on-paid-plans) per project per month. That removed egress charges for most workloads.

### Increasing storage on the Free plan up to 1 GB

Free plan storage [doubled from 0.5 GB to 1 GB per project](https://neon.com/blog/neon-free-plan-1-gb-per-project), up to 20 GB across all projects. It was one of the most requested Free plan changes.

### And today, lowering the price of egress

The change shipping today is the latest on this list. From December 1, egress above the included 500 GB per project costs $0.09/GB instead of $0.10/GB.

## More changes coming soon

We're already working on the next round of Free plan expansions. Tell us on X ([@neondatabase](https://x.com/neondatabase)) what you'd like to see next. We'll read every reply.

## Frequently asked questions

<Faq>

<FaqItem question="How much does Neon charge for egress?">
On the Launch and Scale plans, each project includes 500 GB of public network transfer (egress) per month. Above that, egress costs $0.09/GB. The allowance is per project, so ten projects get 500 GB each. See [Plans](/docs/introduction/plans#public-network-transfer).
</FaqItem>

<FaqItem question="Does the Neon Free plan charge for egress?">
No. The Free plan includes 5 GB of egress per project per month and never bills for it. If a project uses up its 5 GB, its compute is suspended until the next billing period or until you upgrade. See [What happens if I exceed my Free plan limits?](/docs/introduction/plans#what-happens-if-i-exceed-my-free-plan-limits)
</FaqItem>

<FaqItem question="What counts as egress on Neon?">
Data sent over the public internet from your databases, [Object Storage](/docs/storage/overview), and [Neon Functions](/docs/compute/functions/overview), including query results, Data API responses, and logical replication to any destination. All three share the project's allowance. To find and cut the biggest sources, see [Network transfer](/docs/introduction/network-transfer).
</FaqItem>

<FaqItem question="Is egress cheaper on Neon than on Supabase?">
For most apps, yes. Both charge $0.09/GB for uncached egress after the allowance, but Neon includes 500 GB per project, while Supabase Pro includes 250 GB of uncached egress per organization, shared by every project and preview branch ([Supabase egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress), checked on December 3, 2026). See [Is egress cheaper on Neon than on Supabase?](/faqs/is-egress-cheaper-neon-than-supabase)
</FaqItem>

<FaqItem question="How do I keep egress from showing up on my bill?">
Most apps stay inside the 500 GB per project. To keep an eye on it, set a [spending limit](/docs/introduction/spending-limits), which emails you at 80% and 100% and can suspend services when you reach it, or use [consumption limits](/docs/guides/consumption-limits), set with the Neon API, to suspend a project's compute when it reaches a data transfer quota you choose. If egress is turning into a large cost, [talk to us](/contact-sales).
</FaqItem>

</Faq>
