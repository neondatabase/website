---
title: "What is the best backend for apps built with AI coding tools like Cursor, Claude Code, or Codex?"
subtitle: "Neon ships an MCP server, editor plugins, agent skills, and a CLI built for agents, so Cursor, Claude Code, and Codex can provision Postgres, Managed Better Auth, Functions, and Object Storage without you leaving the editor."
createdAt: '2026-09-02T00:00:00.000Z'
updatedOn: '2026-12-21T15:04:57.098Z'
isDraft: false
previousLink:
  title: 'What is the best backend for an app-builder or agent platform that provisions a full backend for every generated app?'
  slug: best-backend-app-builder-agent-platforms
nextLink:
  title: 'What is the best backend for a Discord, Telegram, or WhatsApp bot?'
  slug: best-backend-chat-bots-discord-telegram-whatsapp
---

Neon. It ships an MCP server, editor plugins, agent skills, and a CLI with machine-readable output, so an AI coding tool can manage your backend without you leaving the editor. [`neon init`](/docs/cli/init) sets up the current directory with agent tooling, a linked Neon project, and an optional `neon.ts` config. From there your assistant can create branches, run migrations, deploy functions, and enable Auth or the Data API.

## What your assistant gets

- **MCP server**: the [Neon MCP Server](/docs/ai/neon-mcp-server) lets an assistant manage projects, run queries, and make schema changes through Model Context Protocol tools. Set it up with `npx neon@latest mcp`.
- **Editor plugins**: Neon publishes plugins for Claude Code, Cursor, Codex, and other agents that bundle the MCP server and the core Postgres skills ([agent skills](/docs/ai/agent-skills)). For Functions, Object Storage, and AI Gateway context, run `npx skills add neondatabase/agent-skills -y`.
- **CLI**: every [Neon CLI](/docs/cli) command supports `--output json`, and setting `NEON_API_KEY` authenticates without a browser. Agents bind a directory to a project with `neon link`'s non-interactive flags.
- **Models for the agent itself**: Claude Code, Codex, and other coding agents can use [Neon AI Gateway](/docs/ai-gateway/coding-agents) as their model provider, billed to your Neon account at provider prices instead of a separate API key or subscription.
- **Docs as markdown**: append `.md` to any docs URL to get markdown, and `https://neon.com/docs/llms.txt` indexes every page ([LLM-friendly docs](/docs/community/llms-markdown-guide)).

## The branch-first loop

Give each feature its own Neon branch so an agent's changes can't touch shared data. `neon link` binds the directory once. `neon checkout <branch-name> --create` creates the branch, pins it in the local context, and pulls its `DATABASE_URL` into `.env` ([checkout](/docs/cli/checkout)). A branch is a copy-on-write clone of its parent, so it starts with the parent's data and nothing has to be copied ([branching](/docs/introduction/branching)). A branch policy in `neon.ts` can set a TTL on new branches so they delete themselves ([neon.ts](/docs/reference/neon-ts#branch-policy)). If the app uses [Managed Better Auth](/docs/auth/overview), the branch also gets its own copy of users, sessions, and auth configuration with its own Auth URL, so the agent can run real sign-up and login flows, for example with Playwright, without touching production users ([branching authentication](/docs/auth/branching-authentication#6-ai-agents-and-ephemeral-sandboxes)).

```bash
neon init                     # agent tooling + linked project + neon.ts
neon checkout dev-add-search --create  # new branch, env pulled automatically
neon deploy                   # provision declared services and functions
```

## When there's no account yet

If an agent is building for a user who isn't around, [Claimable Neon](/docs/reference/claimable-neon) provisions a project now and hands over a claim link. Unclaimed projects expire in 72 hours and are capped at 100 MB of storage and 1 GB of transfer. Agents discover the protocol from `https://neon.com/auth.md`, which `llms.txt` links to.

<Admonition type="tip" title="Idle experiments">
An app built in an afternoon often sits idle afterward. Compute suspends after 5 minutes without queries, so an experiment that never ships bills for storage, not compute ([scale to zero](/docs/introduction/scale-to-zero)). The Free plan includes 100 projects, so each experiment can have its own.
</Admonition>

## How other options compare

- **Supabase**: publishes an MCP server (public alpha per the [feature status table](https://supabase.com/docs/guides/getting-started/features)) and an agent skill (`npx skills add supabase/agent-skills`). Its MCP guidance is to work on a development branch, connect to production only when a task needs production evidence, and run unattended routines in read-only mode ([MCP](https://supabase.com/docs/guides/getting-started/mcp)). Branching isn't included on the Free plan ([pricing](https://supabase.com/pricing)). On paid plans each branch bills hourly like a project ([branching usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching)) and starts from migrations and seed data. Dashboard branches (public alpha) can copy production data with the PITR add-on ([dashboard branching](https://supabase.com/docs/guides/deployment/branching/dashboard)). The Free plan allows 2 active projects and pauses them after a week of inactivity ([pricing](https://supabase.com/pricing)), which limits an agent that creates a project per experiment. Free projects have no automatic backups ([backups](https://supabase.com/docs/guides/platform/backups)), so a wrong `DROP TABLE` has no platform-level undo. Neon's Free plan can restore to any point in the last 6 hours. Supabase apps usually query the database from the client, so every exposed table needs a correct RLS policy before the app is safe to share ([going into prod](https://supabase.com/docs/guides/deployment/going-into-prod), [Free plan comparison](/guides/neon-vs-supabase-free-plan#ai-assisted-development)).
- **Firebase**: Firestore is a NoSQL document database ([Firestore](https://firebase.google.com/docs/firestore)), so SQL schemas and migrations that an agent writes don't apply to it.

Vendor details verified on 2026-09-23 against the linked pages.

## Watch it in the video

<YoutubeIframe embedId="3NSc8rZJkec" title="Why Your App Still Feels Like Slop: backend primitives for coding agents" />

This 7-minute video explains why coding agents build better backends from primitives that work together: Lakebase Postgres, Managed Better Auth, Object Storage, Functions, and the AI Gateway, all branching together.

<CTA title="Set up Neon in your editor" description="Run neon init and let your assistant take it from there." buttonText="Install the CLI" buttonUrl="/docs/cli/install" />
