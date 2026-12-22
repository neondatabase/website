---
title: Automatic model routing with neon-auto
subtitle: Send requests to neon-auto and let AI Gateway pick the model for each one
summary: >-
  neon-auto is a virtual model on Neon AI Gateway. Set the model field to
  neon-auto on chat completions, the OpenAI Responses API, or the Anthropic
  Messages API, and the gateway picks a catalog model for each request: the
  cheapest one it expects to answer well. Learn how it picks, how it's billed,
  the response headers that show its pick, and the errors it returns.
enableTableOfContents: true
updatedOn: '2026-12-22T13:14:33.100Z'
---

<EarlyAccessProps feature_name="neon-auto" />

Set the `model` field to `neon-auto`, and AI Gateway picks a catalog model for each request: the cheapest one it expects to answer that request well. You don't choose between a small model and a frontier model yourself, and you don't change code when the catalog changes. `neon-auto` is a virtual model: the gateway swaps it for a real model on each request.

neon-auto is turned on per account during early access. If it isn't on for your account, a request for `neon-auto` returns `400 unknown model "neon-auto"`, and `GET /v1/models` doesn't list it. Requests that name a model aren't affected.

## Send a request

neon-auto works on three endpoints:

| Endpoint                 | API                                                           |
| ------------------------ | ------------------------------------------------------------- |
| `/v1/chat/completions`   | [Chat completions](/docs/ai-gateway/chat-completions)         |
| `/openai/v1/responses`   | [OpenAI Responses API](/docs/ai-gateway/openai-responses)     |
| `/anthropic/v1/messages` | [Anthropic Messages API](/docs/ai-gateway/anthropic-messages) |

Send the same request body you'd send to a named model, with `model` set to `neon-auto`:

```bash shouldWrap
curl -i -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "neon-auto",
    "messages": [
      {"role": "user", "content": "Write a SQL query that counts orders per customer."}
    ]
  }'
```

neon-auto doesn't work on the Gemini endpoint, embeddings, or decisions. On the Gemini endpoint, a request for it returns `400 model "neon-auto" is not available on the <endpoint> endpoint`.

## How neon-auto picks a model

For each request, the gateway:

1. **Keeps the models that can serve the request.** A model must work on the endpoint you called and support everything the request uses: image, PDF, audio, or video input, tools, structured output, reasoning controls, web search, and image output. The prompt must fit the model's input limit and context window, and your `max_tokens` (or `max_output_tokens`) must fit its output cap. A request that uses `previous_response_id` or a stored conversation stays on OpenAI models.
2. **Applies your account's and key's rules.** Models your key or your account's billing country can't use are left out, so the request never routes to a model it would be refused. See [Keys with a model allowlist](#keys-with-a-model-allowlist).
3. **Lines up one model per tier.** The tiers are fast, balanced, strong, and frontier. On the Responses API, a coding specialist joins the list for coding-agent work.
4. **Asks a decision model to choose.** [Jev](/docs/ai-gateway/decisions), a decision model, reads the conversation and picks the tier the request needs, with the fast tier as the default. Everyday requests, such as short questions, rewrites, or a single SQL query, go to the fast tier. Hard reasoning and complex code go to the strong or frontier tier.

If only one model fits, it's used without a decision. If the decision fails or takes too long, the request goes to the balanced tier (or the nearest tier that fits) and still runs.

The request then runs on the picked model as if you had named it, with the same rate limits and billing. The one difference is that neon-auto first removes parameters the picked model would reject. See [Parameters the gateway removes](#parameters-the-gateway-removes).

On chat completions, neon-auto picks only models the gateway marks as returning `message.content` as a plain string, unless the request asks for image output. So it never picks `claude-opus-5-5` or `claude-fable-5-2`. Some models it can pick, such as `claude-haiku-5-5`, can still return an array when they reason. Read `content` the way [Content shape varies by model](/docs/ai-gateway/models#which-endpoint-to-use) shows.

### What the decision model sees

To make the pick, the gateway sends Jev a clip of the conversation, newest messages first. Tool definitions and attachments go only as counts, not their contents. TypeSafe AI hosts Jev. See [TypeSafe AI data retention](/docs/ai-gateway/data-retention#typesafe-ai-data-retention) and [Provider terms](/docs/ai-gateway/models#provider-terms).

If your key's model allowlist doesn't include Jev, the gateway skips the decision and uses the balanced tier (or the nearest tier that fits).

## Pricing

You pay for a neon-auto request at the rates of the model that served it. You don't pay for the decision. `GET /v1/models` lists `neon-auto` first for accounts that have it, with `pricing` set to `null`, because the price depends on the pick. See [Pricing](/docs/ai-gateway/models#pricing) for how AI Gateway usage draws down your prepaid credits.

## See which model served a request

Every routed response, streamed or not, carries these headers:

| Header                         | Value                                                                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `X-Neon-Router-Model`          | The model that served the request, for example `claude-haiku-5-5`                                                                                                                                            |
| `X-Neon-Router-Decision`       | How it was picked: `jev` (the decision model chose), `single_candidate` (only one model fit), or `fallback` (the decision didn't run or failed, so the balanced tier or the nearest tier that fits was used) |
| `X-Neon-Router-Decision-Ms`    | How long the pick took, in milliseconds                                                                                                                                                                      |
| `X-Neon-Router-Candidates`     | The models it chose from, comma-separated                                                                                                                                                                    |
| `X-Neon-Router-Dropped-Params` | The request parameters removed for the picked model, comma-separated. Only present when something was removed                                                                                                |

## Parameters the gateway removes

Many models return a `400` for a parameter they don't take. You've left the choice of model to the gateway, so neon-auto removes the parameters the picked model would reject. It removes only parameters whose absence doesn't change the shape of the answer:

- `temperature`, `top_p`, and `top_k`, when the picked model doesn't support sampling controls.
- On chat completions, `seed`, `user`, `metadata`, `frequency_penalty`, `presence_penalty`, and `parallel_tool_calls: true`, for the providers that reject them.
- On chat completions with image output, a `max_tokens` or `max_completion_tokens` below 8,192, which is too small for an image model to draw in.

The removed names are listed in `X-Neon-Router-Dropped-Params`. `stop`, `logprobs`, and `parallel_tool_calls: false` are never removed: if the picked model rejects one of them, you get the model's `400`. A request that names a model is never changed.

## Keys with a model allowlist

If your key has a model allowlist, neon-auto is treated like any other model:

- The allowlist must include `neon-auto`. Otherwise the request returns `403` with `model_not_allowed`, and no model is picked.
- When it does, neon-auto picks only among the models on the list.

## Errors

| Error                                                                      | Cause                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400 unknown model "neon-auto"`                                            | neon-auto isn't on for your account.                                                                                                                                                                                                                                                                            |
| `400 model "neon-auto" is not available on the <endpoint> endpoint`        | The endpoint doesn't route neon-auto, for example the Gemini endpoint. Use one of the [three endpoints above](#send-a-request).                                                                                                                                                                                 |
| `400 no model on the <endpoint> endpoint can serve this neon-auto request` | No model supports everything the request uses. The message ends with what the request needs, for example `(it needs: audio_output)`. Name a model that supports it, or remove the feature from the request.                                                                                                     |
| `400` that ends with `(it needs: tool:<type>)`                             | The request uses a built-in tool neon-auto doesn't route, for example `tool:file_search`. That covers `file_search`, `code_interpreter`, and `mcp` on the Responses API, and Anthropic server tools such as code execution and bash. Name a model instead. Web search and image generation work with neon-auto. |
| `403 model_not_allowed`                                                    | Your key's allowlist doesn't include `neon-auto`. For other `403` causes, see [Troubleshooting](/docs/ai-gateway/troubleshooting#403-no-ai-gateway-credits).                                                                                                                                                    |

Once a model is picked, errors such as a `429` rate limit come from that model, the same as when you name it. The `X-Neon-Router-*` headers are on those responses too.

<NeedHelp/>
