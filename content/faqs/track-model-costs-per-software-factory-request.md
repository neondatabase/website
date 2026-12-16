---
title: How do I track model costs per request in a software factory?
subtitle: Track token usage by job and model, then apply the model's rates. With a Neon branch per request, you can also attribute AI Gateway usage by branch.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:23:33.353Z'
previousLink:
  title: 'Which tools support testing fixes against real production data?'
  slug: tools-testing-fixes-production-data
nextLink:
  title: 'How do I use Clerk, Auth0, or Firebase tokens with Postgres Row-Level Security?'
  slug: use-clerk-auth0-firebase-jwt-postgres-rls
---

Log the request ID, model, and token counts for each model call, including retries and reviews. Multiply each type of token by its [model rate](/models) and sum the results for the request. This works even when jobs share a branch, as in the [software factory template](/functions/templates/software-factory).

If you use one Neon branch per request, route the agents' calls through that branch's [AI Gateway endpoint](/docs/ai-gateway/get-started) with a [branch-scoped credential](/docs/ai-gateway/authentication). Save the branch ID alongside the request ID. On supported paid plans, the [Consumption API](/docs/reference/api/consumption) reports token counts by branch. If your organization has model grouping enabled, you can also break those counts down by model.

<CTA title="Run a software factory on Neon" description="See where AI Gateway fits and how Neon teams measured token usage across jobs." buttonText="Explore the examples" buttonUrl="/software-factory" />
