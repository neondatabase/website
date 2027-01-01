---
title: AI Gateway troubleshooting
subtitle: Common errors and how to fix them
summary: >-
  Solutions for common errors when using Neon AI Gateway, including
  authentication failures, model errors, quota limits, and upstream issues.
enableTableOfContents: true
updatedOn: '2027-01-01T15:39:23.565Z'
---

## Authentication errors

### `401 invalid or missing credential`

The bearer token is missing, malformed, or has been revoked.

**Fix:** Check that `NEON_AI_GATEWAY_TOKEN` is set and contains the full `nt_live_...` token returned when you created the credential. If the credential was revoked, create a new one. See [Authentication](/docs/ai-gateway/authentication#creating-a-credential).

### `403 credential not authorized for ai gateway`

The credential exists but lacks the `ai_gateway:invoke` scope.

**Fix:** Create a new credential that includes `ai_gateway:invoke` in the `scopes` array. You can't add scopes to an existing credential. See [Authentication](/docs/ai-gateway/authentication#creating-a-credential).

### `403 credential not authorized for this branch`

The gateway couldn't match the credential to the branch in the request hostname. Common causes:

- The credential was issued on a branch that is not an ancestor of the branch in the request hostname.
- The branch ID in the request host is mistyped, so it names a branch the credential isn't bound to.

A host that isn't an AI Gateway host at all, for example one that doesn't end in `.neon.tech`, never reaches the gateway. The request fails DNS lookup or returns `404` with an empty body.

**Fix:** Use a credential issued on the current branch or an ancestor branch. See [Authentication](/docs/ai-gateway/authentication#how-branch-binding-works) for how branch lineage works. Use the AI Gateway host from the Neon Console or API. The host format for production is `<branch-id>-api.ai.<cell>.<region>.aws.neon.tech`. Don't construct the host manually.

### `503 authorization temporarily unavailable`

The credential store or branch resolver is temporarily unavailable.

**Fix:** Retry the request. This is a transient infrastructure error, not a client error.

---

## Model errors

### `400 unknown model "<model-id>"`

The `model` field in the request body does not match any entry in the AI Gateway catalog. The error message includes the model ID you sent.

**Fix:** Check the model ID against the [full model catalog](/docs/ai-gateway/models). Use the short form (e.g., `gpt-5-4-mini`) or the `databricks-` prefixed form (`databricks-gpt-5-4-mini`) — both are accepted.

### `400 model "<model-id>" is not available on the <endpoint> endpoint`

The model exists in the catalog but doesn't work with the endpoint you're calling. The error message names both the model and the endpoint dialect it was sent to (for example, `openai_responses`, `gemini_generate_content`, or `chat_completions`).

**Fix:** Check which endpoint the model requires:

- OpenAI codex models on `/v1/chat/completions` → use `/openai/v1/responses`
- Google models on `/openai/v1/responses` → use `/gemini/v1beta/...` or `/v1/chat/completions`

See [Which endpoint to use](/docs/ai-gateway/models#which-endpoint-to-use).

### `400 missing or invalid model`

The request body does not contain a valid `model` field.

**Fix:** Include `"model": "<model-id>"` in the request body.

### `403`: `AI Gateway is not enabled on this account's current plan` (#403-no-ai-gateway-credits)

Your organization hasn't added a payment card and bought AI Gateway credits, so no model is enabled. Every new Free account starts in this state. The response's `unavailable_reason` is `paid_plan_required`, and `GET /v1/models` lists every model with `enabled: false`, the same `unavailable_reason`, and a `recovery_url` that links to your organization's **Billing** page.

**Fix:** Despite the message and the reason name, an organization billed directly by Neon doesn't need to change its plan, including on Free. An organization admin adds a payment card and buys credits on the **Billing** page. See [Buy or top up credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits). Models unlock once Neon confirms access, usually within a few seconds. If your organization can't buy credits in the Console, for example because it's billed through a marketplace, the padlock on your project's **AI Gateway** page shows what to do instead. See [Locked models in the Console](#some-models-are-restricted-in-the-console).

### `403`: model restricted by billing country (#403-model-restricted-by-billing-country)

You called a Claude, GPT, or Gemini model that isn't available for your organization's billing country. The model is also missing from `GET /v1/models`. See [Models restricted by billing country](/docs/ai-gateway/models#models-restricted-by-billing-country) for which countries and models this applies to. The response's `unavailable_reason` tells you which case you hit:

| `unavailable_reason`       | Message                                                                                       | Cause                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `billing_country_required` | `model requires a billing address on file. Add one in Neon Billing, or contact Neon support.` | Your organization has no billing country on file.                 |
| `region_restricted`        | `model not available in your region`                                                          | Your organization's billing country is restricted for this model. |

**Fix:** For `billing_country_required`, an organization admin adds a billing address:

- **Free plan:** on the **Billing** page, in **AI gateway credits**, select **Add a card**. Checkout asks for your billing address. See [Buy or top up credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits).
- **Paid plan:** on the **Billing** page, in **Payment info**, edit **Billing Info** and set your address.

Access returns after Neon syncs the new address to the gateway.

For `region_restricted`, the model isn't offered in your organization's billing country. Use a model that isn't restricted, such as Llama or Qwen. If the country on file is wrong, an organization admin corrects the billing address with the steps above. See [Regional availability](/docs/ai-gateway/models#regional-availability). To fall back to another model automatically, see the [model fallback recipe](/docs/ai-gateway/recipes/model-fallback#classify-errors).

### Locked models in the Console (#some-models-are-restricted-in-the-console)

On your project's **AI Gateway** page, a locked model shows a padlock. Hover over the padlock to see why the model is locked, along with a link to fix it:

| Tooltip                                                                                     | What to do                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add a card to buy AI gateway credits for this model.**                                    | Your organization is on the Free plan with no payment card on file. Select **Add a card**, add your card, then buy credits. You don't need to upgrade your plan. See [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits).                                                                                   |
| **AI Gateway credits are required to use this model.**                                      | Select **Buy credits**. See [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).                                                                                                                                                                                                                                                  |
| **A paid plan is required to use this model.**                                              | Your organization can't buy credits on its current plan, for example because it's billed through the Vercel Marketplace. Select **Upgrade plan**.                                                                                                                                                                                            |
| **Account verification is required to use this model.**                                     | Neon checks your account after your first credit purchase. Wait a few minutes and reload the page. If the tooltip links to **Complete verification** or **Contact support for verification**, follow that link. When [LinkedIn verification](/docs/ai-gateway/models#verify-with-linkedin) is available, **Complete verification** opens it. |
| **Your account has reached its daily AI Gateway spend limit. Contact support to raise it.** | [Raise your limits](/docs/ai-gateway/models#raise-your-limits), or see [Usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).                                                                                                                                                                                                        |
| **Add a billing address to use this model.**                                                | Your organization has no billing country on file. An organization admin adds a billing address. See [Model restricted by billing country](#403-model-restricted-by-billing-country).                                                                                                                                                         |
| **This model isn't available for your organization's billing country.**                     | The model is restricted in your billing country. See [Models restricted by billing country](/docs/ai-gateway/models#models-restricted-by-billing-country).                                                                                                                                                                                   |
| **Your account is restricted from using this model.**                                       | [Contact Support](/docs/introduction/support).                                                                                                                                                                                                                                                                                               |
| **This model is not available to your account. Contact support for help with access.**      | [Contact Support](/docs/introduction/support).                                                                                                                                                                                                                                                                                               |

Only organization admins can add a card or buy credits. After you buy credits, models unlock once Neon confirms access, usually within a few seconds. Reload the page if a model still shows as locked.

Some models may be unavailable in your country or region. See [Regional availability](/docs/ai-gateway/models#regional-availability).

---

## Gemini-specific errors

### `404 page not found`

The request didn't reach a gateway route. The Gemini endpoint is served at `/gemini/v1beta/...`, but `google-genai` 3.x defaults to the `v1` API version, so a client configured with only the base URL calls `/gemini/v1/models/...`.

**Fix:** Set `httpOptions.apiVersion` (TypeScript) or `http_options.api_version` (Python) to `v1beta` when you configure the SDK. See [Gemini API](/docs/ai-gateway/gemini#basic-request).

### `404 unsupported gemini action`

The action in the Gemini endpoint URL is unsupported. The AI Gateway supports Gemini `generateContent` and streaming `streamGenerateContent` calls.

**Fix:** Use either `:<model-id>:generateContent` or `:<model-id>:streamGenerateContent`. Other actions (`countTokens`, etc.) are not available.

### `404 invalid gemini model path`

The `{modelAction}` segment in the Gemini URL path is malformed. It must follow the format `<model>:<action>` where both parts are non-empty.

**Fix:** Ensure the URL path contains exactly one colon separating the model ID and action, e.g. `gemini-3-flash:generateContent`.

---

## Rate limiting and quota

### `429`: upstream provider rate limit

The request hit the upstream Databricks/provider rate limit. Upstream `429` responses use the same `REQUEST_LIMIT_EXCEEDED` error code as your Neon account limits, so check the message to tell them apart. For an upstream token limit, or an upstream `429` the gateway can't classify:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "The model is busy or rate limited. We're continually adding capacity, so try again shortly. If this continues, contact Neon support: <support URL>"
}
```

For an upstream request-rate limit, the message is:

```text
The model is temporarily rate limited. Try again shortly, or contact Neon support if this continues: <support URL>
```

These limits are separate from your Neon account limits, so raising your [Neon limits](/docs/ai-gateway/models#raise-your-limits) doesn't prevent them.

**Fix:** Implement exponential backoff. The response includes a `Retry-After` header and provider-specific rate limit headers (`X-Ratelimit-*`). See [Rate limiting](/docs/ai-gateway/chat-completions#rate-limiting) and [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback) for automatic backoff and cross-provider fallback patterns.

### `429`: account quota exceeded

Your account's AI Gateway quota is blocked. This happens when you exceed a token-per-minute (TPM) rate limit or your account's daily spend limit, or when your prepaid credit balance drops below the $2 minimum. All three return `REQUEST_LIMIT_EXCEEDED`, and the message names the limit that was hit and how to recover.

An account-wide TPM limit:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "You've exceeded your AI Gateway account input token limit (<N> input tokens per minute across all models). You can retry once the current minute resets, or ask Neon support to raise it (we review all increases to prevent abuse): https://console.neon.tech/app/projects?modal=support"
}
```

A per-model TPM limit names the model instead. Only the `message` value changes:

```text
You've exceeded your AI Gateway input token limit for model "<model-id>" (<N> input tokens per minute). You can retry once the current minute resets, or ask Neon support to raise it (we review all increases to prevent abuse): https://console.neon.tech/app/projects?modal=support
```

Input and output tokens are limited separately. When the output limit is hit, the same messages say `output` instead of `input`.

A daily spend limit:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "You've reached your AI Gateway daily spend limit. You can retry after it resets, or ask Neon support to raise it (we review all increases to prevent abuse): https://console.neon.tech/app/projects?modal=support"
}
```

A credit balance below the minimum. The response includes a link to add credits:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "AI Gateway credit balance is below the required minimum. Add credits to continue. <recovery URL>",
  "unavailable_reason": "credits_required",
  "recovery_url": "<recovery URL>"
}
```

This block has no `Retry-After` header and doesn't clear on its own. [Buy credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits), or turn on [automatic top-up](/docs/ai-gateway/prepaid-credits#automatic-top-up) so it doesn't happen again.

**Fix:** Check the `Retry-After` header. If present, the block is temporary and lifts at that time; retry with exponential backoff. If absent, the block lasts until it's resolved: for a low credit balance, add credits; for a limit, [raise your limits](/docs/ai-gateway/models#raise-your-limits). The messages say to ask support, but Free and Launch plans can't request an increase. If your organization is unverified, [verify with LinkedIn](/docs/ai-gateway/models#verify-with-linkedin) instead. See [Rate limits](/docs/ai-gateway/models#rate-limits) for details.

---

## Upstream errors

When the upstream model provider or Databricks returns an error, the AI Gateway replaces the upstream response body with its own `{"error_code","message"}` envelope and preserves the upstream status code. Upstream internal details, such as endpoints, workspace IDs, Unity Catalog objects, principals, and internal headers, are never exposed to the caller.

The message identifies the condition:

| Condition               | Message                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Endpoint disabled       | `This model is temporarily disabled. Contact Neon support for help: https://console.neon.tech/app/projects?modal=support`                                              |
| Timeout                 | `The model took too long to respond. Reduce max_tokens or your input size, or use streaming.`                                                                          |
| Request too large       | `ai gateway upstream rejected the request: body too large`                                                                                                             |
| Model unavailable       | `ai gateway upstream model is not available. Contact Neon support`                                                                                                     |
| Access denied           | `ai gateway upstream denied the request. Contact Neon support`                                                                                                         |
| Over capacity           | `ai gateway upstream model is temporarily over capacity. Retry later`                                                                                                  |
| Upstream internal error | `ai gateway upstream model error. Retry later, or contact Neon support if it persists`                                                                                 |
| Invalid request         | `ai gateway upstream model rejected the request: <provider message>` (redacted to `...rejected the request as invalid` when the provider detail can't be shown safely) |
| Unknown                 | `ai gateway upstream request failed. Contact Neon support if it persists`                                                                                              |

**Fix:** Follow the guidance in the message. Retry transient conditions (over capacity, upstream internal error) with exponential backoff, respecting any `Retry-After` header. Don't retry a timeout as is: the gateway sends `X-Should-Retry: false` so the OpenAI and Anthropic SDKs skip their automatic retry, because each retry runs the whole slow generation again. Reduce `max_tokens` or the input size, or use streaming. If an error persists, check the [Neon status page](https://neonstatus.com). For paid plan support options, see [Support](/docs/introduction/support).

---

## Error response formats

Errors the gateway generates itself (authentication, model validation, workspace resolution) use the standard OpenAI error envelope:

```json
{
  "error": {
    "message": "unknown model \"<model-id>\""
  }
}
```

Quota blocks and all upstream (non-2xx) errors use a flat envelope, with the upstream status code preserved:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "You've reached your AI Gateway daily spend limit. You can retry after it resets, or ask Neon support to raise it (we review all increases to prevent abuse): https://console.neon.tech/app/projects?modal=support"
}
```

<NeedHelp/>
