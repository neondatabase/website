---
title: Roadmap
summary: >-
  Neon's product roadmap in two lists: what's coming and what we've shipped
  recently. Coming soon: Realtime general availability, more regions for backend
  services, SSO with identity providers, major version upgrades, larger
  computes, high availability, and customer-managed encryption keys. Recently
  shipped: spending limits that suspend services, post-quantum TLS, Durable
  Streams, sign in with ChatGPT, lower egress pricing, Postgres 19, and the
  official Terraform provider.
enableTableOfContents: true
redirectFrom:
  - /docs/cloud/roadmap
  - /docs/conceptual-guides/roadmap
  - /docs/reference/roadmap
  - /docs/community/public-preview
updatedOn: '2026-12-24T13:26:19.924Z'
---

This page has two lists: [what's coming](#whats-coming) and [what we've shipped recently](#what-weve-shipped-recently). Items in **What's coming** are planned or in progress. They're grouped by product area, not listed in priority order, and don't have committed dates, so plans can change. For release-by-release detail, see the [Changelog](/docs/changelog).

## What's coming

### Backend services

- **Realtime general availability**: Realtime is in beta and moving to general availability with usage-based billing. [Learn more](/docs/realtime/overview).
- **More regions for backend services**: Functions, Object Storage, AI Gateway, and Realtime are expanding beyond their current AWS regions, starting with US West (Oregon), Europe (London), Asia Pacific (Sydney), and South America (São Paulo). [Learn more](/docs/introduction/regions).
- **Observability for backend services**: Logs and metrics for every backend service in one place in the Console.
- **Backend services in the Vercel Marketplace**: Add Functions, Object Storage, AI Gateway, and Managed Better Auth to a Vercel project through the Neon integration, with billing through Vercel.

### Functions

- **Code editor in the Console**: Write, edit, and deploy a function from the Neon Console without setting up a local project.
- **Stateful functions**: Keep state in memory for a chat room, game session, or shared document, with every request for that room or session handled by the same running function.
- **Python runtime**: Write functions in Python, in addition to JavaScript and TypeScript on Node.js.

### Object Storage

- **Restore Object Storage to an earlier point**: Restore a branch's Object Storage to an earlier point in time or a snapshot, the same way you restore Postgres. Today, restoring a branch reverts only the database.
- **Custom domains for Object Storage**: Serve public files from a bucket on a domain you own, the way you can with [Functions](/docs/compute/functions/custom-domains).

### Managed Better Auth

- **Multi-factor authentication (MFA)**: Let your app's users add a second sign-in step, such as a code from an authenticator app.
- **Full Organization plugin support**: Complete support for teams, members, and invitations in your app through the [Organization plugin](/docs/auth/guides/plugins/organization), which is partially supported today.
- **Custom sign-up fields**: Collect extra details at sign-up, such as a company name, and store them with the user record.
- **Admin plugin customization**: Adjust the [Admin plugin](/docs/auth/guides/plugins/admin) to fit how your app manages users.
- **Device authorization**: Let users sign in to your CLI tool by approving a short code in their browser, the same flow tools like the GitHub CLI use.

For plugin-level status, see the [Managed Better Auth roadmap](/docs/auth/roadmap).

### AI Gateway

- **AI Gateway observability**: See request volume, latency, errors, and cost for your AI Gateway traffic in the Console.
- **More models**: New frontier and open-weight models added to the [catalog](/docs/ai-gateway/models) as providers release them.

### Billing & cost controls

- **Usage and cost dashboards for your whole backend**: See usage and cost for Functions, Object Storage, AI Gateway, Managed Better Auth, and Realtime in the Console, next to Postgres. Today, the Console shows Postgres usage, and the [consumption API](/docs/guides/consumption-metrics) reports backend usage.

### Postgres compute

- **Major version upgrades on a branch**: Upgrade to a newer major Postgres version on a branch, with checks that stop early if an extension or setting isn't compatible. Upgrades to Postgres 18 come first. Today, moving to a new major version means [migrating your data to a new project](/docs/postgresql/postgres-upgrade).
- **Cache that grows with autoscaling**: As an autoscaling compute scales up, Postgres gets a larger in-memory cache (shared buffers) without a restart, so more of your data is served from memory.
- **Larger fixed computes**: Fixed compute sizes up to 128 CU, up from 56 CU today.
- **Larger autoscaling range**: Autoscaling up to 60 CU, up from 16 CU today.
- **Automatic updates for large computes**: Computes larger than 16 CU get [compute updates](/docs/manage/updates) without a manual restart, as smaller computes do today.
- **Scale to zero for large computes**: Computes larger than 16 CU can [suspend when idle](/docs/introduction/scale-to-zero). Today, they stay active.

### Backups & restore

- **Exported backups**: Export backups of your databases to storage outside Neon that you control.
- **External backup systems**: Send Neon backups to the backup tools you already use.
- **Cross-region and cross-cloud backups**: Keep snapshots and exported backups in a different region or cloud provider from your project, so a regional outage doesn't affect your backups.
- **Snapshots on any branch**: Create [snapshots and backup schedules](/docs/guides/backup-restore) on child branches, not only root branches.

### High availability

- **Compute that survives a zone outage**: Keep your compute running through an availability zone (AZ) outage, with automatic failover to another zone. Neon storage is already [replicated across zones](/docs/introduction/high-availability).
- **Disaster recovery across zones, regions, and clouds**: Recover your databases in another availability zone, region, or cloud provider if your primary location becomes unavailable.

### Database storage

- **Faster ingestion**: Load and write large volumes of data faster.
- **Larger databases**: Continued increases to how much data a project can store.

### Security & compliance

- **Your own key for encryption at rest**: Encrypt stored data with a key you provide instead of a Neon-managed key.
- **Customer-managed keys (CMK) for application-level encryption**: Encrypt data with keys held in your own key management service, so you control access to them and can revoke it.
- **Kerberos and LDAP authentication**: Connect to Postgres with your company's existing Kerberos or LDAP credentials.
- **Mutual TLS (mTLS)**: Require clients to present a trusted certificate when they connect, so only approved machines can reach your database.
- **SOC 2 for backend services**: Extend Neon's [SOC 2](/docs/security/compliance) coverage to Functions, Object Storage, AI Gateway, Managed Better Auth, and Realtime.

### Account security

- **Single sign-on (SSO) and SCIM**: Sign in to Neon through your identity provider, such as Okta, and add or remove organization members automatically as people join or leave your company.
- **Neon roles inside Postgres**: Carry a member's [Neon role](/docs/manage/user-permissions) into the database, so their access to data matches their access in the Console.
- **Self-serve audit logs**: View a log of all database access yourself. Today, [HIPAA projects](/docs/security/hipaa) can request audit logs through Support.

### Integrations

- **Vercel OIDC**: Vercel apps connect to Neon with short-lived tokens that Vercel issues, instead of a stored database password.

### Clouds & regions

- **More regions for paid plans**: Neon is adding Postgres regions for paid plans. Let us know where you want to see Neon next: [Request a region](/docs/introduction/regions).

Want something that isn't listed? Tell us in our Discord feedback channel.

<CommunityBanner buttonText="Leave feedback" buttonUrl="https://discord.com/channels/1176467419317940276/1176788564890112042" logo="discord">Share your ideas in&nbsp;Discord</CommunityBanner>

## What we've shipped recently

- **Branch recovery**: Recover a deleted or expired branch with the Neon API for 7 days after it's deleted, as you can with deleted projects. [Learn more](/docs/manage/branches#recover-a-deleted-branch).
- **Realtime on Claimable Neon**: Claimable projects now support Neon Realtime, so an agent can build a live app you can try before you sign up. [Learn more](/docs/cli/claim#create).
- **Test Tables editor changes on protected branches**: On a protected branch, run a Tables editor change in a disposable branch first and check the result before you apply it. [Learn more](/docs/guides/tables#test-changes-on-a-protected-branch).
- **Spending limits that suspend services**: Set a monthly spending limit for your organization, and Neon suspends Postgres compute, Functions, and Object Storage access when usage reaches it. Limits can still be notifications only. [Learn more](/docs/introduction/spending-limits).
- **Post-quantum TLS on every endpoint**: Connections to Neon support post-quantum encryption, which protects recorded traffic from being decrypted by a future quantum computer. [Read the blog post](/blog/post-quantum-tls-for-postgres).
- **Live updates in the Tables editor**: Turn on Neon Realtime to see rows change as they happen, along with multi-column sort, OR filters, foreign key columns, and pasting from a spreadsheet. [Learn more](/docs/guides/tables#live-updates).
- **Bring your Convex app to Neon**: `@neon/convex-to-postgres` turns a Convex schema into Postgres tables and indexes and loads a `convex export` snapshot. [Learn more](/docs/realtime/migrate-from/convex).
- **Software factory template**: The `software-factory` Function template turns Sentry errors, GitHub issues, and pull requests into coding-agent jobs, and gives you an MCP server to list and start them. [Read the blog post](/blog/build-your-first-software-factory).
- **Durable Streams on Neon**: The `@neon/durable-streams` library runs a Durable Streams server in your own Neon Function, so agent output streams survive a page refresh or dropped connection and can be replayed from another tab or device. [Learn more](/docs/compute/functions/durable-streams).
- **Sign in with ChatGPT**: Sign up for Neon or log in with your ChatGPT account, alongside Google, GitHub, and Microsoft.
- **Lower egress pricing**: Egress on every paid plan now costs $0.09/GB, down from $0.10/GB, for usage above the 500 GB included per project each month. [Read the blog post](/blog/were-lowering-egress-prices).
- **New Tables editor in the Console**: The **Tables** page puts rows, table structure, and filters in one place, and loads table data about 3x faster. [Learn more](/docs/guides/tables).
- **Object Storage in Vercel deployments**: The Vercel-Managed Integration now sets Object Storage variables on each deployment, and preview deployments get their own branch's credentials. [Learn more](/docs/guides/vercel-managed-integration#environment-variables-set-by-the-integration).
- **Gemini 4 Neon and Gemini 4 Hydrogen on the AI Gateway**: Two new Google models with 1M-token context windows joined the catalog. Gemini 4 Neon accepts text, image, video, audio, and file input. [Learn more](/docs/ai-gateway/overview#available-models).
- **Logs for Managed Better Auth (beta)**: Export your branch's sign-up and sign-in events, failed attempts included, to your branch logs, then view them on the **Monitoring** page or query them with `neon logs query --source neon_auth`. [Learn more](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).
- **Call any Neon API route from the Neon MCP Server**: Your agent can find and run any [Neon API](/docs/reference/api) route with the `search_api` and `call_api` tools, including routes the built-in tools don't cover. [Learn more](/docs/ai/neon-mcp-server).
- **Postgres 19 support**: Postgres 19 is now available on Neon. Select it when you create a project. Postgres 18 remains the default. [Learn more](/docs/postgresql/postgres-version-support).
- **Official Neon Terraform provider (beta)**: The `neondatabase/neon` provider replaces the community provider and manages Postgres along with Functions, Object Storage, Managed Better Auth, Realtime, and the Data API. [Learn more](/docs/reference/terraform).
- **Fix slow query plans with `pg_stash_advice`**: On Postgres 19, stash planner advice by query ID so Postgres uses a faster plan every time that query runs, without changing your app's SQL. [Learn more](/docs/extensions/pg_stash_advice).
- **Discord sign-in for Managed Better Auth**: Managed Better Auth now supports Discord as an OAuth provider, alongside Google, GitHub, Vercel, Apple, and Microsoft. [Learn more](/docs/auth/guides/setup-oauth#discord-setup).
- **Backend usage in the consumption history API**: The consumption history API now reports AI Gateway token usage and Object Storage usage for each project, alongside compute, storage, network transfer, and Functions. [Learn more](/docs/guides/consumption-metrics).
- **Neon as a Kiro Power**: One install adds the Neon agent skills and the Neon MCP Server to the Kiro IDE and Kiro CLI. [Learn more](/docs/ai/connect-mcp-clients-to-neon#kiro).
- **New AI Gateway models, including image generation**: Claude Fable 5.2, Kimi K3.1 Pro, GPT-6.1 Terra, and Gemini 4 Carbon joined the catalog, along with Gemini image models that generate images from a prompt. [Learn more](/docs/ai-gateway/overview#available-models).
- **Project permissions for backend services**: Object Storage, Functions, and the AI Gateway now check each member's project role (Viewer, Editor, or Admin) before allowing actions such as downloading objects or managing credentials. [Learn more](/docs/manage/user-permissions#per-project-permissions).
- **AI Gateway credits for all accounts**: You no longer need a paid plan to use the AI Gateway. Free plan organization admins can buy prepaid credits from $5 under **Billing** in the Console. [Learn more](/docs/ai-gateway/prepaid-credits).
- **Recover deleted projects from the Console**: Recover a deleted project from the **Projects** page for 7 days after deletion, in addition to the CLI and API. [Learn more](/docs/manage/projects#recover-a-deleted-project).
- **Automatic updates for computes up to 16 CU**: Every compute up to 16 CU, including all autoscaling computes, now gets compute updates automatically, with no manual restart required. [Learn more](/docs/manage/updates).
- **Give your app its own MCP server**: Run an MCP server on Functions with the Managed Better Auth OAuth provider plugin, so your users can reach your app from AI agents with their existing accounts. [Read the blog post](/blog/managed-better-auth-oauth-provider-mcp).
- **More coding agents supported by `neon init`**: Factory Droid, fx, Hermes Agent, Junie, Kilo Code, Kimi Code, Kiro CLI, and Pi join more than 20 coding agents you can connect to Neon with one command. [Learn more](/docs/ai/connect-mcp-clients-to-neon#supported-agents-add-mcp).
- **New Functions templates**: Twenty new Function Registry templates cover AI agents and chat, APIs, workflows, email, uploads, and monitoring, including an MCP server, `openai-agents`, `mastra`, and `x402-paid-api`. They combine Functions with Postgres, AI Gateway, Object Storage, and Managed Better Auth. [Learn more](/functions/templates).
- **Managed Better Auth general availability**: Managed Better Auth is now generally available. Check the [Managed Better Auth roadmap](/docs/auth/roadmap) for upcoming plugins and features. [Learn more](/docs/auth/overview).
- **HIPAA support for backend services**: HIPAA compliance now extends to Managed Better Auth, Functions, Object Storage, AI Gateway, and Realtime, so you can use them with protected health information in a HIPAA-enabled project. [Learn more](/docs/security/hipaa).
- **Set up your coding agent for Neon**: One prompt installs the Neon CLI, signs you in, and adds Neon's agent skills and MCP server. Each backend service overview page also has a prompt that builds a working example in your project. [Learn more](/docs/cli/skills).
- **Apple and Microsoft sign-in for Managed Better Auth**: Managed Better Auth now supports Apple and Microsoft Entra ID as OAuth providers, alongside Google, GitHub, and Vercel. [Learn more](/docs/auth/guides/setup-oauth).
- **Tune Lakebase Search indexes**: `lakebase_vector` 1.1.2 adds functions that recommend `lakebase_ann.probes` settings for your index, so you can trade off recall and latency without trial and error. [Learn more](/docs/extensions/lakebase-vector#get-recommended-probes-values).
- **Gemini 4 Argon on the AI Gateway**: Google's Gemini 4 Argon is now available through the chat completions or native Gemini endpoint, with a 1M-token context window and text, image, video, audio, and PDF input. [Learn more](/docs/ai-gateway/models/gemini-4-argon).
- **Jev decision models on the AI Gateway**: TypeSafe's Jev 1.14 and the open-weights OpenJev answer questions about your input with a choice, a score, or a probability your code can act on, billed for input tokens only. [Learn more](/docs/ai-gateway/decisions).
- **Automatic top-up for AI Gateway credits**: Organization admins can turn on auto-reload so Neon buys more AI Gateway credits with your card on file when your balance drops below a threshold you set. [Learn more](/docs/ai-gateway/prepaid-credits#automatic-top-up).
- **OAuth provider for Managed Better Auth (beta)**: Managed Better Auth can act as an OAuth 2.1 authorization server, so your users can sign in to your MCP server, API, or other apps with their existing accounts. [Learn more](/docs/auth/guides/plugins/oauth-provider).
- **Scaffold functions and search the docs from the Neon CLI**: `neon functions new` scaffolds a Neon Function from a template, and `neon docs search` searches neon.com from your terminal. [Learn more](/docs/cli/functions#new).
- **Support center in the Console**: Ask the AI assistant, open a support ticket, or reach the community from one place under **Help** > **Get help** in your organization menu. [Learn more](/docs/introduction/support#open-the-support-center).
- **Neon Realtime (beta)**: Turn any SQL query into a live query that stays up to date as your data changes, running directly from Lakebase Postgres with support for scale to zero and branching. [Learn more](/docs/realtime/overview).
- **Sync Stripe data to Neon in real time**: Stripe Data Pipeline can now stream your Stripe data into a Neon database and keep it in sync, so you can join payments and subscriptions with your app data without webhook handlers. [Read the blog post](/blog/stripe-data-pipeline-realtime-sync-to-postgres).
- **CJK full-text search in Lakebase Search**: The `lakebase_tokenizer` extension now splits Chinese, Japanese, and Korean text into search terms, so you can run keyword and BM25 search over CJK content. [Learn more](/docs/extensions/lakebase-tokenizer#cjk-text).
- **New AI Gateway models**: Eleven new models from Anthropic, OpenAI, Google, xAI, and open-weight providers joined the AI Gateway catalog, including `claude-sonnet-5-5` and `gpt-6-sol`. [Learn more](/docs/ai-gateway/overview#available-models).
- **All AI Gateway models with prepaid credits**: Paid plan users with prepaid credits can now call every model in the AI Gateway catalog, including frontier models from OpenAI, Anthropic, and Google, without requesting access. [Learn more](/docs/ai-gateway/overview#available-models).
- **Send feedback from the CLI and MCP server**: Send feedback to Neon with `neon feedback` in the Neon CLI or the `send_feedback` tool in the Neon MCP server. Only your message is sent, with no account or project details. [Learn more](/docs/introduction/feedback).
- **Enable backend services at project creation**: Turn on Object Storage, Functions, AI Gateway, and Auth alongside Postgres when you create a project, so it comes up with your whole stack ready. [Learn more](/docs/manage/projects#create-a-project).
- **More storage on the Free plan**: The Neon Free plan now includes 1 GB of database storage per project, up from 0.5 GB, applied automatically to existing projects. [Learn more](/docs/introduction/plans).
- **Embedding models in the AI Gateway**: Turn text into vectors through the same OpenAI-compatible endpoint and Neon credential you use for chat, with `/v1/embeddings` support for `qwen3-embedding-0-6b` and `gte-large-en`. [Learn more](/docs/ai-gateway/embeddings).
- **Effect bindings for the Neon SDK**: The new `@neon/effect` package wraps the Neon Management SDK in Effect v4, so API calls return typed `Effect` values and paginated lists return a `Stream`. [Learn more](/docs/reference/effect-sdk).
- **Reset Object Storage from parent**: Reset from parent now rolls back a branch's Object Storage along with its Postgres data, reverting uploads, overwrites, and deletes made on the branch. [Learn more](/docs/guides/reset-from-parent).
- **Function Triggers**: Invoke a deployed Function on a UTC cron schedule or when a file lands in an Object Storage bucket, even when the compute is scaled to zero. [Learn more](/docs/compute/functions/triggers/overview).
- **Custom domains for Functions**: Serve a Function's public API or webhook on a domain you own, with Neon provisioning the TLS certificate automatically. [Learn more](/docs/compute/functions/custom-domains).
- **Prepaid credits for the AI Gateway**: Buy prepaid credits for the AI Gateway from the Console and draw them down as you send inference requests, at provider list prices with no markup. [Learn more](/docs/ai-gateway/prepaid-credits).
- **Neon tools for agents with `@neon/tools`**: Hand your AI agent typed, function-calling tools for managing Neon that stay in sync with the API, with adapters for MCP, Mastra, and Eve. [Read the announcement](/blog/give-your-agent-neon-tools).
- **Faster queries on large computes**: On fixed-size computes of 18 CU and above, shared buffers now expand to use up to 75% of memory backed by huge pages, so cache-heavy workloads can see up to 2x throughput with no restart. [Read the blog post](/blog/improving-lakebase-compute-cache-part-1).
- **Neon in Grok Bot**: The Neon plugin is now available in Grok Bot, pairing Neon agent skills with the Neon MCP server so you can create projects and branches and run SQL from a Grok bot. [Learn more](/docs/ai/agent-setup/grok-bot).
- **Neon MCP server as a Claude connector**: The Neon MCP server is now listed in Claude's connector directory, so you can create projects and branches, run SQL, change schemas, and diagnose slow queries from Claude.ai or Claude Desktop. [Learn more](/docs/ai/agent-setup/claude-ai).
- **AI Gateway as a Vercel AI SDK provider**: The Neon AI Gateway is now a community provider for the Vercel AI SDK, so you can reach frontier and open-source models through one credential built into your branch and swap models without per-provider SDKs or keys. [Learn more](/docs/ai-gateway/overview).
- **Project-level permissions**: Grant people and agents Viewer, Editor, or Admin access on individual projects instead of across your whole organization, on top of four organization roles (Admin, Editor, Viewer, Collaborator). Now available to all organizations. [Learn more](/docs/manage/user-permissions).
- **API keys and profiles in the Neon CLI**: New `neon api-keys` and `neon profile` commands let you mint account, organization, or project-scoped keys and switch between multiple accounts from the terminal. [Learn more](/docs/cli/api-keys).
- **More models on the AI Gateway**: The AI Gateway catalog expanded with Kimi K3, GLM-5.2, and new Gemini and GPT models, all reachable through one credential and one base URL. [Learn more](/docs/ai-gateway/overview#available-models).
- **New Console layout for the Neon backend**: The Console sidebar now places every branch-level backend service (Auth, Object Storage, Functions, AI Gateway) alongside your Postgres database, with a branch Overview page that shows each service's status. [Learn more](/docs/get-started/backend-overview).
- **Debug Postgres from the CLI with `neon inspect db`**: Run read-only Postgres diagnostics (table sizes, bloat, unused indexes, long-running queries, locks, and more) straight from the Neon CLI, safe to hand to an agent. [Learn more](/docs/cli/inspect).
- **Snapshots in the Neon CLI**: The new `neon snapshots` command group manages the full snapshot lifecycle (list, create, restore, and schedule) from your terminal. [Learn more](/docs/cli/snapshots).
- **Query Functions and Storage logs from the Neon MCP server**: New read-only `query_logs`, `list_log_fields`, and `list_log_field_values` tools let your AI assistant investigate Functions and Object Storage failures without leaving your editor. [Learn more](/docs/ai/neon-mcp-server).
- **Neon backend services**: Object Storage, Functions, and AI Gateway are generally available in AWS US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore). Support is expanding toward all regions. Declare your whole backend in one `neon.ts` file and it branches with your data. [Read the announcement](/blog/neon-backend-is-ga).
- **New TypeScript SDK for the Neon API**: `@neon/sdk` is a fetch-based, zero-dependency client that covers the full Neon Platform API, including the new backend services, and replaces `@neondatabase/api-client` as the recommended client. [Learn more](/docs/reference/typescript-sdk).
- **Passkey support**: Sign in to Neon with a passkey using device biometrics or a security key. Passkeys satisfy organization-level 2FA requirements. [Learn more](/docs/manage/accounts#passkeys).
- **Git-style diffs in the Neon CLI**: The new `neon diff` command shows schema changes between your current branch and any other branch, and the config commands now report their changes as a git diff. [Learn more](/docs/cli).
- **New `neon api` command**: Call any Neon Platform API route from the terminal using your existing CLI login, without hand-building `curl` requests or handing agents raw API keys. [Learn more](/docs/cli/api).
- **Cmd+K in the Neon Console**: Press `Cmd+K` (or `Ctrl+K`) anywhere in the Console to open a searchable command bar with actions scoped to your current branch and project.
- **Neon CLI is now `neon`**: Install the CLI as `neon` (`npm i -g neon`) instead of `neonctl`, scaffold a `neon.ts` config with `neon config init`, and print your current branch with no network call using `neon status`. [Learn more](/docs/cli/install).
- **Lakebase Search**: Vector and BM25 full-text search are now available to all users on Postgres 16+ through the `lakebase_vector` and `lakebase_text` extensions, so you can run semantic, keyword, and hybrid search in Postgres without a separate search stack. [Learn more](/docs/ai/lakebase-search)
- **neon.ts**: A TypeScript config file you commit to your repo to declare branch policies, compute settings, and Neon services as code. Apply changes with `neon deploy` and preview them with `neon config plan`. [Learn more](/docs/reference/neon-ts)
- **Branch-first development workflow**: New CLI commands (`neon link`, `neon checkout`, `neon env pull`, `neon psql`, `neon data-api`) bring project linking and branch switching to the terminal. Your `DATABASE_URL` updates automatically when you check out a branch. [Learn more](/docs/cli)
- **More network transfer on paid plans**: The public network transfer allowance on all paid plans increased from 100 GB to 500 GB per project per month. [Learn more](/docs/introduction/network-transfer)
- **Schema Diff for larger schemas**: The schema comparison line limit has been raised from 8,000 to 20,000 lines, unblocking diffs on larger production schemas. [Learn more](/docs/guides/schema-diff).
- **Per-branch consumption metrics**: A new API endpoint returns compute, storage, and transfer usage broken down by branch, making it easier to attribute costs in multi-branch workflows. [Learn more](/docs/guides/consumption-metrics).
- **Neon MCP Server branch forking**: The `create_branch` MCP tool now accepts a `parentId` parameter so agents can fork any branch, not only the project default. [Learn more](/docs/ai/neon-mcp-server).
- **Higher manual snapshot limits**: Paid plans (Launch and Scale) now include 100 manual snapshots per project, up from 10. [Learn more](/docs/guides/backup-restore).
- **Managed Better Auth new plugins**: Magic Link sign-in, phone number (OTP) sign-in, wildcard trusted domains, and custom application name configuration are now available in Managed Better Auth. [Learn more](/docs/auth/guides/plugins/magic-link).
- **Managed Better Auth MCP tools**: Two new Neon MCP Server tools (`configure_neon_auth` and `get_neon_auth_config`) let you set up and inspect your Managed Better Auth configuration from your AI editor using natural language. [Learn more](/docs/ai/neon-mcp-server).
- **Faster writes**: Neon disabled full-page writes (FPW) across all projects, delivering up to 5x write throughput improvement with no changes required on your end. [Read the announcement](/blog/turning-off-fpw-for-faster-writes).
- **Require 2FA for your organization**: Org admins can now enforce two-factor authentication for all members from Organization Settings. [Learn more](/docs/manage/orgs-manage#require-2fa-for-organization-members).
- **One-click Neon MCP setup for Kiro**: The Neon MCP Server now supports an Add to Kiro badge for one-click MCP setup in the Kiro IDE. [Learn more](/docs/ai/connect-mcp-clients-to-neon).
- **Postgres 18 general availability**: Postgres 18 is now generally available on Neon. [Read the announcement](/blog/postgres-18).
- **Organization spending notifications**: Set a monthly spending threshold for your organization from the Billing page and receive email alerts when you reach 80% and 100% of that threshold. [Learn more](/docs/introduction/spending-limits).
- **Neon plugin for OpenAI Codex**: The Neon plugin is now available in the OpenAI Codex plugin directory, adding the Neon MCP Server and Agent Skills to Codex so you can manage projects, branches, and databases from chat. [Learn more](/docs/ai/agent-setup/codex)
- **Lakebase Postgres in Stripe Projects**: Neon is now part of Stripe Projects, so you can provision a Neon database as part of a Stripe CLI app setup alongside other services. [Read the announcement](/blog/neon-works-with-stripe-projects-for-agentic-provisioning)
- **Automatic cache prewarming**: Neon now prewarms your compute's in-memory cache during scheduled compute updates, protecting query performance immediately after the update restarts Postgres. [Read the blog post](/blog/prewarming)
- **Unlimited org members on the Free plan**: You can now add unlimited members to each organization on the Free plan. The members API supports pagination and sorting, and the Console shows a 2FA indicator per member. [Learn more](/docs/manage/orgs-manage).
- **Managed Better Auth organization settings and webhooks**: Configure Managed Better Auth Organizations from the Console (**Settings** > **Better Auth**, per branch) and use webhooks to receive HTTP callbacks for auth events (OTP, magic link, user creation). [Learn more](/docs/auth/guides/plugins/organization) and [Webhooks](/docs/auth/guides/webhooks).
- **Network transfer guide and egress optimizer agent skill**: A new guide explains how to monitor and reduce network transfer costs. An agent skill helps your AI assistant diagnose and fix query patterns that cause excessive egress. [Learn more](/docs/introduction/network-transfer).
- **Two-factor authentication (2FA)**: Enable 2FA from Account settings for an extra layer of security at login. [Learn more](/docs/manage/accounts#two-factor-authentication).
- **Data API advisors**: A new Monitoring tab scans your database when you use the Data API and reports security and performance issues (such as missing RLS or unindexed foreign keys) with recommended fixes. [Learn more](/docs/data-api/database-advisor).
- **Cursor plugin for Neon**: The Neon plugin adds Neon Skills and MCP to Cursor so your assistant can use workflow guidance and run database operations from natural language. [Learn more](/docs/ai/agent-setup/cursor).
- **Neon CircleCI orb**: A community-contributed orb provisions a Neon database branch per job for isolated, production-like CI. [Learn more](/docs/guides/branching-circleci).
- **Add organization members by domain**: Verify email domains in the **Verified domains** section of the organization **Settings** page so users with matching addresses automatically join your org. [Learn more](/docs/manage/orgs-add-members-by-domain).
- **TimescaleDB on Postgres 18**: The timescaledb extension is now supported on Postgres 18. [Learn more](/docs/extensions/timescaledb).
- **Claimable Neon**: Agents can provision a temporary Neon project with no signup or credit card, then a human claims it. [Learn more](/docs/reference/claimable-neon).
- **Neon MCP Server documentation tools**: The MCP Server now includes `list_docs_resources` and `get_doc_resource` so your agent can fetch Neon docs on demand. [Learn more](/docs/ai/neon-mcp-server).
- **Compute autoscaling report**: A published report compares Neon autoscaling to provisioned compute using real production workloads, with methodology and key findings. [Learn more](https://neon.com/autoscaling-report).
- **Consumption history API**: The consumption history API is now available on all paid plans. You can use it with Neon's usage-based pricing plans to track usage programmatically: query compute, storage, and data transfer at hourly, daily, or monthly granularity for custom dashboards and alerts. [Learn more](/docs/guides/consumption-metrics).
- **Simpler MCP Server setup**: Configure the Neon MCP Server for all detected AI agents and editors with a single command: `npx add-mcp https://mcp.neon.tech/mcp`. OAuth opens in your browser to authorize access. For full setup (MCP plus agent skills and VS Code extension), use `npx neon@latest init`. [Learn more](/docs/ai/connect-mcp-clients-to-neon).
- **Claimable Neon REST API**: Claimable Neon offers an auth.md agent API for programmatic project provisioning. [Learn more](/docs/reference/claimable-neon).
- **Managed Better Auth SDK simplified**: The server-side Managed Better Auth SDK for Next.js now uses a unified `createNeonAuth()` API, explicit configuration, and session caching that reduces Auth Server API calls by 95–99%. [Learn more](/docs/auth/migrate/from-auth-v0.1).
- **Agent Skills**: Install [Agent Skills](https://github.com/neondatabase/agent-skills) to teach your AI assistant about Neon best practices. The Neon MCP Server can also provision the Data API with optional Managed Better Auth or external auth. [Learn more](/docs/ai/connect-mcp-clients-to-neon).
- **Managed Better Auth on Vercel previews**: Both Vercel-managed and Neon-managed integrations now automatically provision Managed Better Auth on preview branches when enabled on production, so preview deployments get the right auth environment variables. [Learn more](/docs/auth/overview).
- **One-command setup for MCP and VS Code extension**: `npx neon@latest init` now configures both the Neon MCP Server and the Neon VS Code Extension in one step for Cursor or VS Code. [Learn more](/docs/ai/agent-setup).
- **Expanded `neon init`**: [`neon init`](/docs/cli/init) sets up your project with agent tooling (either a plugin, or skills and the MCP server) for many more coding assistants (for example Claude Desktop, Codex, Zed, Gemini CLI, and GitHub Copilot CLI), not only Cursor, VS Code, and Claude Code. [Learn more](/docs/cli/init).
- **New Neon VS Code extension**: A revamped extension that replaces the previous Neon Local extension. It uses direct Neon connection strings and brings schema browsing, SQL editing, and table data into your IDE, plus automatic MCP Server configuration. Available for VS Code, Cursor, Windsurf, and other compatible editors. [Learn more](/docs/local/vscode-extension).
- **Connection pooling metrics**: Pooler client and server connection graphs are now available in the Neon Console and via OpenTelemetry and Datadog integrations, so you can monitor PgBouncer usage and tune pool size. [Learn more](/docs/introduction/monitoring-page).
- **GitHub Action support for Managed Better Auth and Data API**: The Neon Create Branch GitHub Action now supports `get_auth_url` and `get_data_api_url` outputs, so you can run integration tests against isolated branch environments with the same auth and data access patterns as production. [Learn more](https://github.com/marketplace/actions/neon-create-branch-github-action).

<details>
<summary>Shipped in 2025</summary>

- **Postgres 18**: Now the default version for all newly created projects.
- **Project recovery**: Accidentally deleted a project? You can now recover it within 7 days of deletion. This feature restores your entire project infrastructure, including all branches, endpoints, compute configurations, and project settings. [Learn more](/docs/manage/projects#recover-a-deleted-project).
- **100 Free plan projects**: The Neon Free plan now includes 100 projects, giving you plenty of room to experiment, prototype, and build. [Learn more](/docs/introduction/plans).
- **Now built on Better Auth**: Managed Better Auth now uses [Better Auth](https://www.better-auth.com/) as the foundation. All authentication data lives directly in your Neon database, so when you branch, your entire auth state branches with it. Users, sessions, organizations, and configuration are stored in a dedicated `neon_auth` schema. [Read the announcement](/blog/neon-auth-branchable-identity-in-your-database).
- **Purely usage-based billing**: We've removed the $5 monthly minimum from our paid plans. Neon is now purely usage-based: if you use $3 one month, that's the bill you'll receive. [Learn more](/docs/introduction/plans).
- **One-command MCP setup**: Connecting AI editors to the Neon MCP Server is now a single command: `npx neon@latest init`. This command authenticates via OAuth, automatically creates a Neon API key, and configures Cursor, VS Code, or Claude Code CLI to connect to Neon. [Learn more](/docs/ai/agent-setup/cursor).
- **Data masking with console support**: Create anonymized branches with data masking directly from the Neon Console. [Learn more](/docs/workflows/data-anonymization).
- **Neon is now a Kiro Power**: Manage your Postgres databases directly from the Kiro IDE. Deploy instantly, branch for safe testing, and time-travel to restore from any past state. [Read the announcement](/blog/just-launched-neon-is-now-a-kiro-power).
- **Custom Neon agents for GitHub Copilot**: We've built two specialized agents that bring Neon's branching workflow directly into your IDE: the Neon Migration Specialist for safe Postgres migrations and the Neon Performance Analyzer for identifying and fixing slow queries. [Learn more](/docs/ai/agent-setup/vscode).
- **Data API advanced settings**: Added OpenAPI mode for automatic schema generation and server timing headers for debugging slow queries and measuring performance. [Learn more](/docs/data-api/manage).
- **Platform integration paths**: Whether you're building an agent platform, a developer tool, or a SaaS that offers databases to users, there's a [platform integration path](/docs/guides/platform-integration-overview) designed for your use case, including AI Agents integration, Claimable database flow, Embedded Postgres, and OAuth integration.
- **HIPAA support for Postgres 18**: HIPAA compliance is now supported for Postgres 18 projects in AWS regions. [Learn more](/docs/security/hipaa).
- **Backup scheduling**: Automate snapshots with daily, weekly, or monthly backup schedules with configurable retention periods. Available on paid plans (excluding the Agent plan). [Learn more](/docs/guides/backup-restore).
- **Postgres 18 support**: Postgres 18 is now available on Neon. [Read the announcement](/blog/postgres-18).
- **AI agent plan**: An AI agent pricing plan for platforms that need to provision thousands of databases. [Learn more](https://neon.com/use-cases/ai-agents).
- **Usage-based pricing plans**: Our paid plans are fully usage-based. Pay only for what you use. See [Neon plans](/docs/introduction/plans).
- **Branch expiration management**: Set a time-to-live (TTL) for Neon branches to simplify branch cleanup and management, see our [branch expiration guide](/docs/guides/branch-expiration).
- **Neon VS Code extension**: An extension that lets you connect to Neon and manage your database directly in your IDE. Available for VS Code, Cursor, and other compatible editors. See [Neon VS Code Extension](/docs/local/vscode-extension).
- **TanStack partnership**: Neon is now the official database partner of TanStack.
- **Data API**: Neon's Data API feature, powered by PostgREST, is open to all Neon users. [Learn more](/docs/data-api/get-started).
- **Monitoring platform support**: Neon supports exporting metrics and Postgres logs to any OpenTelemetry-compatible backend, like New Relic. For details, refer to our [OpenTelemetry docs](/docs/guides/opentelemetry).
- **Claimable Neon**: A new way for SaaS vendors to partner with Neon to offer instant Neon projects. Let your users create a project with no registration required. [Learn more about Claimable Neon](/docs/reference/claimable-neon), and see our [Claimable database integration guide](/docs/workflows/claimable-database-integration).
- **Neon on Azure GA**: We've announced our general availability release on Azure with deeper Azure integration. [Read the announcement](/blog/azure-native-integration-ga).
- **Import Data Assistant**: The [Import Data Assistant](/docs/import/import-data-assistant) makes data import easier and faster.
- **Neon serverless driver GA**: Our JavaScript/TypeScript serverless driver has reached version 1.0.0, bringing stronger SQL injection safeguards and better performance for serverless environments.
- **Neon snapshots**: Create and manage point-in-time snapshots of your database with our new unified Backup & Restore experience.
- **Inbound logical replication GA**: Neon now fully supports Postgres logical replication for inbound data (replicating data to Neon).
- **Postgres logs in Datadog (beta)**: Stream and analyze your Postgres logs directly in your Datadog dashboard for better observability.
- **GitHub Secret Scanning**: Neon joined GitHub's Secret Scanning Partner Program to automatically detect and protect against exposed database credentials in public repositories.
- **HIPAA compliance**: You can [enable HIPAA compliance](/docs/security/hipaa) on any Neon project. Learn more about Neon's compliance milestones on our [Compliance page](/docs/security/compliance).
- **Scheduled updates**: You can now check for update notices and choose preferred update windows for Postgres updates, security patches, and Neon feature enhancements.
- **AWS São Paulo region**: Create projects in São Paulo (sa-east-1) for lower latency access from the South America and data residency within Brazil.
- **Vercel preview deployment support**: We added support for preview deployments with our **Vercel-Managed Integration**. See the [Vercel-Managed Integration guide](/docs/guides/vercel-managed-integration).
- **Manage your database from Cursor, Claude Desktop, or Claude Code**: Manage your Neon database directly from [Cursor](/guides/cursor-mcp-neon), [Claude Desktop](/guides/neon-mcp-server), or [Claude Code](/guides/claude-code-mcp-neon) using natural language, made possible by the [Neon Model Context Protocol (MCP) Server](https://github.com/neondatabase/mcp-server-neon).
- **Database branching for Vercel preview environments**: We added support for **database branching for preview environments** to the **Vercel-Managed Integration**, available from the [Vercel Marketplace](https://vercel.com/marketplace).
- **AWS London region**: Create projects in London (eu-west-2) for lower latency access from the UK and data residency within the United Kingdom.
- **Datadog integration GA**: Monitor your Neon database performance, resource utilization, and system health directly from Datadog's observability platform.
- **Save your connection details to [1Password](https://1password.com/)**: See [Save your connection details to 1Password](/docs/connect/connect-from-any-app#save-your-connection-details-to-1password).
- **Query monitoring in the console**: Monitor your [active queries](/docs/introduction/monitor-active-queries) and [query performance](/docs/introduction/monitor-query-performance) in the Neon Console.
- **Schema-only branches**: Create branches that include only your database schema, ideal for workflows involving sensitive data. [Learn more](/docs/guides/branching-schema-only).
- Support for the [postgres_fdw](/docs/extensions/postgres_fdw), [dblink](/docs/extensions/dblink), and [pg_repack](/docs/extensions/pg_repack) Postgres extensions.
- **Claimable Neon: No signup, instant project**: Provision a temporary Neon project with no signup, then claim it. Start at [neon.com/claimable-neon](/claimable-neon) or [`auth.md`](https://neon.com/auth.md).
- **Neon Chat for Visual Studio Code**: This AI-powered assistant lets you chat with the latest Neon documentation without leaving your IDE. You can find it here: [Neon VS Code Extension](https://marketplace.visualstudio.com/items?itemName=buildwithlayer.neon-integration-expert-15j6N).
- **A GitHub Copilot extension**: This extension provides chat-based access to the latest Neon documentation directly from your repository. You can find it here: [Neon Copilot Extension](https://github.com/marketplace/neon-database)
- **Schema Diff API**: Neon now supports schema checks in agentic systems and deployment pipelines with the new schema diff API endpoint. Learn more about [Schema Diff](/docs/guides/schema-diff), which is also available via the console and CLI.
- **Managed Better Auth**: Sync user profiles from your auth provider to your database automatically. Includes OAuth provider management - enable or disable providers (Google, GitHub, Vercel, Microsoft, Apple, and Discord). Google can use shared Managed Better Auth credentials for development, and the other providers use custom client credentials. See [Managed Better Auth](/docs/auth/migrate/from-legacy-auth) for details.
- **Postgres 17**: Now the default version for all newly created projects.
- **Support for [pg_cron](/docs/extensions/pg_cron)**: Schedule and manage periodic jobs directly in your Postgres database with this extension.
- **Neon on AgentStack**: Integrate Neon with AgentStack to enable AI agents to create ephemeral or long-lived Postgres instances for structured data storage. Explore the [Neon tool](https://github.com/AgentOps-AI/AgentStack/blob/main/agentstack/_tools/neon/__init__.py) in AgentStack's repo.
- **Neon on Composio**: Integrate Neon's API with LLMs and AI agents via Composio. Check out the [Composio integration](https://composio.dev/tools?search=neon).
- **Higher connection limits for autoscaling configurations**: Postgres `max_connections` are now much higher. [Learn more](/docs/connect/connection-pooling#connection-limits-without-connection-pooling).
- **PgBouncer `default_pool_size` scaling**: The `default_pool_size` is now set according to your compute's `max_connections` setting. Previously, it was fixed at `64`. [Learn more](/docs/connect/connection-pooling#neon-pgbouncer-configuration-settings).
- **Managed Better Auth.js adapter**: Simplify authentication with the new [Auth.js Neon Adapter](https://authjs.dev/getting-started/adapters/neon).

</details>

<details>
<summary>Shipped in 2024</summary>

- **Larger computes**: Autoscaling now supports up to 16 CU, and fixed compute sizes up to 56 CU are available.
- **A Model Context Protocol (MCP) server for Neon**: We released an open-source MCP server, enabling AI agents to interact with Neon's API using natural language for tasks like database creation, SQL queries, and migrations. Read the blog post: [Let Claude Manage Your Neon Databases: Our MCP Server is Here](/blog/let-claude-manage-your-neon-databases-our-mcp-server-is-here).
- **Neon in the Azure Marketplace**: Neon is now available as an [Azure Native Integration](https://azuremarketplace.microsoft.com/en-us/marketplace/apps/neon1722366567200.neon_serverless_postgres_azure_prod?tab=Overview), enabling developers to deploy Lakebase Postgres databases directly from the Azure portal. [Read the announcement](/blog/neon-is-now-available-as-an-azure-native-integration).
- **Archive storage**: To minimize storage costs, we now support automatic archiving of inactive branches (snapshots of your data) in cost-efficient object storage. For more about this feature, see [Branch archiving](/docs/guides/branch-archiving).
- **Organizations GA**: Organization Accounts are now generally available. Create a new organization, transfer over your projects, invite your team and get started collaborating. Refer to our [Organizations docs](/docs/manage/organizations) to learn more.
- **Private Networking**: Private and secure network access to your compute resources without traversing public networks. Support for [AWS PrivateLink](/docs/guides/neon-private-networking) is available.
- **Schema Diff GitHub Action**: This action uses our [Schema Diff](/docs/guides/schema-diff) feature to compare database schemas across branches and post the differences as a comment on your pull request, streamlining the review process. It's also supported with our [Neon GitHub integration](/docs/guides/neon-github-integration).
- **Import Data Assistant**: Helps you migrate data to Neon from other Postgres databases. All you need to get started is a connection string for your existing database. See [Import Data Assistant](/docs/import/import-data-assistant) for instructions.
- **Python SDK**: Our new [Python SDK](https://pypi.org/project/neon-api/) wraps the [Neon API](/docs/reference/api), allowing you to manage Neon directly from your Python applications.
- **Neon in the Vercel Marketplace**: Neon is now a first-party native integration in the Vercel Marketplace. This integration lets Vercel users add Postgres to their projects and manage billing directly through Vercel. For details, see the [Vercel-Managed Integration guide](/docs/guides/vercel-managed-integration).
- **Archive storage on the Free plan**: Archive storage is now available on the Free plan for automatically archiving inactive branches. This feature helps minimize storage costs, allowing us to expand the Free plan even further. Learn more in [Branch Archiving](/docs/guides/branch-archiving).
- **Neon RLS**: This feature integrates with third-party **authentication providers** like Auth0, Clerk, and Stack Auth to bring authorization to your code base by leveraging Postgres [Row-Level Security (RLS)](https://www.postgresql.org/docs/current/ddl-rowsecurity.html). [Read the announcement](/blog/introducing-neon-authorize) and check out the docs.
- **Neon on Azure**: You can deploy Neon databases on Azure, starting with the East US 2 region. This marks the first milestone on our Azure roadmap. Many more exciting updates are on the way, including deeper integrations with the Azure ecosystem. [Read the announcement](/blog/first-azure-region-available-in-neon).
- **End-to-end RAG pipelines in Postgres**: Shipped the open source [pgrag](/docs/extensions/pgrag) extension for RAG in SQL. Now deprecated; see [Lakebase Search](/docs/ai/lakebase-search).
- **Support for analytics with pg_mooncake**: This new extension, brought to the community by [mooncake.dev](https://mooncake.dev/), introduces native columnstore tables with DuckDB execution for _fast_ analytics directly in Postgres. [Read the announcement](https://www.mooncake.dev/blog/pgmooncake-neon).
- **Datadog integration**: Scale users can now export Neon metrics to Datadog.
- **Deletion of backup branches created by restore operations**: To help minimize storage and keep your Neon project organized, we added support for deleting obsolete backup branches created by [restore](/docs/postgres/backup-restore/branch-restore) operations. Previously, these backup branches could not be removed. [Learn more](/docs/postgres/backup-restore/branch-restore#deleting-backup-branches).
- **Read replicas on the Free plan**: Read Replicas are now available to all Neon users. [Read the announcement](/blog/create-read-replicas-in-the-free-plan)
- **ISO27110 & ISO27701 compliance**: These new certifications add to our growing list of compliance achievements. For more about Neon's compliance milestones, see [Compliance](/docs/security/compliance).
- **Increased limits for Neon projects**: We increased the number of projects included in all our paid plans: Launch (100 projects), Scale (1000 projects), and Business (5000 projects). More projects supports use cases such as database-per-tenant and AI agents. [Read the announcement](/blog/thousands-of-neon-projects-now-included-in-your-pricing-plan).
- **Postgres 17**: You can now run the very latest version of Postgres on Neon. [Read the announcement](/blog/postgres-17).
- **SQL Editor AI features**: We added AI features to the Neon SQL Editor, including SQL generation, AI-generated query names, and an AI assistant that will fix your queries. [Learn more](/docs/get-started/query-with-neon-sql-editor#ai-features).
- **Data migration support with inbound logical replication**: We've introduced inbound logical replication as the first step toward enabling seamless, low-downtime migrations from your current database provider to Neon. This feature allows you to use Neon as your development environment, taking advantage of developer-friendly tools like branching and our [GitHub integration](/docs/guides/neon-github-integration), even if you keep production with your existing provider. To get started, explore our guides for replicating data from AlloyDB, CloudSQL, and RDS. See [Replicate data to Neon](/docs/guides/logical-replication-guide#replicate-data-to-neon). Inbound logical replication also supports migrating data between Neon projects, useful for version, region, or account migrations. See [Replicate data from one Neon project to another](/docs/guides/logical-replication-neon-to-neon).

</details>

For more of the latest features and fixes, check our [Changelog](/docs/changelog), published weekly. Or watch for our Changelog email, also sent out weekly. You can also subscribe to updates using our [RSS feed](/docs/changelog/rss.xml).
