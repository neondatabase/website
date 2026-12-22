---
title: neon-auto
tag: new
tagTheme: green
subtitle: Let AI Gateway pick the model for each request
summary: >-
  neon-auto is a virtual model in Neon AI Gateway. Send "model": "neon-auto" to
  chat completions, OpenAI Responses, or Anthropic Messages, and the gateway
  picks one catalog model for each request, the cheapest one expected to answer
  it well, then runs and bills the request as that model. Response headers show
  which model ran.
enableTableOfContents: true
updatedOn: '2026-12-22T14:25:57.548Z'
---

`neon-auto` is a virtual model. You send `"model": "neon-auto"` instead of a real model ID, and the gateway picks one model from the [catalog](/docs/ai-gateway/models) for that request: the cheapest one it expects to answer well. It then runs the request as that model. Everything after the pick, including validation, rate limits, and billing, applies to the picked model as if you had named it.

The pick is made by a decision model, TypeSafe AI's [Jev](/docs/ai-gateway/decisions), which receives a clipped copy of your conversation. [Data handling](#data-handling) lists what it sees. Read that section before you turn `neon-auto` on for traffic that contains sensitive data.

<Admonition type="important" title="Preview">
`neon-auto` is in preview and is turned on per account. If it isn't enabled for your account, a request that names it returns `400` with `unknown model "neon-auto"`. See [Errors](#errors). Behavior, the model lists on this page, and availability can change before general release.
</Admonition>

## Data handling

For every request that needs a decision, the gateway sends one request to Jev, a model made and hosted by TypeSafe AI. That request contains:

- The latest user message, cut to its head and tail when it's long.
- The system prompt.
- The most recent turns of the conversation that fit the budget, in conversation order. This includes earlier assistant replies and tool results, as text. A tool call appears only as `[calls tool NAME]`.
- A one-line summary of the request's shape, such as the number of attachments, the number of tools, or whether the answer must follow a JSON schema.
- The candidate model IDs, with a one-line description of each.

All of this is clipped to a budget of about 8,000 tokens, however long the request is.

The decision model doesn't receive tool definitions (only a count), attachment contents (only a placeholder such as `[image attached]`), or the response of the picked model.

The gateway makes no decision call, and sends nothing to Jev, when:

- Only one model qualifies for the request. The response reports `single_candidate`.
- The key's [model allowlist](#allowlists) doesn't include Jev. The request runs on a fallback model.
- Your account's billing-country rules don't allow Jev. The request runs on a fallback model.
- The account or key is already over its token-per-minute limit. The request runs on a fallback model.

Jev isn't a zero data retention (ZDR) model. TypeSafe AI processes requests on its own infrastructure, under its own terms. See [Data retention](/docs/ai-gateway/data-retention#typesafe-ai-data-retention) for what TypeSafe AI states about retention.

The picked model handles your request under its own provider's terms, as if you had named it. See [Provider terms](/docs/ai-gateway/models#provider-terms) and [Data retention](/docs/ai-gateway/data-retention).

## Quick start

The examples use the same environment variables as the other AI Gateway pages. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

`neon-auto` works on three endpoints. Use the one your code already uses:

| Endpoint           | Path                          | SDK base URL                          |
| ------------------ | ----------------------------- | ------------------------------------- |
| Chat completions   | `POST /v1/chat/completions`   | `$NEON_AI_GATEWAY_BASE_URL/v1`        |
| OpenAI Responses   | `POST /openai/v1/responses`   | `$NEON_AI_GATEWAY_BASE_URL/openai/v1` |
| Anthropic Messages | `POST /anthropic/v1/messages` | `$NEON_AI_GATEWAY_BASE_URL/anthropic` |

### Chat completions

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const { data, response } = await client.chat.completions
  .create({
    model: 'neon-auto',
    messages: [{ role: 'user', content: 'Translate to Spanish: The meeting moved to Thursday.' }],
    max_tokens: 1024,
  })
  .withResponse();

console.log(data.choices[0].message.content);
console.log('Picked:', response.headers.get('x-neon-router-model'));
console.log('Decision:', response.headers.get('x-neon-router-decision'));
```

```python shouldWrap
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

raw = client.chat.completions.with_raw_response.create(
    model="neon-auto",
    messages=[{"role": "user", "content": "Translate to Spanish: The meeting moved to Thursday."}],
    max_tokens=1024,
)

print(raw.parse().choices[0].message.content)
print("Picked:", raw.headers["x-neon-router-model"])
print("Decision:", raw.headers["x-neon-router-decision"])
```

```bash shouldWrap
curl -i -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "neon-auto",
    "messages": [{"role": "user", "content": "Translate to Spanish: The meeting moved to Thursday."}],
    "max_tokens": 1024
  }'
```

</CodeTabs>

Streaming works the same way: add `"stream": true`. The `X-Neon-Router-*` headers are set before the first chunk.

### OpenAI Responses

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const { data, response } = await client.responses
  .create({
    model: 'neon-auto',
    input: 'Give me three name ideas for a coffee shop.',
  })
  .withResponse();

console.log(data.output_text);
console.log('Picked:', response.headers.get('x-neon-router-model'));
```

```python shouldWrap
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

raw = client.responses.with_raw_response.create(
    model="neon-auto",
    input="Give me three name ideas for a coffee shop.",
)

print(raw.parse().output_text)
print("Picked:", raw.headers["x-neon-router-model"])
```

```bash shouldWrap
curl -i -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "neon-auto",
    "input": "Give me three name ideas for a coffee shop."
  }'
```

</CodeTabs>

### Anthropic Messages

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "cURL"]}>

```typescript shouldWrap
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const { data, response } = await client.messages
  .create({
    model: 'neon-auto',
    max_tokens: 1024,
    messages: [{ role: 'user', content: 'Explain optimistic and pessimistic locking, briefly.' }],
  })
  .withResponse();

console.log(data.content);
console.log('Picked:', response.headers.get('x-neon-router-model'));
```

```python shouldWrap
import anthropic
import os

client = anthropic.Anthropic(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

raw = client.messages.with_raw_response.create(
    model="neon-auto",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Explain optimistic and pessimistic locking, briefly."}],
)

print(raw.parse().content)
print("Picked:", raw.headers["x-neon-router-model"])
```

```bash shouldWrap
curl -i -X POST "$NEON_AI_GATEWAY_BASE_URL/anthropic/v1/messages" \
  -H "x-api-key: $NEON_AI_GATEWAY_TOKEN" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "neon-auto",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Explain optimistic and pessimistic locking, briefly."}]
  }'
```

</CodeTabs>

On Anthropic Messages, the picked model is always a Claude model. On OpenAI Responses it's always an OpenAI model. Chat completions can pick from several providers.

## Response headers

These headers are on every response where the gateway picked a model. They're set before the body, so they're present on streamed responses too, and on errors returned after the pick, such as `429`. Errors returned before a pick, the `400` and `403` errors in [Errors](#errors), don't carry them.

| Header                         | Value                                                               | Meaning                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `X-Neon-Router-Model`          | A model ID, for example `claude-sonnet-5-5`                         | The model the request ran on.                                                                                                 |
| `X-Neon-Router-Decision`       | `jev`, `single_candidate`, or `fallback`                            | How the pick was made. See [Decision values](#decision-values).                                                               |
| `X-Neon-Router-Decision-Ms`    | Milliseconds, for example `156`                                     | Time spent picking. `0`, or close to it, when no decision call was made (`single_candidate`, or a `fallback` without a call). |
| `X-Neon-Router-Candidates`     | Comma-separated model IDs, in ladder order                          | The models the decision could choose from.                                                                                    |
| `X-Neon-Router-Dropped-Params` | Comma-separated request field names, for example `seed,temperature` | Present only when the gateway removed request fields the picked model would reject. See [Limits](#dropped-parameters).        |

The `model` field in the response body, and in each streamed chunk, is the picked model's upstream name, for example `system.ai.claude-haiku-5-5`. It isn't `neon-auto`, and it isn't the ID in `X-Neon-Router-Model`. If your code logs or branches on `model`, read the header instead.

### Decision values

- **`jev`**: the decision model chose the model from the candidates.
- **`single_candidate`**: only one model qualified, so no decision was needed.
- **`fallback`**: the request ran on a fallback model because no decision was obtained. This happens when:
  - the decision call failed, took longer than 3 seconds, or returned something unusable;
  - the key's [allowlist](#allowlists) excludes Jev, so no call was made;
  - your account's billing-country rules exclude Jev, so no call was made;
  - the account or key is over its token-per-minute limit, so no call was made.

  The fallback model is the first of these that qualifies: the balanced tier, then the strong tier, then the fast tier, then the frontier tier. The gateway doesn't return the reason for a fallback.

## How a pick is made

Each request goes through these steps:

1. **Parse.** The gateway reads what the request needs: images, PDFs, audio, or video as input; tools and forced tool choice; structured output; reasoning; web search; image output; stored OpenAI state (`previous_response_id` or `conversation`); and the output token cap.
2. **Filter.** A model stays a candidate only if it serves the endpoint the request came in on, supports everything the request needs, fits the prompt in its context window, isn't known to reject one of the request's features, and is allowed by the key's [allowlist](#allowlists) and by your account's billing-country rules.
3. **Ladder.** From the models that remain, the gateway keeps one per tier: fast, balanced, strong, and frontier. On OpenAI Responses it also adds `gpt-5-3-codex` as a coding specialist when it qualifies.
4. **Decide.** If more than one candidate remains, the decision model reads the clipped conversation and picks one. It's told to prefer the cheapest model that still gives an excellent answer: everyday requests such as greetings, factual questions, short emails, simple functions, and single SQL queries go to the fast tier.
5. **Run.** The gateway swaps in the picked model and runs the request through the normal pipeline.

The pick happens before validation. Rate limits, the key's allowlist, and billing all see the picked model, and a model your key or account can't use is never offered.

### Models by endpoint

Each endpoint has a fixed ladder. The first model in a tier that qualifies for the request takes the tier. This list is a snapshot from December 2026. It changes when the catalog changes, so read `X-Neon-Router-Candidates` for what a request had available.

| Endpoint           | Fast                                                                  | Balanced                                                             | Strong                                                        | Frontier                                                 |
| ------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| Chat completions   | `claude-haiku-5-5`, `gpt-6-luna`, `gemini-3-1-flash-lite`, and others | `claude-sonnet-5-5`, `gpt-6-1-terra`, `gemini-3-8-flash`, and others | `claude-opus-5`, `gpt-6-1-sol`, `gemini-4-carbon`, and others | `claude-fable-5-1`, `gpt-6-astra`, `gpt-5-5`, and others |
| OpenAI Responses   | `gpt-6-luna`                                                          | `gpt-6-1-terra`                                                      | `gpt-6-1-sol`                                                 | `gpt-6-astra`                                            |
| Anthropic Messages | `claude-haiku-5-5`                                                    | `claude-sonnet-5-5`                                                  | `claude-opus-5-5`                                             | `claude-fable-5-2`                                       |

### Requests with special needs

Some features narrow the choice. If no model on the endpoint can serve the request, you get a `400` that names what's missing. See [Errors](#errors).

| The request uses                                                                                                                              | Models that can serve it                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Images or PDFs as input                                                                                                                       | Models whose catalog entry lists the input type. Most ladder models accept both.                                                             |
| Audio input                                                                                                                                   | Gemini models, on chat completions only.                                                                                                     |
| Video input                                                                                                                                   | Chat completions only: Gemini models and `kimi-k3`.                                                                                          |
| Web search                                                                                                                                    | Models with the web search capability: OpenAI models that have it. A ladder model without it is skipped for that tier. Not Claude or Gemini. |
| Native image output (`modalities: ["image"]` on chat completions)                                                                             | Gemini image models.                                                                                                                         |
| `previous_response_id` or `conversation` on OpenAI Responses                                                                                  | OpenAI models, which is every model on that ladder.                                                                                          |
| Built-in tools with no catalog capability, such as `file_search`, `code_interpreter`, `mcp`, and Anthropic server tools other than web search | No model. The gateway doesn't pick a model for these and returns the "no model" error.                                                       |

## Limits

- **Endpoints.** `neon-auto` works on chat completions, OpenAI Responses, and Anthropic Messages. It isn't available on the Gemini endpoint, embeddings, or the System One decisions endpoint.
- **No controls over the pick.** You can't bias the choice or exclude a model in the request. The only lever is the key's [allowlist](#allowlists).
- **Dropped parameters.** See [below](#dropped-parameters).
- **No failover.** If the picked model returns a `429` or a `5xx`, you get that response. The gateway doesn't retry on another candidate. For your own fallback logic, see [Model fallback](/docs/ai-gateway/recipes/model-fallback).
- **Long requests.** The gateway estimates your prompt before it picks, at up to one token per byte of text, and attachments count as 1,500 tokens each. The estimate also counts tool definitions, schemas, and your `max_tokens` against the context window, and the gateway retries at a looser two bytes per token before it refuses. Models whose context window can't hold the estimate aren't offered, so a very long prompt can lose the fast tier. A request too long for every model gets the "no model" error with no constraint named.
- **Reasoning models and output caps.** A hard request can be routed to a reasoning model that spends the whole output cap on reasoning. Set a generous `max_tokens`.
- **Not always the best model.** The gateway picks the cheapest model it expects to answer well. A decision model makes that call, and it can be wrong.

### Dropped parameters

The gateway removes a request field only when the picked model would reject it and removing it doesn't change the shape of the answer. A request that names a model is never changed. When `neon-auto` drops fields, it lists them in `X-Neon-Router-Dropped-Params`.

- `temperature`, `top_p`, and `top_k` are removed when the picked model doesn't accept them.
- On chat completions, some unsupported fields are removed per provider: for Anthropic models, `seed`, `user`, `metadata`, `frequency_penalty`, and `presence_penalty`; for OpenAI models, `metadata`, `frequency_penalty`, and `presence_penalty`; for Google models, `frequency_penalty` and `presence_penalty`.
- On chat completions, `parallel_tool_calls: true` is removed for Anthropic and OpenAI models. `parallel_tool_calls: false` is kept.

Other fields, including `stop` and `logprobs`, are passed through. If the picked model rejects one of them, you get that model's own error.

## Allowlists

A key can restrict which models it may call with an `allowed_models` list in its credential policy. Under an allowlist, `neon-auto` is a model like any other:

- The list must name `neon-auto`. If it doesn't, the request fails with `403` and `model_not_allowed` before any decision is made.
- The pick stays inside the list. Models the key can't call are never offered. A list that names only `neon-auto` leaves nothing to pick from, so every request returns the "no model" `400`. Add the models you want it to choose from.
- The list should also include the decision model, currently `typesafeai-jev-1-14-0`, together with `neon-auto` and the models you want it to choose from. If it doesn't, the request still runs, on a fallback model, and no decision call is made.

The Console's **Allowed models** picker doesn't list `neon-auto` yet, so you can't add it there. Set `allowed_models` through the credential policy API instead.

## Billing

You're billed for the picked model, at that model's price, token usage, and limits. The decision call isn't billed to you. Usage and rate limits count against the picked model, not against `neon-auto`.

`neon-auto` has no price of its own, and its entry in `GET /v1/models` shows `"pricing": null`. See [Pricing](/docs/ai-gateway/models#pricing) for each model's rates.

## Model listing

For accounts where `neon-auto` is enabled, it appears first in `GET /v1/models`, `GET /openai/v1/models`, and `GET /anthropic/v1/models`, and `GET /v1/models/neon-auto` returns it. It isn't listed on `/typesafe/v1/models`. Its entry has `provider` set to `neon`, a `null` price and context length, and the name `Neon Auto`. For a key whose allowlist doesn't include it, the entry shows `enabled: false`.

## Errors

| Status | When                                                  | Message                                                                                                                                                                                   |
| ------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | `neon-auto` isn't enabled for your account.           | `unknown model "neon-auto"`                                                                                                                                                               |
| `400`  | You sent `neon-auto` to an endpoint it doesn't serve. | `model "neon-auto" is not available on the gemini_generate_content endpoint`                                                                                                              |
| `400`  | No model on the endpoint can serve the request.       | `no model on the openai_responses endpoint can serve this neon-auto request (it needs: tool:file_search)`                                                                                 |
| `403`  | The key's allowlist doesn't include `neon-auto`.      | `This API key is not allowed to use this model.` with `unavailable_reason: "model_not_allowed"`                                                                                           |
| `403`  | Your account has no AI Gateway credits.               | See [Troubleshooting](/docs/ai-gateway/troubleshooting#403-no-ai-gateway-credits).                                                                                                        |
| `429`  | The picked model or your key hit a rate limit.        | `error_code: "REQUEST_LIMIT_EXCEEDED"` in a flat `{error_code, message}` body, with `Retry-After`. See [Error response formats](/docs/ai-gateway/troubleshooting#error-response-formats). |

The `400` and `403` errors use the endpoint's usual error envelope, for example `{"error": {"message": ...}}` on chat completions and `{"type": "error", "error": {...}}` on Anthropic Messages.

The endpoint name in a `400` is the gateway's internal name for the API: `chat_completions`, `openai_responses`, `anthropic_messages`, `gemini_generate_content`, `embeddings`, or `systemone`. The text after `it needs:` lists the special features the request uses: `image_input`, `pdf_input`, `audio_input`, `video_input`, `tools`, `forced_tool_choice`, `image_generation_tool`, `image_output`, `audio_output`, `web_search`, `structured_output`, `reasoning`, `openai_stored_state`, or `tool:<name>` for a built-in tool the gateway doesn't route. The parenthetical is left out when the request uses none of them, for example a plain text prompt that is too long.

For `429` errors, the `X-Neon-Router-*` headers still tell you which model was picked. See [Rate limiting](/docs/ai-gateway/chat-completions#rate-limiting).

## Next steps

- [Chat completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) for each endpoint's request options.
- [Authentication](/docs/ai-gateway/authentication) for credentials and the errors a key can return.
- [Model reference](/docs/ai-gateway/models) for the full list of models you can name directly.

<NeedHelp/>
