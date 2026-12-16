# Management API samples

Run the commands below from the installed skill's [scripts/](../scripts/)
directory or `skills/neon-postgres-agent-platforms/scripts` in a clone.
Use Node.js 20.19.0 or later and `npm ci`. Each npm shortcut builds the TypeScript
samples first. For just the JSON output of a command, build once with
`npm run build`, then run `node dist/scripts/<name>.js` with the same arguments.

`npm run auth-users -- meta` needs no credentials. For API calls, supply
`NEON_API_KEY` and the inputs below through the environment. The samples
also load `.env` via `dotenv`. Keep credentials and command output that
contains them out of logs and source control.

The scripts use [@neon/sdk](https://neon.com/docs/reference/typescript-sdk.md).
[utils.ts](../scripts/utils.ts) enables `throwOnError` and `waitForReadiness`
and resolves the default branch by its `default` flag. For agent-facing tools
see [SDK vs agent tools](../SKILL.md#sdk-vs-agent-tools).

## Projects and branches

Use the organization key and `NEON_ORG_ID` for the tenant's tier. Both create
commands accept an optional `NEON_PROJECT_NAME`. They set compute defaults;
add your tier's quotas as shown in [Provision a tenant](../SKILL.md#provision-a-tenant).
Save `projectId` in your tenant record and `databaseUrl` in the app's secret
store. Set `NEON_PROJECT_ID` for subsequent branch, Auth and snapshot commands.

| Command | Behavior and inputs |
| --- | --- |
| `npm run neon:list-projects` | List accessible project IDs and names. |
| `npm run create-project` | Create a project and return `projectId`, `databaseUrl` and `name`. |
| `npm run create-project-with-auth` | Also enable Managed Better Auth on the default branch and return `branchId` and `neonAuth`. Optionally set `NEON_AUTH_DATABASE_NAME`. |
| `npm run branch -- list` | List branch IDs, names, creation times and parent IDs. |
| `npm run branch -- create <name>` | Create a child of the default branch or `NEON_PARENT_BRANCH_ID`. |
| `npm run delete-branch` | Delete `NEON_BRANCH_ID`. |
| `npm run delete-project` | Delete `NEON_PROJECT_ID` and its resources. |

## Org transfer

`npm run transfer` requires a personal key, `NEON_SOURCE_ORG_ID`,
`NEON_DESTINATION_ORG_ID` and either `NEON_PROJECT_IDS` (comma-separated)
or `NEON_PROJECT_ID`. The list takes precedence. The script only moves the
projects. Follow [Change a tenant's tier](../SKILL.md#change-a-tenants-tier)
for preflight checks, quota updates and project-scoped key replacement.

## Consumption API (v2)

`npm run consumption` reads `NEON_ORG_ID`, `CONSUMPTION_FROM` and
`CONSUMPTION_TO` (RFC 3339). It calls `consumption.perProjectV2` and
collects every page with `.all()`.

| Optional input | Meaning |
| --- | --- |
| `CONSUMPTION_GRANULARITY` | `hourly`, `daily` (default) or `monthly`. See [window limits](https://neon.com/docs/guides/consumption-metrics.md#date-format-range-and-granularity). |
| `CONSUMPTION_PROJECT_IDS` | Comma-separated project IDs. This command ignores `NEON_PROJECT_ID`. |
| `CONSUMPTION_LIMIT` | Page size. |
| `CONSUMPTION_METRICS` | Comma-separated [project metrics](https://neon.com/docs/guides/consumption-metrics.md#metrics) that replace the [defaults](../scripts/consumption-query.ts). |

For example, with the required inputs set:

```bash
CONSUMPTION_METRICS=compute_unit_seconds,functions_invocations,ai_gateway_total_tokens,object_storage_bytes_month npm run consumption
```

For per-branch attribution and metrics available only at project level, see
[Track consumption](pricing-and-plan-features.md#track-consumption).

## Managed Better Auth

`npm run auth-users -- meta` distinguishes application users from Postgres
roles. To manage app users, [enable Auth](https://neon.com/docs/auth/guides/manage-auth-api.md)
on the branch first. Use `base_url` for Managed Better Auth. Store any
one-time keys returned at creation securely; they may be empty for `better_auth`.

Set `NEON_PROJECT_ID` and `NEON_BRANCH_ID` for both commands:

- `npm run auth-users -- create` requires `USER_EMAIL` and accepts `USER_NAME`.
- `npm run auth-users -- delete` deletes `AUTH_USER_ID`.

## Snapshots and versioning

Use a disposable project for the demos. Snapshots require a root branch.
Check [available branch and snapshot slots](pricing-and-plan-features.md)
before starting. The commands below leave resources for you to inspect and
clean up.

| Command | Behavior and inputs |
| --- | --- |
| `npm run snapshot` | Snapshot the default branch. Optional: `NEON_SNAPSHOT_NAME`, `NEON_SNAPSHOT_EXPIRES_AT` (RFC 3339) and `NEON_SNAPSHOT_LSN` instead of the current timestamp. |
| `npm run list-snapshots` | List the project's snapshots. |
| `npm run rename-snapshot` | Rename `NEON_SNAPSHOT_ID` to `NEON_SNAPSHOT_NEW_NAME`. |
| `npm run delete-snapshot` | Delete `NEON_SNAPSHOT_ID`. |
| `npm run versioning-flow` | Snapshot the default branch, create a child and restore the baseline onto the child. Optional: `VERSION_BASELINE_NAME`, `VERSION_DEMO_BRANCH_NAME`. |
| `npm run restore-snapshot` | Immediately replace `NEON_TARGET_BRANCH_ID` with the contents of `NEON_SNAPSHOT_ID`. |

### Promotion and rollback

Run `npm run promote-safe -- <subcommand>`. Production defaults to the
project's default branch; override with `NEON_PROD_BRANCH_ID`. Promotion
replaces production's Postgres data, including Managed Better Auth data.
The promoted snapshot omits writes made only to production since dev diverged.
[Restores leave Object Storage and deployed Functions unchanged](https://neon.com/docs/concepts/branch-your-backend#limits-and-caveats).
Coordinate any changes to them separately before resuming traffic.

| Subcommand | Effect | Optional names |
| --- | --- | --- |
| `bootstrap-dev` | Snapshot production and restore to a separate dev root branch. Save `newDevBranchId` as `NEON_DEV_BRANCH_ID`. | `NEON_BOOTSTRAP_DEV_BRANCH_NAME`, `NEON_SNAPSHOT_BOOTSTRAP_NAME` |
| `promote` | Snapshot production for rollback, snapshot the dev root `NEON_DEV_BRANCH_ID`, then replace production. Needs two free manual snapshot slots, so it won't fit the sponsored tier. | `NEON_SNAPSHOT_PRE_PROMOTION_NAME`, `NEON_SNAPSHOT_DEV_CANDIDATE_NAME` |
| `refresh-dev` | Snapshot production and replace `NEON_DEV_BRANCH_ID`. | `NEON_SNAPSHOT_REFRESH_NAME` |
| `rollback-prod` | Replace production with `NEON_SNAPSHOT_ID`, for example the `rollbackSnapshotId` from `promote`. | |

If an older `bootstrap-dev` replaced production, verify the active production
ID and correct `NEON_PROD_BRANCH_ID` first. If the saved dev branch was
deleted, unset `NEON_DEV_BRANCH_ID`. Run `bootstrap-dev` again with
`NEON_BOOTSTRAP_DEV_BRANCH_NAME` set to an unused name, then save the new dev ID.

The three replacement commands accept `NEON_RESTORE_BACKUP_BRANCH_NAME`.
Each snapshot can be finalized only once. Track that status before offering
another rollback, including for the baseline used by `versioning-flow`.
After **any finalized restore**, use `restoredBranchId` for the new active
branch. Keep the original target ID for cleanup. Update stored branch IDs
and any corresponding environment variables, refresh connection strings for
protected targets and verify the app before deleting the previous branch.
See [database versioning](https://neon.com/docs/ai/ai-database-versioning.md).

The scripts handle the Neon part of a [compound checkpoint](COMPOUND_CHECKPOINTS_FOR_AGENT_PLATFORMS.md).
The [example app routes](application-rest-api/CURL_REFERENCE.md) illustrate
how your platform can expose that workflow to users.
