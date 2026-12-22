---
title: Encore just shipped its Cloud SDK for agents
description: >-
  With Neon as the database, each preview environment gets its own branch of
  your data
excerpt: >-
  Today Encore launched a new open-source Cloud SDK and a new direction for the
  Encore Platform. The goal is to give AI agents the infrastructure, feedback
  loops, and engineering guardrails they need to take code to production on
  their own.
date: '2026-12-09T15:00:00'
category: product
categories:
  - product
  - community
authors:
  - carlota-soto
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/encore-cloud-sdk-for-agents/cover.jpg
  alt: Encore todo.ts file declaring a Postgres database, next to a Neon branches panel with one branch per pull request
isFeatured: false
seo:
  title: Encore just shipped its Cloud SDK for agents - Neon
  description: >-
    Encore's open-source Cloud SDK lets coding agents declare infrastructure in
    code, and Encore preview environments get a Neon branch with real data per PR.
  keywords: []
  noindex: false
  ogTitle: Encore just shipped its Cloud SDK for agents - Neon
  ogDescription: >-
    Encore's open-source Cloud SDK lets coding agents declare infrastructure in
    code, and Encore preview environments get a Neon branch with real data per PR.
  image: https://cdn.neonapi.io/public/images/pages/blog/encore-cloud-sdk-for-agents/social.jpg
---

![An Encore todo.ts file declaring a Postgres database, next to a Neon branches panel with a staging branch and one branch per pull request, pr-128 to pr-131, provisioned by Encore](https://cdn.neonapi.io/public/images/pages/blog/encore-cloud-sdk-for-agents/cover.jpg)

Today Encore launched [a new open-source Cloud SDK](https://encore.dev/blog/introducing-cloud-sdk) and a new direction for the Encore Platform. The goal is to give AI agents the infrastructure, feedback loops, and engineering guardrails they need to take code to production on their own.

<EmbedTweet url="https://twitter.com/encoredotdev/status/2130650931968573753?ref_src=twsrc%5Etfw" />

<Admonition type="note" title="Encore and Neon">
We have been partners with Encore for over two years. Encore added full Neon support during [its first Launch Week on May 8, 2024](https://encore.dev/blog/neon-serverless-postgres); since then, any Encore environment can use a Neon database, and teams can seed preview environments with branches of a Neon database.
</Admonition>

## Encore's new Cloud SDK takes infrastructure work off the agent

Encore started five years ago so developers could ship cloud applications without getting stuck in infrastructure work. Over the past year, Encore saw its users change how they build: agents now write much of the code.

That changed where the problem sits. Writing code is no longer the slow part, since agents generate it quickly. Turning that code into reliable software running in the cloud still is. An agent asked to ship a feature also has to configure cloud resources, write IAM policies, and follow engineering practices nobody told it about. Every agent in every repo works those things out again from scratch.

For Encore, this points to three design principles for solving infrastructure for agents:

1. Common engineering problems should be solved once, in the tools agents use, not repeatedly by the agents themselves.
2. Agents need fast feedback from real running systems to know whether their changes work.
3. Agents can own software delivery when the underlying platform takes responsibility for infrastructure.

Today's launch is Encore's answer to these three principles. It has two parts:

- **A new open-source Cloud SDK.** It lets developers and agents define infrastructure directly in application code and run complete systems as they build them. Backend code and the resources it needs (services, databases, queues) live in the same place. The agent works on application logic, and the SDK carries the infrastructure intent.
- **The Encore Platform.** It turns those declarations into working infrastructure. It provides environments for development and validation. On deploy, it handles provisioning, networking, security, permissions, and deployment in your own AWS or Google Cloud account, under your organization's own policies.

Read the full story in Encore's launch post, [Introducing an Open-Source Cloud SDK for Coding Agents](https://encore.dev/blog/introducing-cloud-sdk).

## With Neon, every agent can get real data to test against

In Encore's vision, agents provision the backends that code runs on, not only for production but for every parallel task they're working on at once. That makes the database the center of agentic infrastructure.

### Encore provisions Neon for any environment

When you create an environment in Encore, your agent can:

- create a new Neon project for you
- branch from another Encore environment
- branch from an existing Neon branch
- import a Neon branch you already have

The database lives in your Neon account, and Encore runs your migrations on every deploy.

### Every pull request gets its own branch of your data

For GitHub-connected apps on Pro and Enterprise, enable [preview environments](https://encore.dev/docs/platform/deploy/preview-environments) and [select a Neon-backed source environment](https://encore.dev/docs/platform/infrastructure/neon#use-neon-for-preview-environments). Each eligible pull request gets a branch of that database. Choose a source with data that's safe for testing.

### Branches copy nothing up front and never touch the parent

In Neon, a branch is a copy-on-write clone. It starts with everything its parent has, and writes to the branch are saved as a delta. Creating a branch adds no load to the parent and doesn't affect its performance. Ten agents can each work in their own preview, and staging never sees any of their writes.

## Try Encore with Neon

Encore's launch rests on the same idea Neon is built on: agents do their best work when the system around them is optimized for them. To learn more:

- Read Encore's launch post: [Introducing an Open-Source Cloud SDK for Coding Agents](https://encore.dev/blog/introducing-cloud-sdk)
- Follow the launch on [X](https://x.com/encoredotdev/status/2130650931968573753) and [LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7536416912168255489)
- Connect an Encore app to Neon with [this guide](https://neon.com/docs/guides/encore)
