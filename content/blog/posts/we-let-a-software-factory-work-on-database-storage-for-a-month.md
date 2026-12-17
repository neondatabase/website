---
title: We let a software factory work on database storage for a month
description: >-
  Here's a breakdown of token costs and common bottlenecks, plus lessons to help
  you run your own factory
excerpt: >-
  A software factory is a system where a swarm of coding agents does most of the
  work of shipping software. For the past month, I've been running one focused
  on the storage layer behind Lakebase Postgres.
date: '2026-12-08T12:00:00'
category: product
categories:
  - product
authors:
  - john-spray
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/cover.jpg
  alt: Database cylinder with two agent cursors labeled coordinating agent and pageserver, next to the post title
isFeatured: true
seo:
  title: A month of a software factory on database storage - Neon
  description: >-
    A month of coding agents on Lakebase Postgres storage: 187 merged PRs, 69%
    of token spend on review, and how the factory protects engineers' review time.
  keywords: []
  noindex: false
  ogTitle: We let a software factory work on database storage for a month - Neon
  ogDescription: >-
    A month of coding agents on Lakebase Postgres storage: 187 merged PRs, 69%
    of token spend on review, and how the factory protects engineers' review time.
  image: null
---

<Admonition type="tip" title="Build your own software factory">
To run your own, see [How to build a software factory](/software-factory). It has a Functions template that turns GitHub issues and Sentry errors into pull requests, a starter prompt for your coding agent, and answers to common questions.
</Admonition>

A [software factory](https://neon.com/blog/building-a-software-factory-on-neon) is a system where a swarm of coding agents does most of the work of shipping software. The agents break projects into tasks, write the changes, review each other, and tend pull requests until they merge. People write the designs, make the decisions agents shouldn't make alone, and do the final review.

For the past month, I've been running a software factory focused on [the storage layer behind Lakebase Postgres](https://neon.com/blog/wal-s3-lakebase-storage-for-the-era-of-agents): the pageserver, safekeepers, and storage controller. The agents were opening real PRs against the same repository the rest of the team works in, and the same engineers were reviewing them as if they were coming from another team member.

This first month was an experiment: I wanted to find out whether the factory actually made us more productive, also taking into account token costs and other metrics.

Here are the stats from the month I had it running:

- The agents merged 187 PRs, which looks more like a typical year than a typical month
- 4 projects reached code-complete
- About 20 cloud dev boxes ran workers around the clock
- Inter-agent review, not writing code, took 69% of the token spend
- Human review was the bottleneck: on one day, 62 open PRs were waiting on a person

The rest of this post covers how the factory is built, where the tokens went, how we protect the engineers' time, and what I got wrong with this version and changed after looking at the stats.

## How work flows: one human, a few project agents, and a scored pool

The factory is called **murmur**. It has three parts: a broker, a loop written in plain code, and short-lived agents for every step that needs judgment. (There's a design rule underneath all of it: everything that can be code is code - agents only make judgments).

<video autoPlay muted loop playsInline width="708" height="392" aria-label="Inside murmur: an engineer hands design docs to ravens, one agent per project; ravens and feeders (CI, Jira, cron) add scored work items to a shared pool with broker leases and budgets; a fresh worker agent takes each next item; dreams hold lessons every worker reads; and one extra raven improves murmur itself">
<source src="https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/inside-murmur.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/inside-murmur.mp4" type="video/mp4" />
</video>

### The factory is built around projects

I led this blog post with a PR count, but PR count is only barely correlated with productivity. It's easy to get a swarm of agents to produce a lot of PRs. There's always another flaky test to fix, another cleanup, another doc to touch up, and a factory that only does that work will post great numbers without moving the roadmap. So from the start I pointed murmur at projects, and the four code-complete projects matter more to me than the 187 PRs.

To start, the engineer hands out design docs to the **ravens** - long-running interactive agents that own the project through to code-complete. A raven turns its design into work items with dependencies between them, answers workers' questions, and reviews the swarm's output against the design.

Ravens can see each other's work items and message each other, and that mattered to keep things moving. For example, two of the four projects the agents worked on (`inter-pageserver RPC` and `storage discovery`) depended on each other. When their ravens disagreed on direction, or two of their PRs conflicted, they worked it out between themselves before it reached me.

### One scored pool of work

Ravens put their items into a single **shared pool**. So do **feeders**, small jobs that read CI for flaky tests and nightly failures, watch Jira for bugs and requests, and run on a schedule to check things like whether docs and specs still match the code. Anyone can add work. Every item is scored, and whichever worker host is free takes the next one.

The factory still finds bugs and performance improvements this way, and feeders keep it busy between projects. But project delivery was the main flow for this factory. Other people on the Lakebase team have built factories that start from bug discovery instead, which is a different and interesting design (we'll blog about it).

### A fresh worker for every task

A **worker** is a fresh agent session for one task (investigate an item, write the change, vet someone else's change, open a PR, or tend an open PR until it merges). Vetting is always done by a different agent from the one that wrote the code, and it asks plain questions. Does this have value? Is it simple? Does it test what it claims?

### A small broker on Postgres

The **broker** is a small web app with a Postgres database behind it, running on Lakebase Postgres. It holds the items, the budgets, and the leases that stop two agents pushing to the same PR. A push guard and a set of hooks enforce the rules that can't be left to a prompt.

## Where the tokens went: reviews cost more than writing code

### Moving the loop into code

The first version of murmur ran its main loop as a long-lived agent conversation. That's easy to build, but expensive: a conversation pays for its whole history on every turn, so cost grows faster than the work. On one day, each loop response read about 130,000 tokens.

The fix is to continuously identify repetitive mechanical work done by LLMs, and re-factor it into code. Part of the swarm is a self-improvement agent that continuously identifies these cases and fixes them: it rewrote the session loop as an ordinary Python program that starts a fresh, short-lived agent for each task. It did the same for the "tending" phase on PRs. Instead of asking a model "anything to do on this PR?" many times a day, mostly to hear "no," a code check reads GitHub and only hands a PR to a model when something changed.

Overhead from the loop and idle PRs dropped by about 85%, and a PR with nothing to do now costs zero model calls.

### Where the rest of the bill went

That fixed the overhead, but didn't fix the bill. When we priced 48 hours of worker transcripts across 8 hosts, the split was:

![Token cost breakdown, share of model spend by type of work on database storage projects over 48 hours and 8 hosts: persona reviews 42%, CI's AI review run locally 28%, writing and fixing code 27%, vetting's own judgment 2%, cron jobs 1%. 69% of worker spend went to review, 56% of persona-review spend re-reviewed PRs already open, and one simple PR went through 41 rounds of review, about 2x an average PR's cost](https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/token-cost-breakdown.png)

**Review was 69% of the spend.** Some of that is inherent: both kinds of review re-ran on every rework and every tending pass. The rest came from bugs. More than half of the persona-review spend went to re-reviewing PRs that were already open, because their stylistic input never settled. One PR, and not a complicated one, went through 41 rounds of review and cost about twice as much as an average merged PR, rewording doc comments that reviewers kept re-flagging.

**Reviewers that never converge turn every fix into a full re-review.** We now run personas once per PR, enforced by a hook, and stylistic nits only count on the first pass or when the PR itself caused them.

The general lesson: spend tokens on judgment, script the bookkeeping, and decide up front which reviews may block a change and how often they run.

## Human time is the most precious resource

Agents are relatively cheap to add, but an hour of a careful reviewer's time is not. How much the factory can deliver is set by how many PRs _are safe to merge_, not just how many are opened, and adding agents doesn't change that while changes wait for human supervision. A few numbers to illustrate this: on one particular day, we had 62 open PRs with 19 more ready and waiting behind them. Every one of those was waiting on a person.

Like most teams, we're looking forward to a future in which our AI loop needs progressively less supervision, but we do not block on this: today we move fast with the human in the loop, and optimize for efficient use of the human's attention. Here's how we did that:

### Limit PRs for your agents so they make them count

We gave murmur a PR budget:

- A cap on open PRs (e.g., 80 max)
- A daily allowance by impact (e.g., up to 20 low-impact, 15 medium-impact, or 5 high-impact PRs)
- A stack of dependent PRs counts as one PR for every four in the stack

Because PRs are now scored and rationed, a worker has to make each one count.

### Only bother the engineer if the agent can't solve the problem

A worker with a question now asks its raven before it asks me, because the raven usually knows: the raven fully understands the design & has already asked me any questions it had about ambiguities. When a question does need me, it arrives in Slack, batched into one message with a recommended choice, requiring only one click to answer: no jumping into an interactive session unless I want to.

### Don't fight with other humans' work

Before an agent opens a PR, it also checks whether a human is already doing the same work. An overlapping PR is now held until the raven or I clear it.

### Learn from every review

Across 179 merged PRs, reviewers left 138 comments (mostly refinements rather than outright bugs), about three for every four PRs. Background agents record these in the broker, and these are later synthesized into dreams by the self-improvement agent, which become visible to subsequent agent lifetimes. This intentionally avoids over-fitting on each review feedback as a "rule" and only picks up on patterns.

This is similar to typical agentic harnesses memory features, but adapted to work across a structured swarm that works on many potentially-conflicting priorities.

## A day at the factory

Because human time is the most precious resource in the system, the job is to spend it only where a human truly has to decide.

We've found that the highest-value place to spend engineering time is before any code exists. Agents execute best when they start from a thoughtful design doc that answers the key questions up front. If you start by throwing out PRs and try to code-review your way to something good, you spend reviewer time and tokens and still end up with a muddled design. Code review should be the last check, not where the design happens.

Today, our flow is relatively high touch but highly productive: once the designs are written, a day might look like this:

1. **Morning: over coffee, ask the factory what needs you.** One central agent can see every project and PR. Ask it, "I have 5 minutes. What's the most impactful thing for me to give input on?"
2. **Once or twice a day:** respond to a design question. Some questions need a real conversation. Open the raven (the agent that owns that project), work through it together, and it turns your answer into work items.
3. **Throughout the day:** answer simple questions with one click in Slack. Yes/no questions come with the agent's recommendation attached. If you don't reply by the deadline, the agent goes with its recommendation, so you only need to speak up when you disagree.
4. **A couple of times a day:** drain the PR queue: review quickly for high level intent + scope. Skim your own queue of draft PRs, mark ready for review when satisfied, and adjudicate on any controversial reviewer comments before you let an agent merge.
5. **Before leaving:** unblock the night shift. Ask the central agent, "What should I do to unblock you overnight?"

![Where humans give input on a regular day at the factory: the engineer starts from a design doc, asks the coordinating agent where input matters most in the morning, settles a design question with a project agent once or twice a day, reviews worker agents' PRs a couple of times a day, and unblocks the night shift before bed](https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/where-humans-give-input.png)

## A few more practical tips

### Run an agent that improves the factory

murmur now has had its own repository, direct pushes, and a raven of its own whose project is murmur itself. This self-improvement agent watches the factory for pathologies, like reviews that keep re-triggering each other, and fixes them, so I don't have to. It merges improvements to murmur many times a day, and I barely think about it unless I have to point out something that broke.

### Prompts are suggestions, hooks are guarantees

Rigid rules often backfire, because agents take them as law rather than as a suggestion. For example, a strict rule about comment quality is how you end up with a review loop that rewrites the same comment again and again. Where possible, let the system learn its own lessons from reviews.

The opposite failure happens too. Workers cited internal tracking IDs in 201 merged commit messages, despite instructions not to. A push hook that refuses them fixed it, and two have slipped through since. A rule that matters belongs in a hook, and every hook we added blocked legitimate work at first, so test it against real repository states.

Prompts you already use can work against a factory, too. "Ask a human before pushing" is sensible when someone is at the keyboard, but in a swarm it just means every agent waits. Another example we experienced: a shared prompt told agents to "always spawn your work in a subagent"; one raven took that to mean it could no longer submit work to the factory, so it quietly went from zero local subagents to 28 and started doing the project work itself instead of handing it to the swarm.

The fix is to set the flags and prompts you depend on explicitly when you launch each agent, so nothing gets inherited by accident.

### Smaller things that bit us

- **State the scope in the brief.** 12% of worker sessions ended on a permission refusal from the agent's safety checks, often for steps our own instructions asked for. Briefs now say exactly what the task may touch.
- **Agents repeat what failed.** One PR got a fresh worker every 20 minutes for 15 hours, 45 runs, each reporting "waiting on the human." Record that state in code so nobody asks again.
- **Restart long sessions.** A raven's context had grown to about 406,000 tokens per response. Handing over to a fresh session with a written summary brought it to about 68,000.
- **Know what survives a restart.** Our dev boxes keep source checkouts across a stop and start, but not tools installed in the home directory. A restart removed the murmur client, and sessions ran without coordination until someone noticed. It now reinstalls itself at session start.
- **Expect the app to restart.** Make sure the broker recovers when you kick it, rather than counting on it staying up.
- **Renew credentials before the weekend.** Otherwise the swarm stops working over the weekend.

## We'll keep building factories

The factory has been worth it. Its impact shows up not only in the work it finished, but also in how we spend our time: less writing code, more writing designs and making decisions.

The design is far from finished, though. Review still takes most of the tokens, the human review queue is still the critical path once we saturate the system with concurrent project work, and some fixes only showed up after an agent did something we didn't expect. But we're growing our factory across the team now, and each day teaches us something new. We'll keep sharing what works as we go.

If you're building your own, see [Neon's software factory template, starter prompt, and setup guides](/software-factory).
