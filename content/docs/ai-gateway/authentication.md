---
title: AI Gateway authentication
subtitle: How Neon credentials work with AI Gateway
summary: >-
  AI Gateway uses Neon bearer credentials with the ai_gateway:invoke scope.
  Credentials are scoped to a branch and its descendants, so a credential
  created on your main branch works in all preview branches. No provider
  API keys are required.
enableTableOfContents: true
updatedOn: '2026-12-14T14:53:43.775Z'
---

AI Gateway uses Neon bearer credentials, the same scoped-credential system as [Object Storage](/docs/storage/authentication): one credential API mints branch-scoped tokens that differ by scope (AI Gateway uses `ai_gateway:invoke`). No provider API keys are needed.

## Creating a credential

A credential must include the `ai_gateway:invoke` scope.

<Tabs labels={["CLI", "Console", "API"]}>
<TabItem>

Create a credential with the [Neon CLI](/docs/cli/credentials):

```bash
neon credentials create --scope ai_gateway:invoke --name my-app-credential
```

The `api_token` is printed when you create the credential; set it as `NEON_AI_GATEWAY_TOKEN`. To show it again later, run `neon credentials reveal <token_id>`. Run it in a directory [linked](/docs/cli/link) to your project, or pass `--project-id` and `--branch`.

</TabItem>
<TabItem>

In the Neon Console, click **Connect** at the top of the sidebar and open the **AI Gateway** tab. The snippet includes both gateway env vars (see [Environment variables](#environment-variables) below). Click **Reveal credential** to show the token, or **Copy snippet** to copy the full `.env`. Use **Rotate credential** to replace the token in place.

The Connect dialog reveals and rotates the current credential. To create a credential with specific scopes, open your project's **Settings** > **Credentials** and select **Create credential**. To list all credentials for the branch or revoke one, use the [Neon CLI](/docs/cli/credentials) or the API (below).

</TabItem>
<TabItem>

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scopes": ["ai_gateway:invoke"], "principal_type": "user"}'
```

The response includes an `api_token` field. Store it as an environment variable:

```bash
export NEON_AI_GATEWAY_TOKEN=nt_live_...
```

</TabItem>
</Tabs>

## Pull credentials with neon

For local development, `neon env pull` writes your AI Gateway credentials to your `.env` file automatically, with no manual copy-paste from the API response:

```bash
neon env pull --file .env
```

This populates `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` for the current branch alongside your database connection string. Running `neon config apply` or `neon deploy` also auto-pulls credentials after a successful apply. To check current credential status:

```bash
neon config status
```

For production deployments, use the [API-based workflow](#creating-a-credential) to create named credentials. To make a credential stop working on a set date, pass `expires_at` (an RFC 3339 timestamp between 1 minute and 365 days from now). After it expires, AI Gateway requests with it return `401`.

## Using your credential

Pass your credential as a bearer token on every request:

```
Authorization: Bearer <your-credential>
```

When using an AI SDK, set this as the `apiKey` parameter:

<CodeTabs labels={["TypeScript", "Python"]}>

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});
```

```python
from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)
```

</CodeTabs>

## Environment variables

Neon provides two gateway env vars. `NEON_AI_GATEWAY_BASE_URL` is the bare branch host, so you append the dialect path yourself when configuring an SDK.

| Variable                   | Value                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `NEON_AI_GATEWAY_TOKEN`    | Bearer token (`nt_live_...`)                                                              |
| `NEON_AI_GATEWAY_BASE_URL` | Bare branch host: `https://<branch-host>`, with no path. Append the dialect path yourself |

Append the dialect path for the endpoint you need:

```
NEON_AI_GATEWAY_BASE_URL + /v1            → chat completions (all providers)
NEON_AI_GATEWAY_BASE_URL + /openai/v1     → OpenAI Responses API
NEON_AI_GATEWAY_BASE_URL + /anthropic     → Anthropic Messages API
NEON_AI_GATEWAY_BASE_URL + /gemini        → Gemini generateContent API
```

The Anthropic and Gemini values are SDK base URLs: the Anthropic SDK appends `/v1/messages` and google-genai appends `/v1beta/models/...`, so don't add those segments yourself. Calling either endpoint directly takes the full path, `/anthropic/v1/messages` or `/gemini/v1beta/models/<model>:<action>`.

Each inference dialect is also reachable at a longer `/ai-gateway/<dialect>/v1` path (e.g. `/ai-gateway/mlflow/v1` for chat completions, `/ai-gateway/openai/v1` for Responses, `/ai-gateway/anthropic/v1` for Anthropic Messages, `/ai-gateway/gemini` for Gemini). Both forms behave identically and neither is deprecated, but the shorter paths are what the docs and SDKs use. The model list is the exception: it has only `GET /v1/models`, with no `/ai-gateway/...` form. See [Shorter paths](/docs/ai-gateway/models#shorter-paths) for the full mapping.

To use an OpenAI SDK, set its `apiKey` and `baseURL` from these variables (see the examples below).

## Credentials in Neon Functions

When your code runs inside Neon Functions, both gateway env vars are injected automatically. No credential creation step required:

| Variable                   | Value                                               |
| -------------------------- | --------------------------------------------------- |
| `NEON_AI_GATEWAY_TOKEN`    | Bearer token for the AI Gateway                     |
| `NEON_AI_GATEWAY_BASE_URL` | Branch gateway host with `https://` prefix, no path |

See [Environment variables](/docs/compute/functions/environment-variables) for the full list of variables Neon injects into a function.

Configure an OpenAI SDK by setting `apiKey` and `baseURL` from these variables. Use the OpenAI Responses dialect for `responses.create()`:

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const response = await client.responses.create({
  model: 'gpt-5-4-mini',
  input: 'What is Neon?',
});
```

For the chat completions endpoint, point the base URL at `/v1` instead:

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});
```

## How branch binding works

Each credential is tied to the branch it was created on. It's valid for:

- That branch (the anchor branch)
- Any branch descended from it: preview branches, feature branches, CI branches

It's **not** valid for branches outside that lineage.

This means a credential created on your `main` branch works in all branches that were forked from `main`. A credential created on a feature branch only works within that feature branch's descendants.

```
main  ──── credential valid here
  └── preview/feature-x  ──── and here
        └── preview/sub-branch  ──── and here
staging  ──── credential NOT valid here (different lineage)
```

This design lets you use a single credential across your entire development workflow (local dev, preview deployments, and CI) without creating separate credentials for each environment.

## Limit what a credential can use

<EarlyAccessProps feature_name="Per-credential limits" />

You can give an AI Gateway credential its own limits, to control which models it can call and how much it can use. This limits the damage a leaked or runaway credential can do. A credential's policy can set any of these:

| Limit             | API field                 | What it does                                                                                                                               |
| ----------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Models            | `allowed_models`          | The models the credential can call, as short (`claude-opus-4-8`) or `databricks-` prefixed model IDs. Up to 256. Unknown IDs are rejected. |
| Tokens per minute | `tpm_limit`               | A tokens-per-minute limit from 1 to 1,000,000,000. Like the account limit, it applies to input tokens and output tokens separately.        |
| Daily spend limit | `daily_spend_limit_cents` | A spend limit per UTC day, in US cents, from 1 to 100,000,000 ($1,000,000). It resets at 00:00 UTC.                                        |

A limit you leave out isn't applied. Leaving out `allowed_models` allows every model, and an empty list (`[]`) allows none. A credential with no policy has no per-credential limits.

These limits apply on top of your account's [rate limits and daily spend limit](/docs/ai-gateway/models#rate-limits), not instead of them, so a request has to pass both. The gateway checks the limits before each request and records usage after it finishes. A request that's allowed in under a limit can end above it, and concurrent requests can push usage further over, so treat these limits as guardrails rather than exact caps.

A policy belongs to the credential, not to a branch. It applies on every branch the credential is valid for.

### Set limits with the API

To set limits when you create a credential, add an `aigw_policy` object to the request:

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "scopes": ["ai_gateway:invoke"],
    "principal_type": "user",
    "aigw_policy": {
      "allowed_models": ["gpt-5-4-mini", "claude-opus-4-8"],
      "tpm_limit": 100000,
      "daily_spend_limit_cents": 500
    }
  }'
```

This credential can call only `gpt-5-4-mini` and `claude-opus-4-8`. It has a limit of 100,000 input and 100,000 output tokens per minute, and a daily spend limit of $5.00.

To change the limits of an existing credential, send the new policy with `PUT`. Each `PUT` replaces the whole policy, so include every limit you want to keep:

```bash shouldWrap
curl -X PUT "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials/{token_id}/aigw_policy" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"allowed_models": ["gpt-5-4-mini"], "daily_spend_limit_cents": 1000}'
```

To read a credential's limits, send a `GET` to the same path. It returns `404` when the credential has no policy. To remove every limit, send a `DELETE`, which returns `204` even when the credential has no policy.

### What a limited credential returns

A request for a model outside the credential's `allowed_models` returns `403`:

```json
{
  "error": {
    "message": "This API key is not allowed to use this model. Use a model in the key's allowlist, or ask the key's owner to allow it. https://neon.com/docs/ai-gateway/authentication",
    "unavailable_reason": "model_not_allowed",
    "recovery_url": "https://neon.com/docs/ai-gateway/authentication"
  }
}
```

`GET /v1/models` still lists those models for the credential, with `enabled: false`.

A request over the credential's tokens-per-minute or daily spend limit returns `429` with error code `REQUEST_LIMIT_EXCEEDED`. The message names the credential's limit, which tells it apart from an [account limit](/docs/ai-gateway/troubleshooting#429-account-quota-exceeded):

```text
You've exceeded this API key's input token limit (100000 input tokens per minute). Retry once the current minute resets.
```

```text
You've reached this API key's daily spend limit ($5.00 per day). It resets at 00:00 UTC.
```

The `Retry-After` header gives the seconds until the limit resets: the next minute for the token limit, or 00:00 UTC for the spend limit.

## Common auth errors

| Error                     | Cause                                         | Fix                                                                                                                                           |
| ------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `401 Unauthorized`        | Missing or invalid credential                 | Check that `NEON_AI_GATEWAY_TOKEN` is set and contains the full token                                                                         |
| `403 Forbidden`           | Credential lacks `ai_gateway:invoke` scope    | Recreate the credential with the correct scope                                                                                                |
| `403 Forbidden`           | Branch not in credential lineage              | Use a credential created on this branch or an ancestor branch. The gateway returns: `credential not authorized for this branch`               |
| `403 Forbidden`           | No payment card and no AI Gateway credits     | Add a payment card and buy credits on the **Billing** page. See [Troubleshooting](/docs/ai-gateway/troubleshooting#403-no-ai-gateway-credits) |
| `403 Forbidden`           | Model not in the credential's allowed models  | Use an allowed model, or change the credential's limits. See [Limit what a credential can use](#limit-what-a-credential-can-use)              |
| `429 Too Many Requests`   | Credential's own token or spend limit reached | Wait for the `Retry-After` time, or raise the credential's limits. See [Limit what a credential can use](#limit-what-a-credential-can-use)    |
| `503 Service Unavailable` | Auth store temporarily unavailable            | Retry the request                                                                                                                             |

## Rotating credentials

To rotate a credential in place with the [Neon CLI](/docs/cli/credentials), run `neon credentials rotate <token_id>` (find the id with `neon credentials list`). The `token_id` stays the same and a new `api_token` is minted, so update `NEON_AI_GATEWAY_TOKEN` with it. Otherwise, create a new credential, update your environment variables, then revoke the old one.

The Console's **Connect** dialog can rotate a credential (**AI Gateway** tab > **Rotate credential**) but not revoke one. To revoke, use the [Neon CLI](/docs/cli/credentials) (`neon credentials revoke <token_id>`) or the API:

```bash shouldWrap
curl -X DELETE "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials/{token_id}" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

Or with the [Neon CLI](/docs/cli/credentials):

```bash
neon credentials revoke <token_id>
```

<NeedHelp/>
