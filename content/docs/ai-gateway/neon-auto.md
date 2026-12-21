---
title: Automatic model routing
subtitle: Send requests to neon-auto and let AI Gateway pick the cheapest model that can answer each one
summary: >-
  neon-auto is a virtual model on Neon AI Gateway. Set "model": "neon-auto" and
  the gateway picks the cheapest catalog model that will answer each request
  well, on the chat completions, OpenAI Responses, and Anthropic Messages
  endpoints.
enableTableOfContents: true
isDraft: true
updatedOn: '2026-12-21T13:58:16.034Z'
---

`neon-auto` is a virtual model. Set `"model": "neon-auto"` in a request and Neon AI Gateway picks a catalog model to serve it: the cheapest one that will answer the request well. A simple question goes to a fast, low-cost model, and a hard reasoning or coding task goes to a stronger one. You don't change your SDK, base URL, or credential, only the model name.

Routing happens per request. Each request gets its own pick, so a long-running agent can move between models as its tasks change.

<Admonition type="note" title="Rolling out">
`neon-auto` is rolling out to selected accounts. If your account doesn't have it yet, a request for `neon-auto` returns the same error as any unknown model, and `neon-auto` doesn't appear in `/v1/models`.
</Admonition>

## When to use it

`neon-auto` fits apps that send a mix of easy and hard requests to one model today, such as a support agent, a chat assistant, or a classification pipeline. Most of those requests don't need a frontier model, and routing them to a cheaper one cuts spend without changing your code.

Name a specific model instead when you need the same model on every request, for example to keep outputs consistent for an eval, or when you rely on a feature that only one model has.

## Supported endpoints

| Endpoint               | Path                     | Supported |
| ---------------------- | ------------------------ | --------- |
| Chat completions       | `/v1/chat/completions`   | Yes       |
| OpenAI Responses API   | `/openai/v1/responses`   | Yes       |
| Anthropic Messages API | `/anthropic/v1/messages` | Yes       |
| Gemini API             | `/gemini/v1beta/...`     | No        |
| Embeddings             | `/v1/embeddings`         | No        |
| Decisions              | `/typesafe/v1/systemone` | No        |

A request for `neon-auto` on an unsupported endpoint returns a `400`.

On each endpoint, the gateway only picks a model that the endpoint serves. On the Anthropic Messages endpoint, that means a Claude model.

## Basic request

Set up your environment as described in [Get started](/docs/ai-gateway/get-started), then send a request with `neon-auto` as the model.

<CodeTabs labels={["Chat completions", "OpenAI Responses", "Anthropic Messages", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const response = await client.chat.completions.create({
  model: 'neon-auto',
  messages: [{ role: 'user', content: 'What is Neon?' }],
});

console.log(response.choices[0].message.content);
```

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const response = await client.responses.create({
  model: 'neon-auto',
  input: [{ role: 'user', content: 'What is Neon?' }],
});

console.log(response.output_text);
```

```typescript shouldWrap
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const message = await client.messages.create({
  model: 'neon-auto',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'What is Neon?' }],
});

for (const block of message.content) {
  if (block.type === 'text') console.log(block.text);
}
```

```bash shouldWrap
curl -i "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "neon-auto",
    "messages": [{"role": "user", "content": "What is Neon?"}]
  }'
```

</CodeTabs>

Streaming, tools, structured output, and the other request options work as they do for a named model. The `-i` flag in the cURL example prints the response headers, which tell you which model the gateway picked. See [See which model served a request](#see-which-model-served-a-request).

## How the gateway picks a model

For each request, the gateway:

1. **Filters the candidates.** It drops every model that can't serve the request as sent. A candidate must:
   - serve the endpoint you called
   - accept the request's inputs, such as images, PDFs, or audio
   - support the features the request uses, such as tools, structured output, reasoning, web search, or image output
   - fit the request in its context window and output limit
   - be allowed for your account and your API key
2. **Builds a ladder.** From the models left, it keeps one per tier, from fast and low-cost up to frontier.
3. **Asks a decision model.** A fast [decision model](/docs/ai-gateway/decisions) reads a short clip of the conversation and picks the tier the request needs. The decision takes about 150 ms. Tool definitions and attachments aren't sent to the decision model, only their counts.
4. **Runs the request on the picked model.** From here, the request runs exactly as if you'd named that model. Rate limits, usage, and billing all apply to the picked model.

If only one candidate fits, the gateway uses it without asking the decision model. If the decision fails or times out, the gateway falls back to a mid-tier candidate and the request still runs.

### Request options the picked model doesn't accept

Some models reject options that others accept, such as `temperature` or `seed`. When the picked model doesn't accept an option, the gateway drops it from the request so the call doesn't fail. The `X-Neon-Router-Dropped-Params` header lists any options it dropped. A request that names a specific model is never changed.

## See which model served a request

Every response from `neon-auto`, streamed or not, carries these headers:

| Header                         | Value                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `X-Neon-Router-Model`          | The model that served the request                                                                                              |
| `X-Neon-Router-Decision`       | How it was picked: `jev` (by the decision model), `single_candidate` (only one model fit), or `fallback` (the decision failed) |
| `X-Neon-Router-Decision-Ms`    | How long the decision took, in milliseconds                                                                                    |
| `X-Neon-Router-Candidates`     | The models the gateway chose between                                                                                           |
| `X-Neon-Router-Dropped-Params` | Request options removed because the picked model doesn't accept them                                                           |

Your usage records keep `neon-auto` as the requested model.

## Pricing

You pay the picked model's per-token rate for each request, the same as if you'd named that model. In early testing on real agent tasks, `neon-auto` cost 33% less than always using a strong model and 65% less than always using a frontier model.

The routing decision itself isn't billed to your account.

{/_ TODO: confirm final pricing with Atli before launch. A markup on neon-auto requests was discussed but not decided. _/}

## Limits

- **Some built-in tools aren't supported.** Requests that use the OpenAI Responses `file_search`, `code_interpreter`, or `mcp` tools, or Anthropic server tools such as `code_execution` and `bash`, return a `400` that names the tool. Web search is supported.
- **Stored OpenAI state stays on OpenAI.** A Responses API request with `previous_response_id` is only routed to OpenAI models.
- **No candidate fits.** If no model can serve the request, for example because it asks for audio output, the gateway returns a `400` naming what the request needs.
- **Rate limits apply to the picked model.** A `429` from the picked model is returned to you as it would be for a named model. See [Rate limits](/docs/ai-gateway/models#rate-limits).

## API keys with a model allowlist

If an API key is limited to a list of models, `neon-auto` is treated like any other model: the list must include `neon-auto`, or requests return `403 model_not_allowed`. When the list includes it, the gateway only routes to models that are also on the list.

{/_ TODO: Console's allowlist editor can't add neon-auto yet; only the policy API accepts it. Update when Console supports it. _/}

## List neon-auto

When your account has `neon-auto`, it's listed first on `GET /v1/models`, `GET /openai/v1/models`, and `GET /anthropic/v1/models`. Its pricing fields are `null`, because the price depends on the model the gateway picks.

```bash shouldWrap
curl "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  | jq '.data[] | select(.id == "neon-auto")'
```

## Data handling

To pick a model, the gateway sends a short clip of the conversation, up to about 8,000 tokens with the newest messages first, to the decision model. By default that's Jev, which TypeSafe AI hosts. See [Provider terms](/docs/ai-gateway/models#provider-terms) and [Data retention](/docs/ai-gateway/data-retention).

If your API key's model allowlist excludes Jev, the gateway skips the decision and doesn't send anything to TypeSafe AI.

{/_ TODO: confirm with Gleb how a customer keeps decisions inside Databricks (openjev decision model) and whether that's configurable per account. _/}

## Next steps

- [Model reference](/docs/ai-gateway/models): endpoints, rate limits, and pricing
- [Chat completions](/docs/ai-gateway/chat-completions): the recommended endpoint for most apps
- [Decisions](/docs/ai-gateway/decisions): call the decision models directly
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): handle rate limits when you name models yourself

<NeedHelp/>
