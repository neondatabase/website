---
title: 'Claude Duet can now provision a Neon database with Stripe'
description: >-
  Stripe Provisioning lets Claude Duet find, pay for, and set up the services a project needs, including a Neon database.
excerpt: >-
  Stripe Provisioning is a new product available through the Stripe MCP that lets agents provision software services. Provisioning is now available in preview for Stripe users in Claude Duet, and Neon is one of the services you can provision through Stripe.
date: '2026-12-10T09:00:00'
updatedOn: '2026-12-10T09:00:00'
category: community
categories:
  - community
authors:
  - carlota-soto
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/claude-duet-neon-stripe-provisioning/cover.jpg
  alt: 'Stripe project listing Vercel, Neon, Squarespace, and Stripe Checkout, beside a Neon "Database ready" card from Claude Duet'
isFeatured: false
seo:
  image: https://cdn.neonapi.io/public/images/pages/blog/claude-duet-neon-stripe-provisioning/social.jpg
  title: 'Claude Duet can now provision a Neon database with Stripe'
  description: >-
    Stripe Provisioning in Claude Duet sets up a free Neon Postgres database, Vercel hosting, a domain, and Stripe Checkout, wiring in DATABASE_URL for you.
  ogTitle: 'Claude Duet can now provision a Neon database with Stripe - Neon'
  ogDescription: >-
    Stripe Provisioning in Claude Duet sets up a free Neon Postgres database, Vercel hosting, a domain, and Stripe Checkout, wiring in DATABASE_URL for you.
---

[Stripe Provisioning](https://docs.stripe.com/projects/mcp) is a new product available through the Stripe MCP that lets agents provision software services. When an agent provisions services through Stripe Provisioning, everything it sets up is tied to your Stripe account. You add a payment method once, set spending limits, and approve each purchase; then the agent signs up for each service, picks the plan, and connects the credentials to your app.

Provisioning is now available in preview for Stripe users in Claude Duet, and Neon is one of the services you can provision through Stripe. Describe what you want (e.g. a website for your new business) and Claude Duet will build a database running on Neon for it, along with hosting, a custom domain, and payments.

## Provisioning services that already know Stripe

Stripe Provisioning gives agents a catalog of services they can sign up for on your behalf. To get practical, here's what happens when you ask Claude Duet something like this:

```
Create a website for my new interior design company, and put it on the internet using Stripe
```

1. The agent reads the provisioning catalog and plans what the site needs: Vercel for hosting, a database on Neon, a Squarespace domain, and Stripe Checkout for payments
2. It asks before anything with consequences, like accepting a provider's terms, creating an account, buying a domain, or deploying
3. Steps that need your input open on Stripe-hosted pages, like adding a payment method or entering domain registrant details. The agent never sees your card
4. Stripe creates the accounts and connects the services to each other. The Neon connection string goes straight into the Vercel project as `DATABASE_URL`, and the agent never handles the secret
5. Everything it provisions is grouped into a project you can see in your Stripe Dashboard

<video autoPlay muted loop playsInline width="708" height="433" aria-label="Claude Duet provisions a Neon database through Stripe">
<source src="https://cdn.neonapi.io/public/images/pages/blog/claude-duet-neon-stripe-provisioning/stripe-provisioning.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/claude-duet-neon-stripe-provisioning/stripe-provisioning.mp4" type="video/mp4" />
</video>

<Admonition type="info" title="Neon 🤝 Stripe">
Neon was already available in [Stripe Projects](https://docs.stripe.com/projects), Stripe's command-line tool for provisioning services. There, coding agents like Claude Code, Cursor, and Codex add a database with `stripe projects add neon/postgres`. Stripe Provisioning brings Neon to the Stripe MCP, so hosted agents like Claude Duet can create a free Neon database without a terminal. If you already have a Neon account, use the same email for Neon and Stripe so the agent can link it.
</Admonition>

## Why Neon works for agents

[Neon](https://neon.com/) is a complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks. Agents like Claude Duet can provision free Neon databases on demand, every time there's an app to build, because of Neon's serverless architecture and pricing:

- **There's nothing to size:** compute provisions instantly and autoscales within limits you set. When the database is idle, it [scales to zero](/docs/introduction/scale-to-zero) and reactivates within a few hundred milliseconds on the next query, so a new site with little traffic doesn't pay for compute while nobody is using it.
- **The Free plan has room for real apps:** it includes 100 projects, each with 100 CU-hours of compute a month, 1 GB of Postgres storage (20 GB across all projects), and 5 GB of network transfer per project per month. [Managed Better Auth](/auth), [Object Storage](/object-storage), and [Functions](/functions) are included too. It needs no credit card and doesn't expire.
- **Agents are the default interface:** every operation is agent-callable. Agents provision, branch, restore, and run SQL through the API, CLI, SDKs, and [Neon MCP server](/docs/ai/neon-mcp-server).
- **Agents can branch instantly:** [an agent can copy the database in about a second](/docs/introduction/branching), at any size, to test a change before it touches production data.
- **It's Postgres:** agents already know Postgres, so they get it right the first time. Your data stays in a standard database you can connect any Postgres tool to.

## Try it today

Provisioning is already available today in preview in Claude Duet. To get started, log in to [Claude Duet](https://claude.ai/duet), install the [Stripe plugin](https://claude.ai/customize/plugins/id/5b284475-f6a2-4501-9d65-90f6f8c1474f%40anthropic-plugin-directory), sign in to your Stripe account and try a prompt like:

- "Create a website for my new interior design company, and put it on the internet using Stripe."
- "Add a feedback form to my website, so customers can leave feedback. Save the feedback to my database."
- "Add a free Neon Postgres database for my app."

<Admonition type="tip" title="Building your own agent?">
[Sign up for Neon](https://console.neon.tech/signup) and connect the [Neon MCP server](/docs/ai/neon-mcp-server) to give your agent a database it can provision and manage.
</Admonition>
