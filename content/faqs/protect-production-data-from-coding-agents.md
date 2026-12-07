---
title: How do I stop coding agents from changing production data?
subtitle: Keep production write credentials in your deployment pipeline. Give build agents access to their own branches and give planning agents a limited read-only role.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

Keep write credentials for production in your deployment pipeline. Give each build agent a connection string for its request's branch. Set production as a [protected branch](/docs/guides/protected-branches) so Neon generates separate passwords for Postgres roles on its child branches.

If a planning agent needs database access, give it a Postgres role with read privileges only on the tables it needs. If it uses the Neon MCP Server, enable [read-only mode](/docs/ai/neon-mcp-server#read-only-mode) as well.

See [How to build a software factory](/software-factory) for how to place these access controls at each stage of the workflow.
