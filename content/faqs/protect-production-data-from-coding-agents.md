---
title: How do I protect production data from coding agents?
subtitle: Give coding agents their own Neon branches and keep production write access out of sandboxes. For planning, use a read-only Postgres role.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:23:33.353Z'
previousLink:
  title: 'What Postgres tools support creating a database for every preview deployment?'
  slug: postgres-tools-preview-deployments
nextLink:
  title: 'How do I rename a database in my Neon project?'
  slug: rename-database-neon-project
---

Keep production write credentials out of agent sandboxes. On a paid plan, set production as a [protected branch](/docs/guides/protected-branches) so Neon generates separate passwords for Postgres roles on child branches. Give each build agent only its [work branch's connection string](/faqs/copy-production-database-for-coding-agents).

Protecting a branch doesn't block SQL writes by authorized roles or mask the data a child inherits. If agents shouldn't see customer records, use a [schema-only branch](/docs/guides/branching-neon-api#creating-a-schema-only-branch-using-the-api) with test data.

If a planning agent needs database access, give it a Postgres role with read privileges only on the tables it needs. If it uses the Neon MCP Server, enable [read-only mode](/docs/ai/neon-mcp-server#read-only-mode) as well.

<CTA title="Set up a software factory" description="See how to separate planning, implementation, and review on Neon." buttonText="Explore the architecture" buttonUrl="/software-factory" />
