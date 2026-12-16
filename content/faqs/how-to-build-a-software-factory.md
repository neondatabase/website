---
title: How do I build a software factory?
subtitle: Use the Neon Functions template for GitHub and Sentry jobs, or the starter prompt for a custom workflow with an isolated Postgres branch per request.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-16T21:49:09.341Z'
previousLink:
  title: 'How do I add file uploads to a Postgres app?'
  slug: how-to-add-file-uploads-postgres-app
nextLink:
  title: 'How do I build a remote MCP server?'
  slug: how-to-build-remote-mcp-server
---

Start with a test repository and one GitHub issue. The [software factory template](/functions/templates/software-factory) runs a scheduled Neon Function that records jobs in Postgres, starts a coding agent in a sandbox, and opens a pull request for review. Follow the [setup instructions](https://github.com/neondatabase/examples/tree/main/registry/software-factory#scaffold-it) or [see the template in action](/examples/github-issues-to-prs).

The template isolates code in a separate VM per job. If agents also need to change app data, use the [software factory starter prompt](/docs/ai/software-factory-starter-prompt) to build an orchestrator that creates an expiring Neon branch for each approved request. Run tests and previews against that branch.

To see how the template handles GitHub issues and Sentry errors, read how it [turns GitHub issues into pull requests](/faqs/turn-github-issues-into-pull-requests-ai-agents) and [fixes Sentry errors](/faqs/fix-sentry-errors-automatically-ai-coding-agents). To compare it with Factory, Mastra Factory, and Claude Code GitHub Actions, see [the best tools for building a software factory](/faqs/best-tools-build-software-factory).

<CTA title="Build a software factory on Neon" description="Find the agent skills, setup guides, and example repositories in one place." buttonText="Get started" buttonUrl="/software-factory" />
