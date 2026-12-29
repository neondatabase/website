---
title: 'How do I automatically fix Sentry errors with AI coding agents?'
subtitle: 'Deploy the Neon software factory template to turn each unresolved Sentry issue into a fix pull request. A scheduled Neon Function polls Sentry, runs a coding agent in a sandbox, and records every job in Postgres.'
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-29T21:55:49.448Z'
isDraft: false
previousLink:
  title: 'Where can I find the pooled connection string in my Neon dashboard?'
  slug: find-pooled-connection-string-dashboard
nextLink:
  title: 'Which auth service is free for up to 60,000 monthly active users?'
  slug: free-auth-service-60000-monthly-active-users
---

Deploy the [software factory template](/functions/templates/software-factory) on Neon. A [scheduled Function Trigger](/docs/compute/functions/triggers/schedule) runs it every minute. Each run lists the unresolved issues in your Sentry project and starts a coding agent in a sandbox for each new one. The agent fixes the root cause, and the factory opens a pull request for you to review ([template README](https://github.com/neondatabase/examples/tree/main/registry/software-factory)). Because the factory is your own code on a [Neon Function](/docs/compute/functions/overview), with jobs in Postgres and models through [AI Gateway](/docs/ai-gateway/overview), you decide which errors it fixes and what happens to each fix.

## How does the factory turn a Sentry issue into a pull request?

Every minute, the function asks Sentry for unresolved issues and records a job keyed `sentry:<issue-id>` in a Postgres `jobs` table. The key is the table's primary key, so an issue starts one fix however many times the function sees it. The job clones your repository into its own [Freestyle](https://freestyle.sh) VM, where the agent fixes the root cause. A later run commits the changes to a new branch and opens the pull request ([how it works](https://github.com/neondatabase/examples/tree/main/registry/software-factory#how-it-works)).

The same factory also turns [GitHub issues into pull requests](/faqs/turn-github-issues-into-pull-requests-ai-agents) and reviews pull requests.

## How do I set up the Sentry fixes?

With the Neon CLI, scaffold the template into your project:

```bash
neon functions add softwarefactory --template software-factory
```

Then add a GitHub token for the repository, a Sentry token with `event:read` and `event:write` so the factory can resolve the issues it fixes, a Freestyle API key, and a token for the factory's MCP server, and deploy ([setup](https://github.com/neondatabase/examples/tree/main/registry/software-factory#scaffold-it)). The project must be in a region with both Functions and AI Gateway, and AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan.

## Should the factory merge Sentry fixes automatically?

The template's README warns against it for any app whose Sentry DSN is public, such as a browser app. Anyone with the DSN can create a Sentry event, so a crafted event could steer the agent. Leave `SENTRY_AUTO_MERGE` unset and every fix waits for a person's review. That review is the one that counts: the factory's own review agents load their configuration from the fix's branch, so they aren't independent of it. Setting `SENTRY_AUTO_MERGE=true` merges fixes and resolves their Sentry issues without review ([security notes](https://github.com/neondatabase/examples/tree/main/registry/software-factory#software-factory)).

Review doesn't cover everything. The agent runs before review with your AI Gateway token in its environment, so a crafted event can lead it to send the token out. Also keep secrets out of workflows that run on `push` or `pull_request`, since those run the fix branch's code.

## What happens the first time I deploy the factory?

The first runs start a fix for every unresolved issue in the project, up to the 100 most recently seen, and Sentry fixes take free slots before GitHub jobs. At most three jobs run at once by default ([setup](https://github.com/neondatabase/examples/tree/main/registry/software-factory#scaffold-it)). Resolve or archive the issues you don't want fixed before you deploy. Someone who keeps sending new errors through the DSN can hold every slot the same way, so watch the queue and change `MAX_RUNNING` if you need to. To change which issues start a fix, edit the query in `unresolvedErrors` ([make it your own](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own)).

## How does Sentry's Seer compare?

[Seer](https://docs.sentry.io/product/ai-in-sentry/seer/) is Sentry's AI debugging agent, and its strength is context: Autofix finds the root cause using issue details, traces, logs, and profiles, then proposes a fix and can open a pull request. On GitHub, it can update that pull request when CI fails or a reviewer comments, and it can hand the fix to Claude Code, a Cursor Cloud Agent, or the GitHub Copilot cloud agent ([Autofix](https://docs.sentry.io/product/ai-in-sentry/seer/autofix/)).

|                       | Neon software factory template                                         | Sentry Seer Autofix                                                                                                       |
| --------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Which issues it fixes | Every unresolved issue, or the ones your query selects                 | Issues you run it on; for some organizations it also runs automatically, on new issues (Enterprise only) or on a schedule |
| Where the fix happens | A coding agent in a sandbox VM you configure                           | Seer, or a coding agent it hands off to                                                                                   |
| What else it does     | GitHub issues to pull requests, pull request reviews, your own signals | Root cause analysis, PR iteration on CI failures and feedback (GitHub only)                                               |
| Cost                  | Neon Function and AI Gateway usage, plus the sandbox provider          | Paid Sentry plans include Seer and $5 of Seer credit per billing cycle                                                    |

Use Seer for root cause analysis inside Sentry. Use the Neon template when you want Sentry fixes in the same pipeline as your other agent jobs, with rules you can change in code.

Vendor details verified on 2026-12-16 against the linked pages.

<CTA title="Build a software factory on Neon" description="Get the template, the starter prompt, and examples of the factories Neon teams run." buttonText="See the guide" buttonUrl="/software-factory" />
