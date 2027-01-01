---
title: 'Neon CLI command: claim'
subtitle: Create and claim a temporary Neon project without an account
summary: >-
  The Neon CLI `claim` command (`neon claimable` is an alias) creates a
  temporary Neon project before anyone signs in. The CLI stores an identity
  assertion, writes credentials to `.env` or `.env.local`, and later opens a claim URL so a
  human can take the project. See [Claimable Neon](/docs/reference/claimable-neon).
enableTableOfContents: true
updatedOn: '2026-12-29T19:05:46.182Z'
---

The `claim` command creates a temporary Neon project when there is no Neon account yet. `neon claimable` is an alias. The CLI stores an identity assertion on the machine, writes provisioned variables to `.env` or `.env.local`, and later opens a claim URL so a human can take the project into their organization.

If `neon claim` is not a command, or `neon claim --help` does not list `create`, install the latest CLI (`npm i -g neon@latest`) or use the HTTP flow in [Claimable Neon](/docs/reference/claimable-neon).

Do not pass `--api-key` or `--profile`. Those are refused. `neon login` and `neon init` need a Neon account; use this command instead when there is none.

Start in the browser at [neon.com/claimable-neon](/claimable-neon), or give an agent [`auth.md`](https://neon.com/auth.md).

<CliSubcommands command="claim" />

## neon claim create (#create)

Creates a temporary project and saves its identity assertion. Postgres is always requested. Pass `--service` for Data API, Managed Better Auth, [Realtime](/docs/cli/realtime), or other services. If a [`neon.ts`](/docs/reference/neon-ts) file is present, declared services are requested automatically, including Realtime `allowedOrigins`. Realtime requires `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`. Claiming the project rotates the Realtime secret; run `neon env pull` after the claim for the new `NEON_REALTIME_SECRET`.

<CliUsage command="claim create" />

<CliOptions command="claim create" />

```bash
neon claim create --env-pull
```

```bash
neon claim create \
  --service data-api \
  --service auth \
  --env-pull
```

`claim create` uses `aws-us-east-2` unless you pass `--region-id` with another AWS [region](/docs/introduction/regions) that accepts new projects. The output includes the project's `region_id`.

```bash
neon claim create --region-id aws-eu-central-1
```

The project gets a generated name unless you pass `--project-name`. It keeps the name when you claim it:

```bash
neon claim create --project-name my-app
```

`--env-pull` is on by default. It writes provisioned vars to an existing `.env`, else an existing `.env.local`. With neither, it creates `.env` in a Nuxt app and `.env.local` otherwise, and gitignores that file. If `.env` or `.env.local` already has a `DATABASE_URL` (or other Neon-managed keys), pass `--file <path>` or `--no-env-pull`.

After create, regular Neon CLI commands use the saved assertion. Explicit Neon account credentials take precedence when you pass them. [`neon me`](/docs/cli/me) shows the Claimable project the CLI authenticates as and when it expires.

## neon claim status (#status)

Shows a claimable project's lifecycle and claim status. Pass a project ID from `neon claim list`, or omit it to use the project linked in the current directory.

<CliUsage command="claim status" />

<CliOptions command="claim status" />

```bash
neon claim status
```

## neon claim accept (#accept)

Creates a claim code and opens the URL where a human signs in and takes the project. `--open` is on by default. `--no-open` prints the URL.

<CliUsage command="claim accept" />

<CliOptions command="claim accept" />

```bash
neon claim accept --no-open
```

Opening the URL does not freeze access. Continuing to Neon from that URL starts the transfer and rotates `DATABASE_URL` before the console org picker.

## neon claim list (#list)

Lists claimable projects saved on this machine.

<CliUsage command="claim list" />

<CliOptions command="claim list" />

```bash
neon claim list
```

## neon claim delete (#delete)

Permanently deletes an unclaimed project, or drops a local record that can no longer reach the service. Pass a project ID from `neon claim list`, or omit it to use the linked project. Pass `--yes` to skip the confirmation prompt. Whether it deletes the project or only drops the local record, `delete` removes the `.neon` file when it links that project. It doesn't change your env file, so delete the variables `claim create` wrote (such as `DATABASE_URL`) by hand.

<CliUsage command="claim delete" />

<CliOptions command="claim delete" />

```bash
neon claim delete --yes
```
