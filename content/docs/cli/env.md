---
title: 'Neon CLI command: env'
subtitle: "Manage a branch's Neon environment variables locally"
summary: >-
  The Neon CLI `neon env pull` command writes a branch's Neon environment
  variables to a local .env file. By default it targets an existing .env file,
  else an existing .env.local, and creates .env in a Nuxt app or .env.local
  otherwise. Only Neon-managed variables are rewritten; other lines in the file
  are preserved. List several files with envFiles in neon.ts, use --file to
  target a specific file, --branch to pull from a specific branch, and
  --service to pull only selected services.
enableTableOfContents: true
updatedOn: '2026-12-10T19:14:44.588Z'
---

The `env` command manages a branch's Neon environment variables locally. [`neon link`](/docs/cli/link) and [`neon checkout`](/docs/cli/checkout) pull env variables automatically by default.

<CliSubcommands command="env" />

## neon env pull (#pull)

Writes the branch's Neon environment variables to a local `.env` file.

`neon env pull` works with or without a [`neon.ts`](/docs/reference/neon-ts) configuration file. Without one, it writes everything the branch has: the core variables (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, `NEON_BRANCH_ID`), credentials for each service provisioned on the branch, and the default AI Gateway credential. With a `neon.ts`, it writes the core variables plus credentials for each service you declare (Managed Better Auth, Data API, AI Gateway, Object Storage, [Realtime](/docs/cli/realtime)).

It also writes `NEON_FUNCTION_HOST_SUFFIX`. Neon injects it and `NEON_BRANCH_ID` into every deployed [Neon Function](/docs/compute/functions/overview). Together they make up any function's URL on the branch: `https://<NEON_BRANCH_ID>-<slug><NEON_FUNCTION_HOST_SUFFIX>`. To build that URL in code, use [`functionBaseUrl("<slug>")`](/docs/compute/functions/environment-variables#call-another-function) from `@neon/env`. A pull without `--service` writes the suffix whether or not your `neon.ts` declares functions, and the function doesn't have to be deployed yet. `--service functions` writes only `NEON_BRANCH`, `NEON_BRANCH_ID`, and `NEON_FUNCTION_HOST_SUFFIX`.

Neon CLI 9.0.0 replaced the per-function `NEON_FUNCTION_<SLUG>_BASE_URL` variables that earlier releases wrote. A pull without `--service`, or with `--service functions`, removes those old lines, and `--env NEON_FUNCTION_<SLUG>_BASE_URL` fails with an error that points you to `functionBaseUrl`. To update code that read those variables, see [Call another function](/docs/compute/functions/environment-variables#call-another-function).

If `neon.ts` declares a service the branch doesn't have yet, such as a bucket you haven't deployed, the pull writes everything else and adds a `Not deployed` line that names it. Run [`neon deploy`](/docs/cli/deploy) to provision it, which also pulls its variables:

```text
  Not deployed    bucket uploads, declared in neon.ts. Run `neon deploy` to provision it and pull its variables.
```

In a monorepo, list each app's env file with [`envFiles`](/docs/reference/neon-ts#envfiles) in `neon.ts`. The pull then writes the same variables to every listed file instead of the default one, and `--file` writes only the file it names. `envFiles` can be a list or a function of the branch being pulled:

```ts
export default defineConfig({
  envFiles: (branch) =>
    branch.isProtected
      ? ['apps/web/.env.local']
      : ['apps/web/.env.local', 'packages/database/.env'],
});
```

A file the list leaves out keeps what an earlier pull wrote, so a framework that loads it after a listed file (Next.js loads `.env.local` over `.env`) keeps its old values in effect. `envFiles` requires Neon CLI 9.16.0 or later and `@neon/config` 1.15.0 or later.

Unset function env vars don't block a pull. If a declared function reads a `process.env.*` value that isn't set, `neon env pull` (and the pull that [`neon link`](/docs/cli/link) and [`neon checkout`](/docs/cli/checkout) run) skips that value and writes everything else instead of failing. The commands that actually build or run your functions still require every declared value: `neon deploy`, `neon dev`, and `neon-env run`.

<CliUsage command="env pull" />

<CliOptions command="env pull" />

Write the linked branch's Neon variables into the project's `.env` or `.env.local`:

```bash
neon env pull
```

Pull a specific branch into a specific file:

```bash
neon env pull --branch preview --file .env.preview
```

Pull only the variables for the services you name, ignoring `neon.ts`. Repeat `--service` or comma-separate the values (`postgres`, `auth`, `data-api`, `functions`, `object-storage`, `ai-gateway`, `realtime`):

```bash
neon env pull --service ai-gateway --service postgres
```

For [Realtime](/docs/realtime/overview), the pull writes `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET`. With `--service realtime`, if Realtime is still provisioning on the branch (for example, right after [`neon realtime enable`](/docs/cli/realtime#enable)) or [rotating its secret](/docs/cli/realtime#rotate-secret), the pull waits until it's ready. `--service realtime` on its own doesn't write `DATABASE_URL`, so name `postgres` too when you need both:

```bash
neon env pull --service postgres --service realtime
```

`DATABASE_URL` and `DATABASE_URL_UNPOOLED` use the branch's only role, or `neondb_owner` when there are several. The roles that the Data API and Managed Better Auth add don't count. To connect as a different role, pass `--role-name`:

```bash
neon env pull --role-name app_owner
```

Use a specific `neon.ts` policy instead of the one in the project directory (next to the nearest `.neon`, or the current directory when there's no `.neon`):

```bash
neon env pull --config ./config/neon.ts
```
