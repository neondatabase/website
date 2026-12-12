---
title: 'Build Full-Stack Apps with Coding Agents'
subtitle: One backend your coding agent can set up from a prompt, with Postgres, auth, files, functions, models, and live queries
summary: >-
  How to build full-stack apps with a coding agent on Neon: set up Claude Code,
  Cursor, Codex, or another agent with one prompt or npx neon@latest init,
  declare Lakebase Postgres, Managed Better Auth, Object Storage, Functions, AI
  Gateway, the Data API, and Realtime in one neon.ts file, start from a
  template, and follow guides by agent and framework.
enableTableOfContents: true
seo:
  title: 'All-in-One Postgres Backend for Coding Agents | Neon'
  description: >-
    Build full-stack apps with Claude Code, Cursor, or Codex. Postgres, auth,
    file storage, functions, and AI models in one neon.ts file. Free plan.
updatedOn: '2026-12-12T15:00:00.000Z'
image: '/images/social-previews/use-cases/full-stack-apps.jpg'
---

<ImageWithCommand
  src="/use-cases/full-stack-apps/neon-init-editor.jpg"
  alt="Running neon init in a code editor to install Neon agent tooling and link a project"
  width={1416}
  height={956}
  description="Set up Neon in your coding agent with one command."
  command="npx neon@latest init"
  loading="eager"
/>

Coding agents write most of the code in a new app, but they still need a backend to point it at: a database, sign-in, somewhere to put files, code that runs next to the data, and often a model API. Neon is a complete set of cloud backend primitives built around Lakebase Postgres, for developers, startups, and agent platforms, from Databricks. Your agent can provision all of it from one project and one config file, and every piece branches with your data.

This page is the starting point for building that way: how to set up your agent, how to declare the backend, which templates and guides to start from, and what each primitive does.

## Key facts

|                         |                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What it is**          | A complete set of cloud backend primitives built around Lakebase Postgres, from Databricks                                                                                                                                                                                |
| **What's included**     | [Lakebase Postgres](/lakebase), [Managed Better Auth](/auth), [Object Storage](/object-storage), [Functions and Function Triggers](/functions), [AI Gateway](/ai-gateway), the [Data API](/docs/data-api/overview), and [Realtime](/docs/realtime/overview) (public beta) |
| **Set up your agent**   | Copy the setup prompt into your agent, or run `npx neon@latest init`. Both install the Neon plugin, which bundles agent skills and the Neon MCP server                                                                                                                    |
| **Supported agents**    | Claude Code, Cursor, Codex, VS Code with GitHub Copilot, ChatGPT, Claude.ai, and other MCP clients such as Zed, Devin, and Kiro                                                                                                                                           |
| **Declare the backend** | List the services in [`neon.ts`](/docs/reference/neon-ts), then run `neon deploy`                                                                                                                                                                                         |
| **Branching**           | One branch includes your Postgres data, your files, and the auth, functions, and AI Gateway endpoint deployed on it                                                                                                                                                       |
| **Interfaces**          | Postgres, the S3 API, Better Auth, and OpenAI-compatible and Anthropic Messages model APIs                                                                                                                                                                                |
| **Free plan**           | $0/month: 100 projects, 100 CU-hours and 1 GB of Postgres storage per project, 5 GB of Object Storage per project, auth for up to 60,000 MAU per project, and 1M function invocations per project ([Plans](/docs/introduction/plans))                                     |

## Set up your coding agent

Paste this prompt into your coding agent. It installs the Neon CLI, signs you in, and installs the Neon plugin. Restart the agent afterward.

<AgentPrompt title="Set up with your agent" src="/prompts/agent-setup-landing.md" buttonText="Copy prompt" />

If you'd rather run the setup yourself, use the CLI from your project root:

```bash
npx neon@latest init
```

[`neon init`](/docs/cli/init) does three things in the current directory:

- **Installs agent tooling** for the agents it detects: the Neon plugin by default, or agent skills and the Neon MCP server separately
- **Links a Neon project** and pulls its environment variables, including `DATABASE_URL`, into `.env.local` (or `.env` if you have one)
- **Writes a `neon.ts` file** you can edit and apply with `neon deploy`

Agent skills give your agent current instructions for Postgres, Managed Better Auth, Functions, Object Storage, AI Gateway, and branching, so it writes working code against today's APIs instead of guessing. To add or update skills on their own, run `neon skills`, or use `npx skills add neondatabase/agent-skills -y` with any tool that reads the [Agent Skills](/docs/ai/agent-skills) format.

Setup steps for a specific agent:

<CompactCards cols="2">

<a href="/docs/ai/agent-setup/claude-code" title="Claude Code" icon="claude-code"></a>

<a href="/docs/ai/agent-setup/cursor" title="Cursor" icon="cursor"></a>

<a href="/docs/ai/agent-setup/codex" title="Codex" icon="codex"></a>

<a href="/docs/ai/agent-setup/vscode" title="VS Code and GitHub Copilot" icon="copilot"></a>

<a href="/docs/ai/agent-setup/chatgpt" title="ChatGPT" icon="chatgpt"></a>

<a href="/docs/ai/connect-mcp-clients-to-neon" title="Zed, Devin, Kiro, and more" icon="mcp"></a>

</CompactCards>

## Declare your backend in neon.ts

[`neon.ts`](/docs/reference/neon-ts) is a TypeScript file you commit to your repository. It lists which Neon services exist on the project, and how each branch is configured. Agents work well with it because the whole backend is one file they can read, edit, and apply.

This example declares every service, plus a trigger that calls the function when a file lands in the bucket and a branch policy that gives new branches a 7-day expiration:

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  auth: true,
  dataApi: true,
  aiGateway: true,
  buckets: {
    uploads: {},
  },
  functions: {
    api: {
      name: 'API',
      source: './functions/api.ts',
    },
  },
  triggers: {
    onupload: {
      type: 'storage_object_created',
      function: 'api',
      bucket: 'uploads',
    },
  },
  preview: {
    realtime: true,
  },

  branch: (branch) => {
    if (!branch.isDefault && !branch.exists) {
      return { ttl: '7d' };
    }
    return {};
  },
});
```

Apply it to the linked branch, then create a development branch from the same policy:

```bash
neon deploy
neon checkout dev --create
```

`neon deploy` provisions the declared services on the linked branch and writes their credentials (`NEON_AUTH_BASE_URL`, `AWS_ENDPOINT_URL_S3`, `NEON_AI_GATEWAY_TOKEN`, and the rest) into your local env file. Every branch always has Postgres, so `DATABASE_URL` doesn't need to be declared. To start a file from scratch, run [`neon config init`](/docs/cli/config#init). To add one service at a time, run [`neon config add`](/docs/cli/config#add), which also creates the handler file when you add a function.

## Start from a template

[`neon bootstrap`](/docs/cli/bootstrap) scaffolds a working app with its own `neon.ts`, installs dependencies, sets up agent tooling, and links a project:

```bash
npx neon@latest bootstrap my-app --template realtime-nextjs
```

| Template          | What you get                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `hono`            | A REST API on Functions, backed by Lakebase Postgres through Drizzle                                       |
| `realtime-nextjs` | A Next.js app with live queries, optimistic mutations, and Managed Better Auth                             |
| `realtime-chat`   | A Next.js chat with Managed Better Auth, over WebSockets to a Hono server                                  |
| `ai-sdk`          | An image-generation function that calls Gemini through the AI Gateway and stores results in Object Storage |
| `mastra`          | A Mastra agent that streams chat through the AI Gateway and keeps memory in Postgres                       |
| `mcp`             | An MCP server with CRUD tools over Lakebase Postgres                                                       |
| `files-sdk`       | File uploads to Object Storage, with a trigger that indexes each new object                                |
| `stripe-webhooks` | A Stripe webhook handler on Functions that stores events idempotently in Postgres                          |
| `cron-job`        | A Hono API with a cron trigger that writes to Postgres on a schedule                                       |

Run `npx neon@latest bootstrap --list-templates` for the full catalog. For a single function in an existing app, browse the [Function Registry](/functions/templates) and add one with `neon functions new`. More complete apps live at [build-on-neon.vercel.app](https://build-on-neon.vercel.app/) and in the [neondatabase/examples](https://github.com/neondatabase/examples) repository.

## Guides

**Coding agents**

- [Get better code from your AI coding agent with the Neon skill](/guides/neon-skill-coding-agents)
- [Get started with Claude Code and the Neon MCP Server](/guides/claude-code-mcp-neon)
- [Get started with Cursor and the Neon MCP Server](/guides/cursor-mcp-neon)
- [Safe schema refactoring with OpenAI Codex and Neon](/guides/openai-codex-neon-mcp)
- [Run multiple AI coding agents in parallel with Git worktrees and Neon branching](/guides/git-worktrees-neon-branching)
- [Isolated subagents: run Claude Code in parallel with Neon branching](/guides/isolated-subagents-neon-branching)
- [Use Claude Code with the AI Gateway](/guides/claude-code-neon-ai-gateway) and [Codex CLI with the AI Gateway](/guides/codex-neon-ai-gateway)

**Full-stack apps**

- [Managed Better Auth with Next.js](/guides/neon-auth-nextjs)
- [Managed Better Auth and the Data API with React](/guides/react-neon-auth-data-api)
- [An AI chatbot with Next.js, the AI SDK, and Postgres chat history](/guides/nextjs-ai-sdk-chatbot-postgres-chat-history)
- [A Nuxt app with a Vercel and Neon branching workflow](/guides/nuxt-vercel-neon)
- [Clean up preview branches from Vercel and agents automatically](/guides/clean-up-preview-branches-vercel-agents)

**Backend pieces**

- [An MCP server for your app with Functions and Managed Better Auth](/guides/mcp-server-neon-functions)
- [An image processing API with Functions, Sharp, and the AI Gateway](/guides/image-processing-api-neon-functions)
- [An LLM proxy with Functions, the AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions)
- [Durable background workflows with Inngest and Functions](/guides/durable-workflow-on-neon-functions)
- [Safely test file changes with Object Storage branching](/guides/safe-file-changes-neon-branching)

## Why Neon fits apps built by coding agents

### The whole backend branches

A Neon branch copies your Postgres database in about a second, without duplicating storage, and your files come with it. Managed Better Auth, Functions, and the AI Gateway endpoint deployed on the branch come along too. So when your agent tries a migration, a new upload flow, or a change to sign-up, it works on a branch with real data and real files, and production stays untouched. Delete the branch and everything on it goes away.

### Agents can do everything you can

Every operation in the Console is also available through the [API](/docs/reference/api), the [CLI](/docs/cli), the [TypeScript SDK](/docs/reference/typescript-sdk), and the [Neon MCP server](/docs/ai/neon-mcp-server). An agent can create a project, branch it, run SQL, enable auth, deploy a function, and restore to an earlier point without a person clicking through a dashboard.

### Standard interfaces your agent already knows

Neon uses Postgres, the S3 protocol, Better Auth, and OpenAI-compatible model APIs, with no proprietary framework. Agents have seen these interfaces many times, so they tend to get them right on the first try. You can point standard tools at any of it, and leave whenever you want.

## What's in the backend

### Lakebase Postgres

<video autoPlay muted loop playsInline width="708" height="372" aria-label="Lakebase Postgres demo">
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/lakebase.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/lakebase.mp4" type="video/mp4" />
</video>

Every Neon backend starts with [Lakebase Postgres](/lakebase): Postgres on the [lakebase architecture](/docs/introduction/architecture-overview), with compute separated from versioned, copy-on-write storage. There's no instance to size and no database to copy for a new environment.

- **Autoscaling** between the minimum and maximum you set ([Autoscaling](/docs/introduction/autoscaling))
- **Scale to zero** when idle, so you don't pay for compute while the database is suspended ([Scale to zero](/docs/introduction/scale-to-zero))
- **Instant branching** for development, previews, CI, and agent runs ([Branching](/docs/introduction/branching))
- **Instant restore** to any point in your history window ([Instant restore](/docs/introduction/branch-restore))
- **Connection pooling** with up to 10,000 pooled connections per compute ([Connection pooling](/docs/connect/connection-pooling))

Any Postgres driver, ORM, or framework works unchanged.

### Managed Better Auth

<video autoPlay muted loop playsInline width="708" height="372" aria-label="Managed Better Auth demo">
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/auth.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/auth.mp4" type="video/mp4" />
</video>

[Managed Better Auth](/auth) is Better Auth, run by Neon. Turn it on from the Console, the CLI, a prompt to your agent, or `auth: true` in `neon.ts`. Users, sessions, organizations, and config live in the `neon_auth` schema of your database, so you can join them to your own tables and use them in row-level security policies.

- Email and password, magic links, and OAuth providers
- Branches get their own users, sessions, and Auth URL, so you can test sign-up and password reset without touching production
- JWTs that work with the Data API and row-level security ([Managed Better Auth](/docs/auth/overview))

### Object Storage

<video autoPlay muted loop playsInline width="708" height="372" aria-label="Object Storage demo">
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/storage.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/storage.mp4" type="video/mp4" />
</video>

[Object Storage](/object-storage) puts uploads, attachments, and generated assets in buckets that branch with your database. A child branch inherits the parent's buckets and objects at the moment it's created, and uploads or deletes on the child never touch the parent. No objects are copied when you branch, so storage only grows if the branch diverges.

- S3-compatible: the AWS SDK, boto3, and the AWS CLI work by changing the endpoint
- No AWS account or IAM setup. Bucket access (`private` or `public_read`) is set in Neon
- A Function Trigger can run a function each time an object is uploaded ([Object Storage](/docs/storage/overview))

### Functions and Function Triggers

<video autoPlay muted loop playsInline width="708" height="372" aria-label="Functions demo">
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/functions.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/functions.mp4" type="video/mp4" />
</video>

[Functions](/functions) are long-running serverless functions on Node.js 24, deployed onto a Neon branch in the same region as your database. `DATABASE_URL`, and the Object Storage and AI Gateway credentials when the branch uses them, are injected automatically.

- **Long-running**: they can start responding within 15 minutes, then keep streaming, so agent loops, WebSockets, and server-sent events aren't cut off ([Functions](/docs/compute/functions/overview))
- **Triggered by Neon**: [Function Triggers](/docs/compute/functions/triggers/overview) run a function on a cron schedule, even while the database is scaled to zero, or when a file lands in a bucket
- **Branch-scoped**: each branch runs its own copy of a function at its own URL, against its own data

Keep the frontend on Vercel, Netlify, or another host, and use a function for the long-running part of the backend that belongs next to your data.

### AI Gateway

<video autoPlay muted loop playsInline width="708" height="372" aria-label="AI Gateway demo">
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/ai-gateway.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/shared/backend/ai-gateway.mp4" type="video/mp4" />
</video>

The [AI Gateway](/ai-gateway) gives your app one Neon credential for models from Anthropic, OpenAI, Google, and open-weight labs. Switching models means changing a string.

- **Standard SDKs**: point an OpenAI-compatible client at the gateway by changing the base URL and key. Native Anthropic Messages and Gemini endpoints are also available ([AI Gateway](/docs/ai-gateway/overview))
- **Zero markup**: you pay each provider's published per-token rate, on your Neon invoice ([Pricing](/docs/ai-gateway/models#pricing))
- **Served by Databricks**: models run on Databricks Foundation Model APIs, which handle [more than 145 trillion tokens a month](/blog/llms-belong-in-your-backend)

### Data API

The [Data API](/docs/data-api/overview) exposes each branch as a PostgREST-compatible REST endpoint. Paired with Managed Better Auth JWTs and row-level security, it lets a frontend or an agent read and write tables over HTTPS without a custom API layer.

### Realtime (public beta)

[Realtime](/docs/realtime/overview) turns any SQL query into a live query. Your UI subscribes to the exact query it shows, including joins and aggregates, and re-renders when the results change. It runs inside Postgres, so there's no second service to keep in sync, and child branches inherit it. Enable it with `neon realtime enable` or `preview.realtime` in `neon.ts`.

## Customer results

| Customer                                                                                        | Result                                                                                                                              | Neon products                         |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| [Magic Circle](/blog/how-magic-circle-scaled-up-to-2m-games-with-cloudfare-and-neon)            | Scaled to millions of games on an infrastructure bill below $500, shipping new games in under a week with a branch per pull request | Lakebase Postgres, branching          |
| [CommSync](/blog/commsync-runs-text-vector-and-hybrid-search-on-postgres-with-lakebase-search)  | Inbox search dropped from about 19.5 seconds to about 18.6 ms by moving it into Postgres                                            | Lakebase Postgres, Lakebase Search    |
| [Axess Intelligence](/blog/how-axess-intelligence-simplified-their-backend-with-neons-data-api) | Replaced hundreds of lines of CRUD code with the Data API, with its own Data API URL on every branch                                | Data API, branching                   |
| [Neptune](/blog/neptune-built-a-fast-serverless-backend-with-neon-and-vercel)                   | Moved from Google Cloud SQL in about an hour, and runs a branch per Git feature branch on Vercel                                    | Lakebase Postgres, Vercel integration |

More teams building this way are in [case studies](/case-studies).

## A Free plan with room to build

You can build a working app on the [Free plan](/docs/introduction/plans), not just a prototype:

- **$0/month**, no credit card required
- **100 projects**, each with **100 CU-hours** (enough to run a 0.25 CU compute for 400 active hours)
- **1 GB of Postgres storage per project**, up to 20 GB across all projects, plus **5 GB of Object Storage per project**
- **Autoscaling** up to 2 CU (≈8 GB RAM), with scale to zero after 5 minutes of inactivity
- **Managed Better Auth** for up to 60,000 MAU per project
- **Functions** with 1M invocations per project
- **5 GB of public network transfer per project per month**, shared across Postgres, Object Storage, and Functions

## Frequently asked questions

<Faq>

<FaqItem question="What backend should I use for an app my coding agent builds?">
Use a backend your agent can set up and change without you clicking through a dashboard. On Neon, one prompt or `npx neon@latest init` installs agent skills and the Neon MCP server, and one `neon.ts` file declares Postgres, auth, Object Storage, Functions, the AI Gateway, and Realtime. See [Best backend for apps built with AI coding tools](/faqs/best-backend-apps-built-with-ai-coding-tools).
</FaqItem>

<FaqItem question="Can my coding agent set up Neon on its own?">
Yes. Paste the setup prompt into Claude Code, Cursor, Codex, or another agent, and it installs the Neon CLI, signs you in, and installs the Neon plugin. From there it can create projects and branches, run SQL, enable auth, and deploy functions through the CLI or the MCP server.
</FaqItem>

<FaqItem question="Is Neon an all-in-one Postgres backend?">
Yes. A Neon project includes Lakebase Postgres, Managed Better Auth, Object Storage, Functions and Function Triggers, the AI Gateway, the Data API, and Realtime (public beta), and they all branch together. For a comparison with Supabase, see [Neon vs Supabase](/guides/neon-vs-supabase) and [Best Supabase alternative](/faqs/best-supabase-alternative-postgres-backend).
</FaqItem>

<FaqItem question="Do I have to use every product?">
No. Every project starts with Postgres. Add services when the app needs them, by declaring them in `neon.ts` or enabling them in the Console. See [Declare your whole backend as code in one file](/faqs/backend-as-code-single-config-file).
</FaqItem>

<FaqItem question="Where does the frontend run?">
On Vercel, Netlify, or any other frontend host. Neon Functions are backend primitives, not full-stack app hosting: use them for APIs, webhooks, agents, and WebSocket or SSE servers that need to run longer than a host's serverless limit. See [Best backend for a Next.js app on Vercel](/faqs/best-backend-nextjs-app-vercel).
</FaqItem>

<FaqItem question="How much does it cost to start?">
The Free plan is $0/month with 100 projects. Compute is included up to 100 CU-hours per project, and you don't pay for compute while a database is scaled to zero. Postgres storage is included up to 1 GB per project. Paid plans bill for usage. See [Pricing](/pricing).
</FaqItem>

</Faq>

<CTA title="Start building" description="Paste the setup prompt into your agent or run npx neon@latest init, then deploy your first backend from neon.ts. No credit card required." buttonText="Get started" buttonUrl="https://console.neon.tech/signup" secondaryButtonText="Browse templates" secondaryButtonUrl="/functions/templates" />
