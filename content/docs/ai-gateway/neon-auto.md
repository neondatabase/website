---
title: Automatic model routing
subtitle: Send requests to neon-auto and let AI Gateway pick the cheapest model that should answer each one well
summary: >-
  neon-auto is a virtual model on Neon AI Gateway. Set "model": "neon-auto" and
  the gateway picks a catalog model for each request on the chat completions,
  OpenAI Responses, and Anthropic Messages endpoints, and bills that model's
  price.
enableTableOfContents: true
isDraft: true
updatedOn: '2026-12-21T16:52:54.479Z'
---

`neon-auto` is a virtual model. Set `"model": "neon-auto"` in a request and Neon AI Gateway picks a catalog model to run it: the cheapest one that should still answer it well. Everyday requests, such as greetings, factual questions, short emails, and single SQL queries, go to a fast, low-cost model. Harder reasoning and coding tasks go to a stronger one. You keep your SDK, base URL, and credential, and change only the model name.

The gateway picks a model for each request, so an agent can move between models as its tasks change. A decision model from TypeSafe AI makes the pick, and it receives a clipped copy of the conversation. Read [Data handling](#data-handling) before you send production traffic to `neon-auto`.

<Admonition type="note" title="Rolling out">
`neon-auto` is rolling out to selected accounts. If your account doesn't have it yet, a request for `neon-auto` returns `unknown model "neon-auto"`, and `neon-auto` doesn't appear in `/v1/models`.
</Admonition>

## Data handling

To pick a model, the gateway sends one request to the decision model, [Jev](/docs/ai-gateway/decisions#models). TypeSafe AI hosts Jev and processes requests on its own infrastructure, under its own terms. Jev isn't a zero data retention (ZDR) model.

**What's sent.** A clip of the conversation, capped at about 8,000 tokens:

- The latest user message, with long text cut to its start and end
- The system prompt
- Recent turns, newest first, including earlier assistant replies and tool results as text. A tool call appears as the tool's name.
- A one-line summary of the request's shape, such as how many attachments and tools it has, whether the answer must follow a JSON schema, and its output limit

**What isn't sent.** Tool definitions (only their count), attachment contents (an attachment appears only as a placeholder such as `[image attached]`), and the picked model's response.

**When nothing is sent.** The gateway doesn't call the decision model when:

- Only one model can serve the request
- Your API key's model allowlist excludes Jev
- Your account or key is over its tokens-per-minute limit

In the last two cases, the request runs on a fallback model. See [Decision values](#decision-values).

The picked model then handles the request under its own provider's terms and retention, the same as if you'd named it. See [Data retention](/docs/ai-gateway/data-retention).

{/_ TODO: confirm with Legal whether to link TypeSafe AI's terms directly here. _/}

## Supported endpoints

| Endpoint               | Path                     | Models it can pick       |
| ---------------------- | ------------------------ | ------------------------ |
| Chat completions       | `/v1/chat/completions`   | Models from several labs |
| OpenAI Responses API   | `/openai/v1/responses`   | OpenAI models only       |
| Anthropic Messages API | `/anthropic/v1/messages` | Claude models only       |
| Gemini API             | Not supported            |                          |
| Embeddings             | Not supported            |                          |
| Decisions              | Not supported            |                          |

A request for `neon-auto` on an unsupported endpoint returns a `400`. See [Errors](#errors).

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
  messages: [{ role: 'user', content: 'Translate to Spanish: The meeting moved to Thursday.' }],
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
  input: 'Give me three name ideas for a coffee shop.',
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
  messages: [{ role: 'user', content: 'Explain optimistic and pessimistic locking, briefly.' }],
});

for (const block of message.content) {
  if (block.type === 'text') console.log(block.text);
}
```

```bash shouldWrap
curl "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -D - \
  -d '{
    "model": "neon-auto",
    "messages": [{"role": "user", "content": "Translate to Spanish: The meeting moved to Thursday."}]
  }'
```

</CodeTabs>

Streaming, tools, and structured output work as they do for a named model. The `-D -` flag in the cURL example prints the response headers, which tell you which model ran. See [See which model ran](#see-which-model-ran).

<Admonition type="tip" title="Set a generous output limit">
A hard request can go to a reasoning model, which can spend a low `max_tokens` entirely on reasoning and return no answer text. Leave room for both.
</Admonition>

## How the gateway picks a model

For each request, the gateway:

1. **Reads what the request needs:** image, PDF, audio, or video input, tools, structured output, reasoning, web search, image output, stored OpenAI state, and the output limit.
2. **Filters the candidates.** A model stays only if it serves the endpoint you called, supports everything the request needs, fits the request in its context window and output limit, and is allowed for your API key and your billing country.
3. **Builds a ladder** of up to one model per tier: fast, balanced, strong, and frontier. On the Responses API, a coding model can be added as well.
4. **Asks the decision model** to pick from the ladder, with the cheapest model that should still answer well as its default. See [Data handling](#data-handling) for what it receives.
5. **Runs the request on the picked model.** From here, the request runs exactly as if you'd named that model. Rate limits, usage, and billing all apply to the picked model.

The decision adds a short delay before the request runs. If the decision model doesn't answer within 3 seconds, the request runs on a fallback model.

The models on each ladder change as the catalog changes. Check the `X-Neon-Router-Candidates` header to see which models a request was routed between.

### Requests that need a specific feature

Some features narrow the choice to particular models:

| The request uses                                             | Models that can serve it                         |
| ------------------------------------------------------------ | ------------------------------------------------ |
| Audio input                                                  | Gemini models, on chat completions only          |
| Video input                                                  | Gemini and Kimi models, on chat completions only |
| Web search                                                   | GPT models only                                  |
| Native image output (chat `modalities: ["image"]`)           | Gemini image models                              |
| The Responses `image_generation` tool                        | GPT models                                       |
| `previous_response_id` or `conversation`                     | OpenAI models only                               |
| Audio output                                                 | No model. Returns a `400`.                       |
| Responses `file_search`, `code_interpreter`, or `mcp` tools  | No model. Returns a `400` that names the tool.   |
| Anthropic server tools other than web search, such as `bash` | No model. Returns a `400` that names the tool.   |

### Request options the picked model doesn't accept

Some models reject options that others accept. When the picked model would reject an option and dropping it doesn't change the shape of the answer, the gateway removes it:

- `temperature`, `top_p`, and `top_k`, when the picked model doesn't accept sampling controls
- On chat completions, depending on the picked model's provider: `seed`, `user`, `metadata`, `frequency_penalty`, and `presence_penalty`
- On chat completions, `parallel_tool_calls: true`. A value of `false` is kept.
- On chat completions with image output, an output limit below 8,192 tokens

The `X-Neon-Router-Dropped-Params` header lists any options the gateway removed. Other options, such as `stop` and `logprobs`, are kept, and the picked model returns its own error if it rejects them. A request that names a specific model is never changed.

## See which model ran

Every `neon-auto` response, streamed or not, carries these headers. They're also set on errors returned after the pick, such as a `429`.

| Header                         | Value                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `X-Neon-Router-Model`          | The model the request ran on, as a short ID such as `claude-haiku-5-5`                                       |
| `X-Neon-Router-Decision`       | How the model was picked: `jev`, `single_candidate`, or `fallback`. See [Decision values](#decision-values). |
| `X-Neon-Router-Decision-Ms`    | Time spent picking, in milliseconds. `0` for `single_candidate`.                                             |
| `X-Neon-Router-Candidates`     | The models the decision could choose from, comma-separated, from fastest to strongest                        |
| `X-Neon-Router-Dropped-Params` | The request options the gateway removed, comma-separated. Absent when nothing was removed.                   |

The `model` field in the response body, and in each streamed chunk, is the picked model's upstream name, for example `system.ai.claude-haiku-5-5`. It isn't `neon-auto`, and it isn't the short ID in `X-Neon-Router-Model`. Use the header if you log which model ran.

### Decision values

- **`jev`:** the decision model picked the model.
- **`single_candidate`:** only one model could serve the request, so no decision was made.
- **`fallback`:** the request ran on a fallback model because no decision was made. This happens when the decision call fails, times out, or returns an answer that isn't a candidate, when your API key's allowlist excludes Jev, or when your account or key is over its tokens-per-minute limit.

The fallback model is the first available of the balanced, strong, fast, and frontier candidates, in that order.

## Pricing

You pay the picked model's per-token price for each request, the same as if you'd named it. The routing decision isn't billed to your account. Your usage records show `neon-auto` as the requested model.

In a prototype measured in December 2026 on 20 tasks across four APIs, routing cost 33% less than always using a strong model and 65% less than always using a frontier model, with the cost of routing included. Results depend on your mix of requests, and everyday requests save the most.

{/_ TODO: confirm final pricing and the savings wording before launch. _/}

## Limits

- **No failover.** If the picked model returns a `429` or `5xx`, you get that response. The gateway doesn't retry on another candidate. See [Rate limits](/docs/ai-gateway/models#rate-limits) and [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback).
- **Long requests.** The gateway estimates a request's size before it picks a model, and the estimate runs high. A long request can rule out models with smaller context windows, so the ladder may start at the balanced tier. A request too long for every model returns a `400`.
- **Attachments.** Each attachment counts as about 1,500 tokens in the size estimate, so a very large PDF or video can be undercounted.
- **Billing country.** If your billing country restricts some models, the gateway only picks from the models you can use. On chat completions, that leaves open-weight models. On the Responses and Anthropic Messages endpoints, the request returns a `400`.

## API keys with a model allowlist

If an API key is limited to a list of models, `neon-auto` is treated like any other model:

- If the list doesn't include `neon-auto`, requests return `403` with `model_not_allowed`.
- If it does, the gateway picks only from models that are also on the list.
- If the list excludes Jev, requests still run, on the fallback model, and nothing is sent to TypeSafe AI.

{/_ TODO: the Console's allowlist editor can't add neon-auto yet. Document how to add it, or update when the Console supports it. _/}

## List neon-auto

When your account has `neon-auto`, it's listed first on `GET /v1/models`, `GET /openai/v1/models`, and `GET /anthropic/v1/models`, with the name `Neon Auto`. Its `pricing` and context-length fields are `null`, because they depend on the model the gateway picks. For a key whose allowlist doesn't include it, the entry shows `enabled: false`.

```bash shouldWrap
curl "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  | jq '.data[] | select(.id == "neon-auto")'
```

The entry's input and output modalities cover every model `neon-auto` can pick. A request still needs a model that supports its specific features. See [Requests that need a specific feature](#requests-that-need-a-specific-feature).

## Errors

| Status | When                                                 | Message                                                                                                  |
| ------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `400`  | `neon-auto` isn't on for your account                | `unknown model "neon-auto"`                                                                              |
| `400`  | The endpoint doesn't support `neon-auto`             | `model "neon-auto" is not available on the <endpoint> endpoint`                                          |
| `400`  | No model can serve the request                       | `no model on the <endpoint> endpoint can serve this neon-auto request (it needs: <features>)`            |
| `403`  | Your API key's allowlist doesn't include `neon-auto` | `This API key is not allowed to use this model...`, with `unavailable_reason` set to `model_not_allowed` |
| `429`  | Your account is over a rate or spend limit           | Error code `REQUEST_LIMIT_EXCEEDED`                                                                      |

In the "no model" error, `<features>` names what the request needs, for example `audio_output`, `web_search`, or `tool:file_search`. It's left out when the request is too long for every model.

<NeedHelp/>
