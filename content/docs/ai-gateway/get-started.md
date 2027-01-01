---
title: Get started with Neon AI Gateway
subtitle: Make your first inference request in minutes
summary: >-
  This quickstart walks you through getting a credential, finding your branch
  host, and making your first request to the Neon AI Gateway using the OpenAI
  SDK. No provider API keys required. Authenticate with your Neon credential.
enableTableOfContents: true
updatedOn: '2026-12-30T13:59:26.931Z'
---

To set up Neon AI Gateway with an AI coding assistant, install the Neon Platform (`neon`) and Neon AI Gateway skills with the [Neon CLI](/docs/cli):

```bash
neon skills -s neon -s neon-ai-gateway
```

Without the Neon CLI, run `npx skills add neondatabase/agent-skills -s neon -s neon-ai-gateway` instead.

To run a coding agent such as Claude Code, Codex CLI, or OpenCode on the gateway's models, set it up with the [coding agent guides](/docs/ai-gateway/coding-agents) instead of this quickstart.

<Steps>

## Get access

You need a project in AWS US East (Ohio) (`aws-us-east-2`), AWS US East (N. Virginia) (`aws-us-east-1`), AWS Europe (Frankfurt) (`aws-eu-central-1`), or AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`). Support is expanding toward [all regions](/docs/introduction/regions). Using the AI Gateway requires prepaid credits, which you can buy on any Neon plan, including Free. Credits give you every model in the catalog, except models restricted in your organization's billing country. See [Model access](/docs/ai-gateway/models#model-access) for details.

## Get a credential

Every project comes with a default AI Gateway credential. With the [Neon CLI](/docs/cli/env), write it and your branch host to `.env`, where the examples below read them:

```bash
neon env pull --service ai-gateway --file .env
```

This sets `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL`, plus `NEON_BRANCH` and `NEON_BRANCH_ID`. If the CLI prints "new credential value", it wrote the token to the file; `neon env pull` reuses your project's existing credential. Run it in a directory linked with [`neon link`](/docs/cli/link), or add `--project-id`. You can skip to [Install dependencies](#install-dependencies). To create a separate, named credential instead, run `neon credentials create --scope ai_gateway:invoke --name <name>` (see [`neon credentials`](/docs/cli/credentials)).

Or, in the Neon Console, click **Connect** at the top of the sidebar and open the **AI Gateway** tab. Click **Reveal credential** to show `NEON_AI_GATEWAY_TOKEN`, or **Copy snippet** to copy it together with `NEON_AI_GATEWAY_BASE_URL`. Use **Rotate credential** to issue a new token. On the Free plan, the Connect dialog has no **AI Gateway** tab. Open your project's **Settings** > **Credentials**, select **Create credential**, and choose the `ai_gateway:invoke` scope instead.

Or use the API:

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scopes": ["ai_gateway:invoke"], "principal_type": "user"}'
```

<Callout title="Using neon.ts?">
If your project has a `neon.ts` file, run [`neon config add ai-gateway`](/docs/cli/config#add) (or declare `aiGateway: true` yourself) and then `neon deploy`. Credentials are provisioned and pulled into your env file automatically, with no manual creation step: each `envFiles` entry in `neon.ts`, otherwise an existing `.env`, otherwise `.env.local` (`.env` in a Nuxt app). The examples below read `.env`, so load `.env.local` too if that's where they landed, for example with `dotenv.config({ path: ['.env.local', '.env'] })` in place of `import 'dotenv/config'`. See [Authentication](/docs/ai-gateway/authentication) for details.
</Callout>

If you didn't use `neon env pull`, store the credential as an environment variable:

```bash
export NEON_AI_GATEWAY_TOKEN=nt_live_...
```

## Find your branch host

`neon env pull` writes your branch's AI Gateway host as `NEON_AI_GATEWAY_BASE_URL`. It's also in the Neon Console, in the **Connect** dialog's **AI Gateway** tab (not shown on the Free plan), and in the API as `base_url` from `GET /projects/{project_id}/branches/{branch_id}/ai_gateway`. It follows this format:

```
br-<name>-api.ai.<cell>.<region>.aws.neon.tech
```

For example:

```bash
export NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

This is different from your database connection string.

## Install dependencies

The quickstart uses the OpenAI SDK because the chat completions endpoint is OpenAI-compatible. It works with most models in the catalog; a few OpenAI models, such as `gpt-5-3-codex` and `gpt-5-5-pro`, use the [OpenAI Responses](/docs/ai-gateway/openai-responses) endpoint.

<CodeTabs labels={["npm", "yarn", "pnpm", "pip"]}>

```bash
npm install openai dotenv
```

```bash
yarn add openai dotenv
```

```bash
pnpm add openai dotenv
```

```bash
pip install openai python-dotenv
```

</CodeTabs>

## Make your first request

The chat completions endpoint is OpenAI-compatible. Set `baseURL` to your branch host and `apiKey` to your credential. No other changes needed.

<CodeTabs labels={["TypeScript", "Python", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';
import 'dotenv/config';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const response = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Hello!' }],
});

console.log(response.choices[0].message.content);
```

```python shouldWrap
from openai import OpenAI
from dotenv import load_dotenv
import os

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

response = client.chat.completions.create(
    model="gpt-5-4-mini",
    messages=[{"role": "user", "content": "Hello!"}],
)

print(response.choices[0].message.content)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-4-mini",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

</CodeTabs>

## Stream a response

Add `stream: true` to receive a streamed response. Your existing streaming code works without changes. The gateway forwards `text/event-stream` responses from the upstream provider.

<CodeTabs labels={["TypeScript", "Python", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';
import 'dotenv/config';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const stream = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Write a haiku about serverless databases.' }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

```python shouldWrap
from openai import OpenAI
from dotenv import load_dotenv
import os

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with client.chat.completions.create(
    model="gpt-5-4-mini",
    messages=[{"role": "user", "content": "Write a haiku about serverless databases."}],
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
    "messages": [{"role": "user", "content": "Write a haiku about serverless databases."}],
    "stream": true
  }'
```

</CodeTabs>

## Swap models

Change the `model` field to use a different provider. For most models, no other code changes are required. A few Claude and Gemini models return `message.content` as an array instead of a string. See [Content shape varies by model](/docs/ai-gateway/models#which-endpoint-to-use) for the list.

```typescript
// OpenAI
model: 'gpt-5-4-mini'

// Google
model: 'gemini-3-flash'

// Alibaba
model: 'qwen3-next-80b-a3b-instruct'
```

See [Models](/docs/ai-gateway/models) for the full list of available model IDs.

## Use the Vercel AI SDK

For TypeScript apps and agents, use [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider) with the Vercel AI SDK. It reads `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN`, then routes each catalog model to the best AI Gateway endpoint for that provider.

```bash
npm install ai@7 @neon/ai-sdk-provider
```

```typescript filename="index.mjs"
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const { text } = await generateText({
  model: neon('gpt-5-4-mini'),
  prompt: 'Write a one-line haiku about Postgres.',
});
console.log(text);
```

Run it with the env file loaded: `node --env-file=.env index.mjs`, or `node --env-file=.env.local index.mjs` if `neon deploy` wrote your credentials there. For embeddings, see [Embeddings](/docs/ai-gateway/embeddings#use-with-the-vercel-ai-sdk); for tool calling, structured output, and more, see the [recipes](/docs/ai-gateway/recipes).

Pass every model through the provider, as in `model: neon('gpt-5-4-mini')`. The AI SDK sends a plain model string such as `'openai/gpt-5-4-mini'` to Vercel's own AI Gateway, which is a separate product with its own credentials and billing.

</Steps>

## Deploy to Vercel

`neon env pull` writes `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` to your local env file only. The [Vercel-Managed Integration](/docs/guides/vercel-managed-integration#environment-variables-set-by-the-integration) sets them on your Vercel deployments. The Neon-Managed Integration sets them only if you select them in its settings. With a manual connection, to add them to your Vercel project from a terminal, see [Add AI Gateway variables](/docs/guides/vercel-manual#add-ai-gateway-variables).

## Next steps

- [Models](/docs/ai-gateway/models): full model catalog and which endpoint to use per provider
- [Chat completions](/docs/ai-gateway/chat-completions): detailed reference for the unified endpoint
- [Tool calling](/docs/ai-gateway/chat-completions#tool-calling): let the model call your functions
- [Embeddings](/docs/ai-gateway/embeddings): generate vectors with models such as `qwen3-embedding-0-6b`
- [Authentication](/docs/ai-gateway/authentication): credential scopes, branch binding, and rotation
- [Coding agents](/docs/ai-gateway/coding-agents): run Claude Code, Codex CLI, and other coding agents on the gateway

<NeedHelp/>
