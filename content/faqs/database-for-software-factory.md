---
title: What database should a software factory use?
subtitle: Use a database that can give each request an isolated copy of production, restore it after a failed step, and delete it when the work is done.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

Choose a database with copy-on-write branching. A Neon Postgres branch starts with the parent database's schema and data. Writes on the new branch stay isolated, so agents can test migrations and reviewers can open previews without changing production.

Use an expiration to clean up abandoned branches, a restore point to retry a failed migration, and a schema diff so reviewers can see what changed. With scale to zero enabled, idle compute suspends while the branch waits for its next query.

The [guide to testing queries with Neon branching](/docs/guides/branching-test-queries) shows how this works on a branch. See [How to build a software factory](/software-factory) for how each database feature fits into the pipeline.
