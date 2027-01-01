---
title: Model reference
subtitle: How to call models through AI Gateway, with the endpoints, limits, and rules that apply
summary: >-
  Reference for Neon AI Gateway: model access and how to request foundation
  models, which endpoint to use, shorter and longer request paths, the
  /v1/models API, rate limits, pricing, and provider terms.
enableTableOfContents: true
updatedOn: '2027-01-01T15:39:23.565Z'
---

This page covers how to call models through Neon AI Gateway and the rules that apply. For the full list of models you can call, see the [model catalog](https://neon.com/ai-gateway#models).

<CTA title="See every model on Neon AI Gateway" description="Compare every available model by lab, inputs, context window, and pricing." buttonText="Browse all models" buttonUrl="https://neon.com/ai-gateway#models" />

Neon AI Gateway serves models from many providers behind one credential. Use short model IDs in the `model` field, for example `gpt-5-4-mini` or `gemini-3-flash`. The `databricks-` prefixed form is also accepted. The Neon Console and most examples use the short form.

<Admonition type="important">
Most models are served through Databricks. Jev is the exception: TypeSafe AI, which made it, also hosts it. [Provider terms](#provider-terms) links each provider's terms and notes where hosting differs. Wherever a model is hosted, you're responsible for complying with its provider's terms of use.
</Admonition>

Model availability may vary by region, and the catalog expands over time, so check back for new additions.

> AI Gateway is currently available in AWS US East (Ohio) (`aws-us-east-2`), AWS US East (N. Virginia) (`aws-us-east-1`), AWS Europe (Frankfurt) (`aws-eu-central-1`), and AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`). Create your project in one of these regions to use it. Support is expanding toward [all regions](/docs/introduction/regions). It's available on any Neon plan with prepaid credits. See [Pricing](#pricing) for details.

The full catalog is served as JSON at [`neon.com/models.json`](https://neon.com/models.json), the machine-readable source of truth, and mirrored as the [`neon` provider on models.dev](https://models.dev/providers/neon). Each model lists its `lab`, the organization that made it, and its `provider`, the organization that provides it: Databricks for every model except Jev, which TypeSafe AI hosts. Both field names follow models.dev.

Every model in the catalog carries a `released` boolean. `false` marks a model listed ahead of its announcement: it stays in `neon.com/models.json` and `neon.com/models`, and an app that shows a model list should leave it out:

```js
const models = Object.values(catalog.neon.models).filter((model) => model.released);
```

## Model access

Neon AI Gateway gives you one credential for both open-weight and foundation models. Any account with prepaid credits can use every model in the catalog, on any plan, except models restricted in your organization's billing country. The [model catalog](/docs/ai-gateway/overview#available-models) is always the source of truth for what you can call today.

### Models restricted by billing country

AI Gateway checks your organization's billing country before it serves a Claude, GPT, or Gemini model. Every other model, including Llama, Qwen, Kimi, Grok, GLM, Gemma, and the open-weight `gpt-oss` models, isn't restricted.

| Billing country                           | Models you can't use                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------- |
| China (CN), Macao (MO)                    | All Claude, GPT, and Gemini models                                                |
| Hong Kong (HK)                            | All Claude and GPT models, plus Gemini 4 Carbon, Gemini 4 Neon, and Gemini Helium |
| India (IN), Malaysia (MY), Singapore (SG) | Gemini 4 Carbon, Gemini 4 Neon, and Gemini Helium                                 |

If your organization has no billing country on file, all Claude, GPT, and Gemini models stay locked until you add a billing address.

A restricted model is left out of `GET /v1/models` and the other model listings, so SDKs and coding agents don't see it. A request for it returns `403`. In the Console, the model shows as locked. See [Troubleshooting](/docs/ai-gateway/troubleshooting#403-model-restricted-by-billing-country) for the error and how to add a billing address.

To ask for a model that isn't in the catalog, [send feedback](/docs/introduction/feedback) with the model's name, or ask on the [Neon Discord Server](https://neon.com/discord). New models show up in the catalog and in `neon.com/models.json` when they're available.

## Rate limits

Two tokens-per-minute (TPM) limits apply at the same time: one for each model you call, and one for your account's total across all models:

| Limit                 | Unverified accounts                                                                                                                              | Verified accounts                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| TPM per model         | 200,000                                                                                                                                          | 600,000                                                                              |
| TPM across all models | 400,000                                                                                                                                          | 1,200,000                                                                            |
| Daily spend           | $20                                                                                                                                              | $500                                                                                 |
| How to raise          | [Verify with LinkedIn](#verify-with-linkedin). On paid plans except Launch, you can also [request an increase from support](#raise-your-limits). | On paid plans except Launch, [request an increase from support](#raise-your-limits). |

For example, an unverified account can use up to 200,000 input TPM on one model. Spread across two or more models, it can use up to 400,000 input TPM in total. See [Unverified and verified accounts](#unverified-and-verified-accounts).

If you hit a limit, you'll receive a `429 Too Many Requests` response. The message names the model for a per-model limit, or says "across all models" for the account limit. Requests resume when the rate limit window resets.

A request is accepted as long as you're under the limit when it arrives, so one large request can take you past the limit. The next request in that minute gets the `429`.

Each TPM limit applies to input tokens and output tokens separately. Each direction has its own limit, so using up your output allowance doesn't use up your input allowance. Upstream output token limits (20,000 OTPM for most models) apply independently, so you can hit a `429` on output tokens without reaching the gateway's TPM limit. See [Databricks Foundation Model API limits](https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis/limits) for details.

Cached input tokens count in full toward input TPM limits. [Prompt caching](/docs/ai-gateway/prompt-caching) lowers what a request costs, but not how much of your limit it uses. Coding agents resend their whole context on every turn, so a long session can reach the limit even when most of each request is read from cache.

These are soft limits, and they can vary by account. To raise them, see [Raise your limits](#raise-your-limits). `x-ratelimit-*` headers, when present, come from the upstream provider, not from these limits.

A separate account-level daily spend limit also applies and can block AI Gateway requests with a `429` / `REQUEST_LIMIT_EXCEEDED`. It's $20 per day for unverified accounts and $500 per day for verified accounts, and it can vary by account. See [Pricing](#pricing) for details, or [Troubleshooting](/docs/ai-gateway/troubleshooting#429-account-quota-exceeded) if you hit it.

### Unverified and verified accounts

AI Gateway accounts start as **unverified**, with lower limits. **Verified** accounts get higher limits. Your organization becomes verified when Neon's account check verifies it, or when an organization admin [verifies with LinkedIn](#verify-with-linkedin).

To see your current limits, open your project's **AI Gateway** page in the Console. The **AI Gateway credits** bar at the top of the page shows your account-wide TPM limit (across all models) and your daily spend limit next to your balance, with an **Unverified** or **Verified** badge. The bar doesn't show your per-model limit. The AI Gateway credits section on the **Billing** page doesn't show limits. If verifying would raise your limits, the AI Gateway page also shows the limits you'd get.

### Raise your limits

You can raise your limits in either of these ways:

- **Verify with LinkedIn.** Organization admins can do this from the Console. See [Verify with LinkedIn](#verify-with-linkedin).
- **Request a limit increase from support.** This option is available on paid plans except Launch. The Free and Launch plans have no support path for limit increases.
  - If your account is unverified, open the menu next to **Verify with LinkedIn** on the project's **AI Gateway** page and select **Request limit increase from support**. The support form opens with your current limits filled in.
  - If your account is verified, select **Increase your platform limits** in the Console's support center.

Neon reviews every increase request. To help support review yours, include:

- The models you call
- Your peak input and output TPM for each model, and requests per minute
- How many sessions or agents run in parallel
- Whether the traffic is development or production
- The error message from recent `429` responses, which names the limit you hit
- For `429` responses that say the model is busy or rate limited, the `x-request-id` response header and the time of the request, so support can trace which [upstream limit](/docs/ai-gateway/troubleshooting#429-upstream-provider-rate-limit) applied

#### Verify with LinkedIn

Verifying with LinkedIn is optional, and you can do it any time. Neon is part of Databricks, so LinkedIn's consent screen asks you to share your information with Databricks.

If you're an organization admin and your organization isn't verified, your project's **AI Gateway** page shows a strip that reads "Verify your identity to raise your limits to ..." with a **Verify with LinkedIn** button. If you dismiss the strip, select **Raise limits** next to your limits to bring it back.

![AI Gateway credits bar with unverified limits, and the strip with Verify with LinkedIn](/docs/ai-gateway/ai-gateway-verify-linkedin.png)

The strip doesn't appear when:

- Your organization is already verified.
- Neon's account check hasn't finished. On the Free plan, the check runs after your first credit purchase.
- Verifying wouldn't raise any of your limits.

To verify:

1. In the Console, open your project's **AI Gateway** page.
1. Select **Verify with LinkedIn**.
1. In the **Verify you're a real person** dialog, review what LinkedIn shares and select **Verify on LinkedIn**. If your browser blocks the LinkedIn window, allow popups for the Console.
1. Sign in to LinkedIn and allow access.
1. You return to the Console.

When verification succeeds, the Console shows "You're verified on LinkedIn", and your higher limits apply. The **AI Gateway credits** bar then shows a **Verified** badge with your new limits, and the strip no longer appears. Otherwise, you see one of these messages:

- **One more step on LinkedIn**: your LinkedIn account needs additional verification. Complete it on LinkedIn, then verify again. See [Verifications on your LinkedIn profile](https://www.linkedin.com/help/linkedin/answer/a1359065).
- **LinkedIn verification unavailable**: LinkedIn isn't offered in your region or for your account type. [Contact Support](/docs/introduction/support) to verify your account another way.
- **Verification unavailable**: LinkedIn couldn't verify your account. [Contact Support](/docs/introduction/support) if you need higher limits.

The verification dialog describes what happens with your information:

> **What we keep:** LinkedIn will ask for permission to share your profile information and verification details. If your verification succeeds, we keep your LinkedIn member ID, profile URL, email domain (not your full email address), current job title and company, most recent education, and language and country settings. If verification doesn't succeed, we don't keep any of it.
>
> **How we use it:** This gives us signal that you are a real person, which may allow us to offer enhanced features, such as increased AI Gateway limits.
>
> **What we won't do:** Post on your behalf or access your connections.
>
> Your information is handled in accordance with our [Privacy Notice](https://www.databricks.com/legal/privacynotice).

## Pricing

AI Gateway usage draws down a prepaid credit balance. Here's how pricing works:

- **Any plan.** AI Gateway is available on every Neon plan, including Free, with no difference in pricing or model access between plans. On the Free plan, you add a payment card to buy credits and your organization stays on Free. Any account with prepaid credits can use every model in the catalog, except models restricted in its billing country. See [Model access](#model-access) for details.
- **Free models.** A model shown as **Free** in the model catalog (`cost.input` and `cost.output` are `0` in [`/models.json`](https://neon.com/models.json)) doesn't use up credits right now. Your organization still needs AI Gateway credits to call it, as with any other model, so [buy credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits) first and keep your balance at or above the $2 minimum. A free model can get a price later, and usage from then on draws down credits.
- **No markup.** Neon charges the same per-token rate as the model provider. Published provider prices are passed on to users with no additional markup.
- **Prepaid credits.** Inference draws down a prepaid credit balance. 1 credit equals $1 USD, with a $5 minimum purchase, and credits are valid for 12 months from purchase. You buy credits from the **Billing** page in the [Neon Console](https://console.neon.tech/app/billing).

Many models also have lower rates for cached input. See [Prompt caching](/docs/ai-gateway/prompt-caching#cache-pricing).

See the [model catalog](/docs/ai-gateway/overview#available-models) for per-model rates, and [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits) for how to buy credits and manage your balance.

### Image output pricing

`gemini-3-pro-image`, `gemini-3-1-flash-image`, `gemini-nano-banana-2-1`, and `gemini-nano-banana-3` bill each generated image as image output tokens, at a separate rate: the **Image output /M** price in the model catalog, also published as `cost.output_image` in [`/models.json`](https://neon.com/models.json). The prompt bills at the input rate, and text output, including thinking, at the output rate.

The number of image tokens depends on the image size. Set it with `imageConfig.imageSize` on the [Gemini endpoint](/docs/ai-gateway/gemini). Requests that don't set it, including every chat completions request, generate a `1K` image.

| Model                    | Image output /M | Image size     | Image tokens | Cost per image |
| ------------------------ | --------------- | -------------- | ------------ | -------------- |
| `gemini-3-1-flash-image` | $60             | `512`          | 747          | $0.045         |
|                          |                 | `1K` (default) | 1,120        | $0.067         |
|                          |                 | `2K`           | 1,680        | $0.101         |
|                          |                 | `4K`           | 2,520        | $0.151         |
| `gemini-3-pro-image`     | $120            | `1K` (default) | 1,120        | $0.134         |
|                          |                 | `2K`           | 1,120        | $0.134         |
|                          |                 | `4K`           | 2,000        | $0.24          |
| `gemini-nano-banana-2-1` | $30             | `1K` (default) | 1,120        | $0.034         |
|                          |                 | `2K`           | 1,680        | $0.05          |
|                          |                 | `4K`           | 3,780        | $0.113         |
| `gemini-nano-banana-3`   | $30             | `1K` (default) | 1,120        | $0.034         |
|                          |                 | `2K`           | 1,680        | $0.05          |
|                          |                 | `4K`           | 3,780        | $0.113         |
|                          |                 | `8K`           | 11,340       | $0.34          |

Cost per image is image tokens times the image output rate, rounded to a tenth of a cent, and leaves out prompt and thinking tokens. Every response reports the tokens it used: `usage.image_output_tokens` on chat completions, and the `IMAGE` entry of `usageMetadata.candidatesTokensDetails` on the Gemini endpoint. `gemini-3-pro-image` and `gemini-nano-banana-2-1` also return draft images while they think, marked `thought: true` on the Gemini endpoint. Usage counts only the final image.

Independent of billing, Neon enforces an account-level daily spend limit on AI Gateway usage, separate from the per-minute rate limits above. If your account exceeds it, every AI Gateway endpoint returns `429 Too Many Requests` with error code `REQUEST_LIMIT_EXCEEDED` until the limit resets or the block is lifted. The limit is $20 per day for unverified accounts and $500 per day for verified accounts, but it may vary by account. See [Raise your limits](#raise-your-limits) to increase it, or [Troubleshooting](/docs/ai-gateway/troubleshooting#429-account-quota-exceeded) if you hit it.

## Which endpoint to use

Most models work with the [Chat completions](/docs/ai-gateway/chat-completions) endpoint. It is the recommended starting point and works with all providers. Use a provider-specific endpoint when required:

All paths below are appended to your branch's bare AI Gateway host (`NEON_AI_GATEWAY_BASE_URL`).

| Provider                                | Recommended endpoint     | Notes                                                                                                                                            |
| --------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| OpenAI (most models)                    | `/v1/chat/completions`   | Use `/openai/v1/responses` for Responses API features. `gpt-6-3-astra`, `gpt-6-2-astra`, and `gpt-6-2-sol` also work on `/anthropic/v1/messages` |
| OpenAI (`gpt-5-3-codex`, `gpt-5-5-pro`) | `/openai/v1/responses`   | These models require the Responses API and don't work with chat/completions                                                                      |
| Anthropic Claude                        | `/v1/chat/completions`   | Use `/anthropic/v1/messages` with the Anthropic SDK for extended thinking                                                                        |
| Google Gemini                           | `/v1/chat/completions`   | Use `/gemini/v1beta/models/{model}:generateContent` with the google-genai SDK and set `apiVersion` to `v1beta`                                   |
| Google Gemini 4 Hydrogen, Gemini Helium | `/v1/chat/completions`   | Chat completions only. Doesn't support the Gemini SDK endpoint                                                                                   |
| Google Gemma 3 12B                      | `/v1/chat/completions`   | Chat completions only. Doesn't support the Gemini SDK endpoint                                                                                   |
| Meta, Zhipu AI, Moonshot AI, DeepSeek   | `/v1/chat/completions`   | Chat completions only, except `kimi-k3-1-pro-fast`, which also works on `/anthropic/v1/messages`                                                 |
| Amazon Ergo 1.0                         | `/v1/chat/completions`   | Also works on `/anthropic/v1/messages` and `/openai/v1/responses`. Reasoning counts toward `max_tokens`, so a low limit can return no text       |
| Alibaba (chat models)                   | `/v1/chat/completions`   | Chat completions only                                                                                                                            |
| Alibaba, BAAI (embedding models)        | `/v1/embeddings`         | No chat completions. Returns a vector, not text                                                                                                  |
| TypeSafe AI (decision models)           | `/typesafe/v1/systemone` | No chat completions. Returns answers to questions, not text. See [Decisions](/docs/ai-gateway/decisions)                                         |

<Admonition type="warning" title="Content shape varies by model">
On `/v1/chat/completions`, `message.content` is a plain string for most models. For the models below, the gateway returns an array of typed content blocks instead. This is a known gateway issue that we're fixing.

- `gemini-3-7-flash`, `gemini-3-8-flash`, `gemini-4-argon`, `gemini-4-carbon`, and `gemini-helium` return an array on every non-streaming response, even for a trivial prompt. Their streamed `delta.content` values are strings, with `null` on the final chunk.
- `gemini-3-pro-image`, `gemini-3-1-flash-image`, `gemini-nano-banana-2-1`, and `gemini-nano-banana-3` return an array on every non-streaming response, and some streamed `delta.content` values are arrays too. When the model generates an image, the array includes an `image_url` block with the image as a base64 `data:image/png` URL, or `data:image/jpeg` for `gemini-nano-banana-3`.
- `claude-opus-5-5`, `claude-sonnet-5-6`, `claude-haiku-5-5`, `claude-fable-5-1`, and `claude-fable-5-2` return an array whenever the model reasons and a string when it doesn't. They decide on their own when to reason, so even a trivial prompt can return an array. When they reason while streaming, some `delta.content` values are arrays too. A low `max_tokens` value can cut a response off before the `text` block appears, leaving only a `reasoning` block.

The arrays have these shapes:

```typescript
// Gemini models
[
  { type: 'text', text: '...', thoughtSignature: '...' },
];

// Gemini image models, when they generate an image
[
  { type: 'reasoning', summary: [...] },
  { type: 'image_url', image_url: { url: 'data:image/png;base64,...' } },
];

// Claude models, once they reason
[
  { type: 'reasoning', summary: [...] },
  { type: 'text', text: '...' },
];
```

To get plain text from every model without extra code, call the gateway through [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider) with the Vercel AI SDK. The native endpoints return a fixed shape: [Gemini](/docs/ai-gateway/gemini) through the google-genai SDK gives you `response.text`, and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) always returns an array of content blocks. With the OpenAI SDK on `/v1/chat/completions`, accept both shapes and join the `text` blocks:

```typescript
// The OpenAI SDK types content as string | null, so read it as unknown.
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

const text = textOf(response.choices[0].message.content);

// Streamed deltas can be arrays too, so read them the same way.
for await (const chunk of stream) {
  process.stdout.write(textOf(chunk.choices[0]?.delta?.content));
}
```

</Admonition>

## Shorter paths

Each inference dialect is reachable at two equivalent paths: a shorter top-level path (recommended, and what most examples and the `@neon/ai-sdk-provider` use) and a longer `/ai-gateway/<dialect>/v1` path. Both forms behave identically, using the same branch host, bearer token, request body, response body, model routing, rate limits, and quota, and **neither is deprecated**. The longer `/ai-gateway/...` paths keep working indefinitely.

The shorter form isn't a uniform `/v1/<dialect>` rule. The unified chat completions endpoint is a bare `/v1/chat/completions`, matching the OpenAI and OpenRouter convention. The native dialects are prefixed by provider instead, and each keeps its own upstream version segment so the path matches what that provider's SDK expects: `/openai/v1/...`, `/anthropic/v1/...`, and `/gemini/v1beta/...`.

Decisions are the exception: they're served only at `/typesafe/v1/systemone`.

Use the shorter paths when you want OpenAI/OpenRouter-style URLs. Use the `/ai-gateway/...` paths when a framework or existing Neon example expects the older dialect-specific route.

| Shorter path                                         | Equivalent to                                              |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| `POST /v1/chat/completions`                          | `/ai-gateway/mlflow/v1/chat/completions`                   |
| `POST /openai/v1/responses`                          | `/ai-gateway/openai/v1/responses`                          |
| `POST /anthropic/v1/messages`                        | `/ai-gateway/anthropic/v1/messages`                        |
| `POST /gemini/v1beta/models/{model}:generateContent` | `/ai-gateway/gemini/v1beta/models/{model}:generateContent` |

### List available models

`GET /v1/models` lists the model catalog in an OpenRouter-shaped response, authenticated the same way as the endpoints above. Unlike the inference dialects, the model list has only this `/v1/models` path, with no `/ai-gateway/...` form. Decision models are also listed at `GET /typesafe/v1/models`; see [Decisions](/docs/ai-gateway/decisions#list-the-models).

```bash shouldWrap
curl "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN"
```

```json
{
  "object": "list",
  "data": [
    {
      "id": "gpt-5-4-mini",
      "canonical_slug": "gpt-5-4-mini",
      "name": "GPT-5.4 Mini",
      "object": "model",
      "owned_by": "openai",
      "created": 1773705600,
      "enabled": true,
      "context_length": 400000,
      "architecture": {
        "modality": "text+image->text+image",
        "input_modalities": ["text", "image"],
        "output_modalities": ["text", "image"],
        "tokenizer": "GPT",
        "instruct_type": null
      },
      "top_provider": {
        "is_moderated": false,
        "context_length": 400000,
        "max_completion_tokens": 128000
      },
      "pricing": {
        "prompt": "0.00000075",
        "completion": "0.0000045",
        "input_cache_read": "0.000000075"
      },
      "per_request_limits": null,
      "supported_parameters": [
        "include_reasoning",
        "max_tokens",
        "reasoning",
        "reasoning_effort",
        "response_format",
        "structured_outputs",
        "temperature",
        "tool_choice",
        "tools"
      ]
    }
  ]
}
```

The response returns one object per model. Key fields:

- `enabled` is whether the model is currently callable. Any account with prepaid credits can call every model in the catalog, except models restricted in its billing country, which aren't listed at all. See [Model access](#model-access) for details.
- `id`, `name`, and `owned_by` identify the model. Use `id` (or its `databricks-` prefixed form) in the `model` field of a request. The `model` field of a response can differ, for example `system.ai.gpt-5-4-nano`, so don't expect an exact match.
- `supported_parameters` lists the request parameters the model accepts. Models that support tool calling include `tools` and `tool_choice`.
- `canonical_slug`, `architecture`, and `top_provider` are OpenRouter-compatible descriptive fields.
- `pricing` holds each rate in USD per token, as a string: `prompt` (input), `completion` (output), the cache rates where the model has them, `image_output` for the Gemini image models, and `overrides` for long-context tiers. Multiply by 1,000,000 for the per-million price in the [model catalog](/docs/ai-gateway/overview#available-models). See [Image output pricing](#image-output-pricing).
- `per_request_limits` is currently always `null`.

### Check what your account can call

To list only the models your account can call, filter on `enabled`:

```bash shouldWrap
curl "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  | jq -r '.data[] | select(.enabled) | .id'
```

To list the models that support tool calling, filter on `supported_parameters` instead: `jq -r '.data[] | select(.supported_parameters | index("tools")) | .id'`. This filter covers chat completions. Some models, such as `gpt-6-2-sol`, don't list `tools` but accept them on other endpoints. See [Tool calling](/docs/ai-gateway/chat-completions#tool-calling).

## Provider terms

Review a model's provider terms before you use it. You're responsible for complying with them, including any acceptable-use restrictions and license requirements.

| Provider          | Terms                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| OpenAI            | [OpenAI Usage Policies](https://openai.com/policies/usage-policies)                                                                                                                  |
| Google Gemini     | [Google Cloud Acceptable Use Policy](https://cloud.google.com/terms/aup) · [Google Generative AI Prohibited Use Policy](https://policies.google.com/terms/generative-ai/use-policy)  |
| Google Gemma      | [Gemma Terms of Use](https://ai.google.dev/gemma/terms) · [Gemma Prohibited Use Policy](https://ai.google.dev/gemma/prohibited_use_policy)                                           |
| Meta              | Terms differ by Llama version. See the Notes column in the [models catalog](/docs/ai-gateway/overview#available-models).                                                             |
| TypeSafe AI (Jev) | [Terms of use](https://typesafe.ai/legal/terms) · [Data processing addendum](https://typesafe.ai/legal/data-processing) · [Privacy policy](https://typesafe.ai/legal/privacy-policy) |

Jev is hosted by TypeSafe AI, Inc. and served through Neon AI Gateway. Neon provides access, authentication, and routing, and TypeSafe AI operates the environment the model runs in. OpenJev, the open-weight decision model, is hosted by Databricks. See [Decisions](/docs/ai-gateway/decisions#models).

For what Databricks and model providers retain, see [Data retention](/docs/ai-gateway/data-retention).

## Regional availability

AI Gateway access is restricted in some countries and regions. Use of AI Gateway is subject to the [Neon Product Specific Schedule](https://neon.com/platform-terms) and the [Databricks Master Cloud Services Agreement](https://www.databricks.com/legal/mcsa), including Section 10.3 (Export Controls; Trade Sanctions).

Model providers also set the countries and regions where their models are available. Depending on your location, some models may not be available to you. Check each provider's policy:

- Anthropic: [Supported countries and regions](https://www.anthropic.com/supported-countries)
- OpenAI: [Supported countries and territories](https://platform.openai.com/docs/supported-countries)
- Google: [Available regions for the Gemini API](https://ai.google.dev/gemini-api/docs/available-regions)

Restrictions can also apply to organizations owned or controlled by entities in a restricted region. For the full terms, see the [provider terms](#provider-terms) for each model you use.

<NeedHelp/>
