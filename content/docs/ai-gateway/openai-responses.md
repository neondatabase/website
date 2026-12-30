---
title: OpenAI Responses API
subtitle: Use the OpenAI Responses API with Neon AI Gateway
summary: >-
  The OpenAI Responses endpoint exposes the OpenAI Responses API through Neon
  AI Gateway. Required for codex model variants, which do not work with the
  chat completions endpoint.
enableTableOfContents: true
updatedOn: '2026-12-28T19:59:44.332Z'
---

The OpenAI Responses endpoint exposes the [OpenAI Responses API](https://platform.openai.com/docs/api-reference/responses) through Neon AI Gateway. Use it with the OpenAI SDK's `responses.create()` method by changing only the `baseURL`.

**Base URL:** `https://<branch-host>/openai/v1`

This endpoint is also reachable at the longer `/ai-gateway/openai/v1/responses` path. Both behave identically and neither is deprecated. See [Shorter paths](/docs/ai-gateway/models#shorter-paths) for the full list of aliases.

If you're using an OpenAI-compatible client that accepts a base URL, set it to either `https://<branch-host>/openai/v1` or `https://<branch-host>/ai-gateway/openai/v1`. The request and response shapes are the standard OpenAI Responses API shape.

<Admonition type="warning">
Codex model variants such as `gpt-5-3-codex` **require this endpoint**. They don't work with the [chat completions endpoint](/docs/ai-gateway/chat-completions).
</Admonition>

## Setup

Set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Supported models

This endpoint accepts the OpenAI, xAI, and Amazon models below:

| Model ID          | Notes                             |
| ----------------- | --------------------------------- |
| `gpt-6-3-astra`   |                                   |
| `gpt-6-2-astra`   |                                   |
| `gpt-6-2-sol`     |                                   |
| `gpt-6-astra`     |                                   |
| `gpt-6-1-terra`   |                                   |
| `gpt-6-1-sol`     |                                   |
| `gpt-6-sol`       |                                   |
| `gpt-6-luna`      |                                   |
| `gpt-5-6-sol`     |                                   |
| `gpt-5-6-terra`   |                                   |
| `gpt-5-6-luna`    |                                   |
| `gpt-5-5`         |                                   |
| `gpt-5-5-pro`     | Requires this endpoint            |
| `gpt-5-4`         |                                   |
| `gpt-5-4-mini`    |                                   |
| `gpt-5-4-nano`    |                                   |
| `gpt-5-3-codex`   | Requires this endpoint            |
| `gpt-5-2`         |                                   |
| `gpt-5-1`         |                                   |
| `grok-4-7`        | No web search or image generation |
| `grok-4-6`        | No web search or image generation |
| `amazon-ergo-1-0` | No web search or image generation |

Sending a catalog model that isn't served here returns `400 model "<model-id>" is not available on the openai_responses endpoint`.

## Basic request

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const response = await client.responses.create({
  model: 'gpt-5-4',
  input: [{ role: 'user', content: 'What is Neon?' }],
});

console.log(response.output_text);
```

```python shouldWrap
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

response = client.responses.create(
    model='gpt-5-4',
    input=[{'role': 'user', 'content': 'What is Neon?'}],
)

print(response.output_text)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-4",
    "input": [{"role": "user", "content": "What is Neon?"}]
  }'
```

</CodeTabs>

## Streaming

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
const stream = await client.responses.create({
  model: 'gpt-5-4',
  input: [{ role: 'user', content: 'Explain database branching.' }],
  stream: true,
});

for await (const event of stream) {
  if (event.type === 'response.output_text.delta') {
    process.stdout.write(event.delta);
  }
}
```

```python shouldWrap
with client.responses.stream(
    model='gpt-5-4',
    input=[{'role': 'user', 'content': 'Explain database branching.'}],
) as stream:
    for event in stream:
        if event.type == 'response.output_text.delta':
            print(event.delta, end='', flush=True)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-4",
    "input": [{"role": "user", "content": "Explain database branching."}],
    "stream": true
  }'
```

</CodeTabs>

## Image generation with Vercel AI SDK

The `@neon/ai-sdk-provider` package re-exports the OpenAI provider's Responses image-generation tool as `neon.tools.imageGeneration()`. Use it with OpenAI-routed models such as `gpt-5-4-mini`. Set `model` on the tool to `gpt-image-2`. `gpt-image-1.5`, `gpt-image-1-mini`, and `gpt-image-1` are deprecated and not available on AI Gateway. In `@neon/ai-sdk-provider` 1.3.0 and later, the tool sends `gpt-image-2` when you leave out `model`, and throws `UnsupportedFunctionalityError` for `gpt-image-1`.

Use `streamText`, not `generateText`. A non-streaming response is limited to 655,360 bytes, and most base64 images are larger, so the request fails with `400` and `The response content length cannot be greater than 655360 bytes long`. With the OpenAI SDK, pass `stream: true` to `client.responses.create()`.

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { streamText } from 'ai';

const result = streamText({
  model: neon('gpt-5-4-mini'),
  messages: [{ role: 'user', content: 'Create a simple Neon database mascot.' }],
  tools: {
    image: neon.tools.imageGeneration({
      model: 'gpt-image-2',
      outputFormat: 'jpeg',
      size: '1024x1024',
      partialImages: 3,
    }),
  },
});

return result.toUIMessageStreamResponse();
```

AI SDK `generateImage()` is not supported by AI Gateway. For OpenAI image models, use this Responses tool. The Google image models, `gemini-3-pro-image`, `gemini-3-1-flash-image`, `gemini-nano-banana-2-1`, and `gemini-nano-banana-3`, generate images on [chat completions](/docs/ai-gateway/chat-completions) and the [Gemini endpoint](/docs/ai-gateway/gemini) instead.

## Web search

The Responses endpoint supports OpenAI's `web_search` tool. Add `{ type: 'web_search' }` to the request's `tools` to let the model search the web and cite its sources. See [Search grounding](/docs/ai-gateway/recipes/search-grounding) for a complete example.

## Error handling

| Status            | Message                                                                | Cause                             |
| ----------------- | ---------------------------------------------------------------------- | --------------------------------- |
| `400 Bad Request` | `unknown model "<model-id>"`                                           | Model ID not in the catalog       |
| `400 Bad Request` | `model "<model-id>" is not available on the openai_responses endpoint` | Model not served on this endpoint |

For authentication, quota, and upstream errors, see [Troubleshooting](/docs/ai-gateway/troubleshooting).

## Use with coding agents

The [Codex CLI](/guides/codex-neon-ai-gateway) sends all of its model requests to this endpoint. Most [coding agents](/docs/ai-gateway/coding-agents) that accept several providers, such as GitHub Copilot CLI and OpenCode, send GPT models here too.

## Next steps

- [Models](/docs/ai-gateway/models): full model catalog and which models require this endpoint
- [Chat completions](/docs/ai-gateway/chat-completions): use any model via the unified OpenAI-compatible endpoint
- [Authentication](/docs/ai-gateway/authentication): credential scopes and branch binding

<NeedHelp/>
