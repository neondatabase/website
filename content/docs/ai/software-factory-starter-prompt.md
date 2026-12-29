---
title: Software factory starter prompt
subtitle: Have your coding agent build the skeleton of a software factory on Neon
summary: >-
  A prompt for an AI coding agent that builds the skeleton of a software
  factory, an agent pipeline that turns requests into pull requests, using
  Neon: a separate orchestrator project with work_items and events tables, a
  tick() function that claims work with FOR UPDATE SKIP LOCKED and enforces
  caps in code, and Neon API helpers that create an expiring branch of
  production for each request, restore it to a checkpoint, diff its schema
  against production, and clean up. The prompt is from the blog post Building a
  software factory on Neon.
updatedOn: '2026-12-29T21:55:49.448Z'
---

A software factory is an agent pipeline that takes requests through fixed stages (plan, build, verify, ship) and turns each one into a pull request that an engineer reviews and merges. This prompt has your coding agent build the skeleton of one in your repository. It's the prompt from [Building a software factory on Neon](/blog/building-a-software-factory-on-neon), which explains the design.

If you're deciding between a custom orchestrator and a working GitHub integration, [compare the starter prompt and the software factory template](/software-factory#template-or-prompt).

## Before you begin

- A Neon project for your app whose production branch is a [protected branch](/docs/guides/protected-branches), which needs a [paid plan](/docs/introduction/plans). The agent asks for the project ID and the production branch name before it creates anything, and stops if production isn't protected.
- A [Neon API key](/docs/manage/api-keys) in `NEON_API_KEY`. The prompt tells the agent to keep it in the orchestrator and give each sandbox only its work branch's connection string.

## Install the Neon agent skills

From your repository, install the [Neon agent skills](/docs/ai/agent-skills) so your agent knows the Neon CLI and API:

```bash
neon skills -s neon -s neon-postgres
```

## Paste the prompt

<PromptBlock src="/prompts/software-factory-starter-prompt.md" />

The agent creates an orchestrator project with a `work_items` table and an append-only `events` table, a `tick()` function that claims one work item at a time, and helpers that give every request its own [expiring branch](/docs/guides/branch-expiration) of production, restore it to a checkpoint, and [diff its schema](/docs/guides/schema-diff) against production.

## Start from a working factory

To deploy a complete factory instead of a skeleton, add the [software factory function template](/functions/templates/software-factory). It runs as one Neon Function with coding agents that fix Sentry errors, implement GitHub issues, and review pull requests:

```bash
neon functions add softwarefactory --template software-factory
```

<NeedHelp/>
