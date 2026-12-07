---
title: How do I build a software factory?
subtitle: Start with one source of requests, a scheduled orchestrator, and a database branch for each request. Use the Neon template to scaffold the pipeline.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

Start with a single source of requests, such as a GitHub repository. Store each request and its current stage in Postgres. Run an orchestrator on a schedule to decide when the next stage can start and when human approval is required.

Give each approved request its own database branch with an expiration. Run tests and previews against that branch so reviewers can see the proposed changes before a pull request merges.

The [software factory template](/functions/templates/software-factory) scaffolds a starting point on Neon Functions. Follow the [template deployment guide](/docs/compute/functions/deploy) to run it locally and deploy it to a branch. See [How to build a software factory](/software-factory) for the build prompt and the Neon agent skills.
