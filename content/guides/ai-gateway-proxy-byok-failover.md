---
title: Fall back to your own provider keys from Neon AI Gateway
subtitle: Deploy a Neon AI Gateway proxy on Neon Functions with a module that keeps OpenAI, Anthropic, and Google API keys as function secrets, fails over to them, and records in Postgres which upstream served each request.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To fail over from [Neon AI Gateway](/docs/ai-gateway/overview) to your own OpenAI, Anthropic, or Google account, deploy the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions with the `byok` module. The module keeps your provider keys as [function secrets](/docs/compute/functions/environment-variables#secrets-and-config-variables), reads routing rules from Postgres, and records which upstream served each request.

In this guide, you'll set up failover before the caller gets a byte, send chosen callers to the provider first, and accept a provider key with each request.

## Demo

Here's the module running. The tabs show the provider keys as function secrets, two routes, a request that the gateway served, and a request that failed over to OpenAI:

<Tabs labels={["Secrets", "Routes", "Request", "Failover"]}>

<TabItem>

**Secrets** lists the provider keys on the proxy function. Neon stores them as secrets, so the listing shows their names and leaves out the values.

![neon functions get listing OPENAI_API_KEY, ANTHROPIC_API_KEY, ANTHROPIC_API_KEY_RESEARCH, and GEMINI_API_KEY as secrets with no values](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-byok-failover/ai-gateway-proxy-byok-failover-secrets.png)

</TabItem>

<TabItem>

**Routes** shows two rows in `byok_routes`. The first sends the `research` team to its own Anthropic account first, with the gateway as fallback. The second sends one proxy key to its provider, with `fallback` off.

![The byok_routes table with a provider-first row for team research and a provider-only row for one proxy key](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-byok-failover/ai-gateway-proxy-byok-failover-routes.png)

</TabItem>

<TabItem>

**Request** shows a Chat Completions request that the gateway served. The `x-proxy-upstream: neon` header sits next to the gateway's own response headers.

![curl output with HTTP/2 200, x-proxy-upstream: neon, the gateway rate limit headers, and the reply](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-byok-failover/ai-gateway-proxy-byok-failover-request.png)

</TabItem>

<TabItem>

**Failover** shows the same request on a preview branch. There, the `x-byok-fault` header makes the gateway leg return `503`. OpenAI served the request instead, so the response carries `x-proxy-upstream: openai` and `x-proxy-failover: neon 503`.

![curl output with HTTP/2 200, x-proxy-failover: neon 503, x-proxy-upstream: openai, OpenAI response headers, and the reply](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-byok-failover/ai-gateway-proxy-byok-failover-failover.png)

</TabItem>

</Tabs>

## Understand how the proxy picks an upstream

For each request, the `byok` module looks for the caller's route. It checks the `byok_routes` row for the caller's proxy key first, then the row for its team, then the `*` row, which covers every other caller.

In the default `neon` mode, the proxy calls the gateway first. If the gateway fails before any byte reaches the caller, the proxy sends the same request to the provider's API. Think of the provider as a backup supplier that gets the order only when the first one can't fill it.

`provider` mode reverses the order, and so does a request that sends its own key in `x-provider-key`. In both cases, the route's `fallback` column decides whether the second upstream runs at all. The module labels the response with `x-proxy-upstream`, and it records the upstream, the key source, and the token counts in `byok_usage`:

<InlineSvg src="/docs/guides/ai-gateway-proxy-byok-failover/ai-gateway-proxy-byok-failover-flow.svg" title="Apps, SDKs, and coding agents call the proxy Neon Function with a proxy key and, optionally, their own provider key in x-provider-key. The byok module reads the caller's route from the byok_routes table in Postgres. It sends the request either to Neon AI Gateway with the injected token, on /v1/chat/completions, /openai/v1/responses, /anthropic/v1/messages, or the Gemini path, or to the OpenAI, Anthropic, or Google API with a provider key from the function's secrets. When the first upstream fails before the first byte, the request goes to the other one. The proxy streams the reply back with an x-proxy-upstream header and writes a row to byok_usage." />

## Prerequisites

- A Neon account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), and a project in a region where both [Neon Functions](/docs/compute/functions/overview) and AI Gateway are available, such as AWS US East (Ohio)
- An API key for each provider you want the proxy to use: [OpenAI](https://platform.openai.com/api-keys), [Anthropic](https://platform.claude.com/docs/en/get-api-key), or [Google AI Studio](https://aistudio.google.com/apikey), each billed to that provider account
- The [Neon CLI](/docs/cli/install) 9.20.0 or later, installed with `npm i -g neon@latest` and logged in
- Node.js 24, which runs the TypeScript scripts and examples without a build step

The example repository includes the proxy from [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions). That guide covers how the proxy authenticates callers, forwards requests, and reads token usage.

<Steps>

## Create the Neon Function app

Clone the example repository and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-byok-failover
cd neon-ai-gateway-proxy-byok-failover
npm install
cp .env.example .env.local
```

These are the main dependencies:

- `hono`: routes requests in the Neon Function
- `pg`: reads proxy keys and routes from Postgres and writes the usage rows
- `@neon/functions`: `waitUntil` and the connection pool helper
- `@neon/config`: the types for `neon.ts`
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, and `@neon/ai-sdk-provider`: the SDK clients in `examples/`

The module this guide explains is in `src/policies/byok.ts`. `src/policies.ts` registers it after the base proxy's request log policy. Everything else in `src/` is the base proxy.

## Link a Neon project and create the tables

Link the directory to your Neon project and its default branch. The CLI writes a `.neon` file and pulls the branch's `DATABASE_URL` into `.env.local`:

```bash filename="Terminal"
neon link
```

Create the base proxy's tables, then the module's tables:

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f byok.sql
```

`byok.sql` creates `byok_usage`, which gets one row per request, and `byok_routes`, which holds a row for each proxy key or team that doesn't use the default route:

```sql filename="byok.sql"
create table if not exists byok_routes (
  scope text primary key,  -- 'key:<proxy key ID>', 'team:<team>', or '*'
  mode text not null default 'neon' check (mode in ('neon', 'provider')),
  fallback boolean not null default true,
  key_set text             -- suffix of the secret names, for example RESEARCH for ANTHROPIC_API_KEY_RESEARCH
);
```

The `scope` column holds `key:<proxy key ID>`, `team:<team>`, or `*` for every other caller. `mode` sets which upstream goes first, and `fallback` turns the second upstream on or off. `key_set` names a suffix for the secret names, so a team can bill to its own provider account.

## Add your provider keys

Add the keys for the providers you use to `.env.local`. If a provider has no key, the proxy has no provider leg for it, so its requests stay on the gateway:

```bash filename=".env.local"
OPENAI_API_KEY=sk-proj-your-openai-key
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key
GEMINI_API_KEY=your-gemini-api-key
```

`neon.ts` declares each key under the function's `env` with a small helper. A declaration without a `type` is a secret. `onUndefined: 'skip'` keeps a deployed key when a later deploy runs without its value:

```ts filename="neon.ts"
// Optional secrets: a deploy without the value keeps the one already deployed.
const secret = (value: string | undefined) => ({
  value,
  required: false as const,
  onUndefined: 'skip' as const,
});
```

```ts filename="neon.ts"
      env: {
        OPENAI_API_KEY: secret(process.env.OPENAI_API_KEY),
        ANTHROPIC_API_KEY: secret(process.env.ANTHROPIC_API_KEY),
        GEMINI_API_KEY: secret(process.env.GEMINI_API_KEY),
        ANTHROPIC_API_KEY_RESEARCH: secret(process.env.ANTHROPIC_API_KEY_RESEARCH),
        BYOK_FAULTS: { value: process.env.BYOK_FAULTS, required: false, type: 'config' },
      },
```

The `ANTHROPIC_API_KEY_RESEARCH` key belongs to the `research` team's key set, as [Send chosen callers to your provider account first](#send-chosen-callers-to-your-provider-account-first) shows. `BYOK_FAULTS` is the test switch that [Test on a preview branch](#test-on-a-preview-branch) turns on.

## Deploy the proxy

Deploy with `.env.local` loaded, so `neon.ts` can read the keys. The function receives only the variables that `neon.ts` declares:

```bash filename="Terminal"
neon deploy --env .env.local
export PROXY_URL=$(neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::')
```

Next, list the function's variables. For a secret, Neon shows the name and type but never the value:

```bash filename="Terminal"
neon functions get proxy --list-env-variables
```

```text filename="Output"
Environment
Name               Type
ANTHROPIC_API_KEY  secret
GEMINI_API_KEY     secret
OPENAI_API_KEY     secret
```

## Create a proxy key

Create a key for a developer. The script prints the key once and stores only its hash. The [Manage proxy keys](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) section of the base guide covers the details:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice --user alice --team web
```

Export the key for the commands in this guide. Paste it at the prompt and press Enter, which keeps it out of your shell history:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

## Send a first request

Send a request through the proxy with your proxy key. The default route tries the gateway first, so the gateway serves this one:

```bash filename="Terminal"
curl -s -D /dev/stderr "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" -H "content-type: application/json" \
  -d '{"model":"gpt-5-4-mini","messages":[{"role":"user","content":"Say hi in three words"}]}' \
  | jq -r '.choices[0].message.content'
```

```text filename="Output"
HTTP/2 200
content-type: application/json
x-proxy-request-id: 6c780d54-36be-471f-9b30-9c78836a994a
x-proxy-upstream: neon
...
Hi there, friend.
```

</Steps>

## Fail over from the gateway to your provider

On the default route, a request goes to the provider only when the gateway fails in one of the ways below. Two more things have to be true. The model needs an entry in `MODELS` that maps to a provider serving the same endpoint, and you need a key for that provider:

| Gateway result                                                     | What the module does                                     |
| ------------------------------------------------------------------ | -------------------------------------------------------- |
| Any `5xx` status                                                   | Sends the request to the provider                        |
| `429` with `REQUEST_LIMIT_EXCEEDED`                                | Sends the request to the provider                        |
| A network error                                                    | Sends the request to the provider                        |
| No headers or no first chunk within `BYOK_TIMEOUT_MS`, on a stream | Cancels the gateway request and sends it to the provider |
| Any status with `X-Should-Retry: false`                            | Returns the error to the caller                          |
| Any other `4xx`, such as `400` for an invalid request              | Returns the error to the caller                          |

Your provider account has its own limits. That's why a request that the gateway refuses with `REQUEST_LIMIT_EXCEEDED` can still run on the provider. When a model takes too long, the gateway sends `X-Should-Retry: false`. [Troubleshooting](/docs/ai-gateway/troubleshooting#upstream-errors) advises against sending the same prompt again, so the module returns that error instead of trying the provider. The `check()` function makes that call for each leg:

```ts filename="src/policies/byok.ts"
// Decide from the status (and a 429's error code) whether to try the other upstream.
async function check(leg: Leg, res: Response): Promise<Outcome> {
  if (res.ok) return { res };
  const text = await res.text();
  const copy = new Response(text, { status: res.status, headers: res.headers });
  const fail = { fail: `${leg.upstream} ${res.status}`, res: copy };
  if (leg.upstream === 'neon') {
    if (res.headers.get('x-should-retry') === 'false') return { res: copy };
    if (res.status >= 500) return fail;
    if (res.status === 429 && text.includes('REQUEST_LIMIT_EXCEEDED')) return fail;
    return { res: copy };
  }
  if (res.status >= 500 || [401, 403, 404, 429].includes(res.status)) return fail;
  return { res: copy };
}
```

A streamed reply can start with `200` and then stall. So the module waits for the first chunk before the caller sees anything. If the first chunk doesn't arrive within `BYOK_TIMEOUT_MS`, which defaults to 15 seconds, the module cancels the gateway request and starts over on the provider.

Once the caller has received a chunk, a failure ends the stream instead. A second upstream would start a different reply, as [Streaming fallback](/docs/ai-gateway/recipes/model-fallback#streaming-fallback) explains. Requests that don't stream wait for the gateway's own timeout.

To change the stream timeout, set it as a config variable:

```bash filename="Terminal"
neon functions deploy proxy --src src/index.ts --config-var BYOK_TIMEOUT_MS=30000
```

A response from the provider carries `x-proxy-upstream` set to `openai`, `anthropic`, or `google`. It also carries `x-proxy-failover` with the reason, such as `neon 503`, `neon 429`, or `neon timeout`. Those requests bill to your provider account, not to your AI Gateway balance.

If both upstreams fail, the caller gets the first error response that came back. `x-proxy-failover` lists both failures, for example `neon 503, openai 500`.

## Send chosen callers to your provider account first

Setting `mode` to `provider` on a route puts the provider first for a team or a proxy key. What happens next depends on `fallback`. With `fallback` on, the gateway serves the request when the provider fails. With `fallback` off, the provider's error goes back to the caller.

On the provider leg, the module moves on after any `5xx`, a `401`, `403`, `404`, or `429`, a network error, or a stream timeout.

This example sends the `research` team to its own Anthropic account first. It also keeps one proxy key on its provider with no fallback:

```bash filename="Terminal" shouldWrap
neon psql -- -c "insert into byok_routes (scope, mode, fallback, key_set) values ('team:research', 'provider', true, 'RESEARCH'), ('key:b84a1cb3', 'provider', false, null)"
```

The key ID is the readable part of a proxy key. `node --env-file=.env.local scripts/keys.ts list` prints it. Route changes can take up to 30 seconds to apply, which is the cache window in `routeFor()`.

With `key_set` set to `RESEARCH`, the module reads `ANTHROPIC_API_KEY_RESEARCH` instead of `ANTHROPIC_API_KEY` for the `research` team. `neon.ts` already declares that secret, so add the team's key to `.env.local` and deploy again:

```bash filename=".env.local"
ANTHROPIC_API_KEY_RESEARCH=sk-ant-research-team-key
```

```bash filename="Terminal"
neon deploy --env .env.local
```

This is the part of `before()` that picks the key for the caller's key set and sets the order of the legs:

```ts filename="src/policies/byok.ts"
    const route = await routeFor(ctx);
    const secret = t
      ? process.env[KEY_NAMES[t.provider] + (route.keySet ? `_${route.keySet}` : '')]
      : undefined;
    const key = requestKey ?? secret;
    const provider: Leg | null =
      t && key
        ? { upstream: t.provider, keySource: requestKey ? 'request' : 'secret', key, target: t }
        : null;
    // A provider route without fallback keeps the caller off the gateway.
    if (!provider && route.mode === 'provider' && !route.fallback) {
      return errorResponse(
        ctx,
        400,
        'byok_provider_only',
        `This proxy key uses provider APIs only, and the proxy can't send ${what} to a provider`
      );
    }
    const legs =
      provider && (requestKey || route.mode === 'provider')
        ? [provider, neon]
        : provider
          ? [neon, provider]
          : [neon];
    ctx.state.byokLegs = route.fallback ? legs : legs.slice(0, 1);
```

Some requests have no provider leg at all. These include embeddings, Decisions, a model outside `MODELS` or on an endpoint its provider doesn't serve, and a key set with no secret for the model's provider. The gateway serves those requests.

On a `provider` route with `fallback` off, the proxy returns `400` with `byok_provider_only` in the caller's API format instead. Model lists always come from the gateway, whatever the route says.

The route follows the proxy key. A coding agent or SDK that uses a `research` team key gets the same order, and you don't need to change the client.

## Pass a provider key with each request

A caller can send its own provider key in the `x-provider-key` header. The module puts the provider leg first and uses that key, so the request bills to the caller's provider account. The module doesn't store or log the key.

It removes the header in `before()`, so later policies can't read it. The base `forward()` also sends only an allowlist of caller headers to any upstream. This is the code that reads the key and the fault switch, then drops both headers:

```ts filename="src/policies/byok.ts"
    // Read the per-request key and the fault switch, then drop both headers.
    const requestKey = ctx.req.headers.get('x-provider-key');
    ctx.state.byokFault = FAULTS ? ctx.req.headers.get('x-byok-fault') : null;
    ctx.req.headers.delete('x-provider-key');
    ctx.req.headers.delete('x-byok-fault');
```

Watch out for this: with `fallback` on in the caller's route, a request that the provider rejects goes to the gateway and bills to your balance. Set `fallback` to `false` for callers who must stay on their own account.

Send the header with curl, reading your Anthropic key from `ANTHROPIC_API_KEY`, or set it as a default header on the SDK client:

<CodeTabs labels={["curl", "OpenAI SDK", "Anthropic SDK", "Google Gen AI SDK"]}>

```bash
curl -s "$PROXY_URL/anthropic/v1/messages" \
  -H "x-api-key: $PROXY_KEY" -H "x-provider-key: $ANTHROPIC_API_KEY" \
  -H "content-type: application/json" \
  -d '{"model":"claude-haiku-5-5","max_tokens":256,"messages":[{"role":"user","content":"Say hi in three words"}]}'
```

```ts filename="examples/own-key-openai.ts"
const client = new OpenAI({
  baseURL: `${process.env.PROXY_URL}/v1`,
  apiKey: process.env.PROXY_KEY,
  defaultHeaders: { 'x-provider-key': process.env.OPENAI_API_KEY },
});
```

```ts filename="examples/own-key-anthropic.ts"
const client = new Anthropic({
  baseURL: `${process.env.PROXY_URL}/anthropic`,
  apiKey: process.env.PROXY_KEY,
  defaultHeaders: { 'x-provider-key': process.env.ANTHROPIC_API_KEY },
});
```

```ts filename="examples/own-key-genai.ts"
const ai = new GoogleGenAI({
  apiKey: process.env.PROXY_KEY,
  httpOptions: {
    baseUrl: `${process.env.PROXY_URL}/gemini`,
    apiVersion: 'v1beta',
    headers: { 'x-provider-key': process.env.GEMINI_API_KEY! },
  },
});
```

</CodeTabs>

Each file in `examples/` sends one request and prints the upstream. To run one, load `.env.local` so the provider key is available:

```bash filename="Terminal"
node --env-file=.env.local examples/own-key-anthropic.ts
```

The header works only for models in `MODELS`, on an endpoint that their provider serves. For any other model, the proxy returns `400` with `byok_unsupported` and doesn't send the request anywhere. The response body looks like this:

```json
{
  "error": {
    "message": "x-provider-key doesn't apply to kimi-k3 on /v1/chat/completions",
    "type": "invalid_request_error",
    "code": "byok_unsupported"
  }
}
```

Model list requests ignore the header. That's why clients such as Claude Code can still list models through the proxy.

### Pass a provider key from Claude Code

Claude Code 2.1.227 and later adds the headers in `ANTHROPIC_CUSTOM_HEADERS` to its requests, in `Name: Value` format. The [environment variables reference](https://code.claude.com/docs/en/env-vars) says so. Set up Claude Code for the proxy as the proxy guide's [Run Claude Code](/guides/ai-gateway-proxy-neon-functions#run-claude-code) section shows. Then set the variable when you start Claude Code, which keeps the key out of `settings.json`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
claude-own-key() {
  ANTHROPIC_CUSTOM_HEADERS="x-provider-key: $(security find-generic-password -s anthropic-api-key -w)" claude "$@"
}
```

The `claude-own-key` function reads your Anthropic key from a login keychain item named `anthropic-api-key`.

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
claude-own-key() {
  ANTHROPIC_CUSTOM_HEADERS="x-provider-key: $(cat ~/.anthropic-api-key)" claude "$@"
}
```

The `claude-own-key` function reads your Anthropic key from `~/.anthropic-api-key`, a file that only your user can read.

</TabItem>

</Tabs>

A request for a model that isn't in `MODELS` returns `byok_unsupported`. So point Claude Code's main and background models at Claude models in the map, using `ANTHROPIC_MODEL` and `ANTHROPIC_DEFAULT_HAIKU_MODEL`, which the same reference describes. Add them to the `env` block next to `ANTHROPIC_BASE_URL`:

```json filename="~/.claude/settings.json"
{
  "env": {
    "ANTHROPIC_MODEL": "claude-haiku-5-5",
    "ANTHROPIC_DEFAULT_HAIKU_MODEL": "claude-haiku-5-5"
  }
}
```

## Map model IDs and provider endpoints

Neon model IDs use dashes. OpenAI and Google write version numbers with dots, so `MODELS` maps each Neon ID to the provider's own ID. The entries include [`gpt-5.4-mini`](https://developers.openai.com/api/docs/models/gpt-5.4-mini) at OpenAI, [`claude-haiku-5-5`](https://platform.claude.com/docs/en/about-claude/models/overview) at Anthropic, and [`gemini-3.8-flash`](https://aistudio.google.com/docs/models) at Google.

To let another model fail over, add a line with its provider and the ID from that provider's model list:

```ts filename="src/policies/byok.ts"
// Neon model ID -> provider and the provider's model ID. OpenAI and Google
// write versions with dots, so check each provider's model list when you add one.
const MODELS: Record<string, [Provider, string]> = {
  'gpt-5-4-mini': ['openai', 'gpt-5.4-mini'],
  'gpt-5-5': ['openai', 'gpt-5.5'],
  'claude-haiku-5-5': ['anthropic', 'claude-haiku-5-5'],
  'claude-sonnet-5-5': ['anthropic', 'claude-sonnet-5-5'],
  'gemini-3-8-flash': ['google', 'gemini-3.8-flash'],
};
```

Each provider request goes to the endpoint that matches the path the caller used:

| Proxy path                                                                | Models | Provider endpoint                                                                                           | Auth headers                                 |
| ------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `/v1/chat/completions`                                                    | GPT    | `https://api.openai.com/v1/chat/completions`                                                                | `Authorization: Bearer`                      |
| `/v1/chat/completions`                                                    | Gemini | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`                                  | `Authorization: Bearer`                      |
| `/openai/v1/responses`                                                    | GPT    | `https://api.openai.com/v1/responses`                                                                       | `Authorization: Bearer`                      |
| `/anthropic/v1/messages`                                                  | Claude | `https://api.anthropic.com/v1/messages`                                                                     | `Authorization: Bearer`, `anthropic-version` |
| `/gemini/v1beta/models/{model}:generateContent`, `:streamGenerateContent` | Gemini | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, `:streamGenerateContent` | `x-goog-api-key`                             |

The endpoints and headers come from each provider's API reference. Those are OpenAI's [Chat Completions](https://developers.openai.com/api/reference/resources/chat) and [Responses](https://developers.openai.com/api/reference/resources/responses) references, Anthropic's [API overview](https://platform.claude.com/docs/en/api/overview), and Google's [Gemini API reference](https://aistudio.google.com/api-reference) and [OpenAI compatibility](https://aistudio.google.com/docs/openai) pages. The query string passes through unchanged. A Gemini request with `?alt=sse`, for example, keeps that parameter on the provider leg.

The module passes the caller's `anthropic-version` header to Anthropic. If the caller sends none, it sends `2026-10-21`, the version in Anthropic's API overview.

Anthropic's [API versions](https://platform.claude.com/docs/en/api/versioning) page says `2026-10-21` rejects `temperature`, `top_p`, and `top_k` with a `400`. So on that version or later, the module removes them from Anthropic requests.

The gateway accepts `max_tokens` on Chat Completions. Still, OpenAI's [chat completion reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) marks it as deprecated and says that some reasoning models reject it. `gpt-5.4-mini` and `gpt-5.5` return `400` for it. So the module sends the value as `max_completion_tokens` on the OpenAI leg.

Claude requests on `/v1/chat/completions` have no provider leg, because Anthropic describes its OpenAI SDK compatibility layer as [not a long-term or production-ready solution for most use cases](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk). To send one provider's requests to another host that serves the same API, set `BYOK_OPENAI_URL`, `BYOK_ANTHROPIC_URL`, or `BYOK_GOOGLE_URL` as a config variable.

## See which upstream served a request

Each SDK exposes response headers a little differently, but you can read `x-proxy-upstream` and `x-proxy-failover` from all of them. The OpenAI and Anthropic SDKs return the headers from `.withResponse()`, as `examples/upstream-openai.ts` and `examples/upstream-anthropic.ts` show:

<CodeTabs labels={["OpenAI SDK", "Google Gen AI SDK", "AI SDK"]}>

```ts filename="examples/upstream-openai.ts"
const { data, response } = await client.chat.completions
  .create({ model: 'gpt-5-4-mini', messages: [{ role: 'user', content: 'Say hi in three words' }] })
  .withResponse();

console.log(
  'upstream:',
  response.headers.get('x-proxy-upstream'),
  'failover:',
  response.headers.get('x-proxy-failover') ?? 'none'
);
```

```ts filename="examples/upstream-genai.ts"
const headers = response.sdkHttpResponse?.headers ?? {};
console.log(
  'upstream:',
  headers['x-proxy-upstream'],
  'failover:',
  headers['x-proxy-failover'] ?? 'none'
);
```

```ts filename="examples/upstream-ai-sdk.ts"
console.log(
  'upstream:',
  response.headers?.['x-proxy-upstream'],
  'failover:',
  response.headers?.['x-proxy-failover'] ?? 'none'
);
```

</CodeTabs>

Run the OpenAI example:

```bash filename="Terminal"
node examples/upstream-openai.ts
```

When the gateway serves the request, the output looks like this:

```text filename="Output"
upstream: neon failover: none
Hi there, friend.
```

When each response ends, the module writes a `byok_usage` row. The row records the upstream, the provider's model ID, the key source (`neon`, `secret`, or `request`), the failover reason, and the token counts. This query splits the last day's usage by the account that pays for it:

```sql
select coalesce(team, '-') as team, upstream, key_source, count(*) as requests,
       sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens
from byok_usage
where created_at > now() - interval '1 day'
group by 1, 2, 3
order by 1, 2, 3;
```

If `completed` is `false`, the response ended early. That happens when the caller disconnected, or when the upstream failed after the first chunk.

## Keep chosen traffic on your own provider account

Some provider agreements set data retention terms for your own account. OpenAI's [Zero Data Retention](https://developers.openai.com/api/docs/guides/your-data) needs OpenAI's prior approval, and it applies to the organizations and projects you configure. Anthropic's [zero data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) is enabled for each organization by its account team.

To keep a caller on such an account, give its proxy key or team a `provider` route with `fallback` set to `false`. The proxy then sends that caller's requests only to the provider's API. Model lists are the exception, as [Send chosen callers to your provider account first](#send-chosen-callers-to-your-provider-account-first) describes.

Requests that run on the gateway follow [AI Gateway data retention](/docs/ai-gateway/data-retention). `byok_usage` stores no prompts or replies.

## Test on a preview branch

A preview branch starts with a copy of the proxy function, its secrets, and its tables. That lets you make the gateway leg fail on the branch without touching the default branch. `neon.ts` declares the fault switch, `BYOK_FAULTS`, as a config variable. It stays unset unless you pass it.

Create a branch, switch to it, and deploy with the switch on:

```bash filename="Terminal"
neon branches create --name preview/byok
neon checkout preview/byok
BYOK_FAULTS=allow neon deploy
```

A deploy to the default branch without `BYOK_FAULTS` removes the variable there. That's why the header has no effect in production. On the branch, `x-byok-fault` makes the gateway leg fail in one of four ways:

| `x-byok-fault`   | Gateway leg                                      | Headers on the response                                  |
| ---------------- | ------------------------------------------------ | -------------------------------------------------------- |
| `neon-503`       | Returns `503` with an over-capacity error        | `x-proxy-failover: neon 503` and the provider's name     |
| `neon-429`       | Returns `429` with `REQUEST_LIMIT_EXCEEDED`      | `x-proxy-failover: neon 429` and the provider's name     |
| `neon-stall`     | Returns `200` with no body, on a stream          | `x-proxy-failover: neon timeout` and the provider's name |
| `neon-midstream` | Breaks the stream a second after the first chunk | `x-proxy-upstream: neon`, and the stream ends early      |

With the branch still checked out, save its function URL. Then send a streamed request with a fault:

```bash filename="Terminal"
export PREVIEW_URL=$(neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::')
curl -sN -D /dev/stderr -o /dev/null "$PREVIEW_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" -H "content-type: application/json" \
  -H "x-byok-fault: neon-stall" \
  -d '{"model":"gpt-5-4-mini","stream":true,"messages":[{"role":"user","content":"Say hi"}]}'
```

The branch has a copy of `proxy_keys`, so a proxy key from the default branch works there. When you're done, switch back with `neon checkout main` and delete the branch with `neon branches delete preview/byok`.

## Troubleshooting

<details>
<summary>x-provider-key doesn't apply to kimi-k3 on /v1/chat/completions</summary>

This happens when the model isn't in `MODELS`, or when its provider doesn't serve that endpoint. Claude on `/v1/chat/completions` is one example. Add the model to `MODELS`, or send Claude requests to `/anthropic/v1/messages`.

</details>

<details>
<summary>This proxy key uses provider APIs only, and the proxy can't send kimi-k3 on /v1/chat/completions to a provider</summary>

The error code is `byok_provider_only`. It means the caller's route has `mode` set to `provider` and `fallback` set to `false`, and the request has no provider leg. To fix it, add the model to `MODELS`, deploy the secret for the route's key set, or turn on `fallback` for a caller that the gateway may serve.

</details>

<details>
<summary>x-proxy-failover: anthropic 401, with x-proxy-upstream: neon</summary>

Anthropic returned `401`. Its [API errors](https://platform.claude.com/docs/en/api/errors) page lists that status for a malformed, revoked, or expired key. Because `fallback` is on in the caller's route, the gateway served the request anyway. Check that the key in `x-provider-key`, or the secret for the caller's key set, is active.

</details>

<details>
<summary>A key you put in .env.local is missing from neon functions get proxy --list-env-variables</summary>

The same variable is set in your shell. A shell variable takes precedence over the same name in the `--env` file, even when it's empty. An empty value counts as unset. Run `unset ANTHROPIC_API_KEY`, or the name that's missing, and deploy again.

</details>

<details>
<summary>x-byok-fault has no effect</summary>

`BYOK_FAULTS` isn't `allow` on that branch's deployment, which is the case on the default branch. To check it, run `neon functions get proxy --list-env-variables` on the branch.

</details>

<details>
<summary>A stream ends early with x-proxy-upstream: neon and no x-proxy-failover</summary>

The gateway failed after the first chunk reached the caller. A second upstream at that point would mix two replies, so the proxy ends the stream. Send the request again from the client.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does the gateway token reach the provider?">
No. A provider request carries only the provider key. That key comes from your secrets or from `x-provider-key`. The request goes from the function to the provider's API without passing through the gateway, so it doesn't count toward your AI Gateway usage or limits.
</FaqItem>

<FaqItem question="Does a failover run the same model?">
Yes. On the provider leg, the proxy sends the provider's ID for the model, taken from `MODELS`. So a `gpt-5-4-mini` request runs as `gpt-5.4-mini` on OpenAI. The reply's `model` field comes from the upstream that served it. A reply from OpenAI therefore carries OpenAI's snapshot ID for the model.
</FaqItem>

<FaqItem question="Can callers read the provider keys?">
No. Callers hold only proxy keys. Neon returns the names of secrets, never their values. The base proxy also drops provider account and rate limit headers from provider responses.
</FaqItem>

<FaqItem question="What does the caller get when both upstreams fail?">
The caller gets the earliest error response from either upstream. The `x-proxy-failover` header lists each failure. If neither upstream returned a response, such as after a timeout and a network error, the proxy returns `504` with `byok_no_upstream`.
</FaqItem>

<FaqItem question="Does the proxy apply these rules to every request in my organization?">
Only requests that go through the proxy. See [the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy) in the proxy guide.
</FaqItem>

</Faq>

## Next steps

- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions) for the base proxy, its policy hooks, and its limits
- [Add retries and model fallback to Neon AI Gateway with a proxy](/guides/ai-gateway-proxy-retries-fallback) to retry failed requests and fall back to other models on the gateway
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback) for the error classes the gateway returns
- [Neon Functions environment variables](/docs/compute/functions/environment-variables) for secrets, config variables, and deploy-time values
- [AI Gateway data retention](/docs/ai-gateway/data-retention) for what applies to requests on the gateway

<NeedHelp/>
