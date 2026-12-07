---
title: How do I track model costs per request in a software factory?
subtitle: Route each request's model calls through Neon AI Gateway on a dedicated branch so you can attribute the branch's model usage to that request.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

Use one Neon branch per request and issue a [branch-scoped AI Gateway credential](/docs/ai-gateway/authentication) for the agents working on it. Route their model calls through that branch's gateway endpoint. Record the branch ID alongside the request ID so you can match usage back to the request.

Use the [Consumption API](/docs/reference/api/consumption) to read model usage by branch. If several agents work on the same request, their usage counts toward that request. The [AI Gateway guide](/docs/ai-gateway/get-started) shows how to create a credential and make a model call.

See [How to build a software factory](/software-factory) for how the gateway fits into the rest of the workflow.
