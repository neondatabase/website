---
title: Neon CLI
subtitle: 'The Neon command-line interface: every command, with options and examples'
summary: >-
  Neon CLI (neon) is the terminal tool for managing Neon projects, branches,
  databases, roles, connection strings, functions, buckets, and the Data API
  without using the web console. This page indexes every command with its
  subcommands and documents the global options, including --output (json, yaml,
  table), --api-key (NEON_API_KEY), and --context-file. Built for terminal
  workflows, CI/CD automation, scripts, and AI agents.
enableTableOfContents: true
redirectFrom:
  - /docs/reference/neon-cli
  - /docs/reference/cli-create-app
  - /docs/neonctl
  - /docs/get-started/neonctl
  - /docs/reference/cli
  - /docs/reference/cli-reference
updatedOn: '2026-12-30T01:34:08.018Z'
---

One CLI for every Neon surface: manage Postgres, Functions, Storage, the Data API, and Managed Better Auth from the terminal, with branch-scoped workflows built in.

```bash filename="Install"
npm i -g neon
```

## Get started

<DetailIconCards forceGreenIcon>
<a href="/docs/cli/install" description="Install the Neon CLI, authenticate, and connect your first Neon project in minutes." theme="grey" icon="network">Install and connect</a>
<a href="/docs/cli/quickstart" description="Create a project, manage branches, and run your first Neon CLI commands." theme="grey" icon="rocket">Quickstart</a>
</DetailIconCards>

## Agent mode

Use Neon CLI with Claude Code, Cursor, Codex, and other AI development tools.

<Admonition type="note">
Every command supports `--output json` for machine-readable results, and setting the `NEON_API_KEY` environment variable authenticates non-interactively. Agents bind a directory to a project with [`neon link`](/docs/cli/link)'s non-interactive flags, the same ones used for CI and scripts.
</Admonition>

## Commands reference

Browse every Neon CLI command, organized by category. The CLI is invoked as `neon`. If you install the separate `neonctl` package, every command also works as `neonctl`.

### Setup & context [toc-only]

### Projects & branches [toc-only]

### Connect to Postgres [toc-only]

### Config as code [toc-only]

### Functions, storage & data [toc-only]

### Org & network [toc-only]

<CliCommandIndex />

## Global options

Global options are optional and work with any Neon CLI command.

<CliGlobalOptions />

More about global options:

- **Output:** table output may omit fields. Use `--output json` or `--output yaml` to see all data.
- **Authentication:** the CLI checks credentials in this order:
  1. The `--api-key` option
  2. The `--profile` option
  3. The `NEON_API_KEY` environment variable (`export NEON_API_KEY=<neon_api_key>`)
  4. The `NEON_PROFILE` environment variable
  5. The `credentials.json` file that `neon login` creates in the config directory (the `DEFAULT` [profile](/docs/cli/profile); override its location with `--config-dir`)
  6. Interactive web authentication

  Passing both `--api-key` and `--profile` is an error. If `NEON_API_KEY` and `NEON_PROFILE` are both set, the CLI uses the key and warns that it ignored the profile. To get a key, see [Create an API key](/docs/manage/api-keys#creating-api-keys).

- **Context file:** sets a default organization, project, or branch so you don't repeat IDs in every command. Create one with [`neon link`](/docs/cli/link) (preferred) or [`set-context`](/docs/cli/set-context). When neither a `--project-id` flag nor a `.neon` file names a project, commands that take `--project-id` read the `NEON_PROJECT_ID` environment variable, unless an organization is set with `--org-id` or `.neon`.
- **HTTP proxy:** the CLI honors the `HTTPS_PROXY`, `HTTP_PROXY`, and `NO_PROXY` environment variables (and their lowercase variants `https_proxy`, `http_proxy`, and `no_proxy`) for API requests, including `neon deploy`. If requests from a VPN, hosting provider, or CI runner return an HTTP `403` Cloudflare challenge, see [HTTP 403 Cloudflare challenges](/docs/reference/api/key-concepts#http-403-cloudflare-challenges).
- **Analytics:** Neon collects anonymous data about which commands and options are used, plus context such as the CLI version, whether it ran in CI or a terminal, and which coding agent ran it, never user-defined data such as project IDs or command payloads. Each installation gets a random ID, stored as `anonymous_id` in the config directory, and once you sign in, your events are linked to your account. The ID isn't created in CI or when you pass `--no-analytics`. If the CLI crashes on an internal bug, it also sends an error report with the error type and a sanitized stack trace, without your arguments, environment variables, or file contents. Opt out of both with `--no-analytics`, which also asks the docs search service not to record your `neon docs search` and `neon ask` queries.
- **Help:** `--help` works at every level: `neon --help`, `neon branches --help`, `neon branches create --help`.

## GitHub repository

The Neon CLI is open source. See the [neondatabase/neon-pkgs](https://github.com/neondatabase/neon-pkgs/tree/main/packages/cli) repository.
