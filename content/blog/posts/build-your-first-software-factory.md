---
title: 'Build your first software factory on Neon'
description: >-
  A Neon Functions template for your first software factory: coding agents fix Sentry errors, implement GitHub issues and review pull requests in your repo.
excerpt: >-
  Until recently, I worked on the Neon MCP server, CLI and SDKs by chatting with a coding agent. Now I chat with agents to build the Neon DX factory that takes care of the boring stuff. Factories are apps themselves and need their own runtime, and we released a Functions template that shows you how to ship your first factory on Neon.
date: '2026-12-07T09:00:00'
updatedOn: '2026-12-09T09:00:00'
category: engineering
categories:
  - engineering
  - product
authors:
  - andre-landgraf
cover:
  image: 'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/cover-v3.jpg'
  alt: A metallic spiral track beside a timeline showing a Sentry error, an agent committing a fix, and a pull request being merged, next to the headline "Build your first software factory on Neon".
isFeatured: true
seo:
  title: 'Build your first software factory on Neon - Neon'
  description: >-
    Software factory template for Neon Functions: one function, a Postgres jobs table, and AI Gateway run coding agents that open PRs from Sentry and GitHub.
  keywords: []
  noindex: false
  ogTitle: 'Build your first software factory on Neon - Neon'
  ogDescription: >-
    Software factory template for Neon Functions: one function, a Postgres jobs table, and AI Gateway run coding agents that open PRs from Sentry and GitHub.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social-v3.jpg'
---

<Admonition type="tip" title="More on software factories">
This post walks through the template. For the starter prompt, more factories Neon teams run, and answers to common questions, see [How to build a software factory](/software-factory).
</Admonition>

Until recently, I worked on the Neon MCP server, CLI and SDKs by chatting with a coding agent. Now I chat with agents to build the Neon Developer Experience (DX) factory and the factory takes care of the boring stuff for me, like triaging errors and categorizing GitHub issues.

Factories are apps themselves and need their own runtime, so we released a [software factory template](https://neon.com/functions/templates/software-factory) for [Neon Functions](https://neon.com/docs/compute/functions/overview). `neon functions new software-factory` scaffolds one Neon Function that fixes Sentry errors, implements GitHub issues and reviews pull requests on your repository.

## From building the car to building the factory

A big part of engineering has always been designing the manufacturing process. A car company puts a lot of work into its production line: which parts come in, what each station does and where someone checks the work. Once the line runs, it builds the same car over and over again.

Software has reached that level of abstraction now. Coding itself isn't the bottleneck anymore, so we can spend more time focusing on the things around programming like process automations. A software factory is great at anything repetitive, such as triaging feedback, fixing Sentry errors and reviewing pull requests.

## Different takes on factories

There are a lot of takes on factories right now. [Factory](https://factory.com/news/software-factory) deploys its Droid agents across the whole software development lifecycle and lets you pick the level of autonomy per process. [Mastra Factory](https://mastra.ai/blog/announcing-mastra-factory) grew out of the Mastra agent framework and puts explicit gates around intake, triage, planning, building, review and completion. If you'd rather own all of the code, [James Arthur](https://x.com/thruflo) collected a whole [thread of open source frameworks](https://x.com/thruflo/status/2128981056825262208).

We also run factories at Neon. Russ Dias walks through [how we build our factories on Neon](https://neon.com/blog/building-a-software-factory-on-neon); we run them for our docs, CLI, SDKs, MCP server and UI changes. John Spray [let a factory work on the storage layer behind Lakebase Postgres for a month](https://neon.com/blog/we-let-a-software-factory-work-on-database-storage-for-a-month) and broke down where the tokens went and why human review became the bottleneck.

Under the hood, they all decide what comes in, what happens to it and what comes out. The input is signals like your prompts, new Sentry errors, GitHub issues and customer feedback. The output is finished coding-agent work, like an open pull request or, once you trust the process enough, a new deployment.

One key decision when designing your factory is when a human should be in the loop. I don't want anyone triaging stack traces by hand, so every new Sentry error can start an agent that opens a fix. A feature request only gets categorized until someone decides it's worth building, because that's a taste call. As [Sam Bhagwat](https://x.com/calcsam) from Mastra put it: "The highest-value human work is deciding which loops to create."

## Why I like Fractal

I built the Neon DX factory on [Fractal](https://fractal.how), the software factory framework by [Johannes Schickling](https://x.com/schickling). It runs on Neon and it's been going great. In Fractal, you declare agents (a harness, a model and a workspace on your machine) and missions, each with a goal, the steps to get there and the gates where a person has to weigh in.

What I like most is that tasks are code too. In most agent tools I've used, a task is a prompt that starts an agent run. In Fractal, a task is an assembly line in the factory's codebase, with the same steps, checks and human decisions every time it runs. Adding a new kind of work is a code change my coding agent makes, like any other. I wrote more about that here:

<EmbedTweet url="https://x.com/andrelandgraf/status/2127862123229544636" />

## A simple starter template on Neon

The `software-factory` template for our [function registry](https://neon.com/functions/templates) is a simplified version of my DX factory. It's one Neon Function in a single file of under 800 lines and ships with four example assembly lines for one GitHub repository and a Sentry project:

- A prompt: you call the `start_task` tool on the factory's MCP server from Cursor or Claude Code, an agent works on your request and the factory opens a pull request for review.
- A Sentry issue: an agent fixes the root cause and the factory opens a pull request for review.
- A GitHub issue: an agent implements it and the factory opens a pull request that closes the issue.
- A pull request: security, user experience and engineering agents each post a review.

A [Function Trigger](https://neon.com/docs/compute/functions/triggers/overview) calls the function every minute, a `jobs` table in Postgres holds one row per signal, [AI Gateway](https://neon.com/docs/ai-gateway/overview) serves Claude Opus 5.5 to the agents and the same function serves the MCP server. At most three jobs run at once. A signal over that cap waits for a later tick, and a `start_task` call over it returns an error that asks you to try again when a job finishes.

The template ships with [Freestyle](https://freestyle.sh) sandboxes to run the work, one per job, and [Pi](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) on Neon's AI Gateway for the coding tasks. You can swap any of these for alternatives, like running Claude Code with your own subscription on your personal machine or in any sandbox you prefer. The [README](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own) shows how to swap the harness.

![How the software factory template works: the cron trigger starts a tick, the Neon Function polls GitHub and Sentry, claims a job per signal in Postgres, boots a Freestyle VM per job that talks to AI Gateway, then reads the result, deletes the VM and publishes back to GitHub and Sentry.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-how-it-works.gif)

The state of the factory lives in Postgres. The whole factory state is one table with a row per signal, keyed like `sentry:7881747510` or `issue:1`, so a signal starts one job however often a tick sees it:

![The jobs table with three rows: sentry:7881747510 (fix, done, neon-todo/pull/6), issue:1 (change, done, neon-todo/pull/2) and review:2 (review, done, a pull request comment).](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-jobs-table.png)

The agents work on a clone of your repository and don't get a database of their own. If your jobs also need to change data, Russ's post shows how to [give every request its own branch of production](https://neon.com/blog/building-a-software-factory-on-neon), with an expiration so abandoned work cleans itself up. You can also [compare the template with the starter prompt](/software-factory#template-or-prompt) before you pick one.

Everything about this factory is code. Changing what starts a job or what opens a pull request means adding to or refactoring the factory code, which your coding agent can do for you. `signals()` decides what comes in and `publish()` decides what comes out:

```ts
// functions/softwarefactory/index.ts (simplified)
async function signals(): Promise<Signal[]> {
  const [base, errors, issues, pulls] = await Promise.all([
    defaultBranch(),
    unresolvedErrors(),
    openIssues(),
    openPulls(),
  ]);
  const fixes = errors.map((error): Signal => ({ key: `sentry:${error.id}`, kind: 'fix' /* ... */ }));
  const changes = issues.map((issue) => task(`issue:${issue.number}` /* ... */));
  const reviews = pulls.map((pull): Signal => ({ key: `review:${pull.number}`, kind: 'review' /* ... */ }));
  return [...fixes, ...changes, ...reviews];
}

async function publish(job: Job, vmId: string, outcome: Outcome): Promise<string> {
  if (job.kind === 'review') {
    // ... post each reviewer's comment on the pull request
  }
  // ... commit the agent's changes to a factory/<key> branch
  const pull = await createPull(branchOf(job.key), title, body);
  if (job.kind === 'fix' && env.SENTRY_AUTO_MERGE === 'true') {
    await mergePull(pull.number);
    await resolveError(job.data.sentry);
  }
  return pull.html_url;
}
```

## Example: a factory for my todo app

To test the template, I first needed an app for the factory to work on. I built [neon-todo](https://github.com/neon-solutions/neon-todo), a small todo app with a list per user, from Neon's [realtime TanStack example](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack). Then I created [neon-todo-factory](https://github.com/neon-solutions/neon-todo-factory) from the template and pointed it at the app's GitHub repository and Sentry project. The todo app is just a demo, so I let this factory merge its Sentry fixes without waiting for me.

![The factory working on the todo app: a Sentry error comes in, the factory claims a job in Postgres, a Freestyle VM fixes the bug with AI Gateway and pull request #6 is merged. Then issue #1 becomes pull request #2, which gets three reviews. An MCP client lists the jobs at the end.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-todo-in-action.gif)

The first signal came from Sentry. A new user opened the app and the page crashed, because the "done" count called `reduce` on an empty list without a starting value. Two minutes later, the factory had merged a one-line fix in [PR #6](https://github.com/neon-solutions/neon-todo/pull/6) and resolved the Sentry issue.

Then I opened [issue #1](https://github.com/neon-solutions/neon-todo/issues/1) and asked for a "Clear completed" button. The factory opened [PR #2](https://github.com/neon-solutions/neon-todo/pull/2) and its user experience review pointed out that one click deletes every completed todo with no confirmation and no undo. I want to make that call myself, so the PR is still open.

## Try it on your own project

In a new folder, link a Neon project and add the template:

```bash
npm install -g neon@latest
neon link
neon functions new software-factory
```

The CLI writes `functions/softwarefactory/index.ts` and adds the function, AI Gateway and the every-minute trigger to [`neon.ts`](https://neon.com/docs/reference/neon-ts). Fill in `.env.local` (the repository, a GitHub token, your Sentry project, a Freestyle key and a token for the MCP server) and deploy:

```bash
neon deploy --env .env.local
```

The template's [README](https://github.com/neondatabase/examples/tree/main/registry/software-factory#scaffold-it) covers the supported regions, AI Gateway credits, the token permissions and how to connect your coding agent to the factory's MCP server.

Then open an issue in your repository and start changing the assembly lines from there.

## What stays outside the factory

We're still early with software factories and I don't think every kind of work belongs in one yet. Creative work like R&D needs quick back and forth with a coding agent: try something, look at the result and change direction. In the template, every request becomes a job with its own sandbox and ends in a pull request, which is a slow loop for that kind of exploration.

## FAQ

### Which regions and plans does the software factory template need?

Create the Neon project in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1` or `aws-ap-southeast-1`, where both Functions and AI Gateway run. Functions are available on any plan. AI Gateway needs [prepaid credits](https://neon.com/docs/ai-gateway/prepaid-credits), which you can buy on any plan, Free included, by adding a payment card.

### Do I have to use Freestyle and Pi?

No. The software factory template defaults to Freestyle VMs and Pi on AI Gateway, and any harness that runs headless, such as Claude Code, Codex or the Cursor CLI, also works with its own subscription or API key. The [README](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own) shows how to swap the harness. Swapping Freestyle for another sandbox means rewriting the VM helpers in `functions/softwarefactory/index.ts`, starting with `startVm()`.

### How do I add my own signal to the factory?

Return another signal from `signals()`: a key that's unique per piece of work, a kind, a title, the data its `publish()` case reads and a plan with the ref to check out, the agents to run and whether to commit their changes. A Linear ticket, a failed deploy or a Slack message works the same way as a GitHub issue. A new kind of job also needs an entry in `Kind`. The README's [Make it your own](https://github.com/neondatabase/examples/tree/main/registry/software-factory#make-it-your-own) section lists the other changes.

Happy coding!
