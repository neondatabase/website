---
title: Run an API-compatible proxy for Neon AI Gateway on Neon Functions
subtitle: Build a proxy that serves Neon AI Gateway's own API paths, authenticates callers with proxy keys stored in Neon Postgres, and runs policy hooks, all on a Neon Function.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-18T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To give each developer, app, and coding agent its own key for [Neon AI Gateway](/docs/ai-gateway/overview), run the proxy in this guide on a [Neon Function](/docs/compute/functions/overview). The proxy serves the gateway's own API paths. It checks each caller's proxy key against a hashed copy in Neon Postgres, then runs your policy hooks. Finally, it forwards the request with the gateway token that Neon injects into the function. A client that works with the gateway needs only a new base URL and key.

In this guide, you'll deploy the proxy from an example repository, issue proxy keys, and connect SDKs, Claude Code, Codex CLI, and OpenCode to it.

## Demo

Claude Code 2.1.358 and Codex CLI 0.180.0 run through the proxy in Docker in the first two tabs. The other two tabs show a proxy key being revoked and the proxy's request log.

<Tabs labels={["Claude Code", "Codex CLI", "Keys", "Request log"]}>

<TabItem>

**Claude Code** shows Claude Haiku 5.5 writing `primes.py` and running it. Every model request goes to the proxy's `/anthropic/v1/messages` path.

![Claude Code on Claude Haiku 5.5 writing primes.py, running it with python3, and printing the first 10 primes through the proxy](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-neon-functions/ai-gateway-proxy-neon-functions-claude-code.png)

</TabItem>

<TabItem>

**Codex CLI** shows GPT-5.5 writing `primes.py` and running it. Its requests go through the proxy's `/openai/v1/responses` path.

![Codex CLI on GPT-5.5 adding primes.py, running python3 primes.py, and printing the first 10 primes through the proxy](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-neon-functions/ai-gateway-proxy-neon-functions-codex.png)

</TabItem>

<TabItem>

**Keys** starts with the key list. It then sends a request with Bob's key, runs the revoke command, and shows the `401` that the same key gets once the revocation reaches the proxy.

![The keys.ts list command showing five proxy keys, a model list request that returns 80 models, the revoke command, and a 401 Missing, invalid, or revoked proxy key error after 30 seconds](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-neon-functions/ai-gateway-proxy-neon-functions-keys.png)

</TabItem>

<TabItem>

**Request log** shows the `x-proxy-request-id` of an Anthropic Messages request. Below it are the three lines that the example policy logged for that request. The last line has the token usage.

![A curl request that prints x-proxy-request-id, and a neon logs query that returns the before, forward, and after log lines for that request, including its token usage](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-neon-functions/ai-gateway-proxy-neon-functions-request-log.png)

</TabItem>

</Tabs>

## Understand how the proxy handles a request

A caller sends a request to the same path it would use on the gateway, with a proxy key in whichever header its SDK uses. The function looks up the key's hash in Postgres and parses the request. It runs each policy's `before` hook, then sends the request to the same path on your branch's gateway host, with the injected token. The reply streams back to the caller while the proxy reads the token usage. When the reply ends, the `after` hooks run in the background with that usage:

<InlineSvg src="/docs/guides/ai-gateway-proxy-neon-functions/ai-gateway-proxy-neon-functions-flow.svg" title="SDKs, coding agents, and curl send requests with a proxy key to the proxy function on your branch. The function checks the key's hash in the proxy_keys table in Neon Postgres, runs the before hooks, and forwards the request with the injected gateway token to the same path on Neon AI Gateway: Chat Completions, OpenAI Responses, Anthropic Messages, Gemini, embeddings, or the model list. The gateway streams the reply from Claude, GPT, Gemini, Kimi, and other models back through the proxy, which reads the usage and runs the after hooks." />

## Prerequisites

- A Neon account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), and a project in a region where both [Neon Functions](/docs/compute/functions/overview) and AI Gateway are available, such as AWS US East (Ohio)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest` and logged in
- Node.js 24, which runs the TypeScript scripts in this guide without a build step
- Git, to clone the example repository

<Steps>

## Create the Neon Function app

Clone the example repository and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy
cd neon-ai-gateway-proxy
npm install
```

The install pulls in these main dependencies:

- `hono`: routes every request to one handler in `src/index.ts`.
- `pg`: queries Postgres for proxy keys and for the tables that policies add.
- `@neon/functions`: `waitUntil` for the `after` hooks, and `attachDatabasePool`, which keeps an idle disconnect from crashing the function.
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, and `@neon/ai-sdk-provider`: the clients in `examples/`, installed as development dependencies.

Copy the example environment file, then link the directory to your Neon project and its default branch:

```bash filename="Terminal"
cp .env.example .env.local
neon link
```

The CLI writes a `.neon` file and pulls the branch's `DATABASE_URL` into `.env.local`. The scripts in `scripts/` read that file. The repository's `.gitignore` keeps both files out of Git.

`src/index.ts` runs the steps from [Understand how the proxy handles a request](#understand-how-the-proxy-handles-a-request), with one module for each step. The modules share the types in `src/types.ts`, and a policy module imports them from there, too.

## Create the tables

`schema.sql` creates two tables. The `proxy_keys` table has one row per proxy key. It stores a SHA-256 hash of each key, not the key:

```sql filename="schema.sql"
CREATE TABLE IF NOT EXISTS proxy_keys (
  id         text PRIMARY KEY,
  key_hash   text NOT NULL UNIQUE,
  name       text NOT NULL,
  user_id    text,
  team       text,
  meta       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
```

The second table, `model_prices`, holds the prices that some policies need. [Store model prices](#store-model-prices) explains them. Run the file on the linked branch with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
neon psql -- -f schema.sql
```

## Check proxy keys

Callers don't all send keys the same way. `src/caller.ts` reads the credential from each header an SDK might use. The OpenAI SDK and the AI SDK send `Authorization: Bearer`. The Anthropic SDK sends `x-api-key`, and the Google Gen AI SDK sends `x-goog-api-key`. Each credential passes through the resolvers in `src/resolvers.ts`, one at a time, until one returns a caller.

The proxy key resolver in `src/proxy-keys.ts` skips the database for any token that isn't in the proxy key format, such as a JWT or a gateway token. It returns `null` for those tokens without a query. It also caches each lookup in the function's memory, so most requests never reach the database. This is the part that checks the key:

```ts filename="src/proxy-keys.ts"
    if (!KEY_FORMAT.test(token)) return null;
    const hash = hashKey(token);
    const now = Date.now();
    const hit = hits.get(hash);
    // A copy, so a policy that changes it doesn't change it for other requests.
    if (hit && hit.until > now) return structuredClone(hit.caller);
    if ((misses.get(hash) ?? 0) > now) return null;

    const { rows } = await pool.query(
      `SELECT id, name, user_id, team, meta, expires_at
         FROM proxy_keys
        WHERE key_hash = $1 AND revoked_at IS NULL
          AND (expires_at IS NULL OR expires_at > now())`,
      [hash]
    );
```

The [OIDC and session auth](/guides/ai-gateway-proxy-oidc-session-auth) guide adds resolvers to the list in `src/resolvers.ts` for workload identity and session tokens.

## Forward requests to the gateway

`src/request.ts` maps each gateway path to its API, which this guide calls a dialect. It also finds the model. For most dialects, the model is in the body. For Gemini, it's in the path. The module copies the caller's headers, without the credentials, so policies can read them.

Next, `src/forward.ts` sends the request to the same path on the gateway host in `NEON_AI_GATEWAY_BASE_URL`, using the token from `NEON_AI_GATEWAY_TOKEN`. This part builds the outgoing request:

```ts filename="src/forward.ts"
  const upstream = ctx.state.upstream as Upstream | undefined;
  const base = (upstream?.baseUrl ?? process.env.NEON_AI_GATEWAY_BASE_URL ?? '').replace(
    /\/+$/,
    ''
  );
  const url = base + (upstream?.path ?? path + req.search);

  const headers = new Headers();
  for (const name of FORWARDED) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (upstream) {
    // Another API gets its own credentials, never the gateway token.
    for (const [name, value] of Object.entries(upstream.headers ?? {})) headers.set(name, value);
  } else {
    headers.set('authorization', `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`);
  }
```

`forward()` returns the gateway's response without reading it, so streams reach the caller as they arrive. A few details in `forward()` affect the policies you add later:

- It passes on only the request headers that the gateway forwards to model providers, as [Forwarded headers](/docs/ai-gateway/anthropic-messages#forwarded-headers) lists. A custom header that a policy reads, such as a session ID, stays in the proxy.
- To change the model, a policy sets `ctx.req.model`. `forward()` writes that into the body, or into the path for Gemini.
- On a streamed Chat Completions request, `forward()` always asks the gateway for usage, so `after()` gets the token counts. If the caller didn't set `stream_options.include_usage`, `forward()` adds it, and the usage reader drops the usage-only chunk from the reply. A caller that wants that chunk sets `stream_options.include_usage` itself.
- If a policy sets `ctx.state.upstream` to send a request to another API, `forward()` uses that API's own headers. It never sends the gateway token there.
- An abort signal only stops the wait for response headers. That way, a policy's timeout can't cut off a stream that has already started.

## Read token usage

`src/usage.ts` reads the token usage as the response passes through to the caller. For a JSON reply, it reads the body. For a stream, it reads each event. Each dialect reports usage in its own shape, so the module converts it to the `Usage` shape in `src/types.ts`. Two of its fields need a note. `inputTokens` leaves out cache reads and writes, and `outputTokens` includes reasoning and image output tokens:

```ts filename="src/types.ts"
export interface Usage {
  model: string;
  inputTokens: number;
  outputTokens: number; // includes reasoningTokens and imageOutputTokens
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  imageOutputTokens: number;
  estimated?: boolean; // true when the caller left before the final usage event
}
```

Callers sometimes stop early. A client might break out of a stream loop on `finish_reason`. In that case, the usage reader keeps reading the gateway's reply for up to 5 seconds, so the usage event at the end still counts. If no usage arrives in that time, the reader estimates it from the length of the request and the streamed text, and sets `estimated: true`. For a JSON reply, the reader keeps only the end of the body, where the usage object sits. That way, a generated image or another large reply doesn't fill the function's memory.

## Shape errors for each SDK

SDKs read errors from different JSON shapes. So `src/errors.ts` returns OpenAI-style errors on the OpenAI paths, Anthropic-style errors on `/anthropic`, and Google-style errors on `/gemini`. That way, each SDK shows the proxy's message in the error it throws.

## Deploy the proxy

`neon.ts` sets `aiGateway: true`. That turns on AI Gateway for the branch and injects `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` into the function. The function's slug, `proxy`, becomes part of its URL:

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  functions: {
    proxy: {
      name: 'AI Gateway proxy',
      source: './src/index.ts',
    },
  },
});
```

Check the code and deploy it:

```bash filename="Terminal"
npx tsc -p .
neon deploy
```

`neon deploy` bundles `src/index.ts`, deploys it to the linked branch, and prints the function URL:

```text
Function URLs
  • proxy: https://br-fancy-sea-bn8xbkcg-proxy.compute.c-10.us-east-2.aws.neon.tech/
```

Save the URL in your shell, since the commands in this guide use it:

```bash filename="Terminal"
export PROXY_URL=https://br-fancy-sea-bn8xbkcg-proxy.compute.c-10.us-east-2.aws.neon.tech
```

To print the URL again later, without the trailing slash, run `neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::'`.

## Create a proxy key

`scripts/keys.ts` creates, lists, and revokes proxy keys in the `proxy_keys` table of the branch in `.env.local`. A key has two parts: a readable ID and a random secret. The script stores only a hash of the key, so it prints each new key once. This code builds one:

```ts filename="scripts/keys.ts"
    const id = randomBytes(4).toString('hex');
    const key = `npk_${id}_${randomBytes(24).toString('base64url')}`;
    const hash = createHash('sha256').update(key).digest('hex');
```

Create a key for a developer:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice --user alice --team web
```

```text
id:  1a2b3c4d
key: npk_1a2b3c4d_FAKEKEYFAKEKEYFAKEKEYFAKEKEY0000
```

Store the key in a password manager. Then export it for the commands in this guide. Paste the key at the prompt and press Enter, which keeps it out of your shell history:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

## Send a first request

Send a Chat Completions request through the proxy:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5-4-mini","messages":[{"role":"user","content":"Name one planet."}]}' \
  | jq -r '.choices[0].message.content'
```

```text
Mars
```

The reply body is the gateway's own, passed through unchanged.

</Steps>

## Call each API with curl

The requests in the [Neon AI Gateway docs](/docs/ai-gateway/overview) work with the proxy too. Use `$PROXY_URL` in place of `$NEON_AI_GATEWAY_BASE_URL`, and a proxy key in place of the token. The following requests cover each dialect:

```bash filename="Terminal"
# OpenAI Responses
curl -s "$PROXY_URL/openai/v1/responses" \
  -H "Authorization: Bearer $PROXY_KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-5-4-mini","input":"Name one planet."}' | jq -r '.output[] | select(.type == "message") | .content[0].text'

# Anthropic Messages, with the key in x-api-key
curl -s "$PROXY_URL/anthropic/v1/messages" \
  -H "x-api-key: $PROXY_KEY" -H "anthropic-version: 2023-06-01" -H "Content-Type: application/json" \
  -d '{"model":"claude-haiku-5-5","max_tokens":64,"messages":[{"role":"user","content":"Name one planet."}]}' | jq -r '.content[0].text'

# Gemini, with the key in x-goog-api-key
curl -s "$PROXY_URL/gemini/v1beta/models/gemini-3-8-flash:generateContent" \
  -H "x-goog-api-key: $PROXY_KEY" -H "Content-Type: application/json" \
  -d '{"contents":[{"role":"user","parts":[{"text":"Name one planet."}]}]}' | jq -r '.candidates[0].content.parts[-1].text'

# Embeddings
curl -s "$PROXY_URL/v1/embeddings" \
  -H "Authorization: Bearer $PROXY_KEY" -H "Content-Type: application/json" \
  -d '{"model":"qwen3-embedding-0-6b","input":"hello"}' | jq '.data[0].embedding | length'

# Model list
curl -s "$PROXY_URL/v1/models" -H "Authorization: Bearer $PROXY_KEY" | jq '.data | length'
```

To stream, add `"stream":true` to the body and pass `-N` to curl. For Gemini, call `:streamGenerateContent?alt=sse` instead of `:generateContent`. The proxy passes each event through as the gateway sends it:

```bash filename="Terminal"
curl -sN "$PROXY_URL/anthropic/v1/messages" \
  -H "x-api-key: $PROXY_KEY" -H "anthropic-version: 2023-06-01" -H "Content-Type: application/json" \
  -d '{"model":"claude-haiku-5-5","max_tokens":64,"stream":true,"messages":[{"role":"user","content":"Name one planet."}]}'
```

## Connect SDKs

Each SDK needs two changes. Point its base URL at the proxy, and give it a proxy key as the API key. Keep the path suffix that the SDK uses with the gateway. [Authentication](/docs/ai-gateway/authentication#environment-variables) lists the suffix for each dialect.

### Connect the OpenAI SDK

Each file in `examples/` runs with `node`, such as `node examples/openai-client.ts`. It reads `PROXY_URL` and `PROXY_KEY` from your shell. In the OpenAI SDK, the base URL depends on the API. Use `$PROXY_URL/v1` for Chat Completions, embeddings, and the model list. Use `$PROXY_URL/openai/v1` for the Responses API:

```ts filename="examples/openai-client.ts"
import OpenAI from 'openai';

const chat = new OpenAI({ apiKey: process.env.PROXY_KEY, baseURL: `${process.env.PROXY_URL}/v1` });
const completion = await chat.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Name one planet.' }],
});
console.log(completion.choices[0].message.content);

const embedding = await chat.embeddings.create({ model: 'qwen3-embedding-0-6b', input: 'hello' });
console.log(embedding.data[0].embedding.length);

const responses = new OpenAI({ apiKey: process.env.PROXY_KEY, baseURL: `${process.env.PROXY_URL}/openai/v1` });
const response = await responses.responses.create({ model: 'gpt-5-4-mini', input: 'Name one planet.' });
console.log(response.output_text);
```

### Connect the Anthropic SDK

Set `baseURL` to `$PROXY_URL/anthropic`, without `/v1`. The SDK adds `/v1/messages` for you, and it sends the key in the `x-api-key` header. The rest of `examples/anthropic-client.ts` sends a Messages request:

```ts filename="examples/anthropic-client.ts"
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.PROXY_KEY,
  baseURL: `${process.env.PROXY_URL}/anthropic`,
});
```

### Connect the Google Gen AI SDK

Set `httpOptions.baseUrl` to `$PROXY_URL/gemini`, and set `apiVersion` to `v1beta`, the version the gateway serves. The SDK sends the key in the `x-goog-api-key` header for `apiKey`, and the proxy reads it from there. So you don't need the `Authorization` header that the [Gemini docs](/docs/ai-gateway/gemini) add for the gateway. The rest of `examples/gemini-client.ts` calls `generateContent`:

```ts filename="examples/gemini-client.ts"
import { GoogleGenAI } from '@google/genai';

const google = new GoogleGenAI({
  apiKey: process.env.PROXY_KEY,
  httpOptions: { apiVersion: 'v1beta', baseUrl: `${process.env.PROXY_URL}/gemini` },
});
```

### Connect the AI SDK

The [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider) package reads the gateway host and token from `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN`. It uses the Anthropic Messages path for Claude models, the Responses path for GPT models, and Chat Completions for the rest. To point it at the proxy, pass the proxy URL and a proxy key to `createNeon`. `examples/ai-sdk-client.ts` generates text with Claude, streams from Kimi, and embeds a string with this provider:

```ts filename="examples/ai-sdk-client.ts"
import { createNeon } from '@neon/ai-sdk-provider';
import { embed, generateText, streamText } from 'ai';

const neon = createNeon({ baseURL: process.env.PROXY_URL, apiKey: process.env.PROXY_KEY });
```

You can also set `NEON_AI_GATEWAY_BASE_URL` to the proxy URL and `NEON_AI_GATEWAY_TOKEN` to a proxy key, and use the default `neon` export. On a Neon Function, though, those names already hold the injected gateway values. That's why `createNeon` keeps the two apart.

## Run coding agents through the proxy

Give each developer a separate key for each coding agent, named after the agent. That way, you can revoke one without touching the others. Save each key in a file that only you can read. The examples below call it `~/.neon-proxy-key`. Paste the key at the `read -rs` line and press Enter. The terminal doesn't show the key, and it isn't part of a command, so it stays out of your shell history:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice-claude-code --user alice --team web
read -rs NEW_KEY
(umask 077 && printf '%s' "$NEW_KEY" > ~/.neon-proxy-key)
chmod 600 ~/.neon-proxy-key
unset NEW_KEY
```

### Run Claude Code

Claude Code sends every model request to the Anthropic Messages path. In `~/.claude/settings.json`, point `ANTHROPIC_BASE_URL` at the proxy's `/anthropic` path. Then set `apiKeyHelper` to a command that prints the key:

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "cat ~/.neon-proxy-key",
  "env": {
    "ANTHROPIC_BASE_URL": "https://br-fancy-sea-bn8xbkcg-proxy.compute.c-10.us-east-2.aws.neon.tech/anthropic"
  }
}
```

Claude Code sends the key in both the `Authorization` and `x-api-key` headers, and the proxy accepts either one. To check the setup, run `/status`. `API key` should show `apiKeyHelper`, and `Anthropic base URL` should show the proxy URL. If you want Claude Code to read its model list from the proxy's `/anthropic/v1/models` path, add `"CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY": "1"` to the `env` block. The [Claude Code guide](/guides/claude-code-neon-ai-gateway) covers the other settings, including model roles and the shell variables that override `apiKeyHelper`.

### Run Codex CLI

Codex CLI sends its requests to the OpenAI Responses path. Add a provider for the proxy to `~/.codex/config.toml`. Its `auth` command prints the key:

```toml filename="~/.codex/config.toml"
model = "gpt-5-5"
model_provider = "neonproxy"
model_catalog_json = "~/.codex/neon-models.json"

[model_providers.neonproxy]
name = "Neon AI Gateway proxy"
base_url = "https://br-fancy-sea-bn8xbkcg-proxy.compute.c-10.us-east-2.aws.neon.tech/openai/v1"
wire_api = "responses"

[model_providers.neonproxy.auth]
command = "sh"
args = ["-c", "cat ~/.neon-proxy-key"]
```

Codex runs the `auth` command and sends the output in the `Authorization: Bearer` header. The `model_catalog_json` setting points to `neon-models.json`. Create that file with the command in [Create a model catalog for the gateway](/guides/codex-neon-ai-gateway#create-a-model-catalog-for-the-gateway). The catalog lists the GPT models that Codex has metadata for.

### Run OpenCode

OpenCode V1, installed with `npm i -g opencode-ai`, has a `neon` provider. It builds each model's endpoint from `NEON_AI_GATEWAY_BASE_URL`. According to the [OpenCode guide](/guides/opencode-neon-ai-gateway), it uses `/v1` for Chat Completions and `/openai/v1` for GPT models. Point the variable at the proxy in the shell that starts OpenCode:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL=https://br-fancy-sea-bn8xbkcg-proxy.compute.c-10.us-east-2.aws.neon.tech
```

Then tell OpenCode to read the key from that file. Add this to `~/.config/opencode/opencode.json`:

```json filename="~/.config/opencode/opencode.json"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "neon/kimi-k3",
  "provider": {
    "neon": {
      "options": {
        "apiKey": "{file:~/.neon-proxy-key}"
      }
    }
  }
}
```

The OpenCode guide also covers the V2 config, model choices, and prompt caching for Claude.

## Manage proxy keys

`scripts/keys.ts` manages keys on the branch in `.env.local`. Give each key a `--user` and a `--team`. Policies read those values from `ctx.caller`. You can also pass `--days`, which sets a date after which the key stops working. The first key below expires after 90 days. The second uses `--meta`, which the next paragraph covers:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name bob-laptop --user bob --team data --days 90
node --env-file=.env.local scripts/keys.ts create --name ci-nightly --team web --meta '{"pipeline":"nightly"}'
```

`--meta` stores free-form JSON in the key's row. Policies read it as `ctx.caller.meta`. To list the keys and their status, run:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts list
```

Revoke a key by its ID when a developer leaves or a key leaks:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts revoke 41647cda
```

New keys work on their first request, but revocations aren't instant. Each function instance keeps its cached lookup until it expires, so a revoked key can keep working for up to 30 seconds. To change that window, edit `CACHE_TTL_MS` in `src/proxy-keys.ts`. A shorter window means more key lookups in Postgres.

To replace a key without a gap, create the new key, switch the caller to it, and then revoke the old key. A caller with a revoked or expired key gets a `401`, shaped like its SDK's errors, with the message `Missing, invalid, or revoked proxy key`.

## Add policies

Policies add rules to the proxy. Think of each policy as a checkpoint that a request passes through on its way to the gateway. A policy is an object with optional hooks, declared in `src/types.ts`:

```ts filename="src/types.ts"
export interface Policy {
  name: string;
  routes?(app: Hono): void; // called once at startup, for routes under /_proxy/<name>/
  before?(ctx: Ctx): Promise<Response | void>; // return a Response to block the request
  forward?(
    ctx: Ctx,
    next: (opts?: { signal?: AbortSignal }) => Promise<Response>
  ): Promise<Response>; // wrap forwarding
  after?(ctx: Ctx, res: ResponseInfo, usage: Usage | null): Promise<void>; // runs in waitUntil
}
```

Each hook runs at a different point of a request:

- `before(ctx)` runs in array order, after authentication. It can read the caller and the request, change `ctx.req`, or return a `Response` to block the request. A blocking response also stops the `before` hooks that come after it.
- `forward(ctx, next)` wraps the request to the gateway. The first policy in the array wraps the ones after it. A policy calls `next()` once or more, can change `ctx.req` between calls, or can return a `Response` from somewhere else.
- `after(ctx, res, usage)` runs in array order once the reply ends or the caller disconnects. It runs inside [`waitUntil`](/docs/compute/functions/reference/runtime-limits#timeouts), so it never delays the reply.

`src/policies.ts` lists the policies in the order they run. A policy's `routes` hook mounts endpoints that it owns under `/_proxy/<name>/`. The example policy in `src/policies/request-log.ts` logs one line from each hook:

```ts filename="src/policies.ts"
import { requestLog } from './policies/request-log';
import type { Policy } from './types';

// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog];
```

Every response carries an `x-proxy-request-id` header. The policies log that same ID, so you can match a response to its log lines. The `after` hooks run for each request that passes authentication and parsing. That includes requests a policy blocked and requests that failed with a `500` or `502`. To read the `request-log` lines for one request, use [`neon logs query`](/docs/cli/logs) with the request's `x-proxy-request-id`:

```bash filename="Terminal"
neon logs query --source function --service-name neon-function/proxy --since 10m \
  --search 6db6a66f-f1d0-422a-9ad0-831c07e656dd --sort-order asc -o json | jq -r '.logs[].message'
```

```text
{"hook":"before","id":"6db6a66f-f1d0-422a-9ad0-831c07e656dd","key":"55083f89","path":"/anthropic/v1/messages","model":"claude-haiku-5-5","stream":false}
{"hook":"forward","id":"6db6a66f-f1d0-422a-9ad0-831c07e656dd","status":200,"ms":526}
{"hook":"after","id":"6db6a66f-f1d0-422a-9ad0-831c07e656dd","status":200,"completed":true,"ttfbMs":527,"usage":{"model":"claude-haiku-5-5","inputTokens":14,"outputTokens":6,"cacheReadTokens":0,"cacheWriteTokens":0,"reasoningTokens":0,"imageOutputTokens":0}}
```

`completed` is `false` when the caller disconnected or the stream failed. `usage` is `null` for errors, for requests a policy blocked, and for the model lists. Neon keeps function logs for the period in [Log retention](/docs/introduction/monitor-logs#log-retention). A policy that needs a lasting record should write to Postgres instead.

Each of these guides adds one module to this proxy. None of them depends on another:

- [Spend limits](/guides/ai-gateway-proxy-spend-limits): budgets per key, user, and team.
- [Model access](/guides/ai-gateway-proxy-model-access): which models each key can call.
- [Retries and fallback](/guides/ai-gateway-proxy-retries-fallback): retry failed requests and fall back to other models.
- [Provider keys and failover](/guides/ai-gateway-proxy-byok-failover): send requests to a provider API with your own provider key.
- [OIDC and session auth](/guides/ai-gateway-proxy-oidc-session-auth): accept workload identity and user session tokens as well as proxy keys.
- [Cost logs and traces](/guides/ai-gateway-proxy-cost-logs-traces): a per-request cost log in Postgres and traces.
- [Request archive](/guides/ai-gateway-proxy-request-archive): keep requests and responses for review.
- [Redaction and guardrails](/guides/ai-gateway-proxy-redaction-guardrails): redact or block content before it reaches a model.

## Store model prices

No policy in this guide uses prices. The spend limits and cost logs policies do, and they read them from the `model_prices` table. Reading from one table means both policies compute the same cost. In `src/prices.ts`, `getPrice` looks up a model's price and caches it for 60 seconds. `costUsd` computes the cost of a `Usage`, and `ratesFor` picks the long-context price tier that applies. This is the cost function:

```ts filename="src/prices.ts"
export function costUsd(usage: Usage, price: Price): number {
  const r = ratesFor(price, usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens);
  const textOutput = usage.outputTokens - usage.imageOutputTokens;
  return (
    (usage.inputTokens * r.input +
      usage.cacheReadTokens * r.cacheRead +
      usage.cacheWriteTokens * r.cacheWrite +
      textOutput * r.output +
      usage.imageOutputTokens * r.imageOutput) /
    1e6
  );
}
```

`scripts/sync-prices.ts` fills the table from the [model catalog](https://neon.com/models.json). Run it after you create the tables, and again when the catalog changes:

```bash filename="Terminal"
node --env-file=.env.local scripts/sync-prices.ts
```

```text
synced 79 model prices
```

To set your own price for a model, update its row and set `source` to `custom`, and later syncs leave that row as it is.

## Test on a preview branch

Each Neon branch has its own database and function URLs. So a preview branch gets its own proxy and its own tables. You can test a policy change there without touching production keys or logs. First, save a copy of your `.env.local`. Then create a branch and switch to it:

```bash filename="Terminal"
cp .env.local .env.local.main
neon checkout preview/proxy-test --create
```

`neon checkout --create` creates the branch, applies `neon.ts` to it, and pulls the branch's variables into `.env.local`. Applying `neon.ts` deploys the proxy to the branch. The proxy gets the branch's own gateway credentials and a URL that includes the branch ID:

```text
Created branch preview/proxy-test (br-little-tooth-bn4cr4n6) from neon.ts policy.
```

The branch's `proxy_keys` table starts as a copy of the parent's, so existing keys work on the branch's proxy too. Keys you create on the branch work only there. Revoking a key on the branch doesn't revoke it on the parent, either. Create a key on the branch and export it with the branch's URL:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name preview-ci --user ci --team web
read -rs PREVIEW_KEY && export PREVIEW_KEY
export PREVIEW_URL=$(neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::')
```

The key works on the branch's proxy. On the parent's proxy, the same key gets a `401`. Run both checks:

```bash filename="Terminal"
curl -s -o /dev/null -w '%{http_code}\n' "$PREVIEW_URL/v1/models" -H "Authorization: Bearer $PREVIEW_KEY"
curl -s -o /dev/null -w '%{http_code}\n' "$PROXY_URL/v1/models" -H "Authorization: Bearer $PREVIEW_KEY"
```

```text
200
401
```

To deploy a policy change to the branch, run `neon deploy`. It updates only the branch's proxy. When you're done, switch back to `main`, delete the branch, and restore your `.env.local`:

```bash filename="Terminal"
neon checkout main
neon branches delete preview/proxy-test
mv .env.local.main .env.local
```

## Understand the limits of a proxy

The proxy enforces its rules only on requests it receives. Anyone who can create or reveal an AI Gateway [credential](/docs/ai-gateway/authentication) in any project of your organization can skip the proxy. So can anyone who deploys a function that gets the injected token. Limit that access to the people who run the proxy.

Requests through the proxy count toward your account's AI Gateway [rate limits and daily spend limit](/docs/ai-gateway/models#rate-limits) and draw on your organization's [prepaid balance](/docs/ai-gateway/prepaid-credits).

The proxy runs within the [Neon Functions runtime limits](/docs/compute/functions/reference/runtime-limits). Those include the account-wide limit on concurrent invocations, and the time-to-first-byte and heartbeat timeouts for streams. A request body over 10 MiB gets a `413` with the plain-text body `request body too large`. A large base64 image or PDF can hit that limit. The platform rejects the request before the proxy runs, so no policy or proxy log line sees it.

Each request also takes one more network hop than a direct call to the gateway, because it goes through the function on your branch.

## Troubleshooting

<details>
<summary>401 Missing, invalid, or revoked proxy key</summary>

The proxy couldn't find an active key for the credential in the request. Check that the caller sends a proxy key that starts with `npk_`, not a gateway token. Then run `node --env-file=.env.local scripts/keys.ts list`. It should show the key as `active` on the branch the caller's URL points to. A key created on a preview branch doesn't exist on the parent branch.

</details>

<details>
<summary>404 POST /gemini/v1/models/gemini-3-8-flash:generateContent is not a path this proxy serves</summary>

The Google Gen AI SDK defaults to API version `v1`, but the gateway serves `v1beta`. Set `apiVersion: 'v1beta'` in `httpOptions`, as in [Connect the Google Gen AI SDK](#connect-the-google-gen-ai-sdk). The proxy returns the same error for any path outside its route list. That includes the gateway's `/ai-gateway/...` aliases, and `//v1/...` from a `PROXY_URL` that ends in `/`.

</details>

<details>
<summary>400 The request body is not valid JSON</summary>

The proxy couldn't parse the request body. Check the quoting of the `-d` argument in curl, and confirm the request sends JSON.

</details>

<details>
<summary>413 request body too large</summary>

The request body is over the platform's size limit, as [Understand the limits of a proxy](#understand-the-limits-of-a-proxy) describes. The proxy never received it. Make the images or files in the request smaller.

</details>

<details>
<summary>500 A proxy policy failed</summary>

A policy's `before` or `forward` hook threw an error. The error is in the function logs, under `before() failed` or `forward() failed`. To find it, run `neon logs query --source function --service-name neon-function/proxy --since 10m --search failed`.

</details>

<details>
<summary>400 unknown model "no-such-model"</summary>

The gateway rejected the model ID, and the proxy passed the error along. Check the ID in the [model catalog](/docs/ai-gateway/models).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do callers see the gateway token?">
No. Neon injects the gateway token into the function as `NEON_AI_GATEWAY_TOKEN`. Only `forward()` reads it, to set the `Authorization` header on requests to the gateway. Callers send proxy keys, and the proxy never returns the token in a response.
</FaqItem>

<FaqItem question="Does the proxy store prompts or responses?">
The proxy in this guide doesn't store them. Postgres holds only hashed keys. The `request-log` policy logs the path, model, status, and token counts of each request. A policy that keeps requests, like the one in [Request archive](/guides/ai-gateway-proxy-request-archive), stores whatever you configure it to store.
</FaqItem>

<FaqItem question="What usage does after() get when a client disconnects?">
When a client disconnects, `res.completed` is `false`. If the gateway's reply ends within 5 seconds of the disconnect, `usage` holds the reported counts. A longer reply gets an estimate instead. The estimate is based on the request size and the text that had streamed, and it's marked with `estimated: true`.
</FaqItem>

<FaqItem question="Can I serve the proxy from my own domain?">
Yes. You can serve it from a domain you own by declaring that domain in `neon.ts` with `customDomains`. See [Custom domains for Neon Functions](/docs/compute/functions/custom-domains).
</FaqItem>

</Faq>

## Next steps

- [neon-ai-gateway-proxy](https://github.com/rishi-raj-jain/neon-ai-gateway-proxy): the example repository with the full proxy code
- [Neon Functions environment variables](/docs/compute/functions/environment-variables): the variables Neon injects, including the AI Gateway token
- [Function logs](/docs/compute/functions/logs): read the proxy's log lines in the Console or with `neon logs query`
- [AI Gateway coding agents](/docs/ai-gateway/coding-agents): which endpoint each kind of coding agent needs
- [Use Claude Code with Neon AI Gateway](/guides/claude-code-neon-ai-gateway) and [Use OpenAI Codex CLI with Neon AI Gateway](/guides/codex-neon-ai-gateway): the full agent setups that the proxy settings build on
- [Build an LLM proxy with Neon Functions, Neon AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions): a backend for your own chat frontend, with signed-in users

<NeedHelp/>
