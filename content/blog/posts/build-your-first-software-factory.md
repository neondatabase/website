---
title: 'Build your first software factory on Neon'
description: >-
  A software factory turns your prompts, Sentry errors, GitHub issues and pull requests into tasks for agents and deterministic steps. Here's how I decide which signals start work and which steps wait for a person, with a minimal factory template on Neon to try it.
excerpt: >-
  A software factory turns signals into tasks for agents and deterministic steps. Should every Sentry error start an agent? Who approves a feature request before an agent builds it? Here's how I answer those questions, plus a minimal factory template on Neon, set up for a todo app.
date: '2026-12-11T09:00:00'
updatedOn: '2026-12-11T09:00:00'
category: engineering
categories:
  - engineering
  - product
authors:
  - andre-landgraf
cover:
  image: 'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/cover.png'
  alt: Dark blog cover graphic with the Neon logo and the headline "Build your first software factory on Neon".
isFeatured: false
seo:
  title: 'Build your first software factory on Neon - Neon'
  description: >-
    A software factory turns your prompts, Sentry errors, GitHub issues and pull requests into tasks for agents and deterministic steps. Here's how I decide which signals start work and which steps wait for a person, with a minimal factory template on Neon to try it.
  keywords: []
  noindex: false
  ogTitle: 'Build your first software factory on Neon - Neon'
  ogDescription: >-
    A software factory turns your prompts, Sentry errors, GitHub issues and pull requests into tasks for agents and deterministic steps. Here's how I decide which signals start work and which steps wait for a person, with a minimal factory template on Neon to try it.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social.png'
---

A software factory turns signals like your prompts, Sentry errors, GitHub issues and pull requests into tasks and assigns them to workers. A task can mix agentic steps with deterministic ones. You program its assembly lines: which signal starts which line, what an agent does on it and what has to happen before its work ships. In this post, I want to share how I think about designing those lines and show you a minimal factory template that runs entirely on Neon.

## Which signals and where's the human?

Funny enough, writing the factory code is the easy part. The rules take the most thought: should every Sentry error start an agent, and who approves a feature request before an agent builds it? I think the goal is to let agents take care of the noise and the boring stuff, so the people on the team spend their time on feedback, reviews and the decisions where creativity and taste actually matter.

Just to give one example of how I'd set this up for a typical project:

- Every new Sentry error starts an agent that investigates it. If the agent decides it's a real bug, it opens a pull request with the fix. Nobody on the team should have to triage stack traces by hand.
- Issue reports and feature requests only get categorized. The team decides which ones are worth building and only then does an agent pick one up and open a PR. Deciding what to build is a taste call.
- Every pull request gets a security review, no matter who or what opened it.
- Some projects auto-merge a PR once all reviewer agents converge. Others always wait for a human to approve and make the final call.

Each of these rules decides where someone's attention goes. The noisy, repetitive work runs on its own and the factory brings the rest to a human at the right moment, already triaged, reviewed and ready for a yes or no. The engineer stays in the loop, one level up: you engineer the factory. I replied to [ThePrimeagen](https://x.com/ThePrimeagen) about this last week, after he argued that we should build tools that make humans more precise instead of factories:

<EmbedTweet url="https://x.com/andrelandgraf/status/2128953586734506005" />

I agree with him on the goal. A good factory makes human input easier to give: a review lands with the agents' findings attached, a feature request arrives already categorized and the boring work never reaches my desk at all.

## There's a framework for that (many, actually)

As [Anthony Giuliano](https://x.com/ant_giuliano) put it, there seem to be "8276534834765 different options" for building a software factory right now. [James Arthur](https://x.com/thruflo) wrote up a whole [thread of open source frameworks](https://x.com/thruflo/status/2128981056825262208) for defining your factory as code.

Two I'd shout out. [Mastra Factory](https://mastra.ai/blog/announcing-mastra-factory) from the Mastra team has explicit gates around intake, triage, planning, building, review and completion. [Sam Bhagwat](https://x.com/calcsam) framed it better than I could: "The highest-value human work is deciding which loops to create." And [Factory](https://factory.com/news/software-factory), the company, has been deploying Droids across the software lifecycle since 2023. Matan Grinberg and Eno Reyes wrote that engineers "will be responsible for building the factories that build the software", which is pretty much the thesis of this post.

## My Neon DX factory

I've been playing around with [Fractal](https://fractal.how), the factory framework [Johannes Schickling](https://x.com/schickling) pitched me on, to build a factory for my DX work at Neon:

<EmbedTweet url="https://x.com/andrelandgraf/status/2122756026894290956" />

The factory is declared in Fractal and its tasks run on my own machines, my work laptop and a Mac Studio at home. Everything around them runs on Neon. The agents call Claude Opus 5.5 through AI Gateway, every job, run and PR the factory tracks lives in Postgres, job artifacts and the screenshots the factory attaches to its PRs go to Object Storage and an MCP server on a Neon Function lets me check on the factory from any agent. The dashboard is a small Next.js app on Vercel.

Its triggers today are GitHub issues, Sentry errors, feedback tool calls from our CLI and MCP server, response ratings for Neon Agent on Discord and product metrics (if usage drops, I want to know why):

<EmbedTweet url="https://x.com/andrelandgraf/status/2122785600642371693" />

What I like most about Fractal is that factory work is also code. Instead of filing a ticket on a board, you ask your coding agent to add an assembly line to the factory's codebase and redeploy it. I wrote more about that here:

<EmbedTweet url="https://x.com/andrelandgraf/status/2127862123229544636" />

## A minimal factory template

Fractal is a full framework and my DX factory has grown a lot of rules. To get started (and to learn how a factory works), I wanted something much smaller, so I built a `software-factory` template for `neon functions new`. It's one Neon Function in a single file of under 800 lines. It ships with three example assembly lines, which are meant as a starting point:

- An unresolved Sentry issue assigned to the factory: an agent fixes the root cause and the factory opens a pull request for review.
- A GitHub issue: an agent implements it and the factory opens a pull request that closes the issue.
- A pull request: security, user experience and engineering agents each post a review.

Each one uses a Neon primitive. A Function Trigger calls the function every minute, a `jobs` table in Postgres holds one row per signal, AI Gateway serves Claude Opus 5.5 to every agent and the same function serves an MCP server, so you can list jobs or start a task from Cursor or Claude Code. The agents themselves are [Pi](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) running in [Freestyle](https://freestyle.sh) VMs, one VM per job, because an agent installs dependencies and runs builds for longer than a Function should.

Here's how work flows through it:

![How the software factory template works: the cron trigger starts a tick, the Neon Function polls GitHub and Sentry, claims a job per signal in Postgres, boots a Freestyle VM per job that talks to AI Gateway, then reads the result, deletes the VM and publishes back to GitHub and Sentry.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-how-it-works.gif)

Every minute, a tick lists the factory's signals and claims a job for each one, keyed like `sentry:7881747510` or `issue:1`. The key is the table's primary key, so a signal starts exactly one job however often the tick sees it. At most three jobs run at once. For each job, the function boots a VM, clones the repository and starts the agents. A later tick reads the result, commits the changed files through the GitHub API, opens the PR or posts the reviews and deletes the VM.

The whole factory state is one table:

![The jobs table with three rows: sentry:7881747510 (fix, done, neon-todo/pull/6), issue:1 (change, done, neon-todo/pull/2) and review:2 (review, done, a pull request comment).](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-jobs-table.png)

The example rules are conservative. Only issues and PRs from people who can push to the repository start jobs. On the Sentry side, only issues someone assigned to the factory (the `#factory` team by default) start one, because anyone with your app's public DSN can create a Sentry issue. Sentry fixes wait for review unless you set `SENTRY_AUTO_MERGE=true`.

Changing these lines is the point of the template. `signals()` decides what starts a job and `publish()` decides what happens with its result, so you can delete the review line if you already have review agents, add a line for Linear tickets or failed deploys or let Sentry fixes merge once the reviews come back clean. Your coding agent can make those changes like any other code change. And once the rules outgrow one file, with approvals and plans that span several steps, a framework like Fractal lets you declare each flow's steps and gates as code.

Of course, there are trade-offs. Freestyle is a third-party service, the agents hold your AI Gateway token in their VM and polling means the factory reacts within a minute.

## Step one: build a project

A factory needs something to work on. For mine, I took Neon's [realtime TanStack example](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack) and turned it into [neon-todo](https://github.com/andrelandgraf/neon-todo), a per-user todo app with TanStack Start, TanStack DB, Drizzle, Neon Realtime and Managed Better Auth, deployed on Vercel. The one addition that matters for the factory is Sentry, which reports every error the app's error view catches.

## Step two: build the factory

In a new folder, link a Neon project and add the template:

```bash
npm install -g neon@latest
neon link
neon functions new software-factory
```

The CLI writes `functions/softwarefactory/index.ts` and adds the function, AI Gateway and the every-minute trigger to `neon.ts`. Then fill in `.env.local` (the repository, a GitHub token, your Sentry project, a Freestyle key and a token for the MCP server) and deploy:

```bash
neon deploy --env .env.local
```

That's the whole setup. My instance is [neon-todo-factory](https://github.com/andrelandgraf/neon-todo-factory). Since the todo app is a demo, it merges Sentry fixes on its own. Here's what happened the first time I let it loose:

![The factory working on the todo app: a Sentry error comes in, the factory claims a job in Postgres, a Freestyle VM fixes the bug with AI Gateway and pull request #6 is merged. Then issue #1 becomes pull request #2, which gets three reviews. An MCP client lists the jobs at the end.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-todo-in-action.gif)

A new user opened the app and the page crashed: the "done" count called `reduce` on an empty list without a starting value. Sentry reported the error, the next tick claimed `sentry:7881747510` and two minutes later the factory had merged a one-line fix in [PR #6](https://github.com/andrelandgraf/neon-todo/pull/6) and resolved the Sentry issue. Vercel deployed it and the same user saw "0 of 0 done".

Then I opened [issue #1](https://github.com/andrelandgraf/neon-todo/issues/1), asking for a "Clear completed" button. The factory opened [PR #2](https://github.com/andrelandgraf/neon-todo/pull/2) and the next tick reviewed it three ways. The security review found nothing, while the user experience review pointed out that one click deletes every completed todo with no confirmation and no undo. That's the kind of decision I want to make myself. The factory left it to me: the PR is still open, waiting for my call. 🎉

## Conclusion

A factory is a set of rules about which signals start which work and where a human decides. Start small: one function, one table and three assembly lines. Then add the rules your project actually needs.

Install the template with `neon functions new software-factory` and point it at a project of yours. Happy coding!
