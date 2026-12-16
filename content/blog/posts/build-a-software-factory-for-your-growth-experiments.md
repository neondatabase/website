---
title: Build a software factory for your growth experiments
description: >-
  Every week, agents check the Neon console's funnels, propose growth
  experiments, and turn the ones we pick into flag-gated A/B tests
excerpt: >-
  With agents and factories speeding up how fast new features ship, growth work
  has to keep up. We built a growth factory that learns the team's judgment, not
  just its chores.
date: '2026-12-14T12:00:00'
category: product
categories:
  - product
authors:
  - rodney-sherwin-shibu
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/cover.jpg
  alt: Build a software factory for your growth experiments
isFeatured: false
seo:
  title: Build a software factory for your growth experiments - Neon
  description: >-
    Every week, agents check the Neon console's funnels, propose growth
    experiments, and turn the ones we pick into flag-gated A/B tests
  keywords: []
  noindex: false
  ogTitle: Build a software factory for your growth experiments - Neon
  ogDescription: >-
    Every week, agents check the Neon console's funnels, propose growth
    experiments, and turn the ones we pick into flag-gated A/B tests
  image: https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/social.jpg
---

<Admonition type="tip" title="Build your own software factory">
This growth factory is one of several we run at Neon. To build your own, see [How to build a software factory](/software-factory). It has a Functions template that turns GitHub issues and Sentry errors into pull requests, a starter prompt for your coding agent, and answers to common questions.
</Admonition>

With agents and factories speeding up how fast new features ship, growth work has to keep up. We mean the kind of product tasks that look at your funnels and refine them: finding where users drop off, trying a change and measuring whether it helped. More changes mean more paths to track and more experiments to run to keep user journeys lean and optimized.

On our small growth team, a lot of our time went into the same three steps every week:

- Pulling funnel numbers and comparing them with previous weeks
- Working out why a number moved: a release, an experiment, a tracking change
- Turning an idea into a flag-gated change with a test, screenshots and an experiment definition

We built a growth factory to take care of most of it. The idea that shapes the whole design is that the factory has to learn the team's judgment, not just its chores. We'd been using agents for a while to pull numbers, read code and build variants. They did all of that well, but they didn't know which ideas mattered most to us at any given moment, or which design fit the product. Now the factory learns from every decision the team makes and feeds it into the next run.

For other workflows, see [software factory examples from Neon teams](/software-factory#factories-we-run).

## How to build a growth factory

Our growth factory has three layers:

1. a control plane that defines and tracks the work
2. an orchestrator that runs agents in sandboxes
3. and the systems those agents are allowed to reach

The team watches and steers runs from a web dashboard and talks to the factory in a team chat thread.

![The control plane tracks work while the orchestrator runs agents in sandboxes with access to approved systems](https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/diagram-architecture.png)

### Workflows define the work: steps, roles and gates

Each workflow is a YAML file that lists a sequence of steps. Each step has a role (analyst, engineer, designer, reviewer, validator), instructions, and the outputs it has to report. Every step ends at a gate, and the run only moves on when the gate passes. A gate can check the step's outputs, wait for an approval, wait for a PR to reach a given state or wait for a reviewer's verdict.

A run keeps the versions of the workflow and playbooks it started with. Editing a workflow never changes work already in progress.

### Neon holds the factory's state

[Lakebase Postgres](https://neon.com/lakebase) (the Neon database) holds every run, step output, gate result and message the orchestrator has posted. A restarted run picks up where it stopped, and the team's decisions live in the same database as the runs that produced them.

### The orchestrator runs each agent in its own sandbox

The orchestrator claims runs, hands each step to an agent and reports the step's outputs back. Every agent works in its own sandbox. Steps that judge someone else's work, like review and validation, run in separate sandboxes from the author, so no agent grades its own code.

### Agents reach only what their step needs

Agents load playbooks and scripts for the systems they work with: product analytics and feature flags, the data warehouse (aggregate queries only) and the code repository (branches and draft PRs). They never read credential files; a small script uses the key on their behalf. Each workflow also has a budget per run and a cap on how many runs can be active at once.

## The weekly growth loop

The factory runs three workflows that feed each other. The funnel report tells us where users drop off, the ideas workflow turns that into experiments, and each picked idea becomes its own experiment run. Next week's scan measures what the experiments changed.

| **Workflow**     | **Runs**             | **Output**                                             | **Write access**                                          |
| ---------------- | -------------------- | ------------------------------------------------------ | --------------------------------------------------------- |
| Funnel health    | Weekly               | A one-message report on what moved and why             | Nothing. It's read-only, apart from delivering its report |
| Experiment ideas | Weekly               | List of proposed experiments, revised in a team thread | It starts an experiment run for each idea we pick         |
| Experiment       | Once per picked idea | A tested, flag-gated PR and an A/B experiment          | A PR and an experiment definition                         |

![Weekly funnel reports guide experiment ideas, and the next scan measures the impact of launched experiments](https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/diagram-weekly-cycle.png)

Let's break down each of the parts:

## Funnel health: flagging what changed and why

The first workflow answers the question every growth meeting starts with: what changed in our funnels this week, and why?

It runs in four steps:

### 1. Scan

For each core funnel (sign-up to first project, first project to first query, and so on) the analyst agent computes users and conversion per step for each of the last six complete weeks. It uses aggregate queries against our data warehouse, then compares the latest week with the mean and spread of the five before it.

### 2. Flag

A step is flagged if it moved by more than two standard deviations, or by more than 20% when fewer than 200 users reached it. Small numbers swing a lot, and the report says so.

### 3. Find the likely cause

For each flagged step, the agent looks for a cause in the week the change started, most likely first:

1. experiments and feature-flag changes that touch the funnel
2. code merged in that part of the console
3. tracking changes, such as a renamed or moved event

Each cause comes with evidence links and a confidence level.

### 4. Publish

The output is one message that takes about 30 seconds to read. Here's an example:

```text shouldWrap
Funnel health, week of <date>
10 of 12 funnels normal · 1 🔴 · 1 🟢

🔴 Onboarding: sign-up → first project  41% → 36% (−5 pts vs 5-wk avg). Likely: new setup step shipped that week (medium)
🟢 Projects: first project → first query  52% → 57% (+5 pts). Likely: onboarding experiment, test arm (high)
🧪 Experiments  example-experiment: test arm ahead on primary metric, guardrail flat
✅ Normal  Postgres 3/3 · Auth 2/2 · Branching 2/2 · Integrations 2/2
```

The analyst follows the same five rules every week:

- "Never invent a number": a missing source or a failed query is reported as a finding.
- "Round": Numbers are rounded percentages, so nobody reads meaning into a decimal.
- "Use plain names": Funnels get plain-English names, not event names.
- "Keep data out": No SQL, customer names or IDs ever appear in a report.
- "Label small samples": A big swing on a few users is marked as worth watching, not as a result.

## Propose experiment ideas grounded in the console code

The second workflow turns the funnel report into things to try. Every idea has to point at a step where users leave and at the component in the console code that would change, so we're never debating an idea nobody can build.

What it does:

### 1. Check what's already running

For every experiment we're tracking, the agent checks whether its PR has merged, whether the experiment is live and how the arms are doing on the primary metric and guardrails.

### 2. Propose experiments

Each idea comes with a hypothesis, the change, the primary, secondary and guardrail metrics, a flag name and a size estimate. Ideas range from UI changes to smaller features.

### 3. Discuss them in a thread

The ideas go to a team thread. The owner can ask questions or request changes in plain language. The agent revises the list and posts it again.

### 4. Pick with a ✅

A check on the final list selects it, and each selected idea starts its own experiment run.

## From idea to A/B test to flag-gated PR

The experiment workflow turns one picked idea into two things:

1. a tested PR with the change behind a feature flag
2. and an A/B experiment with the hypothesis and metrics already set up

Once the PR merges and deploys, the experiment is ready to start. It runs in six steps:

![Six steps from a failing test through design, implementation, review, experiment setup, and merging the pull request](https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/diagram-experiment-pipeline.png)

### 1. Write a test that fails today

The engineer agent finds the components and writes an automated test that fails against today's code. With the flag set to test, it expects the new behavior; with the flag set to control, it expects today's behavior. That failing test is the contract for every step after it.

### 2. Design the variants

For visible changes, a designer agent builds the variants against a real build of the console with mocked data, and takes before-and-after screenshots at several screen sizes. One variant is picked for implementation.

### 3. Implement behind the flag

Every change sits behind the experiment flag, and the control arm has to behave exactly as it does today. That's what makes the PR safe to merge before the experiment starts.

### 4. Review and validate in separate sandboxes

The reviewer and the validator each run in a sandbox separate from the author's.

### 5. Set up the experiment

The A/B experiment is created in our analytics tool with the hypothesis and metrics filled in.

### 6. Land the PR

The agent answers review comments and fixes CI until the PR is ready to merge.

## How agents talk to the team without chat access

We didn't want agents holding chat credentials. An agent that can read team chat can leak what it reads, and an agent that can post anywhere can be talked into posting the wrong thing.

So agents never touch chat at all, the orchestrator does it for them:

- **Agents report, they don't post:** a step that wants to say something returns a structured output - who it's for, the text, and whether it's asking for approval
- **The orchestrator posts to fixed channels:** once a step passes its gate, the orchestrator posts the message, only to channels its owner has mapped by name
- **The orchestrator reads only its own threads:** It forwards the owner's replies to the run, and the owner's ✅ approves the step. Everyone else's messages are ignored.

![The orchestrator posts agent output to a chat thread and passes the owner’s approval back to the run](https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/diagram-approval-thread.png)

## Our vision: a factory that runs itself

Three steps in our factory are still manual (choosing which ideas to proceed with, which design ships, and when to merge and launch). The end goal is to further require even less of a human-in-the-loop and build what we call the "factory brain" - a shared, searchable store of every decision people make in the loop, with the reasons and what happened next.

![The factory brain stores decisions, reasons, and experiment results in Neon for future runs to query](https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/diagram-factory-brain.png)

The factory brain data will live on Neon, next to the runs it learns from. A rejected idea, the reviewer's note on a design and the experiment result it led to end up as rows the next run can query, not as messages buried in a thread.

The payoff will extend beyond our own team. Growth learnings usually live in someone's head or a slide deck, but in the factory brain they're searchable, so another team starting its own feature work connects to the factory brain and begins from what already worked, and what didn't, instead of from zero.

What's next on our list to get there:

- We want to measure the loop itself - how many ideas get proposed, approved, merged and launched, and how long each step takes. That'll help us know when it's time to drop a manual step
- We want to move chat posts to a dedicated bot for better access controls
- And we want to better handle running the workflows on shared compute

## Lessons from building growth factories

Building a growth factory taught us that the hard part is getting the agents to stop at the right places and keep a record of why. If you're building yours, consider our tips:

- **Avoid overlapping experiments on the same funnel.** When a factory makes shipping experiments cheap, it's easy to stack two changes on the same user journey at once and blur attribution. Checking what's already live before picking new ideas keeps each result clean.
- **Write the test before the change.** A test that fails today keeps implementation, review and validation honest, and gives reviewers a clear definition of done.
- **Record every decision.** Every choice the team makes is a lesson for the factory. Keep it, with its reasons, instead of letting it disappear into a chat thread.
- **Check the funnel definitions themselves.** Several of our funnels had events that had quietly stopped firing. Reporting them as "can't measure" saved us from chasing drops that weren't there.
- **Format for the reader.** Our first funnel reports were thorough and nobody read them. One message with status emoji gets read.
- **Make every step safe to retry.** Sandboxes sometimes don't start, and sessions get restarted. Steps that can be re-run mattered more than clever prompts.
- **Keep agents away from side channels.** Routing every post through a component we control was simpler and safer than trying to restrict agents' chat access.

Put the factory's state in a database before you add a second agent. Runs, gate results and decisions have to outlive the agents that produced them, and they're what the factory learns from. We keep ours in [Neon](https://neon.com/lakebase). To start from a working design, the [software factory template](https://neon.com/functions/templates/software-factory) runs the loop on [Neon Functions](https://neon.com/functions) with its state in Postgres: run `neon functions new software-factory`, or read [how to build your first software factory](https://neon.com/blog/build-your-first-software-factory).
