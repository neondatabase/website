---
title: Deploy and manage Neon Functions
subtitle: CLI and API reference for deploying and managing Neon Functions.
summary: >-
  Reference for deploying Neon Functions with neon deploy, neon functions
  deploy, or the Neon API, including flags, deployment states, and slug rules.
  Also covers deploying a function from a Neon Function Registry template,
  checking status, listing functions, and deleting them.
enableTableOfContents: true
updatedOn: '2027-01-01T15:59:51.758Z'
---

## Deploy with `neon.ts`

If your project has a [`neon.ts`](/docs/reference/neon-ts) config, this is the recommended way to deploy. `neon deploy` reads the config and applies the entire branch policy in one step: services, per-branch tuning, and every function it declares:

```bash
neon deploy
```

| Flag                | Default                   | Description                                                                                          |
| ------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `--config`          | next to `.neon`, else cwd | Path to the `neon.ts` policy                                                                         |
| `--env`             | (none)                    | Path to a `.env` file loaded before `neon.ts` is evaluated, so function `env` values resolve from it |
| `--env-pull`        | `true`                    | Pull the branch's env vars into a local `.env` after a successful apply (`--no-env-pull` to skip)    |
| `--branch`          | linked branch             | Target branch ID or name                                                                             |
| `--project-id`      | linked project            | Project ID                                                                                           |
| `--update-existing` | `false`                   | Override branch settings without asking and resend declared Auth secrets that Neon masks             |
| `--allow-protected` | `false`                   | Apply to a branch marked protected on Neon without asking                                            |
| `--yes`, `-y`       | `false`                   | Approve overrides and protected branch changes without forcing a resend of masked Auth secrets       |

In a terminal, `neon deploy` asks before it overrides branch settings or applies to a protected branch. In CI, or anywhere without a terminal, it stops and names the flag to pass instead. `neon deploy` waits for each function's build to finish before it returns; pass `--no-wait` to return once each deployment is accepted. `neon deploy` is an alias for `neon config apply`. To preview what a deploy would change without applying it, run `neon config plan`.

You can declare scheduled [Function Triggers](/docs/compute/functions/triggers/schedule) and [custom domains](/docs/compute/functions/custom-domains) in the same `neon.ts` config, so they deploy alongside the function.

Note that `--env` here takes a path to a `.env` file. The `--env` flag on `neon functions deploy` below takes `KEY=VALUE` pairs instead.

## Deploy with `neon functions deploy`

To deploy one function directly from its flags, use `neon functions deploy`. It never reads `neon.ts`, so it behaves the same with or without one:

```bash shouldWrap
neon functions deploy <slug> [--src <dir-or-entry-file>] [--env KEY=VALUE] [--config-var KEY=VALUE] [--wait]
```

By default, the CLI bundles your source with esbuild, zips the output, and uploads it. For a Python function, it packages your uv project instead. See [Python functions](/docs/compute/functions/python#deploy). Pass `--no-bundle` to skip esbuild and ship a prebuilt source as-is. The first deploy creates the function; subsequent deploys update it. See the [neon functions reference](/docs/cli/functions) for the full command surface.

<Admonition type="note" title="esbuild not found">
The `neon` CLI ships `esbuild` for most platforms. If bundling fails with an `esbuild not found` error, install it (`npm install -g esbuild`) or set `NEON_ESBUILD_PATH` to an esbuild binary. `NEON_ESBUILD_PATH` is read by the CLI's own bundler, not by `buildFunctionBundle` in [`@neon/config-runtime`](/docs/reference/config-runtime#function-bundling); when calling that package directly, pass a custom `bundleFunction` instead.
</Admonition>

| Flag                     | Default                 | Description                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--src`                  | `.` (current directory) | Function source: a directory containing `index.ts`, `index.js`, or `index.mjs` (the first match is the entry), or a path to the entry file. For `python314`, a uv project directory with `pyproject.toml` and `uv.lock`. If you omit `--src`, pass at least one other option (`--env`, `--config-var`, `--runtime`, `--entrypoint`, `--build`, or `--no-bundle`). A bare `neon functions deploy <slug>` fails |
| `--env KEY=VALUE`        | (none)                  | Set a write-only secret. Repeatable. Stored with the deployment. Takes `KEY=VALUE` pairs, not a `.env` file path like `neon deploy --env`                                                                                                                                                                                                                                                                     |
| `--config-var KEY=VALUE` | (none)                  | Set a config variable, whose value you can read back. Repeatable. See [Secrets and config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables)                                                                                                                                                                                                                              |
| `--runtime`              | `nodejs24`              | Function runtime: `nodejs24` or `python314`. A function's runtime can't change after its first deployment                                                                                                                                                                                                                                                                                                     |
| `--entrypoint`           | `main:app`              | `python314` only. The ASGI app as `module:attr`, such as `mysite.asgi:application`                                                                                                                                                                                                                                                                                                                            |
| `--build`                | (none)                  | `python314` only. A shell command run in a copy of `--src` before packaging, such as `python manage.py collectstatic --noinput`                                                                                                                                                                                                                                                                               |
| `--branch`               | linked branch           | Target branch. Defaults to the branch in `.neon`                                                                                                                                                                                                                                                                                                                                                              |
| `--wait`                 | `true`                  | Poll until `completed` or `failed`, up to 10 minutes                                                                                                                                                                                                                                                                                                                                                          |
| `--no-bundle`            | off (bundles)           | Skip esbuild and zip a prebuilt source as-is. The directory root, or the file you point at, must be `index.mjs` or `index.js` (TypeScript can't ship unbundled). Use it when you run your own build step                                                                                                                                                                                                      |

**Examples:**

```bash
neon functions deploy hello --src functions/hello.ts
```

```bash
neon functions deploy hello --src . --env RESEND_API_KEY=re_...
```

```bash
neon functions deploy hello --src functions/hello.ts --branch feat/my-feature
```

The CLI doesn't support a deploy without code. Every `neon functions deploy` call bundles (or, for Python, packages) and uploads source, whether you pass `--src` or let it default to the current directory, so there's no way to change just an environment variable without also pointing at valid source, as in the example above.

For a deploy that skips bundling and updates only the environment, use [the API](#deploy-with-the-api), which accepts updates without a `zip`.

## Deploy with the API

Build a ZIP of the function, then POST it to the deploy endpoint. For a Node.js function, bundle with esbuild and zip the output, as shown below. For a Python function, build the archive with [`buildFunctionBundle`](#build-a-python-archive) instead.

**1. Bundle:**

```bash shouldWrap
esbuild functions/hello.ts --bundle --platform=node --target=node24 --format=esm \
  --banner:js="import{createRequire as ___cr}from'module';import{fileURLToPath as ___f}from'url';import{dirname as ___d}from'path';const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(__filename);" \
  --outfile=dist/index.mjs
```

<Admonition type="note">
`--format=esm` is required: esbuild doesn't infer ESM output from the `.mjs` extension alone, and without it the runtime fails with `module is not defined in ES module scope`. The `--banner` line restores `require`, `__filename`, and `__dirname` for bundled CommonJS dependencies that reference them internally (as `pg` does); without it, the runtime fails with `Dynamic require of "<module>" is not supported`. `buildFunctionBundle` below applies the same banner automatically.
</Admonition>

**2. Zip:**

```bash
zip -j function.zip dist/index.mjs
```

For a Node.js function, the archive's entry file must be named `index.mjs` or `index.js`; the runtime looks for those names.

From Node.js, `buildFunctionBundle` from [`@neon/config-runtime`](/docs/reference/config-runtime#function-bundling) does both steps in one call and produces exactly the archive the deploy endpoint expects. See the [`@neon/config-runtime` reference](/docs/reference/config-runtime) for the rest of that package's programmatic API (`inspect`, `plan`, `apply`), useful for calling a deploy from a custom CI step instead of the CLI:

```ts
import { buildFunctionBundle } from "@neon/config-runtime/v1";

const zip = await buildFunctionBundle({
  slug: "hello",
  name: "My first function",
  source: "./functions/hello.ts",
  env: {},
  runtime: "nodejs24",
  bundler: "esbuild",
});
```

<a id="build-a-python-archive"></a>

For a Python function, call `buildFunctionBundle` with `runtime: "python314"` and the app's `entrypoint`. It packages the uv project the same way `neon deploy` does: it installs the locked dependencies for Linux arm64 and records the entrypoint in the archive. Python bundling needs `@neon/config-runtime` 1.16.0 or later. Send the result with `runtime=python314`:

```ts
import { buildFunctionBundle } from "@neon/config-runtime/v1";

const zip = await buildFunctionBundle({
  slug: "api",
  name: "My Python function",
  source: "./functions/api",
  env: {},
  runtime: "python314",
  entrypoint: "main:app",
  bundler: "esbuild",
});
```

**3. Deploy:**

```bash shouldWrap
curl -X POST \
  "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/functions/{slug}/deployments" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -F "zip=@function.zip" \
  -F 'environment={"MY_SECRET":"value"}' \
  -F 'config={"LOG_LEVEL":"info"}'
```

| Field         | Type   | Required          | Description                                                                                                                                                                                                                                                                                          |
| ------------- | ------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zip`         | binary | When code changes | ZIP of the bundled function. Omit only to update `environment` or `config` on an existing deployment                                                                                                                                                                                                 |
| `runtime`     | string | No                | `nodejs24` or `python314`. A new function without it runs on `nodejs24`, and an existing one keeps its runtime. Naming a different runtime than an existing function's is refused. For an account `python314` isn't enabled for, the deploy returns 403 with the code `function_runtime_unavailable` |
| `environment` | string | No                | JSON-encoded string-to-string map of secrets. Their values are never returned                                                                                                                                                                                                                        |
| `config`      | string | No                | JSON-encoded string-to-string map of config variables. Their values are returned                                                                                                                                                                                                                     |

The deploy endpoint accepts `multipart/form-data`. Use a `zip` part for code deploys, and a single `environment` part and a single `config` part, each containing a JSON-encoded map; don't send bracketed fields such as `environment[KEY]=value`. Both maps patch the function's existing variables: an empty value deletes a variable, and names you leave out carry over. Delete a secret through `environment` and a config variable through `config`; the other map returns `400`. A name can't be in both maps, and `config` can't name a variable that's currently a secret (`409 secret_reclassified`); see [Secrets and config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables). The response lists every variable name in `environment`, the secret names in `secrets`, and each config variable and its value in `config`. The first deployment for a function must include `zip`; later deployments can omit it when only variables or the runtime change.

The API returns immediately for code deploys. Poll the get endpoint (see [Check status](#check-status)) until the deployment completes. Deployments without `zip` can complete synchronously because they reuse the latest bundle. Builds have an absolute 5-minute budget from the time the deploy is accepted; if the build can't complete within that window, the deployment fails.

### Deploy with `@neon/sdk`

The [`@neon/sdk`](https://www.npmjs.com/package/@neon/sdk) client includes a `neon.functions` namespace for branch-scoped function management. The `config` field needs `@neon/sdk` 7.21.0 or later:

```ts
import { createNeonClient } from '@neon/sdk';
import { readFile } from 'node:fs/promises';

const neon = createNeonClient({ apiKey: process.env.NEON_API_KEY! });
const projectId = process.env.NEON_PROJECT_ID!;
const branchId = process.env.NEON_BRANCH_ID!;
const zipBytes = await readFile('function.zip');

const { data: deployment } = await neon.functions.deploy({
  projectId,
  branchId,
  slug: 'hello',
  zip: new File([zipBytes], 'function.zip', { type: 'application/zip' }),
  runtime: 'nodejs24',
  environment: JSON.stringify({ MY_SECRET: 'value' }),
  config: JSON.stringify({ LOG_LEVEL: 'info' }),
});
```

`neon.functions.deploy` uses the same multipart API fields as the raw endpoint. `list`, `get`, `update`, and `delete` are also available under `neon.functions`.

## Deploy a function from a template

A function template adds a ready-made function to your project. Browse the catalog at [neon.com/functions/templates](/functions/templates), then add one with [`neon functions new`](/docs/cli/functions#new):

```bash
neon functions new basic   # writes functions/basic/ and declares it in neon.ts
```

From there, it deploys like any other function. Some templates also need services such as AI Gateway or Object Storage enabled first. For the full workflow, see [Use function templates](/docs/compute/functions/templates).

## Slugs

The slug is assigned at first deploy: either the key in `neon.ts` or the positional argument to `neon functions deploy`. It becomes part of the invocation URL and can't be changed afterward. Slugs must match `^[a-z0-9]{1,20}$`: lowercase letters and digits only, 1 to 20 characters, no hyphens.

## Deployment states

| State       | Meaning                                 |
| ----------- | --------------------------------------- |
| `pending`   | Queued, not yet building                |
| `building`  | Source is being compiled and bundled    |
| `completed` | Function is live and accepting requests |
| `failed`    | Build or deployment error               |

When you redeploy a function, the previous version can keep answering some requests for up to about a minute after the new deployment reaches `completed`. During that window, requests can reach either version. If a change has to take effect at a known time, such as rotating a secret the function checks, wait a minute after the deploy before you rely on it.

## Manage functions

### Check status

<Tabs labels={["CLI", "API"]}>
<TabItem>

```bash
neon functions get hello
```

</TabItem>
<TabItem>

```text shouldWrap
GET /projects/{project_id}/branches/{branch_id}/functions/{slug}
```

</TabItem>
</Tabs>

The output includes the function's public URL (`URL` in the CLI table, `invocation_url` in JSON and the API):

```
https://<branch_id>-<slug>.compute.<cell>.us-east-2.aws.neon.tech/
```

### List functions

<Tabs labels={["CLI", "API"]}>
<TabItem>

```bash
neon functions list
```

</TabItem>
<TabItem>

```text shouldWrap
GET /projects/{project_id}/branches/{branch_id}/functions
```

</TabItem>
</Tabs>

### Delete a function

<Tabs labels={["CLI", "API"]}>
<TabItem>

```bash
neon functions delete hello
```

</TabItem>
<TabItem>

```text shouldWrap
DELETE /projects/{project_id}/branches/{branch_id}/functions/{slug}
```

</TabItem>
</Tabs>

#### Functions and branches

A child branch inherits its parent's functions as they are when the branch is created. They appear in the child's function list and serve from the child's own branch-specific URLs, against the child's data. Later deploys on the parent don't update existing child branches.

Deletion is branch-local. Deleting an inherited function on a child branch removes it from that branch only; the parent and any sibling branches keep their copies. Deleting a function on the parent doesn't remove copies already inherited by existing child branches.

<NeedHelp/>
