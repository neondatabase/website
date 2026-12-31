---
title: Add retries and model fallback to Neon AI Gateway with a proxy
subtitle: Retry failed model requests and fall back to other models in a Neon Function proxy for Neon AI Gateway, with fallback chains and an attempts log in Postgres.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T10:00:00.000Z'
updatedOn: '2026-12-31T20:12:26.216Z'
---

To give every app and coding agent that calls [Neon AI Gateway](/docs/ai-gateway/overview) retries and model fallback, deploy the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions with its fallback module. The proxy retries failed attempts with exponential backoff, as the [troubleshooting page](/docs/ai-gateway/troubleshooting#upstream-errors) recommends. Then it moves to the next model in a fallback chain stored in Postgres and records each attempt.

In this guide, you'll store chains for models and aliases. You'll also send a chain with one request, read which model answered, and test your chains on a preview branch.

## Demo

Here the proxy moves requests to another model. The tabs use curl, Claude Code 2.1.358, and the OpenAI SDK, and the Attempts tab shows what the proxy recorded:

<Tabs labels={["curl", "Claude Code", "Attempts", "Streaming"]}>

<TabItem>

**curl** sends a request for the `fast` alias on a preview branch, where a test fault makes GPT-5.4 Mini return `503`. After three attempts on GPT-5.4 Mini, Claude Haiku 5.5 answers. The `x-proxy-*` headers show that.

![Terminal adding a 503 test fault for gpt-5-4-mini, then running curl against the proxy, which prints pgvector and the headers x-proxy-attempts 4, x-proxy-fallback true, and x-proxy-model claude-haiku-5-5](/docs/guides/ai-gateway-proxy-retries-fallback/ai-gateway-proxy-retries-fallback-curl.png)

</TabItem>

<TabItem>

**Claude Code** runs a session where a test fault makes Claude Sonnet 5.5 fail after the first task. The proxy retries Sonnet, then sends the requests to Claude Haiku 5.5. The second task finishes without an error.

![Claude Code creating primes.mjs on Sonnet 5.5, then changing it to print 20 primes after the proxy fell back to Haiku 5.5](/docs/guides/ai-gateway-proxy-retries-fallback/ai-gateway-proxy-retries-fallback-claude-code.png)

</TabItem>

<TabItem>

**Attempts** lists the `proxy_attempts` rows for that session. They show the retries on Sonnet and the fallback to Haiku.

![neon psql output listing proxy_attempts rows: three claude-sonnet-5-5 requests with status 200, then two requests that each retried claude-sonnet-5-5 after 503 and fell back to claude-haiku-5-5](/docs/guides/ai-gateway-proxy-retries-fallback/ai-gateway-proxy-retries-fallback-attempts.png)

</TabItem>

<TabItem>

**Streaming** runs an OpenAI SDK script that streams from the `fast` alias with the same test fault. The stream starts on Claude Haiku 5.5, because GPT-5.4 Mini failed before it sent any content.

![Terminal running node stream.ts, printing model claude-haiku-5-5, attempts 4, followed by the numbers 1 to 10](/docs/guides/ai-gateway-proxy-retries-fallback/ai-gateway-proxy-retries-fallback-stream.png)

</TabItem>

</Tabs>

## Understand how the proxy retries and falls back

Every request names a model or an alias. The proxy looks up the chain of models for that name in Postgres and sends the request to the first model in it. Think of the rest of the chain as a ranked list of backups.

The proxy reads the result of each attempt, and the result decides what happens next. A `429` or `5xx` that can clear gets a retry on the same model, after a backoff wait. A per-model token limit sends the request to the next model at once. An account-wide limit goes back to the caller, because it applies to every model in the chain. A request error goes back to the caller too.

Streams need one extra step. The proxy holds back a stream's response until its first content arrives. That way, a stream that fails before any content can still move to another model:

<InlineSvg src="/docs/guides/ai-gateway-proxy-retries-fallback/ai-gateway-proxy-retries-fallback-flow.svg" title="A caller such as curl, an SDK, or Claude Code sends a request with a proxy key to the proxy, a Neon Function. The fallback module reads the chain for the requested model from the fallback_chains table in Postgres and sends one request per attempt to Neon AI Gateway with the injected gateway token. It retries 429 and 5xx responses with backoff and moves to the next model in the chain when a model keeps failing. It returns the first good response with x-proxy-model and x-proxy-attempts headers, and writes each attempt to the proxy_attempts table." />

## Prerequisites

- A Neon account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), and a project in a region where both [Neon Functions](/docs/compute/functions/overview) and AI Gateway are available, such as AWS US East (Ohio)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest` and logged in
- Node.js 24 or later, so that `node` can run the `.ts` examples without a build step
- Git, to clone the example repository

The example includes the base proxy. For the details on how it routes, authenticates, and forwards requests, read [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions).

<Steps>

## Create the Neon Function app

The example already has the base proxy and the fallback module registered, so a clone is ready to deploy. Clone it and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-retries-fallback
cd neon-ai-gateway-proxy-retries-fallback
npm install
```

The install brings in these main dependencies:

- `hono` to route the gateway's paths in the function
- `pg` and `@neon/functions` to query Postgres from the function and to write the attempts after each response with `waitUntil`
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, and `@neon/ai-sdk-provider`, as dev dependencies, for the client examples in `examples/`

Next, copy the environment variable file. Later, `neon link` writes the branch's `DATABASE_URL` into it, and `scripts/keys.ts` reads it from there:

```bash filename="Terminal"
cp .env.example .env.local
```

## Link the project and create the tables

Link the directory to your Neon project and its default branch. Then create the tables on that branch with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
neon link
neon psql -- -f schema.sql
neon psql -- -f fallback.sql
neon psql -- -f chains.sql
```

`schema.sql` holds the base proxy's `proxy_keys` and `model_prices` tables, and `fallback.sql` adds three tables for the module:

- `fallback_chains` lists the models to try for each name that callers send as `model`. That name can be a model ID, which goes first in its own chain, or an alias such as `fast`. Each chain belongs to one `dialect`, the gateway endpoint the caller uses. A model that one endpoint serves can be missing from another.
- `proxy_attempts` gets one row per attempt. Each row holds the status, what the proxy did next in `outcome`, and how long the attempt waited and ran.
- `fallback_faults` holds test faults for a preview branch, as shown in [Test the chain on a preview branch](#test-the-chain-on-a-preview-branch).

Each chain is keyed by its name and dialect:

```sql filename="fallback.sql"
-- Fallback chains: callers send `name` as the model, and the proxy tries `models` in order.
CREATE TABLE IF NOT EXISTS fallback_chains (
  name       text NOT NULL,
  dialect    text NOT NULL DEFAULT 'chat' CHECK (dialect IN ('chat', 'responses', 'anthropic', 'gemini')),
  models     text[] NOT NULL CHECK (cardinality(models) BETWEEN 1 AND 5),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (name, dialect)
);
```

`chains.sql` adds the example chains from [Store fallback chains](#store-fallback-chains), including the `fast` alias.

## Walk through the retry loop

The module is in `src/policies/fallback.ts`. Its `forward()` hook finds the chain, then works through the models in order. For each model, it sets `ctx.req.model` and runs the loop below. Each attempt calls the base `forward()` through `next()`:

```ts filename="src/policies/fallback.ts"
      ctx.req.model = model;
      let wait = 0;
      for (let n = 1; n <= MAX_ATTEMPTS; n++) {
        if (Date.now() + wait >= deadline) break;
        if (wait) await sleep(wait);
        const started = Date.now();
        const timeout = ctx.req.stream ? FIRST_EVENT_TIMEOUT_MS : ATTEMPT_TIMEOUT_MS;
        const result = await attempt(ctx, next, Math.min(timeout, deadline - started));
        record({
          status: result.status,
          outcome: result.verdict,
          error: result.error,
          waited_ms: wait,
          duration_ms: Date.now() - started,
        });
        tried = model;
        if (['ok', 'stop', 'fail'].includes(result.verdict)) return respond(ctx, result, model);
        if (result.body !== null) failed = { result, model };
        if (result.verdict === 'next') {
          cooling.set(model, Date.now() + (result.retryAfterMs ?? 60_000));
          break;
        }
        if ((result.retryAfterMs ?? 0) > MAX_RETRY_AFTER_MS) break;
        // Full jitter: a random wait up to a ceiling that doubles after each retry.
        wait = result.retryAfterMs ?? Math.round(Math.random() * BASE_DELAY_MS * 2 ** (n - 1));
      }
```

The loop stops at the attempt limit or the deadline, and a verdict can end it sooner. `classify()` turns each error into one of those verdicts. It follows the error classes in the [model fallback recipe](/docs/ai-gateway/recipes/model-fallback#classify-errors):

```ts filename="src/policies/fallback.ts"
// Follows the error classes in the AI Gateway model fallback recipe.
function classify(status: number, headers: Headers, text: string): Verdict {
  if (status < 400) return 'ok';
  if (headers.get('x-should-retry') === 'false') return 'stop';
  const body = parse(text);
  const message = messageOf(body);
  if (status === 403 && body.unavailable_reason === 'paid_plan_required') return 'stop';
  if (status === 403 && (body.unavailable_reason === 'billing_country_required' || body.unavailable_reason === 'region_restricted')) return 'next';
  if (status === 429) {
    if (body.unavailable_reason === 'credits_required') return 'stop';
    if (/daily spend limit|across all models/.test(message)) return 'stop';
    if (/token limit for model/.test(message)) return 'next';
    return 'retry';
  }
  if ([500, 502, 503, 504].includes(status)) return 'retry';
  return 'fail';
}
```

The rest of the file has the attempt and stream code. `attempt()` times each try and holds a stream until its first content arrives. If the stream fails later, `passThrough()` turns that failure into an error event. `after()` writes all the attempts in one `INSERT` once the response ends, so the caller doesn't wait for the write.

## Register the module

`src/policies.ts` adds `fallback` to the end of the base proxy's policy list:

```ts filename="src/policies.ts" {1,6}
import { fallback } from './policies/fallback';
import { requestLog } from './policies/request-log';
import type { Policy } from './types';

// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog, fallback];
```

Because `fallback` is the last entry, its `forward()` is the innermost one. Each retry calls the base `forward()` directly. A policy listed before it sees one call per request, not one per attempt.

## Declare the settings

The module reads its settings from config variables. `neon.ts` declares them, so `neon deploy` sets each one from your shell when it's set. When a variable isn't set, the deploy [removes it](/docs/compute/functions/environment-variables#in-neonts) from the function:

```ts filename="neon.ts" {1-10,18-23}
// Fallback settings, read from the environment when you deploy. Unset ones use the module's defaults.
const fallbackSettings = [
  'FALLBACK_MAX_ATTEMPTS',
  'FALLBACK_BASE_DELAY_MS',
  'FALLBACK_MAX_RETRY_AFTER_MS',
  'FALLBACK_ATTEMPT_TIMEOUT_MS',
  'FALLBACK_FIRST_EVENT_TIMEOUT_MS',
  'FALLBACK_DEADLINE_MS',
  'FALLBACK_FAULTS',
];

export default defineConfig({
  aiGateway: true,
  functions: {
    proxy: {
      name: 'AI Gateway proxy',
      source: './src/index.ts',
      env: Object.fromEntries(
        fallbackSettings.map((name) => [
          name,
          { value: process.env[name], required: false, type: 'config' as const },
        ])
      ),
    },
  },
});
```

`type: 'config'` makes each one a [config variable](/docs/compute/functions/environment-variables#secrets-and-config-variables), which is why `neon functions get proxy --list-env-variables` prints their values.

## Deploy and send a first request

Deploy the proxy:

```bash filename="Terminal"
neon deploy
```

Copy the function URL that `neon deploy` printed into `PROXY_URL`, then create a proxy key:

```bash filename="Terminal"
export PROXY_URL=https://your-proxy.example.com
node --env-file=.env.local scripts/keys.ts create --name alice --user alice --team web
```

```text
id:  1a2b3c4d
key: npk_1a2b3c4d_FAKEKEYFAKEKEYFAKEKEYFAKEKEY0000
```

The script prints the key once. The database keeps only a hash of it. The [Manage proxy keys](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) section of the base guide covers the other options. Paste the key at the silent `read -rs` prompt, so it doesn't show on screen or get saved to your shell history:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

Send a request for `fast`, save the response headers to `headers.txt`, and print the proxy's headers:

```bash filename="Terminal"
curl -s -D headers.txt "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fast", "messages": [{"role": "user", "content": "Which Postgres extension stores vectors? Name only."}]}' \
  | jq -r '.choices[0].message.content'
grep -i '^x-proxy' headers.txt
```

```text
pgvector
x-proxy-attempts: 1
x-proxy-fallback: false
x-proxy-model: gpt-5-4-mini
x-proxy-request-id: 8a0b1435-de6b-4980-a03f-a1e18899d9e9
```

The first model in the chain answered on its first attempt. The database also records that attempt in `proxy_attempts`:

```bash filename="Terminal"
neon psql -- -c "SELECT attempt, model, status, outcome FROM proxy_attempts ORDER BY id DESC LIMIT 1"
```

```text
 attempt |    model     | status | outcome
---------+--------------+--------+---------
       1 | gpt-5-4-mini |    200 | ok
```

</Steps>

## Retry failed attempts

The proxy retries an attempt on the same model after a `500`, `502`, `503`, or `504`, or a `429` from the upstream provider. It also retries when no response arrives, because the connection failed or the attempt timed out.

Each retry waits first. If the response has a `Retry-After` time, the proxy waits for that long. Otherwise it picks a random wait up to a ceiling that doubles after each retry. The randomness keeps many callers from retrying at the same moment. When `Retry-After` asks for a longer wait than `FALLBACK_MAX_RETRY_AFTER_MS`, the proxy moves to the next model instead of waiting.

These config variables set the limits. The table lists the defaults from the module:

| Variable                          | Default  | What it limits                                                                  |
| --------------------------------- | -------- | ------------------------------------------------------------------------------- |
| `FALLBACK_MAX_ATTEMPTS`           | `3`      | Attempts on each model before the proxy moves to the next model                 |
| `FALLBACK_BASE_DELAY_MS`          | `500`    | Ceiling of the first backoff wait, doubled after each retry                     |
| `FALLBACK_MAX_RETRY_AFTER_MS`     | `10000`  | Longest `Retry-After` wait the proxy accepts before a retry                     |
| `FALLBACK_ATTEMPT_TIMEOUT_MS`     | `120000` | Time a non-streamed attempt has to return its response headers                  |
| `FALLBACK_FIRST_EVENT_TIMEOUT_MS` | `30000`  | Time a streamed attempt has to send its first event                             |
| `FALLBACK_DEADLINE_MS`            | `180000` | Time from the request to the start of a response, across all attempts and waits |

To change a limit, set it in your shell when you deploy, for example `FALLBACK_MAX_ATTEMPTS=2 neon deploy`. Be careful with the attempt timeout. A timed-out attempt runs again from the start, so set `FALLBACK_ATTEMPT_TIMEOUT_MS` above the longest non-streamed response you expect.

If every attempt fails with an error from a model, the caller gets the last one, with the status and body the gateway sent. Sometimes no attempt gets a response at all. That happens when each one timed out, lost its connection, or ended its stream before any content. In that case the proxy returns its own error in the caller's API format. It's a `502` when no model is left to try, or this `504` when the deadline passes:

```json
{
  "error": {
    "message": "No model in the fallback chain answered before the proxy deadline",
    "type": "api_error",
    "code": "deadline_exceeded"
  }
}
```

## Identify errors that skip retries and fallback

The proxy returns these errors after the first attempt, with no retry and no fallback. The list follows the stop and fail-fast rows of the recipe's [error classes](/docs/ai-gateway/recipes/model-fallback#classify-errors):

- A `429` with `REQUEST_LIMIT_EXCEEDED` for an account-wide limit: the daily spend limit, the account-wide token limit, or `unavailable_reason: "credits_required"`. These apply to your whole account, as [Usage limits](/docs/ai-gateway/prepaid-credits#usage-limits) describes.
- A `403` with `unavailable_reason: "paid_plan_required"`.
- Any other `4xx`, such as an invalid parameter.
- Any response with `X-Should-Retry: false`, which the gateway sends after a long generation timed out.

Some `429`s name a model, such as `AI Gateway input token limit for model "gpt-5-4-mini"`. That limit applies to the named model only. The proxy sends the request to the next model right away, with no wait. It skips the limited model on later requests until its `Retry-After` time. If the response has no `Retry-After`, the skip lasts 60 seconds. The proxy never skips the last model in the chain. Each [isolate](/docs/compute/functions/reference/runtime-limits#concurrency) keeps its own skip list, because the list is held in memory.

## Store fallback chains

`chains.sql` has a chain for each endpoint. Change the models to the ones you use, then run the file again:

```sql filename="chains.sql"
INSERT INTO fallback_chains (name, dialect, models) VALUES
  ('fast', 'chat', '{gpt-5-4-mini,claude-haiku-5-5,gemini-3-8-flash}'),
  ('claude-sonnet-5-5', 'anthropic', '{claude-sonnet-5-5,claude-haiku-5-5}'),
  ('gpt-5-4-mini', 'responses', '{gpt-5-4-mini,gpt-6-luna}'),
  ('gemini-3-8-flash', 'gemini', '{gemini-3-8-flash,gemini-3-1-flash-lite}')
ON CONFLICT (name, dialect) DO UPDATE SET models = EXCLUDED.models, updated_at = now();
```

```bash filename="Terminal"
neon psql -- -f chains.sql
```

The `dialect` decides which models a chain can hold:

- `chat` is the Chat Completions endpoint, `/v1/chat/completions`. It serves models from every provider, so one chain can mix GPT, Claude, Gemini, and open-weight models.
- `anthropic`, `responses`, and `gemini` are the Anthropic Messages, OpenAI Responses, and Gemini endpoints. Each one serves only the models on its supported models list: [Anthropic Messages](/docs/ai-gateway/anthropic-messages#supported-models), [OpenAI Responses](/docs/ai-gateway/openai-responses#supported-models), and [Gemini](/docs/ai-gateway/gemini#supported-models).

A chain that names a model its endpoint doesn't serve fails only when the proxy reaches that model. So test each chain on a preview branch before you rely on it. Embeddings requests get retries but no chain. Vectors from another embedding model can't be compared with the ones you stored. The proxy caches each chain lookup, including a miss, for 30 seconds per isolate, so a changed chain applies within that time.

The client examples in `examples/` read `PROXY_URL` and `PROXY_KEY` from your shell. `examples/anthropic.ts` calls the Anthropic SDK with `claude-sonnet-5-5`, so it uses that chain without any code change:

```bash filename="Terminal"
node examples/anthropic.ts
```

```text
model claude-sonnet-5-5, attempts 1
pgvector
```

`examples/gemini.ts` uses the `gemini-3-8-flash` chain on the Gemini endpoint. There, the model is part of the URL path. The Google Gen AI SDK exposes the response headers in `sdkHttpResponse`:

```ts filename="examples/gemini.ts"
const headers = result.sdkHttpResponse?.headers ?? {};
console.log(`model ${headers['x-proxy-model']}, attempts ${headers['x-proxy-attempts']}`);
```

```bash filename="Terminal"
node examples/gemini.ts
```

```text
model gemini-3-8-flash, attempts 1
pgvector
```

## Send a chain with one request

A caller can send its own chain with the request. That chain wins over the stored one, for that request only. The proxy reads a `models` array from the JSON body. Clients that can't add body fields can send the comma-separated `x-fallback-models` header instead. Either way, the requested model goes first. Before the proxy forwards the request, it removes `models` from the body. Some models reject fields they don't know, as GPT-5.4 Mini does with `400 ai gateway upstream model rejected the request: Unknown parameter: 'models'`.

With curl, add `models` to the body:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5-4-mini", "models": ["claude-haiku-5-5"], "messages": [{"role": "user", "content": "Which Postgres extension stores vectors? Name only."}]}' \
  | jq -r '.choices[0].message.content'
```

```text
pgvector
```

With the OpenAI SDK, pass `models` next to the other parameters. Then read the headers with `withResponse()`, as `examples/chat.ts` does:

```ts filename="examples/chat.ts"
const { data, response } = await client.chat.completions
  .create({
    model: 'gpt-5-4-mini',
    max_tokens: 100,
    messages: [
      {
        role: 'user',
        content: 'Name the Postgres extension for vector search. Reply with the name only.',
      },
    ],
    // @ts-expect-error models is a proxy field, removed before the request reaches the gateway
    models: ['claude-haiku-5-5', 'gemini-3-8-flash'],
  })
  .withResponse();
```

```bash filename="Terminal"
node examples/chat.ts
```

```text
model gpt-5-4-mini, attempts 1
pgvector
```

To turn off fallback for one request but keep the retries, send `x-fallback: off`. The proxy then tries only the requested model, even if that model has a stored chain.

## Stream through a fallback

For a streamed request, the proxy sends the caller nothing until the first content arrives. It holds back the events before that, such as a role-only chunk, `message_start`, or `response.created`. An event with text, reasoning, a tool call, or the end of the response counts as content.

An attempt can fail before then. The failure can be an error status, an error event, a stream that breaks or ends, or no event within `FALLBACK_FIRST_EVENT_TIMEOUT_MS`. In that case the proxy retries or moves to the next model, as it does without streaming. Once content reaches the caller, the proxy stays on that model. Switching midway would mix two answers in one stream, as the [streaming fallback](/docs/ai-gateway/recipes/model-fallback#streaming-fallback) section of the recipe explains.

A reasoning model can send events for a while before its first content. The proxy stops holding them once they pass `MAX_HELD_BYTES`, or once the first one is older than `MAX_HOLD_MS`. It then sends them on with the next event and stays on that model.

`examples/stream.ts` streams from the `fast` alias. It catches any error that arrives in the stream:

```ts filename="examples/stream.ts"
try {
  for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
  console.log();
} catch (err) {
  console.log(`\nStream failed: ${(err as Error).message}`);
}
```

```bash filename="Terminal"
node examples/stream.ts
```

```text
model gpt-5-4-mini, attempts 1
1
2
3
4
5
6
7
8
9
10
```

If the upstream stream breaks after content has reached the caller, the proxy ends the stream with an error event in the caller's API format. The SDK then raises an error. It doesn't return a cut-off answer as if it were complete:

```text
model gpt-5-4-mini, attempts 1
1

Stream failed: The model stream failed after it started
```

The Anthropic SDK raises `The model stream failed after it started (path: /anthropic/v1/messages, type: api_error)`, and the Google Gen AI SDK raises an error with the status `UNAVAILABLE`. The attempts table records that attempt with the outcome `interrupted`.

## Read which model answered

Every request that goes through the module gets these response headers:

| Header             | Value                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `x-proxy-model`    | The model whose response or error the caller got, or the last model tried when none responded |
| `x-proxy-attempts` | How many attempts the proxy sent, across all models                                           |
| `x-proxy-fallback` | `true` when the response came from a model other than the first in the chain                  |
| `x-should-retry`   | `false` on each error that the module returns                                                 |

The response body's `model` field holds the gateway's own name, such as `system.ai.claude-haiku-5-5`. For the catalog ID, read the `x-proxy-model` header instead. For reports, query `proxy_attempts`. This query lists the attempts for the last request:

```bash filename="Terminal"
neon psql -- -c "SELECT attempt, model, status, outcome, left(error, 50) AS error, waited_ms FROM proxy_attempts WHERE request_id = (SELECT request_id FROM proxy_attempts ORDER BY id DESC LIMIT 1) ORDER BY attempt"
```

For a request that fell back, the query prints:

```text
 attempt |      model       | status | outcome  |                       error                        | waited_ms
---------+------------------+--------+----------+----------------------------------------------------+-----------
       1 | gpt-5-4-mini     |    503 | retry    | ai gateway upstream model is temporarily over capa |         0
       2 | gpt-5-4-mini     |    503 | retry    | ai gateway upstream model is temporarily over capa |       137
       3 | gpt-5-4-mini     |    503 | fallback | ai gateway upstream model is temporarily over capa |       721
       4 | claude-haiku-5-5 |    200 | ok       |                                                    |         0
```

The `outcome` column says what happened to each attempt:

| `outcome`      | Meaning                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------ |
| `ok`           | The attempt answered                                                                       |
| `retry`        | The attempt failed, and the proxy tried the same model again                               |
| `fallback`     | The attempt failed, and the proxy moved to the next model                                  |
| `exhausted`    | The attempt failed with no model left to try                                               |
| `deadline`     | The attempt failed, and `FALLBACK_DEADLINE_MS` left no time for another one                |
| `stop`, `fail` | The proxy returned the error without a retry, for an account-wide limit or a request error |
| `skip`         | The model was cooling down after a per-model token limit, so the proxy sent nothing        |
| `interrupted`  | The attempt answered, and its stream broke after content reached the caller                |

`fallback-report.sql` shows, for each model and day, how often a request had to leave that model for another one:

```sql filename="fallback-report.sql"
SELECT date_trunc('day', created_at) AS day,
       model,
       count(DISTINCT request_id) AS requests,
       count(*) FILTER (WHERE outcome = 'retry') AS retries,
       count(*) FILTER (WHERE outcome = 'fallback') AS fallbacks,
       count(*) FILTER (WHERE outcome = 'exhausted') AS exhausted
FROM proxy_attempts
WHERE created_at > now() - interval '7 days'
GROUP BY 1, 2
ORDER BY 1 DESC, fallbacks DESC;
```

```bash filename="Terminal"
neon psql -- -f fallback-report.sql
```

## Turn off retries in the client SDKs

Client SDKs retry failed requests too. A retry from the SDK runs the proxy's whole chain again. The [OpenAI Node SDK README](https://github.com/openai/openai-node#retries) and the [Anthropic TypeScript SDK docs](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript#retries) say that both SDKs retry `429` and `5xx` errors twice by default. They skip that retry when the response has `x-should-retry: false`, as the [troubleshooting page](/docs/ai-gateway/troubleshooting#upstream-errors) notes for gateway timeouts. The proxy sets that header on each error it returns. So these SDKs and Claude Code send the request once and pass the error on.

The AI SDK doesn't read the header. Its [`maxRetries`](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text) option defaults to `2`, so set it to `0`. For the provider setup, see [Connect the AI SDK](/guides/ai-gateway-proxy-neon-functions#connect-the-ai-sdk) in the base guide. `examples/ai-sdk.ts` points the provider at the proxy and sets `maxRetries: 0`:

```ts filename="examples/ai-sdk.ts"
const neon = createNeon({ baseURL: process.env.PROXY_URL, apiKey: process.env.PROXY_KEY });

const { text } = await generateText({
  model: neon('fast'),
  prompt: 'Name the Postgres extension for vector search. Reply with the name only.',
  maxRetries: 0, // the proxy retries, so the AI SDK doesn't repeat failed requests
});
```

```bash filename="Terminal"
node examples/ai-sdk.ts
```

```text
pgvector
```

To turn off SDK retries everywhere, set `maxRetries: 0` on the OpenAI and Anthropic clients too. Their docs show how. The Google Gen AI SDK retries only when you set `httpOptions.retryOptions`, according to its [`HttpRetryOptions` reference](https://googleapis.github.io/js-genai/release_docs/interfaces/types.HttpRetryOptions.html).

## Use fallback chains from Claude Code

If you set up Claude Code as the base guide's [Run Claude Code](/guides/ai-gateway-proxy-neon-functions#run-claude-code) section shows, its requests go through the module. A stored `anthropic` chain applies to every session that requests its model, as the `claude-sonnet-5-5` chain above does. Start Claude Code with that model:

```bash filename="Terminal"
claude --model claude-sonnet-5-5
```

To set a chain for one session instead, send the `x-fallback-models` header. Claude Code adds the headers you set in [`ANTHROPIC_CUSTOM_HEADERS`](https://code.claude.com/docs/en/env-vars) to each request:

```bash filename="Terminal"
ANTHROPIC_CUSTOM_HEADERS="x-fallback-models: claude-haiku-5-5" claude --model claude-opus-5-5
```

When the proxy falls back, the session keeps going on the fallback model. The [Claude Code](#demo) tab shows that. Claude Code's header still shows the model you started with, so check `proxy_attempts` to see which model answered.

## Test the chain on a preview branch

A [preview branch](/docs/introduction/branching) has its own copies of these tables and its own proxy deployment. The faults you add there never reach `main`. Create a branch, then deploy to it with `FALLBACK_FAULTS` set to the branch name. The shorter timeouts make timeout tests finish sooner:

```bash filename="Terminal"
neon branches create --name preview/fallback-test
FALLBACK_FAULTS=preview/fallback-test \
  FALLBACK_ATTEMPT_TIMEOUT_MS=10000 FALLBACK_FIRST_EVENT_TIMEOUT_MS=5000 \
  neon deploy --branch preview/fallback-test
```

The faults are in `src/policies/fallback-faults.ts`. The module reads `fallback_faults` only when `FALLBACK_FAULTS` matches the branch the deployment runs on. Neon [injects](/docs/compute/functions/environment-variables#neon-injected-variables) that branch name as `NEON_BRANCH`:

```ts filename="src/policies/fallback-faults.ts"
const branch = process.env.NEON_BRANCH;
const FAULTS = Boolean(branch) && process.env.FALLBACK_FAULTS === branch;
```

If `FALLBACK_FAULTS` is still set in your shell when you deploy to `main`, it holds a branch name that doesn't match `main`. So that deployment ignores any rows in `fallback_faults`.

Set `PROXY_URL` to the branch's function URL from the deploy output. The deploy leaves the branch's variables in `.env.local`. Before you run `scripts/keys.ts` against `main` again, run `neon env pull` to restore the linked branch's values. Your proxy key works on the branch, because the branch started with a copy of `proxy_keys`.

Each row in the branch's `fallback_faults` table makes the proxy answer the attempts for its model with a fault. The proxy calls the gateway only for `cut-start` and `cut`:

| `fault`       | What the proxy does for the attempt                                                           |
| ------------- | --------------------------------------------------------------------------------------------- |
| `503`, `500`  | Returns that status with the gateway's upstream error message                                 |
| `rate-limit`  | Returns `429` with `Retry-After` set to `retry_after` seconds (default `1`)                   |
| `model-limit` | Returns the per-model token limit `429`, with `Retry-After` from `retry_after` (default `30`) |
| `spend`       | Returns the daily spend limit `429`                                                           |
| `timeout`     | Never answers, or for a stream sends headers and no event, until the attempt times out        |
| `reset`       | Fails the connection                                                                          |
| `cut-start`   | Calls the gateway, then breaks a stream after its first event, such as `message_start`        |
| `cut`         | Calls the gateway, then breaks a stream after its first content                               |

`remaining` limits how many attempts get the fault. Leave it `NULL` to fault every attempt. To make GPT-5.4 Mini return `503` on every attempt, run:

```bash filename="Terminal"
neon psql preview/fallback-test -- -c "INSERT INTO fallback_faults (model, fault) VALUES ('gpt-5-4-mini', '503')"
```

Then send the request from [Deploy and send a first request](#deploy-and-send-a-first-request) again. Three attempts on GPT-5.4 Mini fail, and Claude Haiku 5.5 answers on the fourth:

```text
pgvector
x-proxy-attempts: 4
x-proxy-fallback: true
x-proxy-model: claude-haiku-5-5
x-proxy-request-id: 755ee91f-ace3-41ee-8eec-8d5238df2e56
```

To see each attempt, run the query from [Read which model answered](#read-which-model-answered) against the branch, with `neon psql preview/fallback-test`. To check that the proxy stops on account-wide limits, change the fault to `spend`:

```bash filename="Terminal"
neon psql preview/fallback-test -- -c "UPDATE fallback_faults SET fault = 'spend' WHERE model = 'gpt-5-4-mini'"
```

The same request now gets the `429` after one attempt, with `x-should-retry: false` and no fallback. `jq` prints `null` because the body is an error:

```text
null
x-proxy-attempts: 1
x-proxy-fallback: false
x-proxy-model: gpt-5-4-mini
x-proxy-request-id: 475b65bd-1504-4bf4-b145-888840cc331d
```

When you're done, delete the faults with `neon psql preview/fallback-test -- -c "DELETE FROM fallback_faults"`. Then delete the branch with `neon branches delete preview/fallback-test`.

## Troubleshooting

<details>
<summary>400 ai gateway upstream model rejected the request: Unknown parameter: 'models'</summary>

The request reached the gateway with a `models` field still in its body. Either the client sent it to the gateway URL instead of the proxy, or the deployed proxy doesn't register the fallback module in `src/policies.ts`.

</details>

<details>
<summary>400 model "gpt-5-4-mini" is not available on the anthropic_messages endpoint</summary>

A chain for the Anthropic Messages endpoint names a model that endpoint doesn't serve. The `x-proxy-model` header shows which entry it was. Swap it for a model from the endpoint's [supported models](/docs/ai-gateway/anthropic-messages#supported-models) list. Check chains on the Responses and Gemini endpoints the same way.

</details>

<details>
<summary>504 No model in the fallback chain answered before the proxy deadline</summary>

The deadline passed before any attempt returned a response the proxy could pass on. If the attempts in `proxy_attempts` timed out on long responses, raise `FALLBACK_ATTEMPT_TIMEOUT_MS` or `FALLBACK_FIRST_EVENT_TIMEOUT_MS`. Keep `FALLBACK_DEADLINE_MS` above them.

</details>

<details>
<summary>502 No model in the fallback chain returned a response</summary>

Every attempt in the chain timed out, lost its connection, or ended its stream before any content. The deadline hadn't passed yet. The `error` column in `proxy_attempts` shows what happened to each attempt, such as `attempt timed out after ... ms`.

</details>

<details>
<summary>The model stream failed after it started</summary>

The upstream stream broke after content reached the caller. The proxy couldn't move the request to another model at that point. Send the request again. For the details, see [Stream through a fallback](#stream-through-a-fallback).

</details>

<details>
<summary>Failed after 3 attempts. Last error: ...</summary>

The AI SDK retried the error the proxy returned. Set `maxRetries: 0`, as [Turn off retries in the client SDKs](#turn-off-retries-in-the-client-sdks) shows.

</details>

<details>
<summary>x-proxy-attempts is 1 although a fault row exists</summary>

The deployment that answered doesn't have `FALLBACK_FAULTS` set to its branch name. Or the row's `remaining` has reached `0`. Run `neon functions get proxy --branch preview/fallback-test --list-env-variables` and check that `FALLBACK_FAULTS` shows `preview/fallback-test`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does the proxy fail over to the same model on another provider?">
No. This proxy sends every attempt to Neon AI Gateway, so each fallback goes to a different model. To fail over to the provider's API with your own key for the same model, see [Fall back to your own provider keys from Neon AI Gateway](/guides/ai-gateway-proxy-byok-failover).
</FaqItem>

<FaqItem question="Why doesn't the proxy fall back on a daily spend limit?">
The daily spend limit, the account-wide token limit, and the minimum prepaid balance apply to your whole account. Every model in the chain returns the same `429`, so falling back wouldn't help. The proxy returns it after one attempt, with `x-should-retry: false`. For how each one lifts, see [Usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). For the other limits that apply to requests through the proxy, see [the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy).
</FaqItem>

<FaqItem question="Can a caller skip the fallback chain?">
Yes. A request with `x-fallback: off` tries only the requested model, with retries. A caller who sends a `models` array or an `x-fallback-models` header replaces the stored chain for that request. If you limit which models callers can use, check those entries too.
</FaqItem>

<FaqItem question="Why does Claude Code show Sonnet 5.5 when Haiku 5.5 answered?">
Claude Code shows the model you passed with `--model`, even after a fallback. The `x-proxy-model` header and the `proxy_attempts` table name the model that answered each request.
</FaqItem>

</Faq>

## Next steps

- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): the error classes this module follows, and a fallback loop for app code
- [AI Gateway troubleshooting](/docs/ai-gateway/troubleshooting): the gateway's error messages and their fixes
- [Rate limits](/docs/ai-gateway/models#rate-limits): the per-minute token limits and the daily spend limit
- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions): the base proxy, its keys, and its other policy hooks

<NeedHelp/>
