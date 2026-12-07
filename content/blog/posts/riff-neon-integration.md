---
title: 'Riff Just Made Their Agent Smarter, with Postgres and Auth Built In'
description: >-
  Every Riff app now ships with production-ready infrastructure, no setup
  required. Powered by Neon
excerpt: >-
  “Integrating Neon was a no-brainer. It gives every Riff app a
  production-grade Postgres database in seconds, with zero overhead. Our AI
  agent can now create, manage, and debug the entire stack, not just code”
  (Martin Skow Røed, CTO and co-founder of Riff)
date: '2025-06-19T15:21:55'
updatedOn: '2025-10-24T18:43:50'
category: case-study
categories:
  - case-study
authors:
  - carlota-soto
cover:
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/databutton-neon-integration/cover.jpg
  alt: 'Databutton agent chat requesting an OpenAI API key, with a Neon logo shield in front'
isFeatured: true
seo:
  title: >-
    Riff Just Made Their Agent Smarter, with Postgres and Auth Built In -
    Neon
  description: >-
    Riff is a vibe coding platform that helps you deploy full-stack apps
    with zero code. Now with Postgres and Auth powered by Neon.
  keywords: []
  noindex: false
  ogTitle: >-
    Riff Just Made Their Agent Smarter, with Postgres and Auth Built In -
    Neon
  ogDescription: >-
    Riff is a vibe coding platform that helps you deploy full-stack apps
    with zero code. Now with Postgres and Auth powered by Neon.
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/databutton-neon-integration/social.jpg
---

![Databutton agent chat prompting the user for an OpenAI API key, overlaid by a shield with the Neon logo](https://cdn.neonapi.io/public/images/pages/blog/databutton-neon-integration/neon-databutton-1024x576-52821599.jpg)

<Admonition type="important" title="Databutton is now Riff">
Databutton became [Riff](https://riff.ai/) on October 23, 2025. This article describes the integration launched in June 2025 and has been updated to use the new company name.
</Admonition>

**“Integrating Neon was a no-brainer. It gives every Riff app a production-grade Postgres database in seconds, with zero overhead. Our AI agent can now create, manage, and debug the entire stack, not just code”** ([Martin Skow Røed](https://www.linkedin.com/in/martinsroed/overlay/about-this-profile/), CTO and co-founder of Riff)

[Riff](https://riff.ai/) is a vibe coding platform that helps anyone create and deploy full-stack web applications with zero code. At its heart is the [Riff AI Agent](https://docs.riff.ai/), an intelligent assistant that writes React frontends, FastAPI backends, tests your code, debugs errors, and manages secrets all guided by your prompts.

<Admonition type="tip" title="Apply to our Agents Program">
If you’re building a full-stack AI Agent, apply to our Agents Program for higher resource limits, special pricing, and exclusive features. Fill out the form [here](https://neon.com/use-cases/ai-agents) and we’ll respond shortly.
</Admonition>

## Postgres and Auth Built Right Into Every Riff App

Riff just made their Agent a whole lot more powerful. As of today, every new app created on the platform ships with a fully integrated Postgres database and built-in user authentication, with no configuration or external services required.

<video autoPlay muted loop width="1704" height="1080">
<source src="https://cdn.neonapi.io/public/videos/pages/blog/databutton-neon-integration/databutton-clip-2d1cd034.mp4" />
</video>

This launch (powered by Neon) eliminates one of the biggest sources of friction for Riff users. Previously, setting up data persistence and authentication meant wiring up third-party tools like Supabase. That added complexity, extra configuration steps, and a significant number of support tickets, creating overhead for the Riff team and a frustrating experience for users.

Now, that complexity is gone. Instead, every new Riff app includes:

- **Out-of-the-box data persistence:** A native Postgres database is provisioned instantly with each new app, no setup required – your data is stored and ready to use from the start.
- **User authentication:** Built-in login, signup, and user management flows are now part of every app. There’s no need to wire up external auth services or handle tokens manually.
- **Database management handled by AI:** The Riff AI Agent can now take care of schema design, data model migrations, and even fix common issues, giving non-technical builders a faster path to working apps with less troubleshooting.

This change doesn’t just simplify setup, it makes the agent much more capable – and Riff users are already putting it to work. Some recent examples built with the new native stack include:

- A customer feedback dashboard that aggregates reviews across platforms
- A real-time sentiment monitor for social media, complete with alerts
- An inventory management system that tracks stock levels and auto-generates purchase orders

Check out Riff’s [templates](https://riff.ai/templates) for more inspiration on what to build.

## Behind the Scenes: Infra for Agents, Powered by Neon

While Riff users won’t see it (_and that’s the magic_), the infrastructure behind this launch is powered by [Neon](https://neon.com/).

[Neon](https://neon.com/) is serverless Postgres that provisions in seconds, scales automatically, and is managed entirely through API. It’s purpose-built for platforms like Riff, where every user or app needs its own isolated database but without the high cost or operational burden that typically comes with managing fleet-scale infrastructure in the cloud.

Every time someone creates a new Riff app, Neon silently spins up a dedicated Postgres project behind the scenes, complete with its own storage, compute, and connection strings. The setup is fully automated and invisible to the user, but the infrastructure is real, production-grade, and ready from the first query.

### Postgres databases that spin up in a second, and scale to zero

Neon separates storage and compute, which means databases can be provisioned in under a second, [suspended automatically when idle](https://neon.com/docs/introduction/scale-to-zero), and resumed in milliseconds. For Riff, this enables a [one-database-per-app model](https://neon.com/use-cases/database-per-tenant) without incurring the typical overhead of managing thousands of long-lived instances.

Most platforms can’t afford to give every user a dedicated cloud instance. With Neon, that’s not only possible but highly efficient. Apps that sit idle don’t burn compute, and active apps scale on demand. It’s a perfect match for agent-native workflows, where infrastructure needs to appear instantly, do its job, and get out of the way.

### Infrastructure that the agent can control

But what also makes this launch so powerful isn’t just that every app has Postgres – it’s that Riff’s AI agent can now control it directly. Thanks to [Neon’s developer-first API](https://neon.com/blog/provision-postgres-neon-api) and 100% Postgres compatibility, the agent can:

- Create and evolve schemas as your app changes
- Run data migrations automatically
- Fix database-related issues in context, without human help
- Handle everything from first query to final deployment

### Built for agent platforms at scale

The Neon API also gives Riff full control over provisioning, usage, and cost management.

- Databases are isolated by default (one Neon project per app)
- Quotas can be defined per project for storage, compute, and write limits
- Inactive databases are automatically suspended to save on cost
- Usage can be tracked in real time, feeding internal dashboards or usage-based billing
- If a user wants to take their data with them, Riff can transfer ownership of the Neon project in one API call

This is what lets Riff ship serious infrastructure without hiring a DevOps team. It’s also why [agent platforms keep choosing Neon as their backend engine](https://neon.com/blog/replit-app-history-powered-by-neon-branches).

## Start Building

If you’ve been waiting for a faster way to build full-stack apps, now’s the time to try Riff. Get started at [riff.ai](https://riff.ai), describe what you want to build, and let the agent do the rest.

<Admonition type="tip" title="Apply to our Agents Program">
If you’re building a full-stack AI Agent, apply to our Agents Program for higher resource limits, special pricing, and exclusive features. Fill out the form [here](https://neon.com/use-cases/ai-agents) and we’ll respond shortly.
</Admonition>
