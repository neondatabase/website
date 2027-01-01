Set up Neon for the app in this directory. Run the commands yourself from the app root. Unattended, set `CI=1` for Neon commands. Don't wait for input or open a browser.

Never print connection strings, passwords, tokens, API keys or values from env files. Keep secrets on the server and out of version control.

## Identify the services the app needs

Read the user's request, README, dependencies, routes, imports, schema, env variable names, `.neon` and `neon.ts` before creating anything. Trace how the app uses each dependency. Keep working providers, database connections and handlers unless the user asks to migrate them. If the only task is SQL with a supplied connection, verify it and stop.

Build `<services>` as a comma-separated list starting with `postgres`. Include existing Neon declarations and add only the services the app needs. For example, an app that needs sign-in and file uploads uses `postgres,auth,object-storage`. Use `postgres` alone for SQL-only work.

| App requirement | CLI service | Check after setup |
| --- | --- | --- |
| Database | `postgres` | Run `SELECT 1` through the app's connection and check the result. |
| Sign-in and sessions | `auth` | Sign in with a test account and read back the session. |
| File uploads | `object-storage` | Upload a test file to a private bucket, read it back, compare bytes and delete it. |
| Server endpoints, webhooks or jobs without an existing backend | `functions` | Invoke the deployed handler and check its response or effect. |
| Model calls | `ai-gateway` | Make a small request to an available model and check the generated output. |
| Live queries | `realtime` | Subscribe, change a test row and observe the update, then unsubscribe. |
| Existing PostgREST or Supabase database client | `data-api` | Read a known row as an authorized user and check access restrictions. |
| Lakebase Search | `search` | Run the app's search query on Postgres 16 or later and check the matches. |

Use the app's server routes or Functions for a new API, including server-side uploads and model calls. `data-api` also selects Managed Better Auth by default. For an external identity provider, set `dataApi.authProvider` to `"external"` and preserve its `jwksUrl` in `neon.ts`. Remove any generated `auth: true` the app doesn't need. Check the [Claimable reference](https://neon.com/docs/reference/claimable-neon.md) before registration. If external JWKS requires ownership, use a signed-in project or report that blocker.

## Install the Neon CLI

Check to see if the CLI is already installed:

```bash
neon --version
```

If the CLI is missing, install it with the app's package manager:

```bash
npm i -g neon@latest       # npm
bun add -g neon@latest     # bun
pnpm add -g neon@latest    # pnpm
```

For full CLI installation options, see https://neon.com/docs/cli/install.md

Then check whether the CLI is signed in:

```bash
neon me
```

Reuse working credentials. Run `neon login` only if the user is present to finish sign-in. If `neon me` reports missing credentials and offers `neon claim create`, use the Claimable path for a new project when nobody can sign in. Stop on invalid credentials or an inaccessible project. Never substitute a new project.

## Choose a project and region

Use the project and branch the user specified, the existing `.neon` link or the project identified by `neon me`. Stop on conflicting targets. Check an existing project's fixed region with `neon projects get <project-id>`. If a required service isn't available there or in a required region, stop and report compatible regions. Don't move the app or drop the service.

For a new project, check [region availability](https://neon.com/docs/introduction/regions.md) for the full list of services, including those needed after a claim. Object Storage, Functions, AI Gateway and Realtime currently share `aws-us-east-1`, `aws-us-east-2`, `aws-eu-central-1` and `aws-ap-southeast-1`. Postgres and Managed Better Auth support all listed AWS regions.

Honor the user's region and residency requirements. If they haven't picked a region and are present, offer only compatible locations by name. Unattended, choose the closest compatible region to the app server, or `aws-us-east-2` if its location is unknown and Ohio meets the requirements. Stop if you can't establish a compatible choice.

Use the app directory name for `<project-name>` unless specified. Get `<agent-name>` from `neon init --help`. For signed-in setup, use the supplied organization or the one identified by the project or credentials. If needed, run `neon orgs list`. Stop if the target is ambiguous.

## Follow one setup path

Check the destination before any command that writes env files. Stop if it would overwrite unrelated credentials, including `DATABASE_URL` or `AWS_*`.

### Existing Neon project

For an unlinked directory, link the project without `--services` so `neon init` seeds a missing `neon.ts` from the branch's live services. Pass `--branch <branch-name>` for an existing target branch. Otherwise `init` selects the default branch, which may be production.

```bash
neon init -y --agent <agent-name> --org-id <org-id> --project-id <project-id>
```

If the user only wants connection strings without `neon.ts`, pass `--no-config` and verify the connection without applying a policy.

If already linked, keep the branch pin. Run `neon config init --from-branch` if the config is missing. Install missing agent tooling with `neon init -y --agent <agent-name> --no-link`.

For an existing Claimable project, check its state and expiration with `neon claim status` and its live services with `neon status`. Don't register again. If a required service needs ownership or returns `capability_requires_claim`, stop and follow the claim instructions below.

If the user asked for a separate environment, switch to it before making changes or testing. Review `neon.ts` first: creating a branch applies its policy immediately. Use the requested name or a descriptive name like `test`.

```bash
neon checkout <branch-name> --create
```

An existing branch is checked out unchanged. Pass the selected branch ID to every MCP call.

### New Neon project

With a signed-in account, create and link the project:

```bash
neon init -y --agent <agent-name> --org-id <org-id> --region-id <region-id> --project-name <project-name> --services <services>
```

### Claimable Neon project

Without an account, declare the services before registration. If `neon.ts` exists, merge missing declarations into it instead of initializing it again.

```bash
neon config init --services <services>
```

`neon claim create` requests the capabilities declared in `neon.ts`. Defer the env pull until you've checked the result.

```bash
neon claim create --project-name <project-name> --region-id <region-id> --no-env-pull -o json
neon skills -y --agent <agent-name>
```

Check `granted_capabilities` and `denied_capabilities`. Postgres, Auth, Data API and Realtime can run before claim. Functions, Object Storage and AI Gateway require a claim. Report `project_expires_at` and each denial. If any required capability is denied, keep the full config, mark setup incomplete and stop before applying it. Don't retry with fewer services.

To keep the project or unlock services marked `requires_claim`, run `neon claim accept --no-open` when the user is ready. Give them the verification URL privately. After they claim it and sign in, relink the same project and refresh its credentials.

## Provision and verify the selected services

`neon init` installs agent tooling and writes config. It doesn't deploy. Compare `neon status` and `neon.ts` with the service list. Preserve existing settings and add missing declarations with `neon config add` or edit `neon.ts`. Match bucket names, Function handlers and allowed origins to the app. Use the relevant Neon skills, available at `https://neon.com/.well-known/agent-skills/<skill>/SKILL.md` if they haven't loaded yet.

When Function settings read `process.env`, pass `--env <file>` to both plan and deploy.

```bash
neon config plan
```

Check the target branch and every planned change. Stop on conflicts, unrelated changes or a production change the user hasn't approved. If provisioning is needed and authorized, apply the plan. JSON output disables interactive confirmation. Report any required approval instead of overriding it.

```bash
neon deploy -o json
```

Check that deploy successfully pulled the branch environment. If the pull warned or failed, variables are missing or no deploy was needed, run:

```bash
neon env pull
```

Reload the app environment. Confirm that the app uses the values pulled for the selected branch, including the database endpoint. Compare them in memory without printing values. Stop if the pull failed or you can't confirm the target.

Run the checks in the table for every required service. Use disposable test data and clean it up. If a check would affect production or incur unapproved costs, report it as pending.

Only report setup complete when the checks pass. List the project, region, branch and any expiration, each check and its result, and which agent tools installed. For failures or pending steps, give the blocker and next action. Link signed-in users to `https://console.neon.tech/app/projects/<project-id>/` and tell them to restart their agent if needed to load the MCP server.
