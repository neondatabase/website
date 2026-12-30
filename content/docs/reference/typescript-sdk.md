---
title: Neon Management SDK
subtitle: The official TypeScript SDK for the Neon API. Projects, branches, Postgres, storage, functions, and auth in one typed client.
summary: >-
  @neon/sdk is the official TypeScript SDK for the Neon API, a modern,
  fetch-based replacement for @neondatabase/api-client. It exposes every
  platform resource through ergonomic namespaces on a single client
  (neon.projects, neon.branches, neon.postgres, neon.storage, neon.functions,
  neon.snapshots, neon.auth, and more), with one result contract, typed errors,
  automatic retries, readiness polling, and auto-pagination built in. A raw
  1:1 layer exposes every endpoint and is generated from the Neon OpenAPI spec.
enableTableOfContents: true
updatedOn: '2026-12-29T04:31:57.451Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<p>The one result contract every method shares</p>
<p>Which namespaces and methods exist</p>
<p>How pagination and async workflows work</p>
</DocsList>

<DocsList title="Related resources" theme="docs">
<a href="/docs/reference/api">Neon API Reference</a>
<a href="/docs/reference/migrate-api-client-to-sdk">Migrate from @neondatabase/api-client</a>
<a href="/docs/cli">Neon CLI</a>
<a href="https://github.com/neondatabase/neon-pkgs/tree/main/packages/tools">@neon/tools (agent tools)</a>
</DocsList>

<DocsList title="Source code" theme="repo">
<a href="https://www.npmjs.com/package/@neon/sdk">@neon/sdk on npm</a>
<a href="/api_spec/release/v2.json">OpenAPI spec</a>
</DocsList>
</InfoBlock>

`@neon/sdk` wraps the entire Neon API in one typed, fetch-based client. You authenticate once, then reach every resource through a namespace on `neon.*`: projects, branches, the Postgres data plane, object storage, functions, and Managed Better Auth. Retries, readiness polling, auto-pagination, and typed errors are built in.

It replaces [`@neondatabase/api-client`](https://www.npmjs.com/package/@neondatabase/api-client), the deprecated Axios-based SDK. New projects should use `@neon/sdk`. See the [migration guide](/docs/reference/migrate-api-client-to-sdk) for method mapping and error-handling changes.

<Callout title="Building for agents?">
[`@neon/tools`](https://github.com/neondatabase/neon-pkgs/tree/main/packages/tools) wraps this same client and publishes selected methods as typed agent tools, with adapters for MCP, Mastra, and Eve. Use it when a model drives the operations; use `@neon/sdk` when your own code does.
</Callout>

<Admonition type="note" title="Not every endpoint has an ergonomic wrapper">
`createNeonClient` namespaces cover common workflows (projects, branches, Postgres resources, snapshots, and more). They do **not** wrap every Platform API operation. For endpoints without a namespace method, use the [`raw` layer](#raw-layer) below or the [Neon API Reference](/docs/reference/api).
</Admonition>

```bash
npm install @neon/sdk
```

```ts
import { createNeonClient } from "@neon/sdk";

const neon = createNeonClient({ apiKey: process.env.NEON_API_KEY! });

const { data, error } = await neon.projects.list().all();
if (error) throw error; // typed NeonError
data; // ProjectListItem[]
```

Every method follows this shape: select a namespace, call a method, and receive a `{ data, error }` result. The reference below documents each namespace and method against that single contract.

Each method takes a **single named-parameter object**: the path selectors (`projectId`, `branchId`, and any resource id such as `roleName` or `slug`) and any input or query fields are merged into one flat object, followed by an optional trailing options argument (`{ throwOnError?, waitForReadiness?, signal? }`, omitted from the tables for brevity).

<Admonition type="important" title="Named parameters in v5 and later">
`@neon/sdk` v5 replaced positional arguments with a single named-parameter object, and v7 is the current major. For example, `neon.branches.get(projectId, branchId)` is now `neon.branches.get({ projectId, branchId })`. If you're upgrading from v4, update your calls to the object form shown throughout this page. See [Upgrading from v4](#upgrading-from-v4).
</Admonition>

In the reference tables, the **Returns** column names the resolved resource, the type of `data` on success (or the value returned directly when `throwOnError` is set). A method resolving to `void` has no resource body; [`Paginated`](#lazy-auto-paginated-lists)`<T>` is the lazy, auto-paginated list described below.

Nearly every method needs a `projectId`, and branch-scoped methods also need a `branchId`. Get these from `neon.projects.list()` and `neon.branches.list({ projectId })` (or `neon.branches.getDefault({ projectId })` for the default branch), reading `.id` off each result.

## Client configuration

`createNeonClient(config)` accepts:

| Option             | Type                                        | Default                            | Purpose                                                                                                                                                                                            |
| ------------------ | ------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apiKey`           | `string \| () => string \| Promise<string>` | required                           | Bearer credential. A function is called per request, for short-lived tokens                                                                                                                        |
| `throwOnError`     | `boolean`                                   | `false`                            | Throw a `NeonError` instead of returning `{ data, error }`. Overridable per call                                                                                                                   |
| `waitForReadiness` | `boolean`                                   | `false`                            | Poll provisioning operations to completion before resolving. Overridable per call                                                                                                                  |
| `wait`             | `{ pollIntervalMs?, timeoutMs? }`           | `1000` / `300000`                  | Tuning for the readiness poller                                                                                                                                                                    |
| `retries`          | `number`                                    | `2`                                | Automatic retries on safe statuses (423, 429, 503). A 401 to an OAuth access token is retried once, after at least a second, unless `retries` is `0`; a 401 to an API key (`napi_`) is not retried |
| `baseUrl`          | `string`                                    | `https://console.neon.tech/api/v2` | Override the API base URL                                                                                                                                                                          |
| `fetch`            | `typeof fetch`                              | global `fetch`                     | Custom fetch, for proxies, tests, or non-global runtimes                                                                                                                                           |
| `orgId`            | `string`                                    | none                               | Default organization id, applied to project create/list and as the transfer source org. Overridable per call                                                                                       |

```ts
const neon = createNeonClient({
  apiKey: process.env.NEON_API_KEY!,
  orgId: "org-cool-forest-12345678",
  throwOnError: true,
});
```

## Core model

Four behaviors are shared by every method: the result envelope, typed errors, pagination, and async workflows.

### The result envelope

By default, no `try/catch`. Each call resolves to a discriminated `{ data, error }` envelope; check `error`, then `data` is narrowed:

```ts
const { data, error } = await neon.projects.get({ projectId: "late-frost-12345" });
if (error) return; // error: typed NeonError union
data; // narrowed to Project
```

To throw instead, set `throwOnError` on the client (or per call). The return type narrows to the bare resource:

```ts
const neon = createNeonClient({ apiKey, throwOnError: true });
const project = await neon.projects.get({ projectId: "my-project" }); // Project (throws on error)
const { data } = await neon.projects.get({ projectId: "my-project" }, { throwOnError: false }); // opt out per call
```

### Typed errors

The error channel, and what `throwOnError` throws, is one hierarchy of `Error` subclasses, discriminated on `kind`:

| kind         | Class                | Raised when                                                                 |
| ------------ | -------------------- | --------------------------------------------------------------------------- |
| `api`        | `NeonApiError`       | Non-2xx response; carries `status`, `code`, `requestId`, `cfRay`, `body`    |
| `not_found`  | `NeonNotFoundError`  | 404 (extends `NeonApiError`)                                                |
| `auth`       | `NeonAuthError`      | 401 or 403                                                                  |
| `rate_limit` | `NeonRateLimitError` | 429, after retries                                                          |
| `operation`  | `NeonOperationError` | An awaited operation failed; carries `operationId`, `status`                |
| `timeout`    | `NeonTimeoutError`   | A readiness or wait deadline was exceeded                                   |
| `network`    | `NeonNetworkError`   | Transport failure: no response received, or the connection dropped mid-body |
| `client`     | `NeonError`          | SDK-side error, such as ambiguous connection-string selection               |

`cfRay` is the Cloudflare Ray ID from the `CF-Ray` response header. A response that Cloudflare generates itself, such as a 524 timeout, never reaches Neon and has no `requestId`, so include `cfRay`, and `requestId` when present, when you [contact support](/docs/introduction/support).

```ts
const { error } = await neon.branches.get({ projectId, branchId: "nope" });
if (error?.kind === "not_found") {
  // handle the 404
}
```

### Lazy, auto-paginated lists

Methods labeled Paginated return a [`Paginated`](#lazy-auto-paginated-lists)`<T>`; the cursor is managed for you:

```ts
const { data: all } = await neon.projects.list().all(); // every page
const { data: one } = await neon.projects.list().page(); // just the first page
for await (const project of neon.projects.list()) {
  // stream item by item
}
```

### Async workflows

Neon mutations return operations that complete in the background. The client-wide `waitForReadiness` default is `false`. `projects.create`, `branches.create`, and both `createAndConnect` workflows turn polling on for that call.

`create` returns the resource. `createAndConnect` also waits, then returns `{ branch, endpoint, connectionString }` (or `{ project, connectionString }`). The primitive underneath is `neon.operations.waitFor({ operations })`.

Pick one. `create` uses REST field names (`parent_id`). `createAndConnect` uses `{ name?, parentId?, compute? }`. Both fold into the same params object alongside `projectId`.

```ts
const { data: branch, error } = await neon.branches.create({
  projectId,
  name: "preview",
});
if (error) throw error;

const { data, error: connectError } = await neon.branches.createAndConnect({
  projectId,
  name: "preview-uri",
});
if (connectError) throw connectError;
const { connectionString } = data;
```

On any other namespaced mutation, pass `{ waitForReadiness: true }` as the trailing options argument to poll before the call resolves. For raw API calls that return an `operations` array, use [`neon.operations.waitFor`](#neonoperations) instead.

## Scripts that span many resources

[Paginated lists](#lazy-auto-paginated-lists) make it easy to answer questions across your whole organization. This script prints the non-default branches that haven't been updated in 30 days:

```ts
import { createNeonClient } from "@neon/sdk";

const neon = createNeonClient({
  apiKey: process.env.NEON_API_KEY!,
  orgId: process.env.NEON_ORG_ID,
  throwOnError: true,
});

const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
const stale = [];

for await (const project of neon.projects.list()) {
  for await (const branch of neon.branches.list({ projectId: project.id })) {
    if (!branch.default && Date.parse(branch.updated_at) < cutoff) {
      stale.push({ project: project.name, branch: branch.name, updated_at: branch.updated_at });
    }
  }
}

console.log(JSON.stringify(stale, null, 2));
```

This is also a good pattern for AI agents. Instead of calling an [MCP tool](/docs/ai/neon-mcp-server) once per project and reading every response, the agent runs a script like this one and reads only its output.

## Namespaces

The client groups the API into resource namespaces. Projects and branches are the core surfaces: [`projects`](#neonprojects) create, manage, and share projects, and [`branches`](#neonbranches) branch a project's data and schema. The Postgres data plane lives under [`postgres`](#neonpostgres): compute endpoints, roles, databases, the Data API, and connection strings.

Branch-scoped platform services include [`storage`](#neonstorage) (S3-compatible object storage), [`functions`](#neonfunctions), [`credentials`](#neoncredentials), [`aiGateway`](#neonaigateway), and [`auth`](#neonauth) (Managed Better Auth, OAuth providers, and users). For data lifecycle and async work, use [`snapshots`](#neonsnapshots) for point-in-time snapshots and restore, and [`operations`](#neonoperations) to poll asynchronous operations.

Account-level surfaces round out the client: [`consumption`](#neonconsumption) for billing metrics, [`apiKeys`](#neonapikeys), and [`regions` / `user`](#neonregions-neonuser).

## neon.projects

Create, manage, and share Neon projects. One API call per method; `list` is paginated. <small>REST: [Projects API](/docs/reference/api/projects)</small>

| Method                       | Returns                                                      | Arguments                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list(query?)`               | [`Paginated`](#lazy-auto-paginated-lists)`<ProjectListItem>` | `query`: `{ search?, org_id?, limit? }`                                                                                                                                                                                   |
| `get({ projectId })`         | `Project`                                                    |                                                                                                                                                                                                                           |
| `create(input?)`             | `Project`                                                    | Default-branch compute is always attached. No connection string. Readiness polling on by default. `input`: `{ name?, region_id?, pg_version?, org_id?, autoscaling_limit_min_cu?, autoscaling_limit_max_cu?, settings? }` |
| `createAndConnect(input?)`   | `{ project: Project, connectionString: string }`             | Creates, then polls until ready. `input` also accepts `pooled?` (default `true`)                                                                                                                                          |
| `update({ projectId, ... })` | `Project`                                                    | Additional fields: `{ name?, settings? }`                                                                                                                                                                                 |
| `delete({ projectId })`      | `Project`                                                    |                                                                                                                                                                                                                           |
| `recover({ projectId })`     | `Project`                                                    | Recover a soft-deleted project within its retention window                                                                                                                                                                |
| `transfer(input)`            | `void`                                                       | `input`: `{ fromOrgId?, toOrgId, projectIds }` (`fromOrgId` defaults to the client `orgId`)                                                                                                                               |
| `transferFromUser(input)`    | `void`                                                       | `input`: `{ toOrgId, projectIds }`                                                                                                                                                                                        |

```ts
// Provision a project, poll until ready, return a pooled connection string
const { data } = await neon.projects.createAndConnect({
  name: "tenant-42",
  region_id: "aws-us-east-1",
  pooled: true,
});
// data: { project, connectionString }
```

### neon.projects.permissions

Share a project with additional users by email.

| Method                                | Returns               |
| ------------------------------------- | --------------------- |
| `list({ projectId })`                 | `ProjectPermission[]` |
| `grant({ projectId, email })`         | `ProjectPermission`   |
| `revoke({ projectId, permissionId })` | `ProjectPermission`   |

## neon.branches

Branch a project's data and schema. `create` attaches a read-write endpoint by default. <small>REST: [Branches API](/docs/reference/api/branches)</small>

| Method                                            | Returns                                                            | Arguments                                                                                                                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `list({ projectId, ...query })`                   | [`Paginated`](#lazy-auto-paginated-lists)`<Branch>`                | `query`: `{ search?, sort_by?, sort_order?, include_deleted? }`                                                                                                                                                                                                    |
| `get({ projectId, branchId })`                    | `Branch`                                                           |                                                                                                                                                                                                                                                                    |
| `create({ projectId, ... })`                      | `Branch`                                                           | Read-write compute on by default; `noCompute: true` skips it. No connection string. Readiness polling on by default. Fields: `{ name?, parent_id?, parent_lsn?, parent_timestamp?, protected?, compute?: { minCu?, maxCu?, suspendTimeoutSeconds? }, noCompute? }` |
| `createAndConnect({ projectId, ... })`            | `{ branch: Branch, endpoint: Endpoint, connectionString: string }` | Creates, then polls until ready. Fields: `{ name?, parentId?, compute?: { minCu?, maxCu?, suspendTimeoutSeconds? }, pooled? }`                                                                                                                                     |
| `update({ projectId, branchId, ... })`            | `Branch`                                                           | Additional fields: `{ name?, protected?, expires_at? }`                                                                                                                                                                                                            |
| `delete({ projectId, branchId })`                 | `void`                                                             |                                                                                                                                                                                                                                                                    |
| `getDefault({ projectId })`                       | `Branch`                                                           | Resolve the project's default branch by flag, not by name                                                                                                                                                                                                          |
| `setDefault({ projectId, branchId })`             | `Branch`                                                           |                                                                                                                                                                                                                                                                    |
| `finalizeRestore({ projectId, branchId, name? })` | `void`                                                             | Commit a restore previewed with `snapshots.restore({ finalize: false })`                                                                                                                                                                                           |

Three modes: default compute, schema-only (`noCompute: true`), and create-plus-URI.

```ts
const { data: prod } = await neon.branches.getDefault({ projectId });

await neon.branches.create({
  projectId,
  name: "preview/pr-123",
  parent_id: prod?.id,
});

await neon.branches.create({
  projectId,
  name: "schema-only",
  parent_id: prod?.id,
  noCompute: true,
});

const { data, error } = await neon.branches.createAndConnect({
  projectId,
  name: "preview/pr-123-uri",
  parentId: prod?.id,
  compute: { minCu: 0.25, maxCu: 2 },
});
if (error) throw error;
const { connectionString } = data;
```

## neon.postgres

The Postgres data plane of a branch: compute endpoints, roles, databases, the Data API, and a connection-string helper. <small>REST: [Endpoints](/docs/reference/api/endpoints), [Branches](/docs/reference/api/branches), [Data API](/docs/reference/api/dataapi)</small>

| Method                     | Returns  | Arguments                                                                                                                                                                                                                                                                                    |
| -------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connectionString(params)` | `string` | `params`: `{ projectId, branchId?, endpointId?, databaseName?, roleName?, pooled? }`. Only `projectId` is required; branch defaults to the project default, endpoint to the read-write one, and role/database are auto-selected when the branch has exactly one. `pooled` defaults to `true` |

```ts
const { data: uri } = await neon.postgres.connectionString({ projectId });
```

### neon.postgres.endpoints

Compute endpoints, scoped to a project.

| Method                                   | Returns      | Arguments                                                                                                                                                              |
| ---------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list({ projectId })`                    | `Endpoint[]` |                                                                                                                                                                        |
| `listByBranch({ projectId, branchId })`  | `Endpoint[]` |                                                                                                                                                                        |
| `get({ projectId, endpointId })`         | `Endpoint`   |                                                                                                                                                                        |
| `create({ projectId, ... })`             | `Endpoint`   | Fields: `{ branch_id, type, autoscaling_limit_min_cu?, autoscaling_limit_max_cu?, suspend_timeout_seconds?, provisioner? }`. `type` is `"read_write"` \| `"read_only"` |
| `update({ projectId, endpointId, ... })` | `Endpoint`   |                                                                                                                                                                        |
| `delete({ projectId, endpointId })`      | `void`       |                                                                                                                                                                        |
| `start({ projectId, endpointId })`       | `Endpoint`   |                                                                                                                                                                        |
| `suspend({ projectId, endpointId })`     | `Endpoint`   |                                                                                                                                                                        |
| `restart({ projectId, endpointId })`     | `Endpoint`   |                                                                                                                                                                        |

### neon.postgres.roles

Postgres roles, scoped to a branch.

| Method                                             | Returns  | Arguments                                      |
| -------------------------------------------------- | -------- | ---------------------------------------------- |
| `list({ projectId, branchId })`                    | `Role[]` |                                                |
| `get({ projectId, branchId, roleName })`           | `Role`   |                                                |
| `create({ projectId, branchId, ... })`             | `Role`   | Fields: `{ name, no_login? }`                  |
| `delete({ projectId, branchId, roleName })`        | `void`   |                                                |
| `password({ projectId, branchId, roleName })`      | `string` | Reveals the current password                   |
| `resetPassword({ projectId, branchId, roleName })` | `Role`   | The returned `Role` carries the new `password` |

```ts
// Reveal a role's password, or rotate it
const { data: password } = await neon.postgres.roles.password({ projectId, branchId, roleName: "neondb_owner" });
const { data: role } = await neon.postgres.roles.resetPassword({ projectId, branchId, roleName: "neondb_owner" });
// role.password holds the new secret
```

### neon.postgres.databases

Databases, scoped to a branch.

| Method                                               | Returns      | Arguments                        |
| ---------------------------------------------------- | ------------ | -------------------------------- |
| `list({ projectId, branchId })`                      | `Database[]` |                                  |
| `get({ projectId, branchId, databaseName })`         | `Database`   |                                  |
| `create({ projectId, branchId, ... })`               | `Database`   | Fields: `{ name, owner_name }`   |
| `update({ projectId, branchId, databaseName, ... })` | `Database`   | Fields: `{ name?, owner_name? }` |
| `delete({ projectId, branchId, databaseName })`      | `void`       |                                  |

### neon.postgres.dataApi

The Neon Data API, scoped to a branch and database.

| Method                                               | Returns                 |
| ---------------------------------------------------- | ----------------------- |
| `get({ projectId, branchId, databaseName })`         | `DataApiResponse`       |
| `create({ projectId, branchId, databaseName, ... })` | `DataApiCreateResponse` |
| `update({ projectId, branchId, databaseName, ... })` | `void`                  |
| `delete({ projectId, branchId, databaseName })`      | `void`                  |

## neon.storage

Branch-scoped, S3-compatible object storage. `get` returns whether storage is enabled and the branch's S3 endpoint metadata; buckets and objects are nested underneath. <small>REST: [Storage](/docs/reference/api/storage), [Buckets](/docs/reference/api/buckets)</small>

| Method                         | Returns         |
| ------------------------------ | --------------- |
| `get({ projectId, branchId })` | `BranchStorage` |

### neon.storage.buckets

| Method                                        | Returns    | Arguments                                                                                 |
| --------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `list({ projectId, branchId })`               | `Bucket[]` |                                                                                           |
| `create({ projectId, branchId, ... })`        | `Bucket`   | Fields: `{ name, access_level? }`, where `access_level` is `"private"` \| `"public_read"` |
| `delete({ projectId, branchId, bucketName })` | `void`     |                                                                                           |

### neon.storage.objects

| Method                                                         | Returns                     | Arguments                                                                                                    |
| -------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `list({ projectId, branchId, bucketName, ...query })`          | `BucketObjectsListResponse` | `query`: `{ prefix?, delimiter?, cursor?, limit? }`. Returns one page of `folders`, `objects`, `next_cursor` |
| `get({ projectId, branchId, bucketName, objectKey })`          | `Blob`                      | Raw object bytes                                                                                             |
| `delete({ projectId, branchId, bucketName, objectKey })`       | `void`                      |                                                                                                              |
| `deleteByPrefix({ projectId, branchId, bucketName, prefix })`  | `{ deleted: number }`       | `prefix` must end with `/`                                                                                   |
| `presign({ projectId, branchId, bucketName, objectKey, ... })` | `PresignResponse`           | Fields: `{ operation: "upload" \| "download", content_type?, expires_in_seconds? }`                          |

```ts
// Upload via a presigned PUT
const { data: presign } = await neon.storage.objects.presign({
  projectId,
  branchId,
  bucketName: "avatars",
  objectKey: "user-1.png",
  operation: "upload",
  content_type: "image/png",
});
if (!presign) throw new Error("presign failed");

await fetch(presign.url, {
  method: "PUT",
  headers: { ...presign.headers, "Content-Length": String(bytes.length) },
  body: bytes,
});
```

## neon.functions

Branch-scoped Neon Functions. <small>REST: [Functions API](/docs/reference/api/functions)</small>

| Method                                       | Returns                                                   | Arguments                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list({ projectId, branchId, ...query })`    | [`Paginated`](#lazy-auto-paginated-lists)`<NeonFunction>` | `query`: `{ limit? }`                                                                                                                                                                                                                                                                                                                   |
| `get({ projectId, branchId, slug })`         | `NeonFunction`                                            |                                                                                                                                                                                                                                                                                                                                         |
| `update({ projectId, branchId, slug, ... })` | `NeonFunction`                                            | Fields: `{ name: string \| null }`. `null` clears the display name                                                                                                                                                                                                                                                                      |
| `delete({ projectId, branchId, slug })`      | `void`                                                    |                                                                                                                                                                                                                                                                                                                                         |
| `deploy({ projectId, branchId, slug, ... })` | `NeonFunctionDeployment`                                  | Multipart. Fields: `{ zip?: Blob \| File, runtime?: "nodejs24", environment?: string, config?: string }`. `environment` is a JSON-encoded `Record<string, string>` of write-only secrets, and `config` one of readable [config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables) (7.21.0 or later) |

```ts
// Deploy a bundled index.mjs inside a zip (first deploy must include the zip)
const zip = await Bun.file("bundle.zip").arrayBuffer();
const { data: deployment } = await neon.functions.deploy({
  projectId,
  branchId,
  slug: "api",
  zip: new File([zip], "bundle.zip", { type: "application/zip" }),
  runtime: "nodejs24",
});
// Poll neon.functions.get until current_deployment.status is "completed"
```

## neon.credentials

Branch-scoped credentials with explicit scopes. Secrets (`api_token`, `s3_secret_access_key`) are returned by `create`, `reveal`, and `rotate`. <small>REST: [Credentials API](/docs/reference/api/credentials)</small>

| Method                                     | Returns                    | Arguments                                                                                                                             |
| ------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `list({ projectId, branchId })`            | `CredentialMeta[]`         |                                                                                                                                       |
| `create({ projectId, branchId, ... })`     | `CreateCredentialResponse` | Fields: `{ name?, scopes, principal_type: "user" }`. Scopes: `storage:read`, `storage:write`, `ai_gateway:invoke`, `functions:invoke` |
| `reveal({ projectId, branchId, tokenId })` | `CredentialSecret`         |                                                                                                                                       |
| `rotate({ projectId, branchId, tokenId })` | `RotateCredentialResponse` |                                                                                                                                       |
| `revoke({ projectId, branchId, tokenId })` | `void`                     |                                                                                                                                       |

## neon.aiGateway

Branch-scoped AI Gateway endpoint metadata. <small>REST: [AI Gateway API](/docs/reference/api/ai-gateway)</small>

| Method                         | Returns           | Arguments                                                |
| ------------------------------ | ----------------- | -------------------------------------------------------- |
| `get({ projectId, branchId })` | `BranchAiGateway` | Returns 404 when AI Gateway is not enabled on the branch |

## neon.snapshots

Point-in-time snapshots, restore, and backup schedules. <small>REST: [Snapshots API](/docs/reference/api/snapshots)</small>

| Method                                      | Returns          | Arguments                                                                          |
| ------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------- |
| `list({ projectId })`                       | `Snapshot[]`     |                                                                                    |
| `create({ projectId, branchId, ... })`      | `Snapshot`       | Fields: `{ name?, timestamp?, lsn?, expiresAt? }`                                  |
| `update({ projectId, snapshotId, ... })`    | `Snapshot`       | Fields: `{ name? }`                                                                |
| `delete({ projectId, snapshotId })`         | `void`           |                                                                                    |
| `restore({ projectId, snapshotId, ... })`   | `Branch`         | Fields: `{ name?, targetBranchId?, finalize?, preview?, keepOnAbort? }`. See below |
| `getSchedule({ projectId, branchId })`      | `BackupSchedule` |                                                                                    |
| `setSchedule({ projectId, branchId, ... })` | `void`           |                                                                                    |

`restore` behaves differently depending on the target:

- As a new branch (no `targetBranchId`), it finalizes by default and is ready to use immediately.
- Onto an existing branch, it does not finalize by default, so you can preview first.
- Transaction-style with `preview`: it restores un-finalized, runs your callback against the restored branch, then commits if the callback returns `true` or aborts (deletes the preview branch) if `false`, unless `keepOnAbort` is set:

```ts
await neon.snapshots.restore({
  projectId,
  snapshotId,
  targetBranchId,
  preview: async (branch) => (await checks(branch)) === "ok", // true commits, false aborts
});
```

## neon.operations

Read operations and wait for them to finish. <small>REST: [Operations API](/docs/reference/api/operations)</small>

| Method                              | Returns                                                | Arguments                                             |
| ----------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| `list({ projectId })`               | [`Paginated`](#lazy-auto-paginated-lists)`<Operation>` |                                                       |
| `get({ projectId, operationId })`   | `Operation`                                            |                                                       |
| `waitFor({ operations }, options?)` | `void`                                                 | `options`: `{ pollIntervalMs?, timeoutMs?, signal? }` |

```ts
// Wait on operations from a raw call (or when readiness polling is off)
const { data } = await raw.createProjectBranch({
  client: neon.client,
  path: { project_id: projectId },
  body: { branch: { name: "wip" } },
});
const { error } = await neon.operations.waitFor({ operations: data!.operations }, { timeoutMs: 120_000 });
```

## neon.auth

Branch-scoped Managed Better Auth. The legacy project-scoped endpoints are deprecated and remain raw-only. <small>REST: [Authentication API](/docs/reference/api/auth)</small>

| Method                                       | Returns                             | Arguments                 |
| -------------------------------------------- | ----------------------------------- | ------------------------- |
| `get({ projectId, branchId })`               | `NeonAuthIntegration`               |                           |
| `create({ projectId, branchId, ... })`       | `NeonAuthCreateIntegrationResponse` | Enable the integration    |
| `disable({ projectId, branchId, ... })`      | `void`                              | Fields: `{ deleteData? }` |
| `updateConfig({ projectId, branchId, ... })` | `NeonAuthConfigResponse`            |                           |

### neon.auth.oauthProviders

OAuth providers (Google, GitHub, and others).

| Method                                             | Returns                   |
| -------------------------------------------------- | ------------------------- |
| `list({ projectId, branchId })`                    | `NeonAuthOauthProvider[]` |
| `add({ projectId, branchId, ... })`                | `NeonAuthOauthProvider`   |
| `update({ projectId, branchId, providerId, ... })` | `NeonAuthOauthProvider`   |
| `delete({ projectId, branchId, providerId })`      | `void`                    |

### neon.auth.trustedDomains

The redirect-URI whitelist.

| Method                                 | Returns                                |
| -------------------------------------- | -------------------------------------- |
| `list({ projectId, branchId })`        | `NeonAuthRedirectUriWhitelistDomain[]` |
| `add({ projectId, branchId, ... })`    | `void`                                 |
| `delete({ projectId, branchId, ... })` | `void`                                 |

### neon.auth.users

| Method                                                   | Returns                          |
| -------------------------------------------------------- | -------------------------------- |
| `create({ projectId, branchId, ... })`                   | `NeonAuthCreateNewUserResponse`  |
| `delete({ projectId, branchId, authUserId })`            | `void`                           |
| `updateRole({ projectId, branchId, authUserId, roles })` | `UpdateNeonAuthUserRoleResponse` |

## neon.consumption

Cursor-paginated billing metrics. Each method takes `{ from, to, granularity, org_id, project_ids? }`, where `from`/`to` are ISO timestamps, `granularity` is `"hourly"` \| `"daily"` \| `"monthly"`, and `org_id` names the org to report on; `perBranchV2` also requires `project_ids`. `org_id` defaults to the client `orgId` when set. Consumption requires a Scale plan or above. <small>REST: [Consumption API](/docs/reference/api/consumption)</small>

| Method                | Returns                                                                     |
| --------------------- | --------------------------------------------------------------------------- |
| `perProject(query)`   | [`Paginated`](#lazy-auto-paginated-lists)`<ConsumptionHistoryPerProject>`   |
| `perProjectV2(query)` | [`Paginated`](#lazy-auto-paginated-lists)`<ConsumptionHistoryPerProjectV2>` |
| `perBranchV2(query)`  | [`Paginated`](#lazy-auto-paginated-lists)`<ConsumptionHistoryPerBranchV2>`  |

```ts
// Stream every project's daily usage across a range
for await (const project of neon.consumption.perProject({
  from: "2026-06-01T00:00:00Z",
  to: "2026-06-30T00:00:00Z",
  granularity: "daily",
  org_id: "org-...", // the org to report on; consumption requires a Scale plan or above
})) {
  console.log(project);
}
```

## neon.apiKeys

Manage account-level API keys. <small>REST: [API Keys API](/docs/reference/api/api-keys)</small>

| Method                | Returns                     | Arguments                     |
| --------------------- | --------------------------- | ----------------------------- |
| `list()`              | `ApiKeysListResponseItem[]` |                               |
| `create({ keyName })` | `ApiKeyCreateResponse`      | The `key` token is shown once |
| `revoke({ keyId })`   | `ApiKeyRevokeResponse`      |                               |

## neon.regions / neon.user

Active regions and the current account. <small>REST: [Regions](/docs/reference/api/regions), [Users](/docs/reference/api/users)</small>

| Method                 | Returns                   |
| ---------------------- | ------------------------- |
| `regions.list()`       | `RegionResponse[]`        |
| `user.me()`            | `CurrentUserInfoResponse` |
| `user.organizations()` | `Organization[]`          |

## Upgrading from v4

`@neon/sdk` v5 introduced one breaking change that runs through every namespace: resource methods take a **single named-parameter object** instead of positional arguments. Path selectors and input fields are merged into one flat object, followed by the same optional call-options argument.

```ts
// v4 (positional)
await neon.branches.get(projectId, branchId);
await neon.postgres.roles.password(projectId, branchId, "neondb_owner");
await neon.storage.objects.presign(projectId, branchId, "avatars", "user-1.png", {
  operation: "upload",
});

// v5 and later (named parameters)
await neon.branches.get({ projectId, branchId });
await neon.postgres.roles.password({ projectId, branchId, roleName: "neondb_owner" });
await neon.storage.objects.presign({
  projectId,
  branchId,
  bucketName: "avatars",
  objectKey: "user-1.png",
  operation: "upload",
});
```

The `{ pooled }` option on `projects.createAndConnect` and `branches.createAndConnect`, and the `operations` argument to `operations.waitFor`, also move into the params object. `postgres.connectionString` and the `consumption.*` methods were already object-shaped and are unchanged.

v7 is the current major. It removes snapshot slugs: `snapshots.create` no longer takes `slug`, and snapshots resolve by ID or unique name. v6 extended the triggers surface (`storage_object_created` alongside `schedule`). Neither changes the named-parameter shape introduced in v5.

## neon.request

`neon.request` calls any Neon API route with the client's auth, deadline, retries, and typed errors. Use it for a route that no namespace on this page wraps, or when you only know the route at runtime. It never polls operations, so it returns as soon as the API responds.

| Method                                     | Returns                                                                                            |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `request({ method, path, query?, body? })` | The response body as `data`: parsed JSON, the text of a non-JSON body, or `null` for an empty body |

`method` is `GET`, `POST`, `PUT`, `PATCH`, or `DELETE`. `path` is relative to `baseUrl`, with every `{placeholder}` replaced by a real value. Put query parameters in `query`, and `body` is sent as JSON. The SDK refuses a path that keeps a placeholder, contains `?` or `#`, or has an empty, `.`, `..`, or encoded-slash segment. A refused path produces a `NeonClientError` before any request goes out. Errors follow the client's `throwOnError` setting.

```ts
const { data, error } = await neon.request({
  method: "GET",
  path: "/projects/cool-forest-12345678",
});
```

The `parseApiPath(path)` export applies the same path check, for callers that add their own rules. It returns `{ data }` with the decoded path segments, or `{ error }` with a `NeonClientError` for a refused path.

### @neon/sdk/openapi

The `@neon/sdk/openapi` subpath works with the released Neon OpenAPI spec as data. Use it to find a route and check its fields before you send it with `neon.request`. The [`neon api`](/docs/cli/api) command uses the same functions for `--list` and `--describe`.

| Export                                        | Returns                                                                                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetchOpenApiSpec({ url?, fetch?, signal? })` | The spec from `https://neon.com/api_spec/release/v2.json` by default. Throws on a network error, a 10-second timeout, a non-2xx status, or a body without `paths` |
| `listEndpoints(spec)`                         | Every route as `{ method, path, summary, operationId, tags }`, sorted by path and then method                                                                     |
| `searchEndpoints(spec, query, { limit? })`    | Matching routes, best match first. `limit` defaults to 10                                                                                                         |
| `describeEndpoint(spec, path, method)`        | The route's path, query, header, and body fields. Body fields use dotted names, such as `branch.name`. Throws `EndpointNotFoundError` when no route matches       |

```ts
import { describeEndpoint, fetchOpenApiSpec } from "@neon/sdk/openapi";

const spec = await fetchOpenApiSpec();
const { fields } = describeEndpoint(spec, "/projects/cool-forest-12345678/branches", "POST");
```

A concrete path such as `/projects/cool-forest-12345678/branches` matches the spec's `{project_id}` template.

## Raw layer

Anything not wrapped above is available as a raw, 1:1 function. Pass `neon.client` to reuse the client's auth and base URL:

```ts
import { raw } from "@neon/sdk";
// or, for guaranteed tree-shaking: import { getProjectBranchSchema } from "@neon/sdk/raw";

const { data, error } = await raw.getProjectBranchSchema({
  client: neon.client,
  path: { project_id, branch_id },
  query: { db_name: "neondb" }, // db_name is required
});
```

The raw layer speaks the same result contract as the ergonomic client: `{ data, error }` by default, or the bare resource (throwing the typed `NeonError`) with `throwOnError: true`. There is no `responseStyle` switch. Every request, response, and error type is re-exported flat from `@neon/sdk` for `import type { Project, Branch }` and the rest.

## How this SDK is built

The raw layer and all request, response, and error types are generated from the [Neon OpenAPI spec](/api_spec/release/v2.json) using [`@hey-api/openapi-ts`](https://heyapi.dev). The ergonomic namespaces documented above are hand-written on top of that generated layer. When the API adds an endpoint, it appears in the raw layer automatically; the namespace wrappers are added deliberately. The source lives in [`neondatabase/neon-pkgs`](https://github.com/neondatabase/neon-pkgs/tree/main/packages/sdk).
