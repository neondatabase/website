---
title: Software factories on Neon
subtitle: Run an agent pipeline that turns requests into pull requests, with its own branch of production for every request
summary: >-
  A software factory takes requests from chat, issues, or alerts through fixed
  stages (plan, build, verify, ship) and turns each one into a pull request
  that a person reviews. On Neon, the factory's ledger lives in Lakebase
  Postgres, its orchestrator runs as a Neon Function on a schedule trigger,
  every request gets a branch of production that expires, agents call models
  through a per-request AI Gateway credential, artifacts go to Object Storage,
  and Realtime streams progress to a dashboard.
enableTableOfContents: true
updatedOn: '2026-12-02T23:02:58.965Z'
---

A software factory is an agent pipeline that works like a production line. A teammate asks for a change, an agent posts a plan, another agent writes the code and opens a pull request, and an engineer reviews and merges it. Several requests are on the line at once, and every one goes through the same stages in the same order. People stay in charge at two points: they approve the plan, and they review the pull request.

This page explains how a factory fits together and which Neon service each part uses. To build one step by step, see [Build a software factory](/docs/ai/software-factory-build). For how the Neon team runs its own factories, read [Building a software factory on Neon](/blog/building-a-software-factory-on-neon).

## How a request moves through the factory

Every request goes through six stages:

1. **Intake.** A request arrives from a chat thread, an issue, or an alert, and the factory accepts it, declines it, or asks a question.
2. **Plan.** An agent reads the code and the production schema, then posts a plan in the thread where the request started.
3. **Build.** An agent writes the code, migration, and tests on a copy of production, then opens a pull request.
4. **Verify.** CI runs, the factory posts a schema diff next to the code diff, and an engineer reviews the pull request.
5. **Ship.** The factory snapshots production, and the pull request merges and deploys.
6. **Measure.** Someone confirms the change works, and the factory cleans up and closes the request.

A reply in the thread moves a request on. "Approve" continues to the next stage, "stop" cancels it, and any other reply sends it back with new instructions: a reply to the plan replans it, and a reply to the review sends it back to build.

## The parts and the Neon services behind them

A factory has five parts. The orchestrator is plain code that decides what happens next. Agents do the work inside a stage, but they never decide which stage comes next.

| Part                 | What it does                                                                            | Neon service                                                                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ledger               | Records every request and every decision, so the factory survives crashes and redeploys | Lakebase Postgres in the orchestrator's own project: a `work_items` table and an append-only `events` table                                                                                                   |
| Orchestrator         | Claims the next request, enforces limits, and starts the next step                      | A [Neon Function](/docs/compute/functions/overview) invoked by a [schedule trigger](/docs/compute/functions/triggers/schedule)                                                                                |
| Intake               | Accepts requests and replies from your chat tool, issue tracker, or alert router        | A Neon Function with an HTTP endpoint                                                                                                                                                                         |
| Agents               | Plan and build. Each agent works on one request at a time                               | Model calls go through [AI Gateway](/docs/ai-gateway/overview). The plan agent can run as a Neon Function. The build agent runs in your sandbox                                                               |
| App database         | Holds production. Every request gets its own copy                                       | A second project with a [protected](/docs/guides/protected-branches) production branch and one [branch](/docs/concepts/branch-your-backend) per request, with an [expiration](/docs/guides/branch-expiration) |
| Artifacts            | Keeps plans, transcripts, and schema diffs out of the ledger                            | [Object Storage](/docs/storage/overview) in the orchestrator project                                                                                                                                          |
| Dashboard (optional) | Shows every request's stage as it changes                                               | [Realtime](/docs/realtime/overview) live queries over the ledger                                                                                                                                              |

Keep the orchestrator and the app in separate projects. The orchestrator's project holds the factory's own state, and the app's project holds production, which only your deploy pipeline writes to.

## Why every request gets a branch of production

Most requests change data as well as code. A request to show a last-active date on a projects page needs a new column, a backfill, tests against real rows, and a preview the reviewer can click through. For code, git already gives each request its own branch, a diff, a revert, and cleanup. A [branch](/docs/concepts/branch-your-backend) of production gives data the same four things:

- **A copy.** The branch is a copy-on-write clone of production with real data and its own compute, ready in seconds. When production is a [protected branch](/docs/guides/protected-branches), the request's branch gets its own Postgres password, so its connection string doesn't work on production.
- **A diff.** A [schema diff](/docs/guides/schema-diff) between production and the branch shows the reviewer exactly what the migration changes.
- **An undo.** Before a risky step, the orchestrator records the time. If the step fails, it [restores the branch](/docs/postgres/backup-restore/branch-restore) to that moment and keeps the failed state on a side branch to inspect.
- **Cleanup.** Every request's branch [expires](/docs/guides/branch-expiration), so abandoned work is deleted even if cleanup never runs. A branch waiting on review [scales to zero](/docs/introduction/scale-to-zero), so a queue of waiting requests doesn't keep computes running.

Before a migration ships, the orchestrator takes a [snapshot](/docs/ai/ai-database-versioning) of production as a last-resort rollback point.

## Bring your own sandbox, chat tool, and code host

Neon runs the factory's state, orchestration, and data. The other parts depend on the tools your team already uses, so the factory talks to them through a few small interfaces. Any tool that can meet the contract works.

| Interface       | Contract                                                                                                                                                                                                             | Examples                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Intake          | `POST /requests` with `source`, `thread_ref`, and `text` creates a request. `POST /replies` with `work_item` and `text` answers it                                                                                   | A chat app, an issue webhook, an alert router        |
| Notifier        | `post(item, message)` replies in the thread named by `thread_ref`                                                                                                                                                    | A chat message, an issue comment                     |
| Agent runner    | `start(item, step, session)` starts a sandbox with a session token and the orchestrator's URL                                                                                                                        | A CI job, a container service, a hosted coding agent |
| Sandbox session | The sandbox calls `POST /session` once to trade its token for the branch's connection string and AI Gateway credential, `POST /heartbeat` to keep its lease, and `POST /report` with a pull request URL or a failure | Any sandbox that can make HTTPS calls                |
| Code host       | `merge(item)` merges the approved pull request, and your deploy pipeline takes it from there                                                                                                                         | Any git host with an API                             |

The session exchange keeps secrets out of the runner's dispatch payload, which many sandboxes log or show in their UI. The orchestrator creates the request's AI Gateway credential during the exchange, so its token exists only inside the sandbox.

Coding agents that speak the OpenAI or Anthropic APIs can run entirely on the request's AI Gateway credential. Point the agent's base URL at the gateway and pass the token as its API key. See [AI Gateway authentication](/docs/ai-gateway/authentication) for the endpoints.

## Guardrails

A prompt that says "don't spend too much" isn't a limit. The factory enforces its rules in code and in Neon configuration:

- **Caps.** The orchestrator limits how many requests run at once and how many attempts a stage gets. A request that runs out of attempts stops for a person to look at.
- **A kill switch.** A row in a `controls` table pauses the factory. The orchestrator checks it before every message, agent start, and merge.
- **A decision log.** Every decision is a row in `events` with its inputs. A trigger rejects updates and deletes, so the log stays append-only even for the database owner.
- **Expirations.** Request branches, snapshots, and AI Gateway credentials all have an expiration, so anything left behind cleans itself up.
- **Least privilege.**
  - The orchestrator uses a [project-scoped API key](/docs/manage/api-keys) for the app project. It can't read other projects or create new ones, but it can change anything inside the app project, so protect production.
  - The plan agent reads production through a Postgres role you create with SQL and grant only the tables it needs. Roles created in the Console or API belong to `neon_superuser` and can read everything, so they don't limit an agent. Through the [Neon MCP Server](/docs/ai/neon-mcp-server), use read-only mode with `roleName` set to that role.
  - A build agent gets its own request's branch and AI Gateway credential, and nothing else.

## What to know before you build

- **Trigger deliveries can repeat.** Neon retries schedule triggers and can deliver the same tick more than once. Take a Postgres advisory lock and claim work with `FOR UPDATE SKIP LOCKED`, so a duplicate tick finds nothing to do. See [Function Triggers](/docs/compute/functions/triggers/overview#delivery-and-retries).
- **The orchestrator doesn't run agents itself.** A tick dispatches work and returns. Functions shut down when idle and `waitUntil` is capped at 15 minutes, so long-running agents belong in their own function call or in a sandbox. See [Runtime limits](/docs/compute/functions/reference/runtime-limits).
- **A restore resets the branch's expiration.** After a restore, the expiration is measured again from the restore time.
- **Side branches block cleanup order.** A restore's side branch becomes the parent of the request's branch. Delete the request's branch first, then its side branches, newest first.
- **An AI Gateway credential covers descendants.** A credential works on the branch it was created on and on branches created from it. It returns `403` on production.
- **Token counts outlive the branch.** The [branch consumption API](/docs/guides/consumption-metrics#branch-metrics) reports each branch's AI Gateway tokens within minutes, and still returns them after the branch is deleted. It reports token counts, not cost or a per-model breakdown.
- **A branch of the orchestrator keeps its secrets.** A branch inherits the deployed functions with their environment variables, including the Neon API key. Inherited triggers start disabled. To test a new orchestrator version on a branch, redeploy the branch without the key first. See [Build a software factory](/docs/ai/software-factory-build#test-a-new-orchestrator-version-on-a-branch).

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a workflow framework to run a software factory?">
No. A `tick()` function on a schedule trigger, with an advisory lock and a claim query, is enough to run the factory. A workflow framework that keeps its state in Postgres also works, as long as code decides the next step and not a model. See [Build a durable workflow on Neon Functions](/guides/durable-workflow-on-neon-functions) for one option.
</FaqItem>

<FaqItem question="Can the build agent run on Neon Functions?">
A build agent usually needs a shell to check out the repository, run tests, and push a branch, so it runs in a sandbox. The plan agent only reads the database and calls models, so it runs well as a Neon Function. See [AI agents on Neon Functions](/docs/compute/functions/agents).
</FaqItem>

<FaqItem question="How do I see what each request cost?">
Give each request its own AI Gateway credential on its branch. The branch consumption API then reports that request's input, output, and cached tokens. To turn tokens into cost, record which models each request used, for example in the `events` table.
</FaqItem>

<FaqItem question="Which plan and regions do I need?">
Protected branches need a paid plan. AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits) and a project in a supported region, and Realtime is available in limited regions during its beta. A project in AWS US East (N. Virginia) (`aws-us-east-1`), AWS US East (Ohio) (`aws-us-east-2`), AWS Europe (Frankfurt) (`aws-eu-central-1`), or AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`) supports both.
</FaqItem>

</Faq>

<NeedHelp/>
