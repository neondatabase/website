---
title: What is a software factory?
subtitle: An AI software factory coordinates coding agents to turn issues into pull requests. On Neon, a scheduled Function assigns jobs and Postgres tracks progress.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:49:09.341Z'
previousLink:
  title: 'How do I use Clerk, Auth0, or Firebase tokens with Postgres Row-Level Security?'
  slug: use-clerk-auth0-firebase-jwt-postgres-rls
nextLink:
  title: 'What is Lakebase Postgres, and why does it matter for app developers?'
  slug: what-is-lakebase-postgres
---

A software factory is a pipeline that coordinates AI coding agents to turn requests into pull requests. For example, [Neon Factory](/examples/github-issues-to-prs) picks up a GitHub issue, sends an agent to implement the change, and assigns other agents to review it.

An [orchestrator](/blog/building-a-software-factory-on-neon) tracks each request and decides which stage runs next or when to wait for a person. If agents need to test database changes in parallel, pair each Git worktree with a [separate Neon branch](/guides/isolated-subagents-neon-branching).

A factory doesn't replace CI/CD. Its pull requests run through your existing pipeline like anyone else's ([software factory vs CI/CD](/faqs/software-factory-vs-ci-cd)).

<CTA title="Build a software factory on Neon" description="Compare the starter template and prompt, then see how Neon teams run their factories." buttonText="Explore the workflow" buttonUrl="/software-factory" />
