---
title: Log per-request cost and export OpenTelemetry traces for Neon AI Gateway
subtitle: Add a module to your Neon AI Gateway proxy on Neon Functions that logs each request's tokens and cost in Postgres, tags requests for reports, and exports OpenTelemetry traces.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-24T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To log the cost of each [Neon AI Gateway](/docs/ai-gateway/overview) request and trace it with OpenTelemetry, deploy the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) with its cost logs module on Neon Functions. The module prices each request with the proxy's [`model_prices` table](/guides/ai-gateway-proxy-neon-functions#store-model-prices). It writes a row to Postgres with the caller, tags, tokens, and cost, and exports spans to a collector you choose. The rows add per-caller detail to the gateway's [log lines](/docs/ai-gateway/logs) and [consumption metrics](/docs/guides/consumption-metrics).

In this guide, you'll deploy the proxy and the module from an example repository. Then you'll tag requests, report spend in SQL, read the cost of a non-streaming response from a header, and view traces.

## Demo

Each tab shows one part of the module's output: a spend report, a trace in Jaeger, a tagged Claude Code session, and the cost header:

<Tabs labels={["Report", "Trace", "Claude Code", "Cost header"]}>

<TabItem>

**Report** runs two of the queries from [Report spend in SQL](#report-spend-in-sql), spend by team and user and spend by tag, with `neon psql` against the proxy's request log.

![neon psql output with spend by team and user and spend by tag from the proxy_requests table](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-cost-logs-traces/ai-gateway-proxy-cost-logs-traces-report.png)

</TabItem>

<TabItem>

**Trace** follows one streamed request in Jaeger. It has the proxy's server span, the model call with its GenAI attributes, and the request to the gateway.

![A Jaeger trace with the proxy's POST span, a chat span with gen_ai attributes, and the upstream POST span](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-cost-logs-traces/ai-gateway-proxy-cost-logs-traces-trace.png)

</TabItem>

<TabItem>

**Claude Code** has Claude Code 2.1.358 write and run `primes.mjs` through the proxy. Each of its requests is tagged `agent=claude-code`.

![Claude Code creating and running primes.mjs through the AI Gateway proxy](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-cost-logs-traces/ai-gateway-proxy-cost-logs-traces-claude-code.png)

</TabItem>

<TabItem>

**Cost header** shows `curl` printing the headers of a non-streaming response. The cost is in `x-proxy-cost-usd`, next to `x-proxy-request-id`.

![curl output with x-proxy-cost-usd and x-proxy-request-id response headers](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-cost-logs-traces/ai-gateway-proxy-cost-logs-traces-cost-header.png)

</TabItem>

</Tabs>

## Understand how the proxy records each request

The module writes a row to `proxy_requests` for each request. If you set an endpoint, it also exports a trace. The module works in three steps. Before the request goes out, it reads the tags from the `x-proxy-tags` header and the key's metadata. While the proxy forwards the request, the module records each upstream attempt. When the response ends, it prices the token usage from a `model_prices` table, writes the row, and exports the trace over OTLP/HTTP when an endpoint is set. Two schedule triggers handle upkeep. One refreshes the prices from `models.json`, and the other deletes rows older than the retention window:

<InlineSvg src="/docs/guides/ai-gateway-proxy-cost-logs-traces/ai-gateway-proxy-cost-logs-traces-flow.svg" title="Callers such as SDKs, curl, and Claude Code send requests with a proxy key and an optional x-proxy-tags header to the proxy, a Neon Function. The observability module reads the tags, forwards the request to Neon AI Gateway paths such as /v1/chat/completions, /openai/v1/responses, /anthropic/v1/messages, and /gemini/v1beta, and adds an x-proxy-cost-usd header to JSON responses. After each response, it prices the usage from the model_prices table, writes a row to the proxy_requests table in Postgres, and exports spans over OTLP/HTTP to a trace collector. Schedule triggers call the proxy to sync prices from models.json and to delete old rows." />

## Prerequisites

- A Neon account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), and a project in a region where both [Neon Functions](/docs/compute/functions/overview) and AI Gateway are available, such as AWS US East (Ohio)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest` and logged in
- Node.js 24, which runs the repository's TypeScript scripts without a build step
- [Docker](https://docs.docker.com/get-started/get-docker/), to run a trace viewer on your machine

The example includes the proxy from [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions). That guide explains how the proxy checks keys, forwards requests, and reads token usage.

<Steps>

## Create the Neon Function app

The example repository has the proxy and the cost logs module already in it. Clone it and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-cost-logs-traces
cd neon-ai-gateway-proxy-cost-logs-traces
npm install
```

These are the main dependencies:

- `hono` to route the gateway's paths, and `pg` with `@neon/functions` to read keys and write rows in Postgres
- `@opentelemetry/sdk-trace` and `@opentelemetry/exporter-trace-otlp-http` to record spans and send them over OTLP/HTTP
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, and `ai` with `@neon/ai-sdk-provider`, for the client examples in `examples/`

Next, copy the environment variable file. It holds the optional tracing and retention settings:

```bash filename="Terminal"
cp .env.example .env.local
```

## Link the Neon project

Link the directory to your Neon project and its default branch:

```bash filename="Terminal"
neon link
```

The CLI writes a `.neon` file and adds the branch's `DATABASE_URL` to `.env.local`. The scripts in `scripts/` read it from there.

## Create the tables

Create the proxy's tables and the request log, then copy the model catalog's prices into `model_prices`:

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f observability.sql
node --env-file=.env.local scripts/sync-prices.ts
```

```text
synced 79 model prices
```

`schema.sql` creates the proxy's `proxy_keys` and `model_prices` tables, which [Store model prices](/guides/ai-gateway-proxy-neon-functions#store-model-prices) in the proxy guide describes. `observability.sql` creates `proxy_requests`, the request log. It gets one row per request, with the columns that [Read what each row records](#read-what-each-row-records) lists.

## Deploy the proxy

Deploy the function and its two schedule triggers:

```bash filename="Terminal"
neon deploy
```

The first deploy lists the function and the two triggers under **Applied changes**, then prints the function URL:

```text
Applied changes
  + function proxy
      env unset     OTEL_EXPORTER_OTLP_HEADERS
      config set    LOG_RETENTION_DAYS, OTEL_SERVICE_NAME
      config unset  OTEL_EXPORTER_OTLP_ENDPOINT
  + trigger:proxy:prune-request-log
  + trigger:proxy:sync-model-prices

Function URLs
  • proxy: https://br-plain-field-bn9qttn0-proxy.compute.c-10.us-east-2.aws.neon.tech/
```

Save the URL in your shell, leaving off the trailing slash:

```bash filename="Terminal"
export PROXY_URL=https://your-proxy.example.com
```

## Send a tagged request

Create a proxy key for a user and a team. The script prints the key once and stores only its hash. For more on keys, see [Manage proxy keys](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) in the proxy guide:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice --user alice --team search
```

```text
id:  1a2b3c4d
key: npk_1a2b3c4d_FAKEKEYFAKEKEYFAKEKEYFAKEKEY0000
```

Paste the key at the `read -rs` prompt, which keeps it out of your shell history:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

Then send a request with two tags, and print the response headers:

```bash filename="Terminal"
curl -s -D - -o /dev/null "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H 'Content-Type: application/json' \
  -H 'x-proxy-tags: feature=search,env=prod' \
  -d '{"model": "gpt-5-4-mini", "messages": [{"role": "user", "content": "Say hi."}]}'
```

```text
HTTP/2 200
date: Sat, 26 Dec 2026 13:11:56 GMT
content-type: application/json
x-proxy-cost-usd: 0.00002925
x-proxy-request-id: 32b222a8-d6a4-41a9-ad6d-0adc81fdc606
x-ratelimit-limit-requests: 144000
x-ratelimit-limit-tokens: 500000000
x-ratelimit-remaining-requests: 143998
x-ratelimit-remaining-tokens: 499999991
x-ratelimit-reset-requests: 0s
x-ratelimit-reset-tokens: 0s
x-request-id: neon-platform-aigateway-6cf5656bb9-qbn4b/QHUAeORF1s-353783
```

The request also has a row in `proxy_requests`. Its `cost_usd` matches the `x-proxy-cost-usd` header:

```bash filename="Terminal"
neon psql -- -x -c "SELECT request_id, key_name, team, model, status, latency_ms, input_tokens, output_tokens, cost_usd, tags FROM proxy_requests ORDER BY created_at DESC LIMIT 1"
```

```text
-[ RECORD 1 ]-+-------------------------------------
request_id    | 32b222a8-d6a4-41a9-ad6d-0adc81fdc606
key_name      | alice
team          | search
model         | gpt-5-4-mini
status        | 200
latency_ms    | 744
input_tokens  | 9
output_tokens | 5
cost_usd      | 0.00002925
tags          | {"env": "prod", "feature": "search"}
```

</Steps>

## Understand how the module works

The module is in `src/policies/observability.ts`. `src/policies.ts` registers it after the proxy's example policy:

```ts filename="src/policies.ts"
import { observability } from './policies/observability';
import { requestLog } from './policies/request-log';
import type { Policy } from './types';

// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog, observability];
```

Because the module is the last entry, its `forward()` wraps the upstream call directly. So when a policy before it retries or falls back to another model, each attempt appears in `attempts`. Its `after()` also runs for blocked requests. A request that another policy rejects still gets a row, with that policy's name in `blocked_by`.

The module uses each of the proxy's hooks for its own job:

- `before()` reads the tags and rejects a malformed `x-proxy-tags` header with `400 invalid_tags`.
- `forward()` records each upstream attempt. For a JSON response, it reads the body, computes the cost from the response's `usage`, and returns the same body with an `x-proxy-cost-usd` header.
- `after()` runs once the response has ended, without delaying it. It prices the usage, records the trace, writes the row, and waits for the trace export inside `waitUntil`.
- `routes()` adds the two routes that the schedule triggers call, and a route that returns one request's row to the key that sent it.

This is the `forward()` hook in `src/policies/observability.ts`. It records each attempt, then adds the cost header to JSON responses:

```ts filename="src/policies/observability.ts"
  // Registered last, so each call is one upstream attempt, even when a policy before it retries.
  async forward(ctx, next) {
    const attempt: Attempt = {
      model: ctx.req.model ?? null,
      status: 0,
      startedAt: Date.now(),
      ms: 0,
    };
    stateOf(ctx).attempts.push(attempt);
    const res = await next(); // if this throws, the attempt keeps status 0
    Object.assign(attempt, { status: res.status, ms: Date.now() - attempt.startedAt });
    if (ctx.req.stream || !res.ok || !res.headers.get('content-type')?.includes('json')) return res;

    // A JSON response is complete before the caller gets it, so its cost can go in a header.
    const text = await res.text();
    const headers = new Headers(res.headers);
    try {
      const json = JSON.parse(text);
      const raw = json.usage ?? json.usageMetadata;
      const price = raw && ctx.req.model ? await getPrice(ctx.req.model) : null;
      if (price)
        headers.set(
          COST_HEADER,
          costUsd(toUsage(ctx.req.dialect, ctx.req.model!, raw), price).toFixed(8)
        );
    } catch {
      // Not JSON, so no cost header.
    }
    return new Response(text, { status: res.status, statusText: res.statusText, headers });
  },
```

Streamed responses go back to the caller unchanged, chunk by chunk. The `after()` hook prices them once the stream ends, because the cost isn't known until then. `src/tracing.ts` builds the spans for each request. The routes for the triggers and for request lookups sit at the top of the module.

## Read what each row records

Each request with a valid proxy key and a body the proxy can parse gets one row. That includes requests that fail or that a policy blocks. A request with a missing or revoked key, or with a body that isn't valid JSON, gets an error before any module runs. So it has no row.

| Column                                  | What it holds                                                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `request_id`                            | The `x-proxy-request-id` the caller received                                                                                                 |
| `key_id`, `key_name`, `user_id`, `team` | The proxy key and the user and team stored with it                                                                                           |
| `dialect`, `path`, `model`, `stream`    | The API, the gateway path, the model, and whether the caller asked for a stream                                                              |
| `status`, `error_code`, `blocked_by`    | The status the caller received, the code in the error body, such as `BAD_REQUEST` or `invalid_tags`, and the policy that blocked the request |
| `latency_ms`, `ttft_ms`                 | Time until the last byte, and for streams, time until the first content event                                                                |
| `input_tokens` to `image_output_tokens` | Token counts from the gateway's usage. Input excludes cache reads and writes, and output includes reasoning and image tokens                 |
| `usage_estimated`                       | `true` when the caller closed a stream before the gateway reported usage, so the proxy estimated the tokens from the text it had read        |
| `cost_usd`                              | The cost computed from `model_prices` when the row was written                                                                               |
| `attempts`                              | Each upstream call, with its model, status, and time until response headers                                                                  |
| `tags`, `trace_id`                      | The request's tags, and the trace ID when tracing is on                                                                                      |

Token counts stay empty for blocked requests, errors, and model lists. The [Read token usage](/guides/ai-gateway-proxy-neon-functions#read-token-usage) section of the proxy guide explains where each API reports its usage. If you want the proxy to retry or fall back between models, add the [retries and fallback module](/guides/ai-gateway-proxy-retries-fallback).

## Understand how the cost is computed

The module gets a price with `getPrice()` and turns token counts into dollars with `costUsd()`. Both are in the proxy's `src/prices.ts`, which [Store model prices](/guides/ai-gateway-proxy-neon-functions#store-model-prices) explains. The prices copy the catalog's list prices. So the cost is an estimate of what the gateway bills to your [prepaid balance](/docs/ai-gateway/prepaid-credits).

The module stores the cost in the row when it writes it. So a later price change doesn't affect past requests. A row with `usage_estimated` set has an estimated cost too, since its token counts are estimates.

A model that's missing from `model_prices` gets a `NULL` cost and no cost header. That happens with a model the catalog added after your last sync. To find those requests, run this query, then run the sync script to add the prices:

```sql
SELECT model, count(*) AS requests
FROM proxy_requests
WHERE cost_usd IS NULL AND input_tokens IS NOT NULL
GROUP BY model;
```

A model the catalog lists as free has `0` prices, so its cost is `0`. If you'd rather compute cost inside your app than in a proxy, see the [per-user cost and rate limits recipe](/docs/ai-gateway/recipes/per-user-cost-rate-limits).

## Tag requests

Send tags in the `x-proxy-tags` header as comma-separated `key=value` pairs, for example `x-proxy-tags: feature=search,env=prod`. Tags are how you group spend later. A request can carry up to 10 tags. Keys are 1 to 32 letters, digits, or `_.-` characters, and values are 1 to 64 letters, digits, or `_.:/@-` characters. A header that breaks these rules gets a `400` with the code `invalid_tags`, in the error shape of the caller's API:

```json
{
  "error": {
    "message": "x-proxy-tags must be up to 10 comma-separated key=value pairs",
    "type": "invalid_request_error",
    "code": "invalid_tags"
  }
}
```

The proxy doesn't send this header to the gateway, since it forwards only a fixed list of request headers. This is `tagsOf()`. It reads the header and the key's tags, and `before()` returns its `error` as the `400`:

```ts filename="src/policies/observability.ts"
// Tags from x-proxy-tags and the key's meta.tags. The key's tags win, so a caller can't relabel itself.
function tagsOf(ctx: Ctx): { tags: Record<string, string>; error?: string } {
  const state = stateOf(ctx);
  if (state.tags) return { tags: state.tags };
  const pairs = (ctx.req.headers.get(TAGS_HEADER) ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const valid = pairs.length <= MAX_TAGS && pairs.every((p) => TAG.test(p));
  const fromHeader = valid ? Object.fromEntries(pairs.map((p) => p.split('='))) : {};
  const tags = { ...fromHeader, ...((ctx.caller.meta.tags ?? {}) as Record<string, string>) };
  state.tags = tags;
  return valid
    ? { tags }
    : { tags, error: `${TAGS_HEADER} must be up to ${MAX_TAGS} comma-separated key=value pairs` };
}
```

To tag every request from one key, store the tags in the key's metadata when you create it. This example makes a key for a support bot with `app` and `env` tags:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name support-bot --team growth \
  --meta '{"tags": {"app": "support-bot", "env": "prod"}}'
```

Key tags win over header tags with the same name, so a caller can't overwrite them. Suppose a request from this key sends `x-proxy-tags: feature=triage,env=staging`. Its row still stores `{"app": "support-bot", "env": "prod", "feature": "triage"}`.

A key that serves many end users, such as an app backend, can send each user's ID as a tag, for example `end_user=u_123`. Then group by that tag in your reports.

## Send tags and read the cost from an SDK

Each of these SDKs can add headers to its requests and return the response headers. The files in `examples/` send tags and print `x-proxy-cost-usd` for a non-streaming request:

<CodeTabs labels={["OpenAI SDK", "Anthropic SDK", "Google Gen AI SDK", "AI SDK"]}>

```ts filename="examples/openai-sdk.ts"
// Sends tags and prints the cost header. Run with PROXY_URL and PROXY_KEY set: node examples/openai-sdk.ts
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: `${process.env.PROXY_URL}/v1`,
  apiKey: process.env.PROXY_KEY,
  defaultHeaders: { 'x-proxy-tags': 'feature=search,env=prod' },
});

const { data, response } = await client.chat.completions
  .create({ model: 'gpt-5-4-mini', messages: [{ role: 'user', content: 'Say hi.' }] })
  .withResponse();
console.log(data.choices[0].message.content, response.headers.get('x-proxy-cost-usd'));
```

```ts filename="examples/anthropic-sdk.ts"
// Sends tags and prints the cost header. Run with PROXY_URL and PROXY_KEY set: node examples/anthropic-sdk.ts
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  baseURL: `${process.env.PROXY_URL}/anthropic`,
  apiKey: process.env.PROXY_KEY,
  defaultHeaders: { 'x-proxy-tags': 'feature=search,env=prod' },
});

const { data, response } = await client.messages
  .create({ model: 'claude-haiku-5-5', max_tokens: 200, messages: [{ role: 'user', content: 'Say hi.' }] })
  .withResponse();
console.log(data.content, response.headers.get('x-proxy-cost-usd'));
```

```ts filename="examples/google-genai.ts"
// Sends tags and prints the cost header. Run with PROXY_URL and PROXY_KEY set: node examples/google-genai.ts
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.PROXY_KEY,
  httpOptions: {
    baseUrl: `${process.env.PROXY_URL}/gemini`,
    apiVersion: 'v1beta',
    headers: { 'x-proxy-tags': 'feature=search,env=prod' },
  },
});

const result = await ai.models.generateContent({ model: 'gemini-3-8-flash', contents: 'Say hi.' });
console.log(result.text, result.sdkHttpResponse?.headers?.['x-proxy-cost-usd']);
```

```ts filename="examples/ai-sdk.ts"
// Sends tags and prints the cost header. Run with PROXY_URL and PROXY_KEY set: node examples/ai-sdk.ts
import { createNeon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const neon = createNeon({ baseURL: process.env.PROXY_URL, apiKey: process.env.PROXY_KEY });

const { text, response } = await generateText({
  model: neon('claude-haiku-5-5'),
  prompt: 'Say hi.',
  headers: { 'x-proxy-tags': 'feature=search,env=prod' },
});
console.log(text, response.headers?.['x-proxy-cost-usd']);
```

</CodeTabs>

Run one with `node`. It reads `PROXY_URL` and `PROXY_KEY` from your shell:

```bash filename="Terminal"
node examples/openai-sdk.ts
```

```text
Hi! 0.00002925
```

The `x-proxy-tags` header works the same way on streaming requests and on every path the proxy serves.

### Read the cost of a stream

A streamed response has no cost header. The proxy sends the headers before the body, and the gateway reports a stream's token usage at the end of the stream. So the cost isn't known until the stream ends. To read it, get the request's row from the module's `requests` route. Use the same key and the `x-proxy-request-id` that the stream returned:

```bash filename="Terminal"
curl -s "$PROXY_URL/_proxy/observability/requests/d99b171a-f986-4b7f-9978-61a1c54f3a52" \
  -H "Authorization: Bearer $PROXY_KEY"
```

```json
{
  "request_id": "d99b171a-f986-4b7f-9978-61a1c54f3a52",
  "created_at": "2026-12-25T08:06:54.691Z",
  "model": "claude-haiku-5-5",
  "status": 200,
  "latency_ms": 684,
  "ttft_ms": 663,
  "input_tokens": 13,
  "output_tokens": 14,
  "cache_read_tokens": 0,
  "cache_write_tokens": 0,
  "reasoning_tokens": 0,
  "cost_usd": 0.0000083,
  "tags": {
    "env": "prod",
    "feature": "search"
  }
}
```

The row is written right after the stream ends. A lookup made at that exact moment can return `404`, so retry after a short wait.

### Tag a coding agent's requests

Coding agents that accept extra headers can tag their requests too. Claude Code adds the headers in `ANTHROPIC_CUSTOM_HEADERS` to its model requests. Add the variable to the [Claude Code settings](/guides/ai-gateway-proxy-neon-functions#run-claude-code) from the proxy guide:

```json filename="~/.claude/settings.json" {5}
{
  "apiKeyHelper": "cat ~/.neon-proxy-key",
  "env": {
    "ANTHROPIC_BASE_URL": "https://your-proxy.example.com/anthropic",
    "ANTHROPIC_CUSTOM_HEADERS": "x-proxy-tags: agent=claude-code"
  }
}
```

The [Claude Code tab](#demo) shows a session with these settings. Claude caches prompts, so later requests in a session read most of their input from the cache. The row counts those tokens in `cache_read_tokens`, and it prices them at the cache read rate.

## Report spend in SQL

The request log is a Postgres table, so reports are SQL queries. Run them with `neon psql`, or connect any SQL client to the branch.

Spend by team and user over the last 30 days:

```sql
SELECT team, user_id, count(*) AS requests, round(sum(cost_usd), 4) AS spend_usd
FROM proxy_requests
WHERE created_at > now() - interval '30 days'
GROUP BY team, user_id
ORDER BY spend_usd DESC NULLS LAST;
```

Spend by key, with the user and team stored on each key:

```sql
SELECT key_id, key_name, user_id, team, round(sum(cost_usd), 4) AS spend_usd
FROM proxy_requests
WHERE created_at > now() - interval '30 days'
GROUP BY key_id, key_name, user_id, team
ORDER BY spend_usd DESC NULLS LAST;
```

Spend and tokens per model per day:

```sql
SELECT date_trunc('day', created_at)::date AS day, model, count(*) AS requests,
       sum(input_tokens + cache_read_tokens + cache_write_tokens) AS input_tokens,
       sum(output_tokens) AS output_tokens, round(sum(cost_usd), 4) AS spend_usd
FROM proxy_requests
WHERE created_at > now() - interval '7 days' AND model IS NOT NULL
GROUP BY 1, 2
ORDER BY 1 DESC, spend_usd DESC NULLS LAST;
```

Spend by tag. A request with several tags counts toward each one, so the totals for different tag keys overlap:

```sql
SELECT t.key, t.value, count(*) AS requests, round(sum(r.cost_usd), 4) AS spend_usd
FROM proxy_requests r, jsonb_each_text(r.tags) AS t(key, value)
WHERE r.created_at > now() - interval '7 days'
GROUP BY t.key, t.value
ORDER BY spend_usd DESC NULLS LAST;
```

To filter by one tag, use the `@>` operator. The GIN index on `tags` supports it, as in `WHERE tags @> '{"feature": "search"}'`.

Median and 95th percentile latency and time to first token per model, for successful requests:

```sql
SELECT model, count(*) AS requests,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) AS p50_ms,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) AS p95_ms,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY ttft_ms) AS p50_ttft_ms,
       percentile_cont(0.95) WITHIN GROUP (ORDER BY ttft_ms) AS p95_ttft_ms
FROM proxy_requests
WHERE status < 400 AND model IS NOT NULL AND created_at > now() - interval '1 day'
GROUP BY model
ORDER BY requests DESC;
```

`percentile_cont` skips rows where `ttft_ms` is `NULL`. Only streams fill that column, so the time to first token comes from streams alone.

Error rate per model, with the most common error code:

```sql
SELECT model, count(*) AS requests,
       round(100.0 * count(*) FILTER (WHERE status >= 400) / count(*), 1) AS error_pct,
       mode() WITHIN GROUP (ORDER BY error_code) AS top_error
FROM proxy_requests
WHERE created_at > now() - interval '1 day'
GROUP BY model
ORDER BY error_pct DESC;
```

## Export traces with OpenTelemetry

The module records each request as a trace, which you can picture as a timeline with one bar for each step. The trace has three kinds of spans:

| Span             | Kind     | Name                        | Attributes                                                                                                                                                                                                  |
| ---------------- | -------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proxy request    | `SERVER` | `POST /v1/chat/completions` | `http.route`, `http.response.status_code`, `proxy.key_id`, `proxy.user_id`, `proxy.team`, `proxy.request_id`, and one `proxy.tag.<key>` per tag                                                             |
| Model call       | `CLIENT` | `chat gpt-5-4-mini`         | `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.usage.*`, `gen_ai.response.time_to_first_chunk`, `server.address`, `error.type`, `proxy.cost_usd` |
| Upstream attempt | `CLIENT` | `POST`                      | `url.full`, `http.response.status_code`, `http.request.resend_count`                                                                                                                                        |

The model call span follows the [OpenTelemetry semantic conventions for GenAI client inference](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.inference.md) and the [embeddings span](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.embeddings.md). Those conventions still have the status Development, so attribute names can change in later versions. The operation name depends on the API. `gen_ai.operation.name` is `chat` for Chat Completions, Responses, and Anthropic Messages, `generate_content` for Gemini, and `embeddings` for embeddings. When a client calls a proxy, `gen_ai.provider.name` can differ from the upstream provider. The conventions say it can, so the module sets it to the API format the caller used: `openai`, `anthropic`, or `gcp.gemini`.

`recordTrace()` in `src/tracing.ts` builds the spans after the response ends, from the timestamps the proxy recorded. Tracing stays off until you set `OTEL_EXPORTER_OTLP_ENDPOINT` or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, so a branch without a collector exports nothing. The check looks like this:

```ts filename="src/tracing.ts"
// Tracing is on only when an OTLP endpoint is set. The exporter reads the OTEL_EXPORTER_OTLP_* variables.
const provider =
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
    ? new TracerProvider({
        resource: defaultResource().merge(detectResources({ detectors: [envDetector] })),
        spanProcessors: [new BatchSpanProcessor({ exporter: new OTLPTraceExporter() })],
      })
    : null;
```

Spans carry token counts and metadata, but they don't include prompt or response text. To keep prompts and responses, see [Archive Neon AI Gateway requests and responses in Object Storage](/guides/ai-gateway-proxy-request-archive).

### View traces on your machine

Start [Jaeger](https://www.jaegertracing.io/docs/latest/getting-started/). It accepts OTLP/HTTP on port 4318 and serves its UI on port 16686:

```bash filename="Terminal"
docker run --rm -d --name jaeger -p 16686:16686 -p 4318:4318 jaegertracing/jaeger:2.23.0
```

Start the proxy with [`neon dev`](/docs/cli/dev), and point the exporter at Jaeger. A variable you set in your shell takes precedence over `.env.local`:

```bash filename="Terminal"
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 neon dev
```

Send a request to the local URL that `neon dev` prints. Then open `http://localhost:16686`, select the `ai-gateway-proxy` service, and select **Find Traces**. The [Trace tab](#demo) shows a streamed Anthropic Messages request.

The [OTLP exporter specification](https://opentelemetry.io/docs/specs/otel/protocol/exporter/) says an exporter sends traces to `/v1/traces` under `OTEL_EXPORTER_OTLP_ENDPOINT`. It uses `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` as is. Set the second variable for a collector that takes traces on another path.

### Join the proxy's spans to your app's traces

If a caller sends a W3C [`traceparent`](https://www.w3.org/TR/trace-context/) header, the proxy's spans join that caller's trace, under the span that made the request. To try it with curl, send a fixed value:

```bash filename="Terminal"
curl -s -o /dev/null "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H 'Content-Type: application/json' \
  -H 'traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01' \
  -d '{"model": "gpt-5-4-mini", "messages": [{"role": "user", "content": "Say hi."}]}'
```

The trace `0af7651916cd43dd8448eb211c80319c` then has the proxy's server span, with the parent span ID `b7ad6b7169203331`. The proxy doesn't send `traceparent` to the gateway.

### Export from the deployed proxy

A deployed function can export only to a collector that it can reach over the internet. So `localhost` on your machine won't work from there. The OpenTelemetry docs describe a [gateway deployment](https://opentelemetry.io/docs/collector/deploy/gateway/), in which applications send telemetry to one collector endpoint that runs as a standalone service. Use such a collector, or a tracing backend that accepts OTLP/HTTP. Set its endpoint and credentials when you deploy:

```bash filename="Terminal"
OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.example.com \
OTEL_EXPORTER_OTLP_HEADERS="authorization=Bearer%20your_collector_token" \
neon deploy
```

The same specification says `OTEL_EXPORTER_OTLP_HEADERS` uses the [W3C Baggage](https://www.w3.org/TR/baggage/) format. That's a comma-separated list of `name=value` pairs with percent-encoded values, so a space in a value becomes `%20`. `neon.ts` reads both variables each time you deploy. Watch out for this: a deploy without them removes them from the function, which turns tracing off. So keep them in the env file you deploy with, as in `neon deploy --env .env.production` from [Environment variables](/docs/compute/functions/environment-variables#in-neonts).

`neon.ts` declares these variables for the function. It also sets defaults for the service name and the retention:

```ts filename="neon.ts"
      env: {
        OTEL_EXPORTER_OTLP_ENDPOINT: {
          value: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
          required: false,
          type: 'config',
        },
        OTEL_EXPORTER_OTLP_HEADERS: {
          value: process.env.OTEL_EXPORTER_OTLP_HEADERS,
          required: false,
        },
        OTEL_SERVICE_NAME: {
          value: process.env.OTEL_SERVICE_NAME || 'ai-gateway-proxy',
          required: true,
          type: 'config',
        },
        LOG_RETENTION_DAYS: {
          value: process.env.LOG_RETENTION_DAYS || '30',
          required: true,
          type: 'config',
        },
      },
```

- `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS` point the exporter at a collector. Both are optional, and the headers are a secret because they usually carry the collector's credentials.
- `OTEL_SERVICE_NAME` sets the `service.name` resource attribute, as the OpenTelemetry [SDK environment variables](https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/) specification defines it. `LOG_RETENTION_DAYS` sets how many days of rows the prune keeps, and both are [config variables](/docs/compute/functions/environment-variables#secrets-and-config-variables), so you can read them back.

The module exports after each request. It also exports any spans still buffered when the function gets a `SIGINT`, which Neon sends before it [stops a function](/docs/compute/functions/reference/runtime-limits#lifecycle). The module then sends `SIGINT` again so the process exits. That step is needed because [Node.js doesn't exit](https://nodejs.org/api/process.html#signal-events) on a signal that has a listener. To set more resource attributes, such as `deployment.environment.name=production`, declare `OTEL_RESOURCE_ATTRIBUTES` in `neon.ts` the same way.

## Delete old rows

`neon.ts` declares the two schedule triggers:

```ts filename="neon.ts"
  triggers: {
    'sync-model-prices': {
      type: 'schedule',
      function: 'proxy',
      cron: '0 3 * * *',
      functionPath: '/_proxy/observability/sync-prices',
    },
    'prune-request-log': {
      type: 'schedule',
      function: 'proxy',
      cron: '30 3 * * *',
      functionPath: '/_proxy/observability/prune',
    },
  },
```

The triggers run at 03:00 and 03:30 UTC. Each one sends a `POST` to its `functionPath` on the proxy. See [Schedule a function](/docs/compute/functions/triggers/schedule) for the cron format.

The `prune-request-log` trigger calls the prune route in `src/policies/observability.ts` each night. The route deletes rows older than `LOG_RETENTION_DAYS`. It deletes 5,000 rows per statement, so no single `DELETE` runs long. To keep a week of rows instead of 30 days, deploy with a new value:

```bash filename="Terminal"
LOG_RETENTION_DAYS=7 neon deploy
```

A later deploy without the variable resets it to the default of 30. So add it to the env file that holds your `OTEL_*` variables.

List the triggers and their next runs:

```bash filename="Terminal"
neon triggers list
```

```text
Trigger ID                                    Name               Type      Function Slug  Function Path                      Schedule    Enabled  Inherited  Next Run At
trigger-85cbb343-91d7-4792-a368-f0fba0d87813  sync-model-prices  schedule  proxy          /_proxy/observability/sync-prices  0 3 * * *   true     false      2026-12-26T03:00:00.000000Z
trigger-bd5e4645-a791-4756-bfbd-8a5e4615e9a1  prune-request-log  schedule  proxy          /_proxy/observability/prune        30 3 * * *  true     false      2026-12-26T03:30:00.000000Z
```

The prune and price-sync routes accept only calls from Neon's triggers. Those calls carry an `X-Neon-Trigger-Invocation-Id` header, which Neon strips from every other request. Under `neon dev`, you can replay a trigger with curl, as [Test triggers locally](/docs/compute/functions/triggers/overview#test-triggers-locally) describes:

```bash filename="Terminal"
curl -s -X POST http://localhost:8787/_proxy/observability/prune \
  -H 'Content-Type: application/json' \
  -H 'X-Neon-Trigger-Invocation-Id: local-1' \
  -d '{"version": 1, "invocation_id": "local-1", "trigger": {"type": "schedule", "id": "trigger-local", "name": "prune-request-log"}, "data": {"scheduled_at": "2026-12-25T03:30:00Z"}, "previous_attempts": [], "previous_attempts_omitted": 0}'
```

```json
{ "deleted": 120, "retention_days": 30 }
```

## Test on a preview branch

To test on a preview branch, create one the way [Test on a preview branch](/guides/ai-gateway-proxy-neon-functions#test-on-a-preview-branch) in the proxy guide shows. The branch gets its own copy of `proxy_requests` and its own proxy deployment. Requests to the branch's proxy add rows only to the branch's table, so test traffic stays out of the reports on your default branch.

The branch inherits the two schedule triggers in a disabled state, so the nightly sync and prune don't run there. To run them on the branch, enable each one with [`neon triggers enable`](/docs/cli/triggers#enable), using the trigger ID from `neon triggers list`. [Triggers and branching](/docs/compute/functions/triggers/overview#triggers-and-branching) has the details.

## Troubleshooting

<details>
<summary>x-proxy-tags must be up to 10 comma-separated key=value pairs</summary>

The `x-proxy-tags` header has more than 10 pairs, a pair without `=`, or a character outside the allowed set, such as a space. Send pairs in the form `feature=search,env=prod`.

</details>

<details>
<summary>Only a schedule trigger can call this route</summary>

You called `/_proxy/observability/prune` or `/_proxy/observability/sync-prices` on a deployed proxy. Only Neon's schedule triggers can call those routes. To refresh prices now, run `scripts/sync-prices.ts`.

</details>

<details>
<summary>No request with this ID for this key</summary>

Either the request ID belongs to another key, or the row isn't written yet because the response ended a moment ago. Use the key that sent the request, and retry after a short wait.

</details>

<details>
<summary>[observability] trace export failed: Unauthorized</summary>

The collector rejected the exporter's credentials. Check `OTEL_EXPORTER_OTLP_HEADERS`, including the `%20` between `Bearer` and the token, and deploy again. Export errors show up in the [function logs](/docs/compute/functions/logs) of a deployed proxy, and in the terminal that runs `neon dev`.

</details>

<details>
<summary>[observability] trace export failed: ECONNREFUSED</summary>

Nothing accepts OTLP at `OTEL_EXPORTER_OTLP_ENDPOINT`. Under `neon dev`, start Jaeger first, or check the port in the endpoint.

</details>

<details>
<summary>[observability] trace export failed: getaddrinfo ENOTFOUND localhost</summary>

The deployed proxy's `OTEL_EXPORTER_OTLP_ENDPOINT` points at `localhost`, which a deployed function can't reach. Set it to a collector on the internet and deploy again.

</details>

<details>
<summary>[observability] after() failed error: relation "proxy_requests" does not exist</summary>

The tables don't exist on the branch the proxy runs on. Run `neon psql -- -f observability.sql` on that branch.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does the cost in the request log match what Neon bills?">
It's an estimate. It uses the catalog's list prices as of the last sync. The gateway meters usage and bills it to your [prepaid balance](/docs/ai-gateway/prepaid-credits). So use the balance for billing, and use the request log to see which keys, teams, models, and tags the spend comes from.
</FaqItem>

<FaqItem question="Does the module store prompts or responses?">
No. Rows and spans hold metadata and token counts. The [request archive module](/guides/ai-gateway-proxy-request-archive) is the one that stores request and response bodies. For what Databricks and model providers keep, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Are requests that skip the proxy in the request log?">
No. The log has only requests that reach the proxy. A request sent directly to the gateway with a Neon credential appears in the [AI Gateway logs](/docs/ai-gateway/logs). Its tokens count toward the consumption metrics. See [the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy) in the base guide.
</FaqItem>

<FaqItem question="Why don't streamed responses have a cost header?">
Response headers go out before the first token, but a stream's token count arrives at the end. So the proxy writes the cost to the request's row when the stream ends. The [`requests` route](#read-the-cost-of-a-stream) returns that row to the key that sent the request.
</FaqItem>

</Faq>

## Next steps

- Cap spend per key or team with the [spend limits module](/guides/ai-gateway-proxy-spend-limits).
- Restrict which models each key can call with the [model access module](/guides/ai-gateway-proxy-model-access).
- Read how Functions [logs](/docs/compute/functions/logs) and [schedule triggers](/docs/compute/functions/triggers/schedule) work.
- See the [AI Gateway logs](/docs/ai-gateway/logs) and [consumption metrics](/docs/guides/consumption-metrics) for the gateway's own records.

<NeedHelp/>
