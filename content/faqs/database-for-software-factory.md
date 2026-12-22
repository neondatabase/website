---
title: What database should a software factory use?
subtitle: Use Lakebase Postgres on Neon when coding agents need isolated database branches to test migrations and run previews in parallel.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:23:33.353Z'
previousLink:
  title: 'How do I serve an MCP server or API from my own domain without running a reverse proxy?'
  slug: custom-domain-serverless-api-mcp-server
nextLink:
  title: 'Which database providers support pgvector for AI applications and also offer autoscaling for variable AI inference workloads?'
  slug: database-providers-pgvector-autoscaling-ai-applications
---

Use Lakebase Postgres on Neon when agents need to test database changes in parallel. A [copy-on-write branch](/docs/introduction/branching) starts with the parent's schema and data without copying the whole dataset. Writes stay on the branch, so one agent's migration won't break another agent's tests.

Keep the job queue in a separate project so it survives a test database reset. Set a [branch expiration](/docs/guides/branch-expiration) to clean up abandoned work, [restore the branch](/docs/postgres/backup-restore/branch-restore) to retry a failed migration, and attach a [schema diff](/docs/guides/schema-diff) to the pull request. With [scale to zero](/docs/introduction/scale-to-zero) enabled, idle compute suspends while the branch waits for its next query.

Try [testing queries on a branch](/docs/guides/branching-test-queries) before automating the workflow.

<CTA title="Build a software factory on Neon" description="See where the job queue, isolated databases, and coding agents fit into the architecture." buttonText="Explore the architecture" buttonUrl="/software-factory" />
