---
title: Chat completions
subtitle: The OpenAI-compatible unified endpoint
summary: >-
  The chat completions endpoint is the recommended starting point for Neon AI
  Gateway. It is OpenAI Chat Completions-compatible, works with most models in
  the catalog, and lets you switch providers without changing your SDK code.
enableTableOfContents: true
updatedOn: '2026-12-31T15:48:43.199Z'
---

The chat completions endpoint is the recommended way to use Neon AI Gateway. It's fully compatible with the [OpenAI Chat Completions API](https://platform.openai.com/docs/api-reference/chat) and works with most models in the [AI Gateway catalog](/docs/ai-gateway/models). A few OpenAI models, such as `gpt-5-3-codex` and `gpt-5-5-pro`, require the [OpenAI Responses](/docs/ai-gateway/openai-responses) endpoint. Switch models by changing a single field.

**Base URL:** `https://<branch-host>/v1`

This endpoint is also reachable at the longer `/ai-gateway/mlflow/v1/chat/completions` path. Both behave identically and neither is deprecated. See [Shorter paths](/docs/ai-gateway/models#shorter-paths) for the full list of aliases.

If you're using an OpenRouter-compatible client that asks for a base URL, set it to `https://<branch-host>/v1` and call `/chat/completions`.

## Setup

Set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Basic request

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const response = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user', content: 'What is Neon?' },
  ],
  max_tokens: 256,
});

console.log(response.choices[0].message.content);
```

```python shouldWrap
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

response = client.chat.completions.create(
    model="gpt-5-4-mini",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "What is Neon?"},
    ],
    max_tokens=256,
)

print(response.choices[0].message.content)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-4-mini",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "What is Neon?"}
    ],
    "max_tokens": 256
  }'
```

</CodeTabs>

## Streaming

Add `stream: true` to receive a server-sent events response.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const stream = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Explain branching in Postgres.' }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

```python shouldWrap
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with client.chat.completions.create(
    model="gpt-5-4-mini",
    messages=[{"role": "user", "content": "Explain branching in Postgres."}],
    stream=True,
) as stream:
    for chunk in stream:
        if chunk.choices:
            print(chunk.choices[0].delta.content or "", end="", flush=True)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-4-mini",
    "messages": [{"role": "user", "content": "Explain branching in Postgres."}],
    "stream": true
  }'
```

</CodeTabs>

## Tool calling

Tool calling uses the standard OpenAI `tools` format, so code written for OpenAI's [function calling](https://developers.openai.com/api/docs/guides/function-calling) works unchanged with your Neon base URL and credential. Send `tools` with the request. When the response has `finish_reason: "tool_calls"`, run each call in `message.tool_calls`, send each result back as a `tool` message with the call's `tool_call_id`, and call the model again. A model can make more than one call in a turn.

Most chat models support tools. To check a model, look for `tools` in its `supported_parameters` from [`GET /v1/models`](/docs/ai-gateway/models#list-available-models).

On this endpoint, OpenAI's `gpt-5-6-*` and `gpt-6-*` models return `400` for function `tools` unless the request sets `reasoning_effort: "none"`. Some of them, such as `gpt-6-astra` and `gpt-6-1-sol`, always reason and reject `"none"` (the error lists the values they accept). Call those through the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), which accepts tools with reasoning on. That includes `gpt-6-2-astra`, `gpt-6-2-sol`, and `gpt-6-3-astra`, which don't list `tools` in `supported_parameters` but return tool calls on the Responses endpoint.

## Switching models

Change the `model` field to use a different provider. Everything else stays the same.

```typescript
// OpenAI
model: 'gpt-5-4'

// Google
model: 'gemini-3-flash'

// Alibaba
model: 'qwen3-next-80b-a3b-instruct'
```

For a few Claude and Gemini models, `message.content` comes back as an array of content blocks instead of a plain string. [Content shape varies by model](/docs/ai-gateway/models#which-endpoint-to-use) lists those models and how to get plain text from them.

Gemini models don't support `parallel_tool_calls: false`, and a request that sets it returns `400` with `Unknown name "parallel_tool_calls"`. Leave the field out instead. Gemini makes parallel tool calls by default, so your code needs to handle more than one tool call per turn.

`gemini-4-argon`, `gemini-4-carbon`, `gemini-4-neon`, and `gemini-nano-banana-2-1` don't support `temperature` or `reasoning_effort` on this endpoint, and a request that sets either returns `400`. Leave both out. If you need to control them, call the model through the [Gemini endpoint](/docs/ai-gateway/gemini) instead, where `temperature` and `thinkingConfig.thinkingLevel` both work. `gemini-4-hydrogen` and `gemini-helium` also reject both, and since this is their only endpoint, they have no way to set them. `gemini-nano-banana-3` rejects both on this endpoint too. On the Gemini endpoint it accepts `thinkingConfig.thinkingLevel` but not `temperature`.

See [Models](/docs/ai-gateway/models) for the full list.

## Reasoning tokens

With `reasoning_effort` set, reasoning tokens count against `max_tokens`, so a small budget can run out before the model answers: the response ends with `finish_reason: "length"` and empty `content`. For example, `gpt-5-4-mini` at `reasoning_effort: "medium"` can spend a 256-token budget entirely on reasoning, so allow 2000 or more. The right budget depends on the task, so watch for `finish_reason: "length"`. `usage.completion_tokens_details.reasoning_tokens` shows how many tokens reasoning used.

## Rate limiting

There are two separate rate limit tiers:

- **Neon account quota:** enforced by Neon. Returns `429` with error code `REQUEST_LIMIT_EXCEEDED`. See [Rate limits](/docs/ai-gateway/models#rate-limits) for current limits.
- **Upstream provider limit:** enforced by the Databricks workspace serving the model. Returns `429` with the same `REQUEST_LIMIT_EXCEEDED` error code and forwarded rate limit headers. The message says the model is busy or rate limited. See [Troubleshooting](/docs/ai-gateway/troubleshooting#429-upstream-provider-rate-limit).

When the upstream provider rate-limits a request, AI Gateway forwards the relevant headers so your client can back off correctly:

| Header                           | Description                                  |
| -------------------------------- | -------------------------------------------- |
| `Retry-After`                    | Seconds to wait before retrying (RFC 9110)   |
| `X-Ratelimit-Limit-Requests`     | Upstream provider's request limit            |
| `X-Ratelimit-Remaining-Requests` | Remaining requests at the upstream provider  |
| `X-Ratelimit-Reset-Requests`     | Time until the upstream request limit resets |
| `X-Ratelimit-Limit-Tokens`       | Upstream provider's token limit              |
| `X-Ratelimit-Remaining-Tokens`   | Remaining tokens at the upstream provider    |
| `X-Ratelimit-Reset-Tokens`       | Time until the upstream token limit resets   |

## Error handling

| Status                                  | Meaning                        | Common cause                                                                                                                                                             |
| --------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `400 Bad Request`                       | Invalid request                | Unknown model ID, or model used on the wrong endpoint                                                                                                                    |
| `413 Request Entity Too Large`          | Body too large                 | Request body exceeds 32 MiB. Reduce the size of your request.                                                                                                            |
| `401 Unauthorized`                      | Authentication failed          | Missing or invalid `NEON_AI_GATEWAY_TOKEN`                                                                                                                               |
| `403 Forbidden`                         | Access denied                  | Credential lacks `ai_gateway:invoke` scope, branch not in credential lineage, or [no AI Gateway credits yet](/docs/ai-gateway/troubleshooting#403-no-ai-gateway-credits) |
| `429 Too Many Requests`                 | Account quota exceeded         | Your account's AI Gateway quota is blocked. Error code: `REQUEST_LIMIT_EXCEEDED`. Check `Retry-After` for when to retry, or contact support.                             |
| `429 Too Many Requests`                 | Upstream rate limited          | Upstream provider rate limit. Check the `Retry-After` and `X-Ratelimit-*` headers.                                                                                       |
| `502 Bad Gateway`                       | Upstream unreachable or failed | The gateway couldn't reach the upstream workspace, or the upstream itself returned `502`. Retry the request.                                                             |
| Upstream status, such as `500` or `503` | Upstream error                 | The upstream provider returned an error, and the gateway keeps its status code. See [Upstream errors](/docs/ai-gateway/troubleshooting#upstream-errors).                 |

Errors the gateway generates itself, such as an unknown model, use an OpenAI-style `error.message` object:

```json
{
  "error": {
    "message": "unknown model \"<model-id>\""
  }
}
```

Quota blocks and upstream errors use a flat object with `error_code` and `message` fields instead. See [Error response formats](/docs/ai-gateway/troubleshooting#error-response-formats).

## Use with coding agents

[Aider](/guides/aider-neon-ai-gateway) and [Cline](/guides/cline-neon-ai-gateway) send every model to this endpoint by default. [OpenCode](/guides/opencode-neon-ai-gateway) and [Kilo Code](/guides/kilo-code-neon-ai-gateway) send it every model except GPT and Grok. Most other [coding agents](/docs/ai-gateway/coding-agents) use it for models like Gemini, Kimi, and GLM.

## Next steps

- [Models](/docs/ai-gateway/models): full model catalog
- [OpenAI Responses API](/docs/ai-gateway/openai-responses): Responses API endpoint
- [Authentication](/docs/ai-gateway/authentication): credential scopes and branch binding

<NeedHelp/>
