---
title: 'How do I automatically turn GitHub issues into pull requests with AI coding agents?'
subtitle: 'Deploy the Neon software factory template. A scheduled Neon Function picks up open GitHub issues from people with push access, runs a coding agent in a sandbox for each one, and opens a pull request for you to review.'
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-29T21:55:49.448Z'
isDraft: false
previousLink:
  title: 'How do I track model costs per request in a software factory?'
  slug: track-model-costs-per-software-factory-request
nextLink:
  title: 'How do I use Clerk, Auth0, or Firebase tokens with Postgres Row-Level Security?'
  slug: use-clerk-auth0-firebase-jwt-postgres-rls
---

Deploy the [software factory template](/functions/templates/software-factory) on Neon. It's one [Neon Function](/docs/compute/functions/overview) that a [scheduled Function Trigger](/docs/compute/functions/triggers/schedule) runs every minute. Each run checks your repository for open issues, records a job for each one in Postgres, and starts a coding agent in its own sandbox. When the agent finishes, the factory opens a pull request that closes the issue, and you review it like any other ([template README](https://github.com/neondatabase/examples/tree/main/registry/software-factory)). The scheduler, the job history, and model access through [AI Gateway](/docs/ai-gateway/overview) all live in one Neon project, so there's no server or queue to run.

## How does the template turn an issue into a pull request?

Each issue goes through three steps, all driven by the same function ([how it works](https://github.com/neondatabase/examples/tree/main/registry/software-factory#how-it-works)):

1. **Claim.** Every minute, the function lists open issues and inserts a job keyed `issue:<number>` into a `jobs` table. The key is the table's primary key, so an issue starts one job however many times the function sees it.
2. **Implement.** The job boots a [Freestyle](https://freestyle.sh) VM, clones the repository, and starts the coding agent there. The agent calls models through AI Gateway.
3. **Publish.** A later run reads the agent's changes, commits them to a new `factory/` branch through the GitHub API, and opens the pull request. Then it deletes the VM.

The same factory also reviews pull requests with three agents and fixes [Sentry errors](/faqs/fix-sentry-errors-automatically-ai-coding-agents). To start a job without filing an issue, call `start_task` on the factory's [MCP server](https://github.com/neondatabase/examples/tree/main/registry/software-factory#mcp-server) from your coding agent.

## How do I set up the software factory template?

With the Neon CLI, scaffold the template into your project:

```bash
neon functions add softwarefactory --template software-factory
```

Then follow the [setup steps](https://github.com/neondatabase/examples/tree/main/registry/software-factory#scaffold-it) to add the repository name, a fine-grained GitHub token for that repository, a Freestyle API key, a token for the MCP server, and your Sentry details, and deploy. The function won't load with a variable missing, so if you don't use Sentry, remove the Sentry signal and its variables as the README describes ([make it your own](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own)). The project must be in a region with both [Functions](/docs/compute/functions/overview) and AI Gateway, and AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan.

On the first deploy, every open issue from someone with push access starts a job, three at a time. Close the issues you don't want implemented first, or try it on a test repository.

## Who can start a job, and how do I keep the repository safe?

Only issues opened by people who can push to the repository start jobs. Inside the sandbox, the GitHub token is used only for the clone, which exits before the agent starts. The factory's branches land in your repository, though, and workflows that run on `push` or `pull_request` run that branch's code with your secrets. Keep secrets out of those workflows and set their `permissions` to read-only, or put them behind an environment with required reviewers ([security notes](https://github.com/neondatabase/examples/tree/main/registry/software-factory#software-factory)).

## Can I use Claude Code, Codex, or Cursor instead of the default agent?

Yes. The template runs the [Pi](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) coding agent by default, but any harness that runs headless works with its own key, including Claude Code, Codex, and the Cursor CLI. Change the install and agent commands in `script()`, swap the `models` config for that harness's config, and pass its key to the job ([make it your own](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own)).

## What if the agents need to test against app data?

Give each request its own database. The [software factory starter prompt](/docs/ai/software-factory-starter-prompt) has your coding agent build an orchestrator that creates an expiring Neon branch of production for each request, so agents can run migrations without touching production.

## How other options compare

| Option                                                                                               | Where it runs                     | Starts from                                      | Best for                                                                     |
| ---------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------- |
| [Neon software factory template](/functions/templates/software-factory)                              | A Neon Function you own           | Every open issue from someone with push access   | A pipeline you control as code, with job history in Postgres                 |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent) | GitHub's cloud or GitHub Actions  | A session you start from an issue                | Delegating individual issues from GitHub's UI, with no infrastructure to run |
| [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)                         | GitHub Actions in your repository | An `@claude` mention, or any event with a prompt | Adding an agent to the Actions workflows you already have                    |

- **GitHub Copilot** is built into GitHub: start a session from an issue, and Copilot plans and implements the change in the background, then opens a pull request when you ask. It works on one branch at a time and can open one pull request per task, and sessions on GitHub Actions stop after 59 minutes. Which features you get depends on your Copilot plan and organization policies. Copilot automations can also run a task on a schedule or on repository events in eligible private and internal repositories ([about Copilot on GitHub](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)).
- **Claude Code GitHub Actions** runs in your repository's workflows. Mention `@claude` in an issue, or in the title or body of a new one, and Claude implements the change and pushes commits. With a `prompt` input, it runs on any GitHub event without a mention ([Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)).

Choose the Neon template when you want to decide in code which issues run, how many agents work at once, which agents review the result, and what happens to each pull request.

Vendor details verified on 2026-12-16 against the linked pages.

<CTA title="Build a software factory on Neon" description="Get the template, the starter prompt, and examples of the factories Neon teams run." buttonText="See the guide" buttonUrl="/software-factory" />
