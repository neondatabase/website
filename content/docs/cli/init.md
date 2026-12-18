---
title: 'Neon CLI command: init'
subtitle: Set up the current directory for Neon with agent tooling, a linked project,
  and an optional neon.ts config
summary: >-
  The `neon init` command sets up the current directory to use Neon with your AI
  coding assistant. It installs agent tooling (either a plugin, or skills and the
  MCP server), links a Neon project, and optionally writes a neon.ts config. It
  runs interactively by default; pass -y for the recommended setup with no prompts,
  or add flags such as --skill, MCP options, or --claimable for the custom setup.
enableTableOfContents: true
updatedOn: '2026-12-18T19:50:56.868Z'
redirectFrom:
  - /docs/reference/cli-init
---

The `init` command sets up the current directory to use Neon with your AI coding assistant. It's a thin wrapper that runs Neon's other setup commands for you: it installs agent tooling, [links a Neon project](/docs/cli/link), and can write a [`neon.ts` config](/docs/cli/config). It sets up the current directory in place.

`init` is interactive, so run it from a terminal. It asks how coding agents should get Neon, prompts you to pick a project to link, and asks whether to write `neon.ts`. If you don't have the CLI installed, run it with `npx`:

```bash
npx neon@latest init
```

For agents, CI, or scripts that can't answer prompts, see [Run it non-interactively](#run-it-non-interactively).

<Admonition type="note" title="Behavior changed in Neon CLI 6.0">
Before 6.0, `init` could scaffold a starter template in an empty directory, and it accepted `--template` and `--skip-template`. From 6.0, `init` only sets up the current directory in place, those template flags are gone, and `-y` runs a recommended setup. To scaffold a starter project, use [`neon bootstrap`](/docs/cli/bootstrap) instead.
</Admonition>

## Usage

<CliUsage command="init" />

## Recommended and custom setup

`init` has two setup modes:

- **Recommended setup** installs tooling for your detected coding agents, links a Neon project when the CLI is authenticated, the session is interactive, or a coding agent runs it on this machine, and writes `neon.ts`. Run it with no prompts using `-y`. When no agents are detected, it writes the default skills in the current directory.
- **Custom setup** applies the specific answers you pass as flags and falls back to the recommended defaults for anything you don't. Passing `--skill`, an MCP flag (`--mcp-auth`, `--mcp-config-location`, or `--mcp-project-scoped`), `--no-agent-setup`, or `--claimable` selects it.

`-y` alone runs the recommended setup without prompts. Without credentials, it opens a browser sign-in only when a coding agent runs it on this machine outside CI, and waits up to 90 seconds for you to finish. Anywhere else it never opens a browser. `-y` with any of those flags runs the custom setup with your answers, still without prompts.

## What it does

### Choose how coding agents get Neon

In a terminal, `init` asks how your coding agents should get Neon:

- **Plugin (recommended)** installs the `neon-postgres` plugin, which bundles agent skills and the MCP server.
- **Skills and MCP separately** installs [agent skills](/docs/cli/skills), then the [Neon MCP server](/docs/cli/mcp).
- **Skip agent setup** continues without a plugin, skills, or MCP.

You can also make this choice with flags, which skips the prompt:

- `--agent` (without skill or MCP flags) installs the plugin for the named agents, plus skills and MCP for any agent the plugin can't cover.
- `--skill` selects skills (not the plugin) and skips the skills picker. Combined with an MCP flag, it also configures MCP.
- An MCP flag (`--mcp-auth`, `--mcp-config-location`, or `--mcp-project-scoped`) selects skills and MCP.
- `--no-agent-setup` skips agent setup entirely.

The plugin and the skills-plus-MCP option are mutually exclusive; `init` sets up one family per run. Installing skills needs Node.js 22.20 or newer, and the plugin and skills both need Git. Without Git, `init` still links the project and writes `neon.ts`, then exits with an error; [`neon mcp --oauth`](/docs/cli/mcp) configures the MCP server without Git.

Recommended setup installs agent tooling globally for your detected agents, so it's available across projects. Custom setup can set up the current directory instead: pass `--mcp-config-location project` to write the MCP configuration locally. To control the scope yourself, run [`neon skills`](/docs/cli/skills) or [`neon plugins`](/docs/cli/plugins) directly.

### Link a project and write neon.ts

After agent setup, `init` runs [`neon link`](/docs/cli/link) (unless the directory is already linked). Linking writes a `.neon` file with your org, project, and branch. `init` then pulls the branch's environment variables (including `DATABASE_URL`) into `.env` if one exists, otherwise `.env.local`. Pass `--no-link` to set up agent tooling and `neon.ts` without linking a project; you can link later with `neon link`.

It can also write a [`neon.ts` config](/docs/cli/config) you can edit and apply with [`neon deploy`](/docs/cli/deploy). In a terminal, `init` asks whether to create it. Pass `--config` to create it without asking, `--no-config` to skip it, or `--services` to create it with specific services declared (which implies `--config`). Pass `--package-manager` (`npm`, `pnpm`, `yarn`, or `bun`) to choose which package manager installs the `neon.ts` dependencies.

When `init` links an existing project in this run, it writes `neon.ts` from the branch's current services, the same way [`neon config init --from-branch`](/docs/cli/config#init) does, adds `@neon/config` and `@neon/env` (they read that file), and runs the install. A Custom setup skips the service picker in this case. In Recommended setup, a new project, an already-linked directory, or a project linked offline without credentials gets the starter policy: Postgres, with a 7-day expiration for new branches; in a terminal, Custom setup asks which services to declare. `--services` declares the services you name instead, for either kind of project. Pass `--no-config` if you only want connection strings in `.env` without `neon.ts`.

When `init` creates a new `neon.ts`, it pulls environment variables once, after the file is written. If the file was written from the branch, every service it declares already runs there, so the pull includes all of them. If `neon.ts` declares only services that need no deploy (the AI Gateway or Functions), the pull includes all of them. If it declares Managed Better Auth, the Data API, Object Storage, or Realtime, `init` pulls Postgres (plus the AI Gateway and the scaffolded function's URL when declared), and [`neon deploy`](/docs/cli/deploy) provisions the rest and pulls their variables. With `--claimable`, `init` skips the pull when `neon.ts` declares services beyond Postgres.

When `init` writes a new `neon.ts` for a linked project, it lists next steps under `Next`. Preview the changes with [`neon config plan`](/docs/cli/config#plan), then apply them with [`neon deploy`](/docs/cli/deploy). It also suggests [`neon checkout dev --create`](/docs/cli/checkout) to work on a development branch once you've deployed. The starter policy gives that branch a 7-day expiration, so it's deleted a week after you create it. To keep it, remove the expiration with [`neon branches set-expiration dev`](/docs/cli/branches#set-expiration), or change or remove `ttl` in `neon.ts` before you create the branch. These steps appear even for the default Postgres-only `neon.ts`, where `neon config plan` reports no changes. For a claimable project, `init` lists `neon claim accept` instead, followed by the plan and deploy steps when `neon.ts` declares services beyond Postgres. If you skip `neon.ts` (for example, with `--no-config`) and the directory doesn't have one, `init` suggests [`neon config init`](/docs/cli/config#init) to create it later.

`--services realtime` declares [Realtime](/docs/realtime/overview) in `neon.ts`. `init` doesn't enable it on the branch: [`neon deploy`](/docs/cli/deploy) does, or you can run [`neon realtime enable`](/docs/cli/realtime#enable). The interactive service picker doesn't list Realtime, so pass `--services realtime` to declare it.

`neon init --services search` writes [`search: true`](/docs/reference/neon-ts#search) to `neon.ts`. Run [`neon config apply`](/docs/cli/config#apply) to install Lakebase Search on Postgres 16 or later.

When `neon.ts` declares the [Data API](/docs/data-api/get-started), `init` checks the linked branch's Data API first. If it uses an external identity provider, `init` declares the [external form](/docs/reference/neon-ts#dataapi) (`authProvider: "external"`) instead of `dataApi: true`, so `neon deploy` doesn't enable Managed Better Auth. If `init` can't read the branch, for example without credentials, it declares `dataApi: true` with `auth: true`. It never starts a login to check.

## Options

<CliOptions command="init" />

Pass `-y` (alias `--yes`) to run each step with its defaults instead of prompting. On its own, `-y` runs the recommended setup: it detects agents from your global agent configuration, the project folders, and the host CLI agent you're running inside, then installs the plugin globally for each detected agent that supports it, and skills and MCP for the rest. Run `neon init --help` to see which agents fall into each family. If it detects no agent, it writes the default skills in the current directory. `-y` links your only organization and project, or prints the IDs and exits when you have several (pass `--org-id`/`--project-id` to choose), and it opens a browser only in the coding-agent case described above.

Pass `--agent` (alias `-a`) to name the coding agents to set up, which skips both detection and the picker. It's repeatable (`neon init --agent cursor --agent claude-code`) and works with `-y`. Without skill or MCP flags, it installs the plugin, plus skills and MCP for any agent the plugin can't cover. Run `neon init --help` to see which agents each family supports. Passing `--agent` with no value returns an error.

Pass `--claimable` to create a [claimable project](/docs/reference/claimable-neon) that expires in 72 hours unless it's claimed. This selects the custom setup. The project goes in `aws-us-east-2` unless you add `--region-id`. `--claimable` can't be combined with `--no-link`, `--org-id`, `--project-id`, or `--branch`. Add `--project-name` to name the project.

## Run it non-interactively

Combine `-y` with any of those flags to set up without prompts, for example in CI or from an agent. Without a TTY, pass `-y` or enough flags to answer every question:

```bash
neon init -y --agent cursor
```

By default, `init` links to the project the directory is already linked to, and when it isn't linked yet, [`neon link`](/docs/cli/link) picks one interactively. To target a project without prompts, `init` forwards project-selection flags to `link`: pass `--project-id` (with `--org-id`) to link an existing project, or `--org-id`, `--project-name`, and `--region-id` to create and link a new one. Pass `--branch` to pin a branch.

```bash
# Existing project, fully non-interactive
neon init -y --agent cursor --project-id <project-id> --org-id <org-id>

# Create a new project and link it
neon init -y --agent cursor --org-id <org-id> --project-name my-app --region-id aws-us-east-2

# Custom setup: install the neon skill and configure MCP with OAuth in this directory
neon init -y --skill neon --mcp-auth oauth --mcp-config-location project
```

Authenticate without a browser by setting `NEON_API_KEY` or passing `--api-key`. Agents can find the IDs with `neon orgs list --output json` and `neon projects list --org-id <org-id> --output json`. To control `neon.ts` in the same run, add `--config`, `--no-config`, or `--services`.

When `-y` can't authenticate, it finishes every step it can and lists what's left under `Next`. With no credential at all, it skips the environment pull. If you also pass `--org-id`, `--project-id`, and `--branch`, it writes `.neon` without contacting Neon (like [`neon link --no-checks`](/docs/cli/link)), and Neon checks those IDs on the first command that reaches it. With fewer IDs, it skips linking and prints the `neon login` and `neon link` commands to run. A project-scoped or organization API key can link and pull, but it can't mint the API key the Neon MCP server uses. In that case, `init` configures MCP with OAuth instead. If you asked for `--mcp-auth api-key`, it skips MCP, finishes the other steps, and exits with an error that names the retry command.

## What gets created

The files created depend on the flags you pass. Each one is written by the command `init` runs, so see that command's page for details.

| Artifact                                              | Written by                                                                                            | Scope                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------- |
| `.neon` (org, project, and branch context)            | [`neon link`](/docs/cli/link)                                                                         | Project                    |
| `.env` or `.env.local` (`DATABASE_URL` and Neon vars) | [`neon link`](/docs/cli/link)                                                                         | Project                    |
| `neon.ts` (config-as-code policy)                     | [`neon config init`](/docs/cli/config)                                                                | Project                    |
| Agent skills, MCP config, or plugin                   | [`neon skills`](/docs/cli/skills) / [`neon mcp`](/docs/cli/mcp) / [`neon plugins`](/docs/cli/plugins) | User or project, per agent |

## Examples

Run `init` from your project root:

```bash
npx neon@latest init
```

Choose your agent setup, then pick a project to link. Linking writes the context. If you create a `neon.ts`, `init` writes it and then pulls your environment variables:

```text
Linked .neon
  Project         my-app (polished-snowflake-12345678)
  Branch          main
  Org             org-example-12345678

Creating neon.ts...
Installing Neon dependencies with npm...
Pulling Neon environment variables...
Pulled 5 Neon variables into .env.local from branch main (br-restless-wildflower-a1b2c3d4)
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
```

After setup, restart your editor and ask your assistant to "Get started with Neon." The installed [Neon MCP server](/docs/ai/neon-mcp-server) points your assistant to the right docs, so it can connect to your database and use Neon features as you build.

Install the Neon plugin for a specific agent and create a [claimable project](/docs/reference/claimable-neon). Naming an agent with `--agent` selects the custom setup. The plugin itself always installs at the user level, as [`neon plugins`](/docs/cli/plugins) explains:

```bash
neon init -y --claimable --agent cursor
```

<details>
<summary>Show output</summary>

```text
Installing the Neon plugin...
Installing the Neon plugin for Cursor (1/1)...
Plugins
Scope  Plugin         Agent   Status
user   neon-postgres  cursor  installed
Installed the Neon plugin (user).
Creating a claimable project...
Project ID            sweet-breeze-12345678
Branch ID             br-restless-wildflower-a1b2c3d4
Region ID             aws-us-east-2
State                 unclaimed
Project Expires At    2026-09-29T01:51:07.360Z
Granted Capabilities  postgres
Creating neon.ts...
Installing Neon dependencies with npm...
Pulling Neon environment variables...
Pulled 5 Neon variables into .env.local from branch main (br-restless-wildflower-a1b2c3d4)
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX

Neon setup complete.
--------------------

  Agents   Neon plugin: cursor
  Project  claimable
  Config   neon.ts created

Next:
  This project expires at 2026-09-29T01:51:07.360Z.
  To keep it, open the claim flow and sign in to Neon:
  neon claim accept
```

</details>

## Manual setup

To configure a specific agent without running `init`, or to register only the Neon MCP Server, see [Set up your AI agent](/docs/ai/agent-setup). To install only agent skills, use [`neon skills`](/docs/cli/skills); to install only the MCP server, use [`neon mcp`](/docs/cli/mcp).
