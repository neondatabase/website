---
title: 'Build your first software factory on Neon'
description: >-
  Software factories move building software up an abstraction level: you build the factory and the factory takes care of the boring stuff. Factories need their own runtime, and we just released a Functions template that shows you how to ship your first factory on Neon.
excerpt: >-
  Until recently, I built apps by chatting with a coding agent. Now I chat with agents to build the factory that takes care of the boring stuff. Factories need their own runtime, and we just released a Functions template that shows you how to ship your first factory on Neon.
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
    Software factories move building software up an abstraction level: you build the factory and the factory takes care of the boring stuff. Factories need their own runtime, and we just released a Functions template that shows you how to ship your first factory on Neon.
  keywords: []
  noindex: false
  ogTitle: 'Build your first software factory on Neon - Neon'
  ogDescription: >-
    Software factories move building software up an abstraction level: you build the factory and the factory takes care of the boring stuff. Factories need their own runtime, and we just released a Functions template that shows you how to ship your first factory on Neon.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social.png'
---

I think software factories are the next big thing in how we build software. Until recently, I built apps by chatting with a coding agent. Now I chat with agents to build the factory and the factory takes care of the boring stuff.

The factory is code too. It decides which signals start work, what the agents do with them and what has to happen before their work ships. I build it the same way I build apps, in a chat with my coding agent. Then I start factory work through orchestrators, bots that trigger jobs and come back to me when a job needs a decision.

Matan Grinberg and Eno Reyes from [Factory](https://factory.com/news/software-factory) wrote that engineers "will be responsible for building the factories that build the software" and I think we'll see this more and more. Factories need their own runtime, and we just released a [Functions template](https://neon.com/functions/templates/software-factory) that shows you how to ship your first factory on Neon.

## From building the car to building the factory

A big part of engineering has always been designing the manufacturing process. A car company puts a lot of work into its production line: which parts come in, what each station does and where someone checks the work. Once the line runs, it builds the same car over and over again.

Software has reached that abstraction level now. Coding a feature isn't the bottleneck anymore, so more of my time goes into the assembly line around it: what comes in, what should happen to it and what comes out. I spend less time on the car and more time on the factory that builds it.

To be clear, factories are great for automating the boring stuff: fixing Sentry errors, categorizing feature requests and reviewing pull requests. For actual product development, I still work outside the factory. Creative work needs quick feedback cycles, where the input is my prompt and the output is the next thing I review and give feedback on. A factory is engineered to automate, and that kind of back and forth doesn't fit well into an assembly line. If you want R&D to happen inside your factory, make sure it supports that fast turnaround.

## Input, process and output

There are a lot of approaches to building a factory right now. As [Anthony Giuliano](https://x.com/ant_giuliano) put it, there seem to be "8276534834765 different options" and [James Arthur](https://x.com/thruflo) wrote up a whole [thread of open source frameworks](https://x.com/thruflo/status/2128981056825262208). Some work like a kanban board where agents pick up cards. [Mastra Factory](https://mastra.ai/blog/announcing-mastra-factory) has explicit gates around intake, triage, planning, building, review and completion. In the abstract, they all make those same three decisions.

I think of the input as signals, information that something should change. Your prompts are signals and so are new Sentry errors, new GitHub issues and customer feedback. The output is finished coding-agent work, like an open pull request or, once you trust an assembly line enough, a new deployment.

One key decision when designing your factory is when a human should be in the loop. Just to give one example, I don't want anyone triaging stack traces by hand, so every new Sentry error can start an agent that investigates it and opens a fix. A feature request only gets categorized until someone decides it's worth building, because that's a taste call. [Sam Bhagwat](https://x.com/calcsam) framed it well: "The highest-value human work is deciding which loops to create."

## Why I like Fractal

[Johannes Schickling](https://x.com/schickling) pitched me on [Fractal](https://fractal.how), his software factory framework. In Fractal, you declare agents (a harness, a model and a workspace on your machine) and missions. A mission declares a goal, the steps to get there and the gates that decide when the work is done or a person has to weigh in.

What I like most is that tasks are code too. In most agent tools I've used, a task is a prompt: some text that starts an agent run. In Fractal, a task is an assembly line in the factory's codebase, with the same steps, checks and human decisions every time it runs. When I want my factory to handle a new kind of work, I ask my coding agent to add that assembly line and redeploy the factory, like any other code change. I wrote more about that here:

<EmbedTweet url="https://x.com/andrelandgraf/status/2127862123229544636" />

## Building the Neon DX factory

I used Fractal to build a factory for my DX work at Neon, which covers the Neon CLI, our SDKs and the Neon MCP server. The factory is declared in Fractal and its tasks run on my own machines, my work laptop and a Mac Studio at home. The runtime around them runs on Neon. Every job, run and PR the factory tracks lives in Postgres, job artifacts and PR screenshots go to Object Storage, the factory's own model calls go through AI Gateway and an MCP server on a Neon Function lets me start and check on jobs from any agent.

Its signals today are GitHub issues, Sentry errors, feedback from our CLI and MCP server, ratings of Neon Agent's answers on Discord and product metrics (if `neon init` starts failing, I want to know why).

Early on, every signal started a job on its own. Now each one lands in a queue, a model ranks the queue by impact, severity and effort and I approve the jobs I want. I can approve a job up to a reviewed PR or all the way to production. For the MCP server, that means the factory merges once its review converges and checks pass and then waits for the deploy.

Since the factory is code, it can also fix itself. When a run fails, it debugs its own codebase and then retries the job or opens a PR against the factory. And it hands work to other factories: docs changes go to the Neon docs team's factory, which takes over every website PR mine opens.

## A simple starter template on Neon

Fractal is a full framework and my DX factory has grown a lot of rules. To learn how a factory works, I wanted something much smaller, so I built a `software-factory` template for `neon functions new`. It's one Neon Function in a single file of under 800 lines. It ships with three example assembly lines for one GitHub repository and a Sentry project:

- A Sentry issue assigned to the factory: an agent fixes the root cause and the factory opens a pull request for review.
- A GitHub issue: an agent implements it and the factory opens a pull request that closes the issue.
- A pull request: security, user experience and engineering agents each post a review.

A Function Trigger calls the function every minute, a `jobs` table in Postgres holds one row per signal, AI Gateway serves Claude Opus 5.5 to the agents and the same function serves an MCP server, so you can list jobs or start a task from Cursor or Claude Code. The agents are [Pi](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) running in [Freestyle](https://freestyle.sh) VMs, one VM per job, because an agent installs dependencies and runs builds for longer than a Function should. Pi on AI Gateway is just a suggestion, though. You can use any harness with any subscription or AI gateway key by changing the agent command in the template's `script()` function and the key `startVm()` passes into the VM.

![How the software factory template works: the cron trigger starts a tick, the Neon Function polls GitHub and Sentry, claims a job per signal in Postgres, boots a Freestyle VM per job that talks to AI Gateway, then reads the result, deletes the VM and publishes back to GitHub and Sentry.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-how-it-works.gif)

The whole factory state is one table with a row per signal, keyed like `sentry:7881747510` or `issue:1`, so a signal starts one job however often a tick sees it:

![The jobs table with three rows: sentry:7881747510 (fix, done, neon-todo/pull/6), issue:1 (change, done, neon-todo/pull/2) and review:2 (review, done, a pull request comment).](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-jobs-table.png)

`signals()` decides what comes in and `publish()` decides what comes out. The example rules are conservative: only people who can push to the repository start jobs and only Sentry issues assigned to the factory (the `#factory` team by default) start a fix, because anyone with your app's public DSN can create a Sentry issue. Adding a line for Linear tickets or letting Sentry fixes merge on their own is a change your coding agent can make like any other.

Of course, there are trade-offs. Freestyle is a third-party service, the agents hold your AI Gateway token in their VM and polling means the factory reacts within a minute.

## Try it on your own project

In a new folder, link a Neon project and add the template:

```bash
npm install -g neon@latest
neon link
neon functions new software-factory
```

The CLI writes `functions/softwarefactory/index.ts` and adds the function, AI Gateway and the every-minute trigger to `neon.ts`. Fill in `.env.local` (the repository, a GitHub token, your Sentry project, a Freestyle key and a token for the MCP server) and deploy:

```bash
neon deploy --env .env.local
```

I pointed mine, [neon-todo-factory](https://github.com/andrelandgraf/neon-todo-factory), at [neon-todo](https://github.com/andrelandgraf/neon-todo), a per-user todo app I built from Neon's [realtime TanStack example](https://github.com/neondatabase/examples/tree/main/realtime/with-tanstack). Since the todo app is a demo, my factory merges Sentry fixes on its own:

![The factory working on the todo app: a Sentry error comes in, the factory claims a job in Postgres, a Freestyle VM fixes the bug with AI Gateway and pull request #6 is merged. Then issue #1 becomes pull request #2, which gets three reviews. An MCP client lists the jobs at the end.](https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/factory-todo-in-action.gif)

A new user opened the app and the page crashed: the "done" count called `reduce` on an empty list without a starting value. Two minutes after Sentry reported it, the factory had merged a one-line fix in [PR #6](https://github.com/andrelandgraf/neon-todo/pull/6) and resolved the Sentry issue.

Then I opened [issue #1](https://github.com/andrelandgraf/neon-todo/issues/1), asking for a "Clear completed" button. The factory opened [PR #2](https://github.com/andrelandgraf/neon-todo/pull/2) and the user experience review pointed out that one click deletes every completed todo with no confirmation and no undo. That's a decision I want to make myself, so the PR is still open, waiting for my call.

Install the template with `neon functions new software-factory`, point it at one of your projects and start changing its assembly lines. Happy coding!
