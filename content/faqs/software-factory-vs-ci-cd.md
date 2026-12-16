---
title: 'What is the difference between a software factory and CI/CD?'
subtitle: 'CI/CD tests and deploys code that already exists, while a software factory decides what to build and has coding agents write it. Its pull requests then go through your CI/CD, and the Neon software factory template runs as a scheduled Function with its jobs in Postgres.'
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-16T21:49:09.341Z'
isDraft: false
previousLink:
  title: 'What is the simplest way to generate embeddings and store them in Postgres?'
  slug: simplest-way-generate-embeddings-store-postgres
nextLink:
  title: 'How do I store private user files and share them with expiring links?'
  slug: store-private-user-files-expiring-links
---

CI/CD starts after code is written: a commit or pull request triggers a pipeline that builds it, runs the tests, and deploys it. A [software factory](/faqs/what-is-a-software-factory) works before that. It takes a request, such as a GitHub issue, a Sentry error, or a Slack message, assigns coding agents to write and review the change, and opens a pull request. That pull request then runs through the same CI/CD pipeline as everyone else's, so you add a factory without replacing anything. On Neon, the [software factory template](/functions/templates/software-factory) runs as a [scheduled Neon Function](/docs/compute/functions/triggers/schedule) that keeps its jobs in Postgres, so there's no server to run, and the trigger fires even when the database is scaled to zero.

## What does a software factory do that CI/CD doesn't?

A factory decides what work to do and keeps track of it across many steps. CI/CD runs a fixed pipeline against code someone pushed.

|             | CI/CD                                          | Software factory                                                       |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| Starts from | A commit, pull request, tag, or schedule       | A request: an issue, an error report, a message, or an approved plan   |
| Does        | Builds, tests, and deploys the code it's given | Plans the change, has agents write and review it, opens a pull request |
| Keeps state | The result of each run                         | Every request's stage, attempts, and outcome, across runs              |
| People      | Review and merge the code                      | Approve plans, review the pull request, and decide when agents stop    |

In the [factories Neon teams run](/blog/building-a-software-factory-on-neon), an orchestrator moves each request through fixed stages (plan, build, verify, ship), records every step in Postgres, and waits for a person where the design calls for one.

## Do I need to replace my CI/CD pipeline?

No. The factory's output is a branch and a pull request, so your existing checks run on it. In the Neon template, the factory commits an agent's changes through the GitHub API and opens the pull request, which starts any workflows that run on `push` or `pull_request`. Those workflows run the agent's code with your secrets, so keep secrets out of them and set their `permissions` to read-only ([template security notes](https://github.com/neondatabase/examples/tree/main/registry/software-factory#software-factory)).

The database works the same way in both. CI can [create a Neon branch for each pull request](/faqs/best-postgres-platforms-automatic-database-creation-ci-pipeline), and a factory can create one for each request, so agents test migrations on an isolated copy of production ([branch per request](/faqs/copy-production-database-for-coding-agents)).

## Can I build a software factory inside GitHub Actions?

Yes, for simple flows. [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions) turns an issue into a pull request from an `@claude` mention, and GitHub's concurrency controls cap how many runs happen at once. GitHub disables scheduled workflows in public repositories after 60 days without repository activity ([Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)). In eligible private and internal repositories, [GitHub Copilot automations](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent) run a task on a schedule or on repository events, and Copilot sessions on GitHub Actions stop after 59 minutes.

A factory with several stages needs state that outlives a single run: which requests are in progress, what each one attempted, and who still has to approve it. The Neon template keeps its jobs in a Postgres `jobs` table, where each request's key is the primary key, so a request starts one job however often the factory sees it, and it caps how many jobs run at once ([how it works](https://github.com/neondatabase/examples/tree/main/registry/software-factory#how-it-works)). The [starter prompt](/docs/ai/software-factory-starter-prompt) design adds attempt counts and approval waits to that state.

Vendor details verified on 2026-12-16 against the linked pages.

<CTA title="Build a software factory on Neon" description="Get the template, the starter prompt, and examples of the factories Neon teams run." buttonText="See the guide" buttonUrl="/software-factory" />
