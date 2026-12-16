---
title: How do I give each coding agent its own copy of the production database?
subtitle: Create a Neon branch for each request and pass its connection string to the agent. Set an expiration so abandoned branches clean themselves up.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:23:33.353Z'
previousLink:
  title: 'How do I connect a custom MCP server to ChatGPT?'
  slug: connect-custom-mcp-server-chatgpt
nextLink:
  title: 'How do I create a new database in my Neon project?'
  slug: create-new-database-neon-project
---

Create a [branch with the Neon API](/docs/guides/branching-neon-api) when you approve a request. Use a [protected parent](/docs/guides/protected-branches#new-passwords-generated-for-postgres-roles-on-child-branches) so Neon generates separate passwords for the child branch. Otherwise, Postgres roles inherit the parent's passwords. Wait for the branch to be ready and give the coding agent only its connection string.

Set a [branch expiration](/docs/guides/branch-expiration) when you create the branch. Delete it when the request closes. If agents shouldn't see production rows, use a [schema-only branch](/docs/guides/branching-neon-api#creating-a-schema-only-branch-using-the-api) with test data or a [masked dataset](/docs/workflows/data-anonymization).

<CTA title="Automate a branch per request" description="Build a software factory that creates test branches, checks migrations, and cleans up after review." buttonText="See the workflow" buttonUrl="/software-factory" />
