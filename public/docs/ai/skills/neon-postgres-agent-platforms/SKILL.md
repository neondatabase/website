---
name: neon-postgres-agent-platforms
description: >-
  Build an AI agent platform, app builder, or multi-tenant SaaS that provisions
  and operates Neon projects for users, apps, or agents. Use for the Neon
  Agent Plan or Agent Program, sponsored and paid organizations, project
  transfers, fleet quotas and consumption, scale to zero, tenant-scoped
  @neon/tools, @neon/sdk automation, preview databases, compound checkpoints,
  snapshot restore, plan limits, HIPAA, co-marketing, support, and the
  neon-for-agent-platforms samples.
license: Apache-2.0
---

# Neon Agent Plan for platforms

Use this skill for the platform that manages a fleet. For a single app, start
with `neon` in the [core skills](https://github.com/neondatabase/agent-skills).
Use `neon-postgres` for Lakebase Postgres connections, SQL, ORMs and branching,
`neon-auth` for identity and Managed Better Auth, `neon-object-storage` for
files, `neon-functions` for APIs and triggers, `neon-ai-gateway` for model
calls, and `neon-realtime` for live queries.

Install a missing skill with `neon skills -s <skill-name>`. The platform
skill requires explicit selection:

```bash
neon skills -s neon-postgres-agent-platforms -y
```

## Provision a tenant

Follow the [AI Agent integration guide](https://neon.com/docs/guides/ai-agent-integration.md).
Enrollment requires an active Scale plan with a card on file and Neon approval.
After enrollment, use [Agent Plan limits](references/pricing-and-plan-features.md)
for each organization.

1. Route free-tier users to the sponsored organization and paying users to
   the paid organization. Use the corresponding organization API key in your
   control plane. Keep it out of tenant apps and model inputs.
2. Create one project per tenant (user, app, or agent). Use branches inside
   that project for staging and temporary previews. Use separate projects
   when workloads need independent ownership, access or billing. Track the
   platform's own environments separately.
3. Select a region that supports the app's services before creating the
   project. Check `neon` for current availability of Functions, Object
   Storage, AI Gateway and Realtime. Keep working providers and existing
   `neon.ts` declarations. For new APIs use a Function or an existing server
   handler; reserve Data API for existing PostgREST or Supabase database clients.
4. Use [@neon/sdk](https://neon.com/docs/reference/typescript-sdk.md) for
   platform automation. Set `settings.quota` for the tenant's tier and
   `default_endpoint_settings` for new computes. For example, using the
   sponsored tier quotas from the integration guide:

```ts
import { createNeonClient } from "@neon/sdk";

const neon = createNeonClient<true>({
  apiKey: orgApiKey,
  throwOnError: true,
  waitForReadiness: true,
});

const { project, connectionString } = await neon.projects.createAndConnect({
  name: `tenant-${tenantId}`,
  org_id: orgId,
  region_id: regionId,
  settings: {
    quota: {
      active_time_seconds: 360000,
      logical_size_bytes: 1073741824,
      data_transfer_bytes: 5368709120,
    },
  },
  default_endpoint_settings: {
    autoscaling_limit_min_cu: 0.25,
    autoscaling_limit_max_cu: 2,
    suspend_timeout_seconds: 300,
  },
});

const branch = await neon.branches.getDefault({ projectId: project.id });
```

Store the tenant, tier, organization, project and branch IDs together. Put
the pooled `connectionString` in the app's secret store. Use the branch ID
for subsequent operations even if the user renames the branch.

### Scale to zero

Set `suspend_timeout_seconds` to control idle suspension. `0` uses the default
(300 seconds); `-1` keeps a compute running where the plan permits it.
The minimum compute size is 0.25 CU. Suspended computes stop accruing
compute time, but storage still accrues charges. Periodic queries can keep
computes awake. Account for wake-up latency and reconnect after suspension.

Changing project defaults affects future computes. For an existing compute:

```ts
await neon.postgres.endpoints.update({
  projectId: project.id,
  endpointId,
  suspend_timeout_seconds: 300,
});
```

## Change a tenant's tier

For a transfer between your Agent Plan organizations:

1. Check destination capacity, region and plan eligibility. Before a
   downgrade, check the tenant's usage against the sponsored limits. If it
   exceeds them, let the tenant reduce usage or stay paid. Disconnect active
   project integrations such as GitHub or Vercel before transferring.
   Vercel-managed organizations cannot send or receive transfers.
2. Use a **personal API key** with source Admin and destination project
   creation permissions. Call `projects.transfer({ fromOrgId, toOrgId, projectIds })`
   with up to 400 IDs. The [transfer requirements](https://neon.com/docs/manage/orgs-project-transfer.md)
   cover plan and capacity failures (406) and active integrations (422).
3. After success, record the destination organization and tier, switch to
   its organization key and update quotas and compute settings. The database
   connection string stays valid. [Project-scoped keys](https://neon.com/docs/manage/api-keys.md)
   from the source organization stop working. Replace them in the destination.

## SDK vs agent tools

Keep org-wide provisioning, transfers and billing in the control plane. To
let an agent manage its tenant project, select only the required
[@neon/tools](https://github.com/neondatabase/neon-pkgs/tree/main/packages/tools#readme)
tools. Derive the project and its project-scoped API key from the authenticated
tenant:

```ts
import { createNeonTools } from "@neon/tools";

const tools = createNeonTools({
  apiKey: projectApiKey,
  tools: ["projects.get", "branches.create"] as const,
  inject: { projectId: tenantProjectId, omitFromSchema: true },
  secrets: "none",
});
```

- `inject` with `omitFromSchema: true` fixes the URL path parameter. Query
  and body fields stay caller-controlled, and `projects.list` has no project
  path. A project-scoped key grants Editor access to one project. It can't
  create or delete projects or manage project membership.
- `projects.create` and `branches.create` return resources.
  `projects.createAndConnect` and `branches.createAndConnect` also return a
  connection string when secrets are allowed. Keep credentials in the host
  when the model doesn't need them.
- `toolIds` lists selectors; `publishedId("projects.get")` gives the default
  model-facing name `get_projects`. For MCP, use `registerNeonTools` from
  `@neon/tools/mcp` (2.x) or `@neon/tools/mcp-v1` (1.x). Enforce approvals
  in the host using `_meta["neon/requiresApproval"]` before execution.
- For short-lived Neon tokens, `apiKey` accepts a function called per
  request. An authenticated remote MCP server can omit the constructor
  key when `authInfo.token` carries the caller's Neon credential.

## Version a generated app

- **Recent undo:** use point-in-time recovery within the project's history
  window, except on [branches created by snapshot restore](https://neon.com/docs/guides/backup-restore.md#limitations).
  If you need to undo a replacement, take a separate snapshot of the target
  before replacing it and keep it unused for rollback.
- **Isolated experiments:** branch from the desired timestamp, track the
  branch per run and remove unused previews.
- **Milestones:** take a manual snapshot on a root branch before a migration
  or release. Check available slots first. On the sponsored tier, replacing
  the only snapshot means deleting it first. Confirm the user wants to lose
  that restore point. [Automated snapshot schedules](https://neon.com/docs/introduction/agent-plan.md#agent-vs-scale)
  are available on request.
- **Whole app:** record the source revision, Neon IDs, secret version,
  deployment URL and run metadata in a [compound checkpoint](references/COMPOUND_CHECKPOINTS_FOR_AGENT_PLATFORMS.md).
  Follow the [restore workflow](references/CHECKPOINT_ORCHESTRATION_PATTERN.md)
  to keep code, configuration and data in sync.

Pass the current `targetBranchId` to `snapshots.restore`. Without it, the
API targets the snapshot's source branch. Use `finalize: false` for a
preview. After approval, finalize that preview with `branches.finalizeRestore`
or, for a one-step replacement without a preview, restore with `finalize: true`.
A snapshot can only be finalized once.

Wait for operations to finish and persist the **new branch ID**. The hostname
stays the same, but a protected target gets new role passwords. Refresh its
connection strings before reconnecting. Verify the app before deleting the
old branch. See [database versioning](https://neon.com/docs/ai/ai-database-versioning.md)
and [backup and restore](https://neon.com/docs/guides/backup-restore.md).

## Track usage and request support

Use `GET /api/v2/consumption_history/v2/projects` for invoice-aligned usage
and `/api/v2/consumption_history/v2/branches` for attribution to previews
and development branches. Poll at most once every 15 minutes. These calls
don't wake computes. See [metrics, quotas and Agent Plan terms](references/pricing-and-plan-features.md)
for supported metrics, credit eligibility, HIPAA and limit requests.

## Runnable examples

Run `npm ci` and `npm run auth-users -- meta` in [scripts/](scripts/) to
inspect the Managed Better Auth and Postgres role examples without a key.
See the [sample catalog](references/MANAGEMENT_API_SAMPLES.md) for inputs
and side effects, or the [file index](references/SCRIPT-OVERVIEW.md) for
individual scripts.
