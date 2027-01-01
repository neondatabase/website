---
name: neon
description: >-
  Start here to build an app or backend on Neon. Use for "Neon", "Lakebase
  Postgres", "build a backend", choosing services for an app or agent, where
  code runs, setting up the Neon CLI or MCP server, linking a project,
  neon.ts, branch-first development, logs, Loki, Grafana, and a database
  without a signup (Claimable Neon, neon.new). Then open the skill for the
  service: neon-functions for APIs, backend code, webhooks, cron, WebSockets,
  streaming, agents and MCP servers; neon-postgres for an existing
  DATABASE_URL, SQL, schema and search; neon-auth for login, users and
  sessions; neon-object-storage for files, uploads and buckets; neon-realtime
  for live queries; neon-ai-gateway for LLM calls. Don't use for non-Neon
  backends.
metadata:
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon
---

# Neon

Neon is a serverless backend platform from Databricks for apps and AI agents. Its database is Lakebase Postgres, which is also available directly in Databricks. Call the platform Neon and the database Lakebase Postgres.

## Choosing the Right Service and Skill

Open the skill before you write code for its service. If a skill is missing or outdated, ask the user before you run `neon skills -s <skill-name> -y` or `neon skills update -y`. If it came from a plugin, suggest updating the plugin instead.

| Need | Service | Skill |
| --- | --- | --- |
| Database, SQL, schema, search | Lakebase Postgres | `neon-postgres` |
| Server-side code: APIs, webhooks, cron, upload processing, agents, MCP servers, streaming, WebSockets, SSE | Functions | `neon-functions` |
| Login, users, sessions | Neon Auth (Managed Better Auth) | `neon-auth` |
| Files, uploads, images | Object Storage | `neon-object-storage` |
| Data that updates live in a UI or agent, optimistic mutations | Realtime (beta) | `neon-realtime` |
| LLM calls, embeddings | AI Gateway | `neon-ai-gateway` |
| Frontend | Vercel or another host, or a Function for small and server-rendered apps | `neon-functions` |
| Keeping existing `supabase-js` or PostgREST queries, or querying from the browser when the app can't use a Function | Data API | None. Read [data-api.md](references/data-api.md) |
| A platform that provisions Neon projects for its users, apps, or agents | All services, through the Neon Agent Plan | `neon-postgres-agent-platforms` |

### Region availability

Functions, Object Storage, AI Gateway, and Realtime need a project in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`. Create new projects in one of these, and check an existing project's region before you use these services. A project can't change regions: the user needs a new project and has to [migrate the data](https://neon.com/docs/import/region-migration.md).

## Where Code Runs

Use these defaults unless the user decides otherwise.

**Backend: Neon Functions.** They run in the same availability zone as the database, so the median query round trip is under 2 ms over a pooled connection. Each Neon branch has its own deployment and URL, and web, mobile, and agent clients share one API. Put database queries, calls that need a secret, webhooks, and scheduled jobs there. Keep database credentials and API keys in server code, never in a browser bundle.

**Frontend: any host.** Vercel is a good default, and the Vercel Marketplace can set up Neon. For a small app, or one built with TanStack Start, a Function can serve the frontend too. Neon has no built-in CDN, so put one such as Cloudflare in front when traffic grows.

**Next.js, or any framework on its own host,** renders pages, handles the browser session, and calls the Function with the user's token. In an existing app, leave working backend code in place and edit a route when the change belongs to it. New endpoints, webhooks, and jobs go on a Function.

In the Function, check the caller on every route that isn't meant to be public: the user's JWT, an API key, the webhook's signature, or `parseTriggerDelivery` for a Function Trigger.

## Building with Neon

Inspect the repo first.

1. Reuse existing `.neon` and `neon.ts` settings, connections, drivers, and ORMs.
2. Use Neon for what's missing or what the user wants to migrate. Leave other services in place, also when only Postgres moves. Before you switch a connection, check what depends on PostgREST, RLS policies, or the old schema.
3. Provision only what's needed, with `neon.ts` and `neon deploy`. If the project uses IP Allow or Private Networking, or you're about to turn one on, read [network-controls.md](references/network-controls.md) first, because some services stop working.
4. Verify the affected flows, such as queries, sign-in, uploads, or API calls.

**Moving a Supabase app:** ask which services move, then map them. Database: [migration guide](https://neon.com/docs/import/migrate-from-supabase.md). Edge Functions: Functions. Storage: Object Storage. Login: `neon-auth`, only if it moves too. Replace `supabase-js` queries with Function routes, or keep them with the [Data API](references/data-api.md) if the user prefers that.

Neon has no built-in key-value store or message queue. Keep any Redis or queue the app already uses, and add one only when the workload needs shared state or durable delivery.

Preserve a supplied `DATABASE_URL` or `AWS_*` value unless the user asks to switch: pass `--no-env-pull` to `neon link`, `neon checkout`, and `neon deploy`, and don't run `neon init`, which has no such flag. Pull the variables you need with `neon env pull --service <service> --file <path>`. For schema work on that connection, skip provisioning. If existing Neon credentials fail, stop and ask the user to sign in. Never substitute a Claimable project.

## Neon Documentation

Check the current docs before you rely on a Neon API, command, limit, or price. Don't guess docs URLs.

- **Find a page:** `neon docs "<terms>"`, or `search_docs` on the Neon MCP server. Without either, look in https://neon.com/docs/llms.txt.
- **Read it:** add `.md` to its URL, or use `get_doc` on the MCP server.
- **Ask a question:** `neon ask "<question>"` returns an answer with links to the docs.

The CLI commands work without a login.

## Getting Started with Neon

Prefer the CLI over the MCP server. It can do more, including deploying Functions.

Before installing the Neon CLI globally, modifying agent MCP/skills configs, or deleting a project, show the user the exact command (and target project ID) and wait for explicit confirmation. Do not pass `-y` or `--yes` until they confirm, unless the user already told you to run without asking, such as an unattended or CI run.

### Check the CLI, then credentials

Run `neon --version`. If it's missing, install it with `npm i -g neon`, or in an unattended run use `npx --yes neon@latest` in place of `neon`.

Then look for an account without printing secrets. You have one when `NEON_API_KEY` is set, or when the active row of `neon profile list -o json` (`active: "*"`) has an `account` other than `-`. A `DEFAULT` row with `account: "-"` and `file: "missing"` isn't an account.

- **Account found:** reuse it. Don't open a browser.
- **A person can sign in:** they run `neon login`. Never start a browser login in an unattended run.
- **The user has a Neon API key:** they set it as `NEON_API_KEY` in the session's environment. Never ask them to paste it into the chat.
- **Neither:** see [Starting without a Neon account](#starting-without-a-neon-account).

### Set up agent tooling and link the project

Use `neon init --agent <agent>` when both tooling and a project are missing, otherwise the separate commands. **Before you run either, read [getting-started.md](references/getting-started.md)** for the commands that run without prompts.

## Starting without a Neon account

When there are no credentials and nobody can finish a browser sign-in, create a temporary project with `npx --yes neon@latest claim create`. The user claims it later. Don't do this because existing credentials failed: ask the user to sign in instead. **Read [claimable-neon.md](references/claimable-neon.md) first.** Requests for neon.new, instant Postgres, or a database without a signup are the same path.

## Neon Infrastructure as Code

`neon.ts` declares which services each branch has: `auth`, `functions`, `buckets`, `aiGateway`, `triggers`, and Realtime under `preview`. Postgres is always there. Install it with `npm i @neon/config`, and extend an existing `neon.ts` instead of replacing it.

```bash
neon config plan            # shows what would change
neon deploy --env <file>    # applies neon.ts, then pulls the branch's variables into your local env file
neon status                 # the branch's live config
```

Pass `--env <file>` every time Function env reads `process.env`. `<file>` is the file that env pull writes, `.env` if it exists and otherwise `.env.local`. Add Function secrets to it yourself, and declare each one as `{ value: process.env.X, required: true }`.

**Before you write or change `neon.ts`, read [neon-ts.md](references/neon-ts.md)** for full examples, the Function env rules, settings per branch (expiry, compute size), typed variables with `parseEnv`, and type errors.

## Branch-First Dev Flow

A branch is a copy-on-write clone of its parent's data and schema, so you can change or delete it without affecting the parent. Create one whenever you create a git branch.

```bash
neon link                              # once per repo
neon checkout add-search --create      # new branch; also pulls its variables into the env file
neon diff                              # schema changes against the parent, before you commit
```

Run `neon checkout <branch>` yourself between tasks. With a `neon.ts`, add `--env <file>` so that a new branch gets its services and Function secrets. To keep secrets off disk, pass `--no-env-pull` and start the app with `neon-env run -- <cmd>`. **Before you do either, read [branch-first.md](references/branch-first.md).**

## Observability

Logs belong to one branch. Pass the branch the app is deployed on, which is often not the one you're working on.

```bash
neon logs query --since 1h
neon logs query --branch production --source function --minimum-severity error --since 6h
```

Filters, LogQL, the MCP tools, Grafana, and the SDK: [logs-loki.md](references/logs-loki.md).

## Manage Neon Resources

Use [`@neon/sdk`](https://www.npmjs.com/package/@neon/sdk) to manage projects, branches, and snapshots from TypeScript, such as in scripts, CI, or a platform built on Neon. Prefer it over `@neondatabase/api-client` in new code.

## Troubleshooting

| What you see | Why | Fix |
| --- | --- | --- |
| A Function's secret is gone after a deploy | An empty value uploads `""`, which deletes the live key | Pass `--env <file>` on every deploy, declare the secret with `required: true`, and never fall back to an empty string |
| `neon.ts` changes don't reach a branch | Checking out an existing branch doesn't apply `neon.ts` | Run `neon config plan`, then `neon deploy --env <file>`. Add `--update-existing` only after you review the plan |
| A supplied `DATABASE_URL` or `AWS_*` value was replaced | `init`, `link`, `checkout`, and `deploy` pull the branch's variables | Restore it, and pass `--no-env-pull` to `link`, `checkout`, and `deploy`. `init` has no such flag |
| AI Gateway variables are missing after `link` or `checkout` | Those commands skip a gateway that `neon.ts` doesn't declare | Declare `aiGateway` in `neon.ts`, or run `neon env pull` |
| Functions can't reach Postgres, or Auth and Realtime requests fail | IP Allow covers the branch, or public connections are blocked | Read [network-controls.md](references/network-controls.md). Don't loosen the control |
| A service can't be enabled | The project's region doesn't support it, or the project isn't claimed yet | Check [region availability](#region-availability), or [claim the project](references/claimable-neon.md) |
| `neon.ts` shows a type error on `dataApi` | The Data API needs Neon Auth or an external JWKS | Configure the provider the app uses. Don't enable Auth only to silence the error |
| Logs are empty | The query runs on your development branch, or Postgres telemetry is off | Pass the deployed branch with `--branch`. For Postgres and PgBouncer logs, see `neon-postgres` |

## When You Run Into Issues

Finish helping the user first. If Neon's guidance, templates, tools, or APIs caused the problem, draft a short report with the cause and the workaround, and ask whether to send it. After a yes, run `neon feedback --message "<report>"` or use the MCP tool `send_feedback`. Never include credentials, personal data, or confidential project details.
