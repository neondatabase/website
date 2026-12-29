---
title: 'Neon CLI command: functions'
subtitle: 'Create, deploy, list, inspect, and delete Neon Functions, and manage their custom domains'
summary: >-
  The Neon CLI `neon functions` command manages Neon Functions on a branch: create
  functions from Function Registry templates, deploy, list, get, and delete functions,
  and register and manage their custom domains with the `domains` subcommands.
enableTableOfContents: true
redirectFrom:
  - /docs/cli/function
updatedOn: '2026-12-29T22:00:56.601Z'
---

The `functions` command manages [Neon Functions](/docs/compute/functions/overview) on a branch. This is the command reference; for the full deployment workflow, see [Deploy functions](/docs/compute/functions/deploy). To run functions locally, see [`neon dev`](/docs/cli/dev). To add a function from a template, see [Use function templates](/docs/compute/functions/templates).

<CliSubcommands command="functions" />

## neon functions add (#add)

Adds a function to your project and declares it in `neon.ts`, creating the file if needed. The function starts as an empty handler, from a [Function Registry template](/functions/templates), or from your own code. `neon functions add` is the same command. It makes no Neon API calls, so it doesn't need a project or a signed-in session.

<CliUsage command="functions add" />

<CliOptions command="functions add" />

The argument is the name of the function: 1 to 20 lowercase letters and digits. In a terminal, the command asks whether to start from an empty handler or from a template, and it asks for the name if you leave it out:

```bash
neon functions add hello
```

```text filename="Output"
? What should hello start from? › - Use arrow-keys. Return to submit.
❯   Empty handler
    From a template
```

`--yes` skips the questions. It adds an empty handler, uses a template's recommended operations, and installs the packages the function needs. CI, a run without a terminal, and `-o json` behave the same. Pass `--no-install` to skip the install.

```bash
neon functions add hello --yes
```

```text filename="Output"
Adding an empty handler called hello. If you wanted a template, remove hello from neon.ts, then run: neon functions add hello --template <id>
Created functions/hello.ts.
Created neon.ts: added functions.hello.
Installing @neon/config, @neon/env with npm…
Next: `neon dev` to run it locally, `neon config apply` to deploy.
```

### Add a function from a template (#add-template)

Pass a template ID as `--template`. `neon functions add --help` and [`neon functions templates list`](#templates-list) show the IDs.

```bash
neon functions add hello --template basic
```

```text filename="Output"
Fetching template "basic" from the Function Registry…

Function created.
-----------------

  Template   Basic function (Neon)
  Function   hello
  Directory  functions/hello
  Config     neon.ts updated: added functions.hello

Next:
  neon dev
  neon config apply
```

The command writes the template's files to `functions/<name>/`. It also turns on any services the template needs, such as AI Gateway, and adds the template's buckets and Function Triggers. It only turns services on, and it keeps any bucket or trigger your `neon.ts` already declares. Without a terminal, you can leave out the name. It's then the template ID with everything except lowercase letters and digits removed, so `neon functions add --template context-dev` writes to `functions/contextdev/`.

A `router` template becomes one function, with a generated `index.ts` that routes each URL path to an operation. A `separate` template declares one function per operation under names the template sets, so the name you pass only renames the directory.

If the template needs environment variables, the command declares them in `neon.ts` and adds their names, without values, to `.env.example`. Set the values in `.env.local`, which `neon dev` loads automatically, and deploy with `neon deploy --env .env.local`. The `Next:` list may print `neon config apply` instead, which does the same thing as `neon deploy`.

Pass `--no-add-to-config` to leave `neon.ts` alone. The command then prints how to run and deploy the function without it.

Templates live in [`registry/`](https://github.com/neondatabase/examples/tree/main/registry) in `neondatabase/examples`. Set `NEON_FUNCTION_REGISTRY_DIR` to a local copy of that directory to install templates you're developing. See [Test a template locally](/docs/compute/functions/registry#test-your-template-locally).

### Add your own code (#add-source)

`--source` declares a handler file or an existing Node or Python project. For how the CLI reads a Python project, see [Add a Python function](/docs/compute/functions/python#add-a-python-function).

```bash
neon functions add api --source ./api
```

[`neon config add function`](/docs/cli/config#add-function) does the same.

### Changes in Neon CLI 10.0.0 (#add-10)

Before Neon CLI 10.0.0, `neon functions new <template>` installed a template and `--slug` set its name. Both are gone:

| Before 10.0.0                               | 10.0.0 and later                            |
| ------------------------------------------- | ------------------------------------------- |
| `neon functions add basic --template basic` | `neon functions add basic --template basic` |
| `neon functions add hello --template basic` | `neon functions add hello --template basic` |

## neon functions templates (#templates)

Browse the templates at [neon.com/functions/templates](/functions/templates). For the end-to-end workflow, see [Use function templates](/docs/compute/functions/templates). The live catalog is [registry.json](https://neon.com/functions/registry/registry.json). To contribute your own, see [Contribute a function template](/docs/compute/functions/registry).

<CliSubcommands command="functions templates" anchorParts="templates" />

### neon functions templates list (#templates-list)

Lists the templates you can pass to [`neon functions add --template`](#add-template).

<CliUsage command="functions templates list" />

<CliOptions command="functions templates list" />

```bash
neon functions templates list
```

```text filename="Output"
ID           Title                 Provider     Description
basic        Basic function        Neon         A minimal Neon Function with a JSON response.
context-dev  Context.dev web data  Context.dev  Search the web and news, read pages, answer questions, and retrieve brand data with Context.dev.
```

## neon functions deploy (#deploy)

Deploys a function from a local directory or entry file. The `<slug>` is the permanent function identifier: 1 to 20 lowercase letters and digits (`^[a-z0-9]{1,20}$`).

<CliUsage command="functions deploy" />

<CliOptions command="functions deploy" />

By default, `deploy` waits until the deployment finishes building (`--wait=true`), which is the predictable path for scripts and CI. Use `--no-wait` to return immediately after triggering the deployment.

By default, `deploy` bundles your `--src` with esbuild before uploading. Pass `--no-bundle` to skip bundling and deploy a prebuilt source instead: the directory root (or the file you point at) must be named or contain `index.mjs` or `index.js`. This is useful when you run your own build step and want to ship the output as-is.

Deploy a function from an entry file:

```bash
neon functions deploy hello --src functions/hello.ts
```

```text filename="Output"
Function deployment triggered for function hello.
Function hello
URL            https://br-cool-darkness-123456-hello.compute.c-1.us-east-2.aws.neon.tech/
Deployment ID  1
Status         completed
Runtime        nodejs24
Memory         2048 MiB
Created At     2026-06-12T00:14:58.044690Z
```

Deploy with environment variables and wait for the build. `--env` sets a write-only secret, and `--config-var` (Neon CLI 9.20.0 or later) a config variable whose value you can read back:

```bash shouldWrap
neon functions deploy hello --src functions/hello.ts --env RESEND_API_KEY=re_... --config-var LOG_LEVEL=info --wait
```

An empty value deletes a variable: `--env KEY=` deletes a secret, and `--config-var KEY=` a config variable. A secret can't become a config variable in one deploy: delete it with `--env KEY=` first. See [Secrets and config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables).

## neon functions list (#list)

Lists the functions on the branch.

<CliUsage command="functions list" />

<CliOptions command="functions list" />

```bash
neon functions list
```

```text filename="Output"
Slug   Name   Status     URL                                                                         Created At
hello  hello  completed  https://br-cool-darkness-123456-hello.compute.c-1.us-east-2.aws.neon.tech/  2026-06-12T00:14:57.942988Z
```

List with full deployment details for scripts and agents:

```bash
neon functions list --output json
```

<details>
<summary>Show output</summary>

```json
[
  {
    "id": "hello",
    "slug": "hello",
    "name": "hello",
    "invocation_url": "https://br-cool-darkness-123456-hello.compute.c-1.us-east-2.aws.neon.tech/",
    "current_deployment": {
      "id": 1,
      "status": "completed",
      "memory_mib": 2048,
      "runtime": "nodejs24",
      "created_at": "2026-06-12T00:14:58.044690Z"
    },
    "active_deployment": {
      "id": 1,
      "status": "completed",
      "memory_mib": 2048,
      "runtime": "nodejs24",
      "created_at": "2026-06-12T00:14:58.044690Z"
    },
    "created_at": "2026-06-12T00:14:57.942988Z"
  }
]
```

</details>

## neon functions get (#get)

Shows a function's details.

<CliUsage command="functions get" />

<CliOptions command="functions get" />

```bash
neon functions get hello
```

```text filename="Output"
Function
Slug        hello
Name        hello
URL         https://br-cool-darkness-123456-hello.compute.c-1.us-east-2.aws.neon.tech/
Created At  2026-06-12T00:14:57.942988Z

Deployment (current, active)
Deployment ID  1
Status         completed
Runtime        nodejs24
Memory         2048 MiB
Created At     2026-06-12T00:14:58.044690Z
```

Add `--list-env-variables` to list the deployment's variables with their type, `secret` or `config`, and each config variable's value (Neon CLI 9.19.0 or later):

```text filename="Output"
Environment
Name            Type    Value
LOG_LEVEL       config  info
RESEND_API_KEY  secret
```

## neon functions delete (#delete)

Deletes a function on the branch.

<CliUsage command="functions delete" />

<CliOptions command="functions delete" />

```bash
neon functions delete hello
```

```text filename="Output"
Function hello deleted from branch br-cool-darkness-123456
```

## neon functions domains (#domains)

Manage custom domains for functions on the branch.

<CliSubcommands command="functions domains" anchorParts="domains" />

### neon functions domains list (#domains-list)

Lists the custom domains registered on the branch.

<CliUsage command="functions domains list" />

<CliOptions command="functions domains list" />

```bash
neon functions domains list
```

The default table shows the domain, target function, and CNAME target. To inspect DNS and routing status, use JSON output:

```bash
neon functions domains list --output json
```

```json filename="Output"
[
  {
    "domain": "docs.example.com",
    "entity_type": "function",
    "entity_id": "hello",
    "cname_target": "fn-custom-domains.us-east-2.aws.neon.tech",
    "status": "active",
    "dns_status": "ok",
    "binding_status": "present",
    "status_reason": ""
  }
]
```

An `active` status confirms that DNS, CAA authorization, and routing are ready. Verify the domain with an HTTPS request because certificate issuance isn't included in this status.

### neon functions domains register (#domains-register)

Points a domain you already own at a function on the branch. Both `--slug` and the domain are required. The command prints a CNAME target; create a CNAME record for the domain at your DNS provider pointing at that target. See [Custom domains](/docs/compute/functions/custom-domains) for DNS, CAA, and TLS details.

<CliUsage command="functions domains register" />

<CliOptions command="functions domains register" />

```bash
neon functions domains register docs.example.com --slug hello
```

### neon functions domains delete (#domains-delete)

Deletes a custom domain from the branch.

<CliUsage command="functions domains delete" />

<CliOptions command="functions domains delete" />

```bash
neon functions domains delete docs.example.com
```

Routing changes are eventually consistent, so the custom URL can continue reaching the function briefly after deletion. Deleting a function doesn't delete its custom-domain registration; delete the domain separately.
