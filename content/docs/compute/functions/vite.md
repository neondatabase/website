---
title: Vite plugin
subtitle: Run your Neon Functions next to a Vite app during development.
summary: >-
  Use the @neon/vite plugin to serve the Neon Functions declared in neon.ts during
  Vite development, give browser code their URLs, and type calls to an Effect
  HttpApi with call. Covers setup, the setup command, environment sources, TanStack
  Start in development, and tests.
enableTableOfContents: true
tag: new
updatedOn: '2027-01-01T13:09:04.680Z'
---

The `@neon/vite` plugin runs the [Neon Functions](/docs/compute/functions/overview) declared in your `neon.ts` while you develop a Vite app. It gives browser code the URLs of those Functions and types calls to an [Effect](https://effect.website) `HttpApi`. This page covers local development. To deploy Functions, see [Deploy and manage](/docs/compute/functions/deploy).

## Requirements

- Node.js 20.19 or later
- Vite 6, 7, or 8
- For `call`, the `effect` package, version `^4.1.0`. It's an optional peer dependency, so install it only if you use `call`.

The `@neon/vite` package is new, and its API can change before 1.0. Check the [package changelog](https://github.com/neondatabase/neon-pkgs/blob/main/packages/vite/CHANGELOG.md) when you upgrade.

## Install and declare your Functions

Install the config package and the plugin:

```sh
npm install @neon/config
npm install --save-dev @neon/vite vite
```

Declare the Functions in `neon.ts`:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    api: { name: "API", source: "functions/api.ts" },
    chat: { name: "Chat", source: "functions/chat.ts" },
  },
});
```

Add the plugin to your Vite config:

```ts filename="vite.config.ts"
import { neon } from "@neon/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [neon()] });
```

The plugin reads the closest `neon.ts`. Before you start Vite, link the project to a branch with [`neon link`](/docs/cli/link), then pull the branch's variables with [`neon env pull`](/docs/cli/env#pull).

If your app has its own command that prepares a branch and writes its variables, pass it as `setupCommand`:

```ts filename="vite.config.ts"
neon({ setupCommand: "npm run setup" });
```

Errors about missing variables then name that command instead of `neon env pull`. Make sure the command is safe to run again, because the same error appears when only `.env.local` is missing.

## Development server

`vite` starts every Function in `neon.ts` in its own process, on its own localhost port:

```text
[neon] api is on http://localhost:8787
[neon] chat is on http://localhost:8788
```

- **Ports:** the plugin uses the first free port from 8787 up, unless the Function sets `dev.port` in [`neon.ts`](/docs/reference/neon-ts#functions).
- **Variables:** the Functions get the variables from `.env` and `.env.local`, the `env` of each Function in `neon.ts`, and `APP_ORIGIN`, the origin that Vite serves. Use `APP_ORIGIN` as the allowed CORS origin.
- **Reload:** a Function restarts when its code changes. Requests that arrive during the restart wait for it. A change to `neon.ts`, `.neon` or a dotenv file restarts Vite.
- **Hosts:** the Functions follow Vite's [`server.allowedHosts`](https://vite.dev/config/server-options#server-allowedhosts). Add the host of a tunnel there.
- **HTTPS:** with `server.https`, the Functions use the same certificate, given as file paths or as content.
- **Python:** Python Functions are skipped with a warning.

Startup stops and names the variable when one is missing, belongs to a branch other than the linked one, or is overridden by a different value in your shell.

To run the Functions without a Vite app, use [`neon dev`](/docs/cli/dev).

## Call Functions from the browser

Import `functionUrl` to get the URL of a Function:

```ts
import { functionUrl } from "@neon/vite/client";

const reply = await fetch(`${functionUrl("chat")}/messages`, { method: "POST" });
```

In development, `functionUrl("chat")` returns `http://localhost:8788`, the address that `vite` printed for `chat`.

The session cookie goes to `api`, and browsers send it only to the site of the page. Other Functions take a token instead. For how Functions check callers, see [Authentication](/docs/compute/functions/authentication).

### Typed calls with `call`

`call` sends a request to the Function `api` and returns its JSON. It needs an Effect `HttpApi` definition, exported as `api` from `shared/api.ts`:

```ts filename="shared/api.ts"
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";

export const api = HttpApi.make("app").add(
  HttpApiGroup.make("projects").add(
    HttpApiEndpoint.post("create", "/api/projects", {
      payload: Schema.Struct({ name: Schema.String, due: Schema.Date }),
      success: Schema.Struct({ id: Schema.String, due: Schema.Date }),
    }),
  ),
);
```

Register the type once, anywhere in the browser code:

```ts
import type { api } from "../shared/api";

declare module "@neon/vite/client" {
  interface Register {
    api: typeof api;
  }
}
```

Then call an endpoint by its group and name:

```ts
import { call, CallError } from "@neon/vite/client";

const project = await call("projects.create", {
  payload: { name: "Website", due: "2027-01-31T00:00:00.000Z" },
});
project.due; // string
```

- The input holds the parts that the endpoint declares: `params`, `query`, `payload` and `headers`.
- The input and the result have the types of the JSON. A date is a string, and a branded ID is a plain string.
- A field that the endpoint doesn't take is a type error, even when it comes from a variable. The error names each such field, as `NotTakenByTheEndpoint<"priority">`. Add the field to the endpoint, or pass only the fields it takes.
- An optional field that the endpoint doesn't take passes the type check, such as a field of `Partial<Task>`. In development, `call` throws when the JSON payload has that field.
- Cookies are sent with the request. A third argument takes `headers` and `signal`.
- An error status throws a `CallError` with `endpoint`, `status` and `body`.
- An endpoint that streams or returns bytes isn't covered by `call`. Use `fetch` with `functionUrl` instead.
- For an optional key declared with `Schema.optional`, a handler that returns `undefined` sends `null`. Leave the key out of the response, or use `Schema.optionalKey`.

If the definition is in another file, set its path relative to `neon.ts`:

```ts filename="vite.config.ts"
neon({ api: "contract/http.ts" });
```

For a complete example of a Vite app that calls a function, see [Add a backend API to a frontend app](/docs/compute/functions/frontend-api).

## TanStack Start in development

Add `neon()` to the plugins of a [TanStack Start](https://tanstack.com/start) app. By default, the server that renders the pages gets the session cookie of `api`, so a server function or a server route can read the session of the visitor. A page with a component that fails on the server can also answer 200. Pass `anonymousPages: true` to render every page as if nobody were signed in, and to refuse server functions and server routes:

```ts filename="vite.config.ts"
import { neon } from "@neon/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tanstackStart(), react(), neon({ anonymousPages: true })],
});
```

When `neon.ts` declares `api` and `anonymousPages` is off, the build logs a note about the cookie. Without the option, a CDN or host that keeps a page can show one visitor's data to others.

A route can load its data with `call`, on the server and in the browser:

```tsx filename="src/routes/projects.$id.tsx"
import { call } from "@neon/vite/client";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/projects/$id")({
  loader: ({ params }) => call("published.project", { params }),
  component: Project,
});
```

With `anonymousPages: true`:

- **The pages render without the visitor's session.** The request that Start gives your code has no `cookie` and no `authorization` header, also when the development server receives them. On the server, `call` requests `api` without the cookies of the visitor, so the loader gets the same data for everybody. Render what depends on the user in the browser, with `ssr: false` on the route.
- **Server functions and server routes are refused.** Start's `createServerFn` and routes with `server.handlers` can't get the session, so development and the build refuse them. In development, the page answers 500, and the terminal names the file. Add an endpoint to `api` and request it with `call` instead.
- **Use curl to see a component error.** A client that sends no `Sec-Fetch-Dest` header gets a 500 with the error in the HTML.

## Frontend on another host

Your frontend can run on another host, such as Vercel, and call Neon Functions through it. The build on that host needs two variables. `neon env pull` writes them for the linked branch:

```sh
NEON_BRANCH_ID=br-cool-lab-a1b2c3d4
NEON_FUNCTION_HOST_SUFFIX=.compute.c-2.us-east-2.aws.neon.tech
```

The host has to forward requests from `/api/*` to `https://<NEON_BRANCH_ID>-api<NEON_FUNCTION_HOST_SUFFIX>`, and keep the path. Build the forwarding rule from the variables, in the build if the host's rules can't read them, so that each preview calls its own branch. The page and `api` then share an origin, and `api` must accept that origin as its `APP_ORIGIN`.

| Where                 | `functionUrl("chat")`                | `functionUrl("api")`    |
| --------------------- | ------------------------------------ | ----------------------- |
| Development           | `http://localhost:8788`              | `http://localhost:8787` |
| Build on another host | The URL of `chat` on the Neon branch | The origin of the page  |

A host that can't forward requests can't offer sign-in.

- Every path of the API has to start with `/api/`. Vite stops and names an endpoint that doesn't, in development too.
- `call` tells you when the host answers with a page instead of forwarding the request. `vite preview` does that, because it doesn't forward.
- Long streams, WebSockets and large uploads belong in another Function. The browser calls that Function directly, so they don't pass through the host.

For a Vite app that calls a Function directly, without forwarding, see [Add a backend API to a frontend app](/docs/compute/functions/frontend-api).

## Use variables from the environment

A script or CI job can run the app with the variables of another branch. The `.env`, `.env.local` and `.neon` files always point at the linked branch, so set the variables in the environment instead. Pull the other branch to a file, add your own variables, and load the file with `NEON_ENV_SOURCE=process`:

```sh
neon env pull --branch preview --file .env.preview
# Add your own variables to .env.preview, in single quotes, then:
(set -a; . ./.env.preview; NEON_ENV_SOURCE=process npx vite)
```

With `NEON_ENV_SOURCE=process`, the plugin ignores `.env`, `.env.local` and `.neon`, in development and in tests. Startup stops and names the variable when the environment lacks one that `neon.ts` needs. Setting `NEON_ENV_SOURCE` in `.env` or `.env.local` also stops startup.

Vite still reads the dotenv files for `VITE_*` variables. A `vite.config.ts` that calls `loadEnv` or `process.loadEnvFile()` can still take values from them, and so can Bun, which loads them on its own.

## Tests

Tests that write to the linked branch need the variables in `.env.local`. Load them in the Vitest config with `loadEnv`:

```ts filename="vitest.config.ts"
import { neon } from "@neon/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [neon()],
  test: { env: loadEnv("test", import.meta.dirname, "") },
});
```

- **Shell overrides stop the run.** When the shell exports a variable of the branch with a different value, such as `DATABASE_URL`, Vitest stops before the first test. The error names the variables. Otherwise, the tests would write to two databases.
- **Tests run when the environment is complete.** They run when the environment sets every variable of another branch, and in CI without a `.env.local`.
- **To use another database on purpose,** unset the variable in the shell and set it in `.env.test.local`.
- **With `NEON_ENV_SOURCE=process`,** the tests use only the environment. They stop when the environment lacks a variable that they would otherwise take from `.env.local`. Set your own variables in the environment too, because the plugin doesn't check them.

<NeedHelp/>
