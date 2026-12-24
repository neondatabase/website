---
title: neon.ts
subtitle: Configuration as code for your Neon project.
summary: >-
  neon.ts declares which Neon services exist on a project and how each branch is
  configured. Use it for branch policy alone, or add services like
  Functions, Object Storage, and AI Gateway. Works with neon deploy, neon dev,
  and neon checkout.
enableTableOfContents: true
redirectFrom:
  - /docs/compute/functions/reference/neon-ts
updatedOn: '2026-12-24T02:28:39.739Z'
---

`neon.ts` is a TypeScript config file you commit to your repository. It declares which Neon services exist on your project and how each branch is configured.

Specifically:

- **Declares services**: which Neon services (`auth`, `dataApi`, `search`, `aiGateway`, `functions`, `buckets`, and `preview.realtime`) exist on the project and are available on every branch.
- **Configures branches**: optional per-branch tuning (TTLs, compute sizing, protected status) via a `branch` closure.

Services and branch policy are independent. Use one, the other, or both.

The fastest way to create a `neon.ts` is [`neon config init`](/docs/cli/config#init), which scaffolds a starter policy and installs the config packages. To set it up by hand instead, install the package:

```bash
npm install @neon/config
```

`@neon/config` provides `defineConfig` and is all you need to author a `neon.ts`; you apply it with `neon deploy`. Two optional packages extend it:

- [`@neon/env`](#type-safe-environment-variables): type-safe access to the injected variables.
- [`@neon/config-runtime`](/docs/reference/config-runtime): run the `inspect` / `plan` / `apply` logic yourself instead of through the CLI.

The package [source is on GitHub](https://github.com/neondatabase/neon-pkgs/tree/main/packages/config).

`neon.ts` is declarative: it describes the policy but doesn't apply it. `neon deploy` (an alias for `neon config apply`) applies it to the linked branch. It provisions or updates the declared services, applies your branch tuning, and pulls the branch's variables into your env file (`.env` if one exists in your project directory, otherwise `.env.local`). Run it whenever you change `neon.ts`.

Link your working directory to a Neon project before using `neon.ts` commands:

```bash
neon link
```

## Config structure

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Services: what exists on every branch
  auth: true,

  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
```

`defineConfig` takes two optional parts:

- **Static fields** (`auth`, `dataApi`, `search`, `aiGateway`, `functions`, `buckets`, `preview.realtime`): declare which services exist. Same set on every branch.
- **`branch` closure**: receives a read-only `BranchTarget` and returns per-branch tuning. It can adjust settings, but can't add or remove services.

## Services

Declare services as top-level keys in `defineConfig`; declare only the ones you use. Every branch always has Postgres, so `DATABASE_URL` is injected without being declared here. After `neon deploy`, `neon env pull` writes any injected URLs and credentials to your env file (`.env` if one exists in your project directory, otherwise `.env.local`) automatically.

To add any of these to an existing `neon.ts` without editing the file by hand, use [`neon config add`](/docs/cli/config#add); for a function it also creates the handler file.

| Field              | Values / type                                      | Default | What it enables                                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`             | `true`, `false`, [`AuthConfig`](#auth)             | `false` | [Managed Better Auth](/docs/auth/overview). Injects `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`                                                                                                                                                           |
| `dataApi`          | `true`, `false`, [`DataApiConfig`](#dataapi)       | `false` | [Neon Data API](/docs/data-api/overview). Injects `NEON_DATA_API_URL`                                                                                                                                                                                    |
| `search`           | `true`, `false`                                    | (none)  | [Lakebase Search](#search) on Postgres 16 or later                                                                                                                                                                                                       |
| `aiGateway`        | `true`, `false`, `{ enabled: bool }`               | `false` | [Neon AI Gateway](/docs/ai-gateway/overview). Injects `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL`                                                                                                                                                |
| `functions`        | Record of slug → [function def](#functions)        | (none)  | [Neon Functions](/docs/compute/functions/overview). Long-running Node.js or Python compute. The branch's service variables (`DATABASE_URL` and more) are injected at runtime; see [Environment variables](/docs/compute/functions/environment-variables) |
| `buckets`          | Record of name → [bucket def](#buckets)            | (none)  | [Neon Object Storage](/docs/storage/overview). S3-compatible object storage, branched with your database. Injects `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`                                                      |
| `triggers`         | Record of name → [trigger def](#triggers)          | (none)  | [Function Triggers](/docs/compute/functions/triggers/overview). Invoke a function on a schedule or when an object is created in a bucket.                                                                                                                |
| `preview.realtime` | `true`, `false`, [`{ allowedOrigins }`](#realtime) | (none)  | [Neon Realtime](/docs/realtime/overview). Live SQL query subscriptions. Injects `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`                                                                                                                              |

<Admonition type="note" title="aiGateway, functions, and buckets moved out of preview">
The `preview` block holds features that are still in preview, currently [`realtime`](#realtime). `aiGateway`, `functions`, and `buckets` used to live there too; `@neon/config` 1.6.0 and later accept them as the top-level keys shown here. Declaring those three under `preview` still works but logs a deprecation warning on `neon deploy`, so keep them there only if you're on a version earlier than 1.6.0. See [Troubleshooting](#troubleshooting) if a top-level config fails to apply on an older install.
</Admonition>

### auth (#auth)

Set `auth: true` to enable Managed Better Auth and keep the branch's existing settings. To manage specific settings, pass an object. For example, require email verification for password sign-in, send a code at sign-up, and enable Google sign-in:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: {
    appName: "Example",
    trustedOrigins: ["https://app.example.com"],
    allowLocalhost: false,
    emailAndPassword: { enabled: true, requireEmailVerification: true },
    emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true },
    plugins: { emailOTP: { overrideDefaultEmailVerification: true } },
    socialProviders: { google: true },
  },
});
```

`neon deploy` applies the settings when it enables Auth. If the branch already uses Auth, review [`neon config plan`](/docs/cli/config#plan) and confirm changes during deployment or pass `--update-existing`. Settings require the `better_auth` provider.

Auth settings need Neon CLI 9.23.0 or later and `@neon/config` 1.19.0 or later. Older versions accept only `enabled` in the object and reject the other settings as unknown keys.

Omitted fields keep their current values. Each list replaces the entire list on the branch, so include every origin you want to keep in `trustedOrigins`.

<Admonition type="warning" title="Run one initial deployment per branch">
If the Data API provisions Auth, a concurrent deployment can mistake the first deployment's settings for defaults and overwrite them without confirmation.
</Admonition>

#### Auth settings

| Field               | Value                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `enabled`           | Defaults to `true` in an `auth` object. `auth: false` and `auth: { enabled: false }` leave existing Auth in place. Omit all other Auth settings when `enabled` is `false`.                 |
| `appName`           | Application name, 1 to 256 characters.                                                                                                                                                     |
| `trustedOrigins`    | Array of HTTP or HTTPS origins without paths or trailing slashes. A wildcard can replace the leftmost label, as in `https://*.example.com`.                                                |
| `allowLocalhost`    | Boolean that controls localhost access.                                                                                                                                                    |
| `logsExport`        | Boolean that controls [export of authentication events to branch logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).                                                 |
| `emailAndPassword`  | Boolean options: `enabled`, `requireEmailVerification`, `disableSignUp`, and `revokeSessionsOnPasswordReset`.                                                                              |
| `emailVerification` | Boolean options: `sendOnSignUp`, `sendOnSignIn`, and `autoSignInAfterVerification`.                                                                                                        |
| `emailProvider`     | `"shared"` for Neon's email server or an SMTP object with `host`, `port` (1 to 65,535), `username`, `password`, `senderEmail`, and optional `senderName`.                                  |
| `webhooks`          | Set `url` and optionally `events` (an array of [event names](/docs/auth/guides/webhooks#supported-events)) and `timeoutSeconds` (1 to 10 seconds). Set `webhooks: false` to stop delivery. |

#### Social providers and credentials

Only Google supports Neon's shared keys (`socialProviders: { google: true }`). To use your own keys, set `clientId` and `clientSecret` for `google`, `github`, `discord`, `vercel`, `microsoft`, or `apple` under `auth.socialProviders`:

```ts
socialProviders: {
  github: {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  },
}
```

Microsoft also accepts `tenantId`. For Apple, supply `teamId`, `keyId`, and the PEM contents of the `.p8` private key as `clientSecret`. Neon generates the JWT. To remove a provider, use `socialProviders: { github: { enabled: false } }`.

Supply credentials through environment variables or `neon deploy --env <file>`. Neon masks OAuth secrets and can hide the SMTP password. To rotate a hidden value, run `neon deploy --update-existing`. This resends all declared hidden credentials, even if the plan shows no changes. `--yes` alone approves visible changes without forcing rotation.

#### Plugins

Declare plugins by name under `auth.plugins`. For `magicLink`, `phoneNumber`, `organization`, and `oauthProvider`, use `true`, `false`, or an object. An object enables the plugin unless you set `enabled: false`.

| Plugin          | Options                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `emailOTP`      | Set `overrideDefaultEmailVerification` to `true` for one-time codes or `false` for verification links. Links require SMTP. When switching from links to `emailProvider: "shared"`, set this option to `true` in the same deployment. |
| `magicLink`     | `expiresIn` (300 to 86,400 seconds in multiples of 60) and `disableSignUp` (boolean).                                                                                                                                                |
| `phoneNumber`   | `expiresIn` (60 to 600 seconds). For SMS delivery, subscribe a [webhook](/docs/auth/guides/plugins/phone-number) to `send.otp`.                                                                                                      |
| `organization`  | `organizationLimit` and `membershipLimit` (positive integers), `creatorRole` (`"admin"` or `"owner"`), and `sendInvitationEmail` (a boolean because Neon sends the email).                                                           |
| `oauthProvider` | `enabled`, `loginPage`, `consentPage`, and `resources` (an array of URLs). Include both page origins in `trustedOrigins`.                                                                                                            |
| `mcp`           | An object with a required `resource` URL. Accepts the same options as `oauthProvider` plus `allowDynamicClientRegistration` (boolean).                                                                                               |
| `cimd`          | Set to `true` or `false` alongside `mcp` to control client ID metadata documents.                                                                                                                                                    |

Choose either `oauthProvider` or `mcp`. The `mcp` plugin includes the OAuth provider. Child branches skip `oauthProvider`, `mcp`, and `cimd`, and report a notice.

### dataApi (#dataapi)

`dataApi: true` uses Managed Better Auth as the JWT verifier (the default). Enable it with `auth: true` or an [Auth settings object](#auth). Omitting `auth` raises a TypeScript error at the `dataApi` field that includes the fix:

```text
Type 'true' is not assignable to type '"`dataApi` with Neon Auth (the default
`authProvider: 'neon'`) requires Neon Auth, so add `auth: true`. To enable the
Data API WITHOUT Neon Auth, verify a third-party IdP instead: `dataApi: {
authProvider: 'external', jwksUrl: 'https://your-idp/.well-known/jwks.json' }`"'
```

To use the Data API with an external identity provider instead, pass the object form:

```ts
dataApi: {
  authProvider: "external",
  jwksUrl: "https://your-idp/.well-known/jwks.json",
}
```

### search (#search)

Set `search: true` to install [Lakebase Search](/docs/ai/lakebase-search-get-started) on Postgres 16 or later. [`neon config apply`](/docs/cli/config#apply) installs `lakebase_vector` and `lakebase_text` in the branch's only database, or in `neondb` if the branch has multiple databases. A branch with multiple databases and none named `neondb` is refused. `CASCADE` installs `vector` as a dependency of `lakebase_vector`.

To drop `lakebase_vector` and `lakebase_text`, set `search: false` and run `neon config apply --update-existing`.

### functions (#functions)

Each key is the function's slug, the permanent identifier used in CLI commands and the invocation URL:

<CodeTabs labels={["Top level (@neon/config 1.6.0+)", "Under preview (deprecated alias)"]}>

```ts
functions: {
  "<slug>": {
    name: string,       // display name shown in neon functions list and the console
    source: string,     // path to entry file (or Python project directory), relative to neon.ts
    runtime?: "nodejs24" | "python314",  // default "nodejs24"; fixed after the first deploy
    entrypoint?: string, // python314 only: the ASGI app as "module:attr"; default "main:app"
    build?: string,      // python314 only: shell command run before packaging
    env?: Record<string, string | FunctionEnvVar>,  // literal or declaration; see below
    bundler?: "esbuild" | "none" | ((fn) => Promise<FunctionBundle>),  // default "esbuild"
    externalPackages?: (string | { name: string, includeFiles?: boolean })[],  // esbuild bundler only; see below
    dev?: {
      port?: number,    // local port for neon dev; fails if taken; auto-assigned if omitted
    },
    customDomains?: string[],  // hostnames to serve this function; default branch only
  },
},
```

```ts
preview: {
  functions: {
    "<slug>": {
      name: string,
      source: string,
      env?: Record<string, string | FunctionEnvVar>,
      bundler?: "esbuild" | "none" | ((fn) => Promise<FunctionBundle>),
      dev?: { port?: number },
      customDomains?: string[],  // hostnames to serve this function; default branch only
    },
  },
},
```

</CodeTabs>

Slugs must match `^[a-z0-9]{1,20}$` and are immutable after first deployment. Because slugs can't use separators, use `name` for a human-readable label. For example, `slug: "myrestapi"` with `name: "My REST API"`. See [Deploy and manage functions](/docs/compute/functions/deploy#slugs).

`env` values are resolved at deploy time when `neon deploy` runs. Reading `process.env.X` here captures the value in your shell at deploy time, not at function runtime. Use `neon deploy --env .env.production` to load a `.env` file before evaluation. For typed access to these variables inside your function at runtime, see [Environment variables](/docs/compute/functions/environment-variables).

Each `env` entry is either a literal string, which is uploaded as is, or a declaration with a `value` and a `required` rule. Declarations need Neon CLI 9.2.0 or later and `@neon/config` 1.13.0 or later (and `@neon/env` 2.1.0 or later to read them with `parseEnv`); older versions reject them with `expected string, received object`:

```ts
env: {
  STRIPE_SECRET_KEY: { value: process.env.STRIPE_SECRET_KEY, required: true },
  SENTRY_DSN: { value: process.env.SENTRY_DSN, required: "default-branch" },
  ADMIN_TOKEN: { value: process.env.ADMIN_TOKEN, required: false, onUndefined: "skip" },
  SAMPLE_RATE: { value: process.env.SAMPLE_RATE ?? "1", required: true },
  LOG_LEVEL: { value: process.env.LOG_LEVEL ?? "info", required: true, type: "config" },
  REGION: "us",
}
```

A declaration's value is checked only when `neon deploy`, [`neon dev`](/docs/cli/dev#environment-variables), or `parseEnv` needs it, so importing `neon.ts` from app code or another function never fails on a secret it doesn't hold. An undefined or empty value counts as unset. `required` sets what happens when the value is unset:

| `required`         | Deploying the default branch | Deploying another branch | `neon dev`                       |
| ------------------ | ---------------------------- | ------------------------ | -------------------------------- |
| `true`             | Fails before any change      | Fails before any change  | Fails before any function starts |
| `"default-branch"` | Fails before any change      | Left out                 | Runs without it                  |
| `false`            | Left out                     | Left out                 | Runs without it                  |

`"default-branch"` means the branch Neon marks as the project's default. It doesn't look at branch names or protection. For a fallback, put it in `value`, as `SAMPLE_RATE` does above.

`onUndefined` sets what "left out" means for `required: false` or `"default-branch"`. The default, `"unset"`, removes the variable from the deployed function (or from the function's environment in `neon dev`), so the deployment matches `neon.ts`. That also removes a value a new branch inherited from its parent. `"skip"` leaves the deployed value as it is. Use it for a value you set outside `neon.ts`, for example with `neon functions deploy <slug> --env KEY=VALUE`. Keys `neon.ts` doesn't declare are left as they are.

`type` sets whether the deployed variable can be read back. `"secret"`, the default and the type of every literal string, is write-only: the Neon API returns only its name. `"config"` is readable: the API returns its value, and `neon functions get <slug> --list-env-variables` prints it. Use `"config"` only for values that aren't sensitive. `type` needs Neon CLI 9.19.0 or later and `@neon/config` 1.16.0 or later. A deployed secret can't become config in one deploy; see [Secrets and config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables).

A literal `process.env.X!` still works, but it's validated wherever `neon.ts` is evaluated, including app code and each deployed function that calls `parseEnv(config, ...)`. Each of those then needs every function's secrets. A declaration with `required: true` avoids that.

`bundler` controls how `source` becomes the deployed archive. The default, `"esbuild"`, bundles your source (TypeScript is compiled here). Set `"none"` to ship a prebuilt directory or file as-is, in which case the entry must be named `index.mjs` or `index.js`. This is the config form of the CLI's [`--no-bundle`](/docs/compute/functions/deploy#deploy-with-neon-functions-deploy) flag. To use your own build system, set `bundler` to a function that receives the resolved function config and returns the files to deploy (a `FunctionBundle`, a record of path to file contents), so a framework that already emits its own build output can deploy it unchanged.

`externalPackages` lists npm packages that the esbuild bundler leaves unbundled, such as packages with native code. A bare string ships the package's files in the deployed archive, so the import still resolves at runtime. The object form, `{ name, includeFiles: false }`, externalizes the import and ships no files, for a package the function never reaches. It applies only to the default `"esbuild"` bundler. `defineConfig` rejects `externalPackages` with `"none"` or a custom bundler, because those control their own output.

`dev` settings apply only to `neon dev` and never affect deploy.

Triggers are declared separately in [`triggers`](#triggers); each entry's `function` field references a slug declared here.

`customDomains` lists hostnames you own that serve the function, such as `["api.example.com"]`. `neon deploy` registers them, and each hostname can point at only one function on one branch. Static `customDomains` apply on the default branch only. For DNS setup, per-branch domains, status checks, and TLS verification, see [Custom domains for Neon Functions](/docs/compute/functions/custom-domains).

### triggers (#triggers)

Each key is the trigger's name, unique across the branch. Each entry's `function` field references a function slug declared under `functions`.

```ts
triggers: {
  "<name>": {
    type: "schedule" | "storage_object_created",
    function: string,       // slug of the function to invoke
    cron?: string,          // schedule only: five-field UTC expression
    bucket?: string,        // storage only: bucket name declared under buckets
    prefix?: string,        // storage only: object-key prefix filter
    functionPath?: string,  // request path sent to the function; default "/"
    enabled?: boolean,      // omit to create enabled and leave later changes alone
  },
},
```

| Field          | Required                 | Description                                                                                     |
| -------------- | ------------------------ | ----------------------------------------------------------------------------------------------- |
| `type`         | Yes                      | `"schedule"` or `"storage_object_created"`                                                      |
| `function`     | Yes                      | Slug of the function to invoke. The API and CLI call this `function_slug`                       |
| `cron`         | `schedule`               | Five-field UTC cron expression                                                                  |
| `bucket`       | `storage_object_created` | Bucket to watch. The API and CLI call this `storage_object_created.bucket_name`                 |
| `prefix`       | No                       | Only objects whose key starts with this prefix fire the trigger (`storage_object_created` only) |
| `functionPath` | No                       | Request path sent to the function. Default `/`                                                  |
| `enabled`      | No                       | Omit to create the trigger enabled and leave later changes alone. Set it to enforce that state  |

Triggers that exist remotely but are omitted from `neon.ts` are left alone. With Neon CLI 9.3.2 or later and `@neon/config` 1.14.0 or later, when `enabled` is omitted, `neon deploy` creates the trigger enabled and then leaves its state alone, so a trigger you turn off with [`neon triggers disable`](/docs/cli/triggers#disable) stays off. Inherited triggers on a child branch start disabled and stay disabled. Set `enabled: true` or `enabled: false` to have every deploy enforce that state, which also enables an inherited copy on a child branch. Older versions enable a declared trigger on every deploy. See [Function Triggers overview](/docs/compute/functions/triggers/overview) for branching behavior, delivery payloads, and the Console, CLI, and API alternatives.

### buckets (#buckets)

<CodeTabs labels={["Top level (@neon/config 1.6.0+)", "Under preview (deprecated alias)"]}>

```ts
buckets: {
  "<name>": {
    access?: "private" | "public_read",  // default: "private"
  },
},
```

```ts
preview: {
  buckets: {
    "<name>": {
      access?: "private" | "public_read",
    },
  },
},
```

</CodeTabs>

Bucket names follow S3 naming rules. `public_read` makes objects accessible without credentials at the branch's storage endpoint.

### preview.realtime (#realtime)

Enables [Neon Realtime](/docs/realtime/overview) on the branch, so clients can subscribe to live SQL queries. Requires `@neon/config` 1.9.0 or later. Pass `true`, or an object to set the browser origins allowed to connect:

```ts
preview: {
  realtime: {
    allowedOrigins?: string[],  // "*", or http(s) origins with no path; max 16
  },
},
```

Each origin must be `*` or an `http` or `https` origin with no path, query, or fragment, such as `https://app.example.com`. `*` allows every origin and can't be combined with others. `defineConfig` rejects invalid values before anything is sent. With `true`, any browser origin can connect unless the branch already has an origin list, which is kept. Allowed origins only restrict browsers, not server clients.

| Value                | What `neon deploy` does                                           |
| -------------------- | ----------------------------------------------------------------- |
| `true`               | Enables Realtime without changing allowed origins                 |
| `{ allowedOrigins }` | Enables Realtime and sets the browser origins allowed to connect  |
| `false`              | Disables Realtime                                                 |
| omitted              | Leaves Realtime unmanaged: whatever the branch has stays as it is |

Realtime is a static field, so the `branch` closure can't set it per branch.

On `neon deploy`, a branch without Realtime gets it enabled. Changing `allowedOrigins` on a branch that already has Realtime, or setting `realtime: false` to disable it, is reported as a conflict unless you pass `--update-existing`. Omitting the key leaves the branch's Realtime as it is. To add it without editing the file by hand, use [`neon config add realtime`](/docs/cli/config#add-realtime); to stream a query from the terminal, use [`neon realtime subscribe`](/docs/cli/realtime#subscribe).

## Branch policy

The `branch` closure works on any Neon project. The examples below configure the default branch and apply TTL and compute to new branches at creation. Returning `{}` for existing branches is deliberate: it avoids overwriting settings on branches already in use:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: minimum compute, auto-expire
      return {
        ttl: "7d",
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.25,
            autoscalingLimitMaxCu: 0.25,
          },
        },
      };
    }
    // Existing branch: no changes
    return {};
  },
});
```

On paid plans, you can also protect the default branch and control suspend timeouts:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  branch: (branch) => {
    if (branch.isDefault) {
      // Protect and size for production
      return {
        protected: true,
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.5,
            autoscalingLimitMaxCu: 4,
          },
        },
      };
    }
    if (!branch.exists) {
      // New non-default branches: minimum compute, auto-expire, suspend on idle
      return {
        ttl: "7d",
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.25,
            autoscalingLimitMaxCu: 0.25,
            suspendTimeout: "5m",
          },
        },
      };
    }
    // Existing branch: no changes
    return {};
  },
});
```

When `neon checkout` creates a new branch, the closure runs with `branch.exists === false`, so TTL, compute settings, and services take effect at creation. Checking out an existing branch doesn't apply or reconcile the policy.

### BranchTarget fields

| Field         | Type       | Description                                                                          |
| ------------- | ---------- | ------------------------------------------------------------------------------------ |
| `name`        | `string`   | Branch name                                                                          |
| `id`          | `string?`  | Branch ID. Not set during pre-create evaluation                                      |
| `exists`      | `boolean`  | `false` during pre-create evaluation                                                 |
| `isDefault`   | `boolean?` | Whether this is the project's default branch. Not set during pre-create evaluation   |
| `isProtected` | `boolean?` | Whether the branch is marked protected in Neon. Not set during pre-create evaluation |
| `parentId`    | `string?`  | ID of the parent branch. Not always present                                          |
| `expiresAt`   | `string?`  | Branch expiry timestamp. Not always present                                          |

### BranchTuning fields

| Field                                            | Type                                         | Description                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parent`                                         | `string`                                     | Parent branch name                                                                                                                                                                                                                                                                            |
| `protected`                                      | `boolean`                                    | Mark the branch as protected                                                                                                                                                                                                                                                                  |
| `ttl`                                            | `string \| number`                           | Branch lifetime: `"7d"`, `"2h"`, or seconds as a number. Maximum 30 days, checked at deploy time. A string needs a unit: TypeScript rejects `"7"`                                                                                                                                             |
| `postgres.computeSettings.autoscalingLimitMinCu` | `ComputeUnit`                                | Minimum compute units. Any size Neon offers: 0.25, 0.5, every integer 1 to 16, and even sizes 18 to 56                                                                                                                                                                                        |
| `postgres.computeSettings.autoscalingLimitMaxCu` | `ComputeUnit`                                | Maximum compute units. For an autoscaling range, keep both bounds at 16 or below and no more than 8 CU apart; sizes above 16 are fixed-size (`min` equals `max`)                                                                                                                              |
| `postgres.computeSettings.suspendTimeout`        | `false \| string \| number`                  | Idle suspend timeout. `false` disables suspend                                                                                                                                                                                                                                                |
| `functions`                                      | `Record<slug, { runtime?, customDomains? }>` | Per-function tuning, keyed by a declared function slug. `customDomains` replaces the static list for this branch, and `[]` registers none. Without it, the default branch keeps the static list and other branches get none. `runtime` can restate the function's runtime but can't change it |
| `preview.functions`                              | `Record<slug, { runtime?, customDomains? }>` | Same as `functions`, under the deprecated `preview` key. Setting both in one closure is a validation error                                                                                                                                                                                    |

## Env files (#envfiles)

By default, [`neon env pull`](/docs/cli/env) writes one `.env` or `.env.local` file in the project directory, next to `.neon`. In a monorepo with `neon.ts` at the root and an env file per app, list each app's file with `envFiles`. Paths are relative to the directory that holds `neon.ts`:

```ts
export default defineConfig({
  envFiles: ['apps/web/.env.local', 'apps/api/.env.local'],
});
```

`neon env pull` without `--file`, `--service`, or `--env`, and the pull that [`neon link`](/docs/cli/link), [`neon checkout`](/docs/cli/checkout), and [`neon deploy`](/docs/cli/config) run, then writes the same Neon variables to every listed file, from any directory under the linked project directory (the one with `.neon`). Each file keeps its other lines, and stale Neon variables are removed from each file separately. The output lists every file:

```text
Pulled 5 Neon variables into 2 files
  Files           apps/web/.env.local
                  apps/api/.env.local
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
```

To pick the files per branch, pass a function. It receives the same [`BranchTarget`](#branchtarget-fields) as the `branch` policy, for the branch being pulled, and returns the list. With this one, the database package gets connection strings for every branch except protected ones:

```ts
export default defineConfig({
  envFiles: (branch) =>
    branch.isProtected
      ? ['apps/web/.env.local']
      : ['apps/web/.env.local', 'packages/database/.env'],
});
```

A pull writes only the files the list names, so a file left out keeps the variables an earlier pull wrote. After a pull of a protected branch, `packages/database/.env` above still holds the previous branch's. Keep each app on one file across branches, too: if a function returns `apps/web/.env` for one branch and `apps/web/.env.local` for another, Next.js loads `.env.local` over `.env`, so the old `.env.local` values stay in effect.

Rules for the list, whether static or returned by the function:

- It can't be empty. Remove `envFiles` to go back to the default file.
- Each path is relative, uses forward slashes, names a file (not a path ending in `/`), and stays inside the directory that holds `neon.ts`.
- Two entries can't name the same file.
- Each file's directory must already exist. A pull checks every entry before it issues a credential or writes a file, and fails if one is missing, not writable, or a symlink that leads outside the `neon.ts` directory. In `neon link`, `neon checkout`, and `neon deploy`, that failure is a warning and the command still succeeds.

`--file` writes only the file it names and doesn't call an `envFiles` function. `--service`, `--env`, and `neon claim create` also write a single file. `envFiles` affects only the local files a pull writes. It requires Neon CLI 9.17.0 or later and `@neon/config` 1.15.0 or later; older versions reject it as an unknown key.

## Type-safe environment variables

`@neon/env` gives you type-safe access to your branch's injected variables. It reads `process.env` at runtime and validates each variable against the services declared in your `neon.ts` config. Missing or empty variables throw with a clear error.

```bash
npm install @neon/env
```

```ts
import { parseEnv } from '@neon/env';
import config from './neon';

const env = parseEnv(config);

env.postgres.databaseUrl;         // DATABASE_URL
env.postgres.databaseUrlUnpooled; // DATABASE_URL_UNPOOLED
env.branch.name;                  // NEON_BRANCH             (when NEON_BRANCH is set)
env.branch.id;                    // NEON_BRANCH_ID
env.branch.functionHostSuffix;    // NEON_FUNCTION_HOST_SUFFIX
env.auth.baseUrl;                 // NEON_AUTH_BASE_URL       (env.auth when Auth is enabled)
env.auth.jwksUrl;                 // NEON_AUTH_JWKS_URL
env.dataApi.url;                  // NEON_DATA_API_URL        (env.dataApi when dataApi enabled)
env.aiGateway.apiKey;             // NEON_AI_GATEWAY_TOKEN    (env.aiGateway when aiGateway enabled)
env.aiGateway.baseUrl;            // NEON_AI_GATEWAY_BASE_URL
env.storage.accessKeyId;          // AWS_ACCESS_KEY_ID        (env.storage when buckets declared)
env.storage.secretAccessKey;      // AWS_SECRET_ACCESS_KEY
env.storage.endpoint;             // AWS_ENDPOINT_URL_S3
env.storage.region;               // AWS_REGION
env.realtime.url;                 // NEON_REALTIME_URL        (env.realtime when preview.realtime enabled)
env.realtime.secret;              // NEON_REALTIME_SECRET
```

Each namespace exists only when its service is declared: `env.auth` when you enable [Managed Better Auth](#auth), `env.storage` when you declare `buckets`, and so on. If you access a namespace your config doesn't declare, TypeScript catches it.

`env.branch.id` and `env.branch.functionHostSuffix` are optional, like `env.branch.name`. To require them, select their keys: `parseEnv(config, ['NEON_BRANCH_ID', 'NEON_FUNCTION_HOST_SUFFIX'])`. To call another function, use `functionBaseUrl('<slug>')` from `@neon/env` rather than building the URL yourself. `@neon/env` 2.0.0 removed `env.functions`. See [Call another function](/docs/compute/functions/environment-variables#call-another-function).

`parseEnv(config, '<slug>')` adds `env.function`: the scoped env for code running inside that function, exposing the `env` vars declared in its `neon.ts` definition.

Pass an array of keys to validate and return only a subset. Useful when a process needs just one or two variables:

```ts
const { postgres } = parseEnv(config, ["DATABASE_URL"]);
postgres.databaseUrl; // string (databaseUrlUnpooled is absent)
```

The key list autocompletes from your config, so selecting a variable from a service you haven't declared is a type error.

### Inject env at runtime without a file

`@neon/env` also ships a `neon-env` binary for the cases where you don't want the branch's variables written to disk. It resolves them from your `neon.ts` policy at runtime:

```bash
# Run a command with the branch's Neon env vars injected into its environment.
# Use `--` to separate the command:
neon-env run -- npm run dev

# Print the branch's Neon env vars to stdout, as dotenv lines or JSON,
# for piping into another env manager:
neon-env export
neon-env export --format json
```

Use `neon-env run` as the runtime counterpart to the on-disk [`neon env pull`](/docs/cli/env) when you'd rather not keep secrets in the working tree, and `neon-env export` when another tool (for example [varlock](https://varlock.dev)) should ingest the values.

### Resolve env in code with `fetchEnv`

`parseEnv` reads variables already present in `process.env`. `fetchEnv` is its programmatic runtime sibling: it fetches a branch's env from Neon and returns the same typed, namespaced shape, so code can resolve a branch's env without shelling out or writing a file first. Unlike the `neon-env` CLI, `fetchEnv` reads no environment variables or credential files on your behalf. Pass a Neon API key explicitly as `apiKey`, or it throws.

```ts
import { fetchEnv } from '@neon/env';
import config from './neon';

const env = await fetchEnv(config, {
  projectId: 'patient-art-12345',
  branch: 'main',
  apiKey: process.env.NEON_API_KEY,
});
env.postgres.databaseUrl;
```

## CLI commands

| Command                                     | What it does                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [`neon config init`](/docs/cli/config#init) | Scaffold a starter `neon.ts` and install the config packages                                                                  |
| [`neon link`](/docs/cli/link)               | Connect the current directory to a Neon project. Required to use linked branch defaults in other commands                     |
| [`neon deploy`](/docs/cli/config)           | Apply `neon.ts` to the linked branch (alias for `neon config apply`)                                                          |
| [`neon config plan`](/docs/cli/config)      | Preview what `neon deploy` would change, without applying                                                                     |
| [`neon config status`](/docs/cli/config)    | Show the branch's current live state. Add `--config-json` to print it as `neon.ts`-shaped JSON                                |
| [`neon env pull`](/docs/cli/env)            | Write the branch's Neon-managed variables to `.env.local`, `.env` if it already exists, or each [`envFiles`](#envfiles) entry |
| [`neon checkout`](/docs/cli/checkout)       | Switch to or create a branch; new branches are created from the `neon.ts` policy (TTL, compute, services)                     |
| [`neon dev`](/docs/cli/dev)                 | Run functions locally against the linked branch; watches for changes and hot-reloads                                          |

`neon deploy` is an alias for `neon config apply`. For its flags (`--branch`, `--project-id`, `--config`, `--env`, `--update-existing`, and more), see the [`neon config`](/docs/cli/config) reference.

## Full stack example

`neon deploy` provisions the services in this example and writes credentials to your env file (`.env` if one exists in your project directory, otherwise `.env.local`).

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,

  aiGateway: true,
  buckets: {
    uploads: {},
  },
  functions: {
    api: {
      name: "API",
      source: "./functions/api.ts",
    },
  },
  preview: {
    realtime: { allowedOrigins: ["https://app.example.com"] },
  },

  branch: (branch) => {
    if (branch.isDefault) {
      // Protect and size for production
      return {
        protected: true,
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.5,
            autoscalingLimitMaxCu: 4,
          },
        },
      };
    }
    if (!branch.exists) {
      // New non-default branches: minimum compute, auto-expire, suspend on idle
      return {
        ttl: "7d",
        postgres: {
          computeSettings: {
            autoscalingLimitMinCu: 0.25,
            autoscalingLimitMaxCu: 0.25,
            suspendTimeout: "5m",
          },
        },
      };
    }
    // Existing branch: no changes
    return {};
  },
});
```

## Troubleshooting

### "keys can be lifted out of preview" warning

```text
These neon.ts keys are now GA and can be lifted out of preview: preview.aiGateway → aiGateway, preview.functions → functions, preview.buckets → buckets.
```

Informational, not an error: your services still deploy. You're declaring GA services under `preview`, where they're deprecated aliases, on `@neon/config` 1.6.0 or later. Move those keys to the top level to clear it, or keep `preview` if you also run on installs older than 1.6.0.

### "unknown keys" error

```text
ConfigValidationError: Invalid Neon config:
  - unknown keys: "aiGateway", "functions"
```

Your `@neon/config` is older than 1.6.0, which introduced top-level `aiGateway`, `functions`, and `buckets`. Upgrade with `npm install @neon/config@latest` (and `npm install -g neon@latest`), or keep the services under `preview`.

`unknown key: "envFiles"` means your Neon CLI is older than 9.17.0 or your `@neon/config` is older than 1.15.0. Upgrade both the same way.

<NeedHelp/>
