---
title: How do I give each coding agent its own copy of the production database?
subtitle: Create a Neon branch for each request and pass its connection string to the agent. Set an expiration so abandoned branches clean themselves up.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

Create a [branch with the Neon API](/docs/guides/branching-neon-api) when you approve a request. Use the production branch as the parent and wait for the new branch to be ready. Pass only the new branch's connection string to the coding agent. Neon generates separate passwords for Postgres roles on branches created from a [protected parent](/docs/guides/protected-branches#new-passwords-generated-for-postgres-roles-on-child-branches).

Set a [branch expiration](/docs/guides/branch-expiration) when you create the branch. Delete it when the request closes. If agents can work with masked data, use an [anonymized branch](/docs/workflows/data-anonymization) as the starting point.

See [How to build a software factory](/software-factory) for how branch creation, review, and cleanup fit together.
