---
title: 'Neon CLI command: checkout'
subtitle: Pin a branch in your local .neon context file
summary: >-
  Covers the usage of the `checkout` command in the Neon CLI to switch the
  active branch in your local context, so subsequent commands target that
  branch without specifying `--branch` on every command.
enableTableOfContents: true
updatedOn: '2027-01-01T13:08:41.485Z'
redirectFrom:
  - /docs/reference/cli-checkout
---

The `checkout` command pins a branch in the local context so subsequent commands target it. It's a focused helper over [`set-context`](/docs/cli/set-context) for the common "switch the branch I'm working on" case.

`checkout` resolves the branch (by name or ID) against the project, then heals the `.neon` file: it always (re)writes `projectId`, `branch`, and `orgId` (when the project has one), so a `.neon` that was missing fields or drifted ends up complete and consistent.

## Usage

<CliUsage command="checkout" />

The branch argument is optional. Run `neon checkout` with no branch in an interactive terminal to fetch the project's branches and pick one from a list. In a non-interactive context (CI or no TTY), you must pass a branch explicitly.

## Options

<CliOptions command="checkout" />

By default, `checkout` pulls environment variables into your env file (`.env`, or `.env.local`) after checking out the branch, or into each file that [`envFiles`](/docs/reference/neon-ts#envfiles) in `neon.ts` lists for that branch; use `--no-env-pull` to skip this. If an `envFiles` entry can't be written, the checkout still succeeds and warns that the pull failed.

Creating a branch from a [`neon.ts`](/docs/reference/neon-ts) policy evaluates that policy, resolving any `process.env` values it references (such as a function's secrets) from your environment. Pass `--env <file>` to load those values from `<file>` first, so they resolve during the checkout. Checking out an existing branch doesn't re-evaluate the policy, so `--env` is ignored there.

## Branch ID vs name

Branch ID vs name is detected automatically (a `br-…` value is treated as an ID):

- **ID:** Matched strictly by ID. A non-existent ID is a hard "not found" error (IDs are server-assigned, so `checkout` never creates one).
- **Name:** Matched by name. If the name doesn't exist, pass `--create` to create it with a read-write compute, then check it out (`--create` requires neon 4.15.0 or later).
  - The new branch starts from the `parent` your [`neon.ts`](/docs/reference/neon-ts#branchtuning-fields) branch policy sets, or from the project's default branch when it sets none.
  - `neon.ts` is applied to the new branch, including its Functions. If none of the variables a Function requires is set and you don't pass `--env`, the Functions and their triggers are left out, and the command prints a warning. If only some of them are set, the command stops with an error naming the unset variable and creates no branch. Set the variables, or pass `--env <file>`, before you create the branch. An existing branch isn't re-evaluated, so the Functions aren't added later by running the command again.
  - If the branch already exists, `--create` prints a warning, checks it out unchanged, and exits 0.
  - Without `--create`, an interactive terminal offers to create the branch, while a non-interactive context (CI or no TTY) exits with a "not found" error that tells you to pass `--create`.
  - `--create` needs a branch name, so `neon checkout --create` on its own is an error.

## Project resolution

The project is resolved through the standard Neon CLI chain, each entry winning over the next:

1. `--project-id <id>` flag
2. `projectId` from the closest `.neon` file (found by walking up from the current directory)
3. The `NEON_PROJECT_ID` environment variable, unless `--org-id` or `.neon` names an organization
4. If still unresolved and you can access exactly one project, that project is auto-detected (same behavior as `branches` and `connection-string`). If you belong to more than one organization, pass `--org-id` for this step to apply: the CLI auto-detects the project only when that organization has exactly one.

`checkout` writes the resolved project to `.neon` with the branch, including a project taken from `NEON_PROJECT_ID`, so later commands in that directory use `.neon` even if the variable changes.

If none of those resolve a project, `checkout` prints an error explaining the chain above. In an interactive terminal it then offers to run [`neon link`](/docs/cli/link) in the current folder so you can pick (or create) a project on the spot. In non-interactive contexts, it exits with a non-zero code instead of prompting.

## Examples

Pin a branch by name. Projects created with the CLI or API get a default branch named `main`; Console-created projects use `production`. Run `neon branches list` if you're unsure:

```bash
neon checkout main --project-id polished-snowflake-12345678
```

```text filename="Output"
Checked out branch br-steep-math-aiu3vve7 on project polished-snowflake-12345678 (org org-example-12345678). Updated /path/to/cwd/.neon.
Pulled 5 Neon variables into .env.local
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
```

The updated `.neon` file:

```json
{
  "projectId": "polished-snowflake-12345678",
  "orgId": "org-example-12345678",
  "branch": "main"
}
```

Pick a branch interactively (requires a linked project or `--project-id`):

```bash
neon checkout
```

Pin a branch by ID:

```bash
neon checkout br-cool-snow-12345678 --project-id polished-snowflake-12345678
```

Create a branch by name if it doesn't exist yet, then pin it:

```bash
neon checkout dev --create --project-id polished-snowflake-12345678
```

After checking out a branch, commands such as [`connection-string`](/docs/cli/connection-string) and [`psql`](/docs/cli/psql) use the pinned branch by default.

To run this checkout automatically whenever you switch git branches, see [`neon git`](/docs/cli/git) (Preview), which installs a git hook that checks out the mapped Neon branch on `git checkout`.
