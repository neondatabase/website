---
name: neon-ai-gateway
description: >-
  Call LLMs and embedding models from an app on Neon with one API and one
  Neon credential. Use for "call an LLM", "add AI to my app", "add a
  chatbot", "build an agent", "chat completion", "generate embeddings",
  "generate images", "use Claude/GPT/Gemini", "model routing", "LLM
  proxy/gateway", "one API for all models", "log/rate-limit AI calls", "AI
  SDK", "Mastra agent", and "Neon AI Gateway". Works with the Vercel AI SDK,
  Mastra, and the OpenAI, Anthropic, and google-genai SDKs. Don't use for
  training or hosting models.
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-ai-gateway
---

**Read the `neon` skill first.** It covers where code runs and how to link a project. If it's missing, ask the user, then run `neon skills -s neon -y`, or read https://neon.com/docs/ai/skills/neon/SKILL.md.

# Neon AI Gateway

The Neon AI Gateway gives your Neon branch one API and one credential for frontier and open-source LLMs and embedding models from many providers, including Anthropic, OpenAI, and Google.

## When to Use

Use it for LLM calls and text embeddings in apps and agents on Neon. Keep working provider integrations unless the user asks to switch.

- **One key for all providers.** There are no separate OpenAI, Anthropic, or Google accounts to set up, and switching models means changing the `model` field.
- **Usage is separate per branch.** Each branch has its own gateway host, so previews and tests don't mix with production.

## Availability

Needs a project in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`. A project can't change regions.

A request needs [prepaid credits](https://neon.com/docs/ai-gateway/prepaid-credits.md), on every plan. On Free, add a payment card to buy them; the plan stays Free. **On a `403`, read [troubleshooting.md](references/troubleshooting.md).** The response says why, and the fix is rarely a plan upgrade.

## Setup

Install `@neon/config` and enable the gateway in `neon.ts`:

```typescript
// neon.ts
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  aiGateway: true,
});
```

```bash
neon deploy   # enables the gateway and writes its variables to your local env file
```

## Choose a Model

Look up the model ID before you write it into code; an ID from memory or an older example can be retired and return `400 unknown model`. `GET /v1/models` lists the models your branch serves, with what each one supports and costs:

```bash
# Load the variables here (.env or .env.local) instead of printing the file.
(set -a; . ./.env.local; curl -fsS "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN") \
  | jq -c '.data[] | select(.enabled and .expiration_date == null and .features.tool_call)
    | {id, owned_by, description, endpoints, context_length, dimensions, release_date, expiration_date, input: .pricing.prompt, output: .pricing.completion}'
```

Replace `.features.tool_call` with the filter for the request. Use the `id` as the `model` value, with no provider prefix.

- **Agents with tools:** `.features.tool_call`. Run one full tool loop before you build on the model; a few models accept the tool call and reject the follow-up request.
- **Text, structured output, or image generation:** `(.features.chat or .features.responses)`, `.features.structured_output`, or `.features.image_generation`.
- **Embeddings:** `.features.embeddings`. `dimensions` is the vector size.
- **Decision models** for classifying or reranking: `(.endpoints | index("/typesafe/v1/systemone"))`.
- **Plain SDKs and HTTP:** also require the route you call, such as `(.endpoints | index("/openai/v1/responses"))`. `@neon/ai-sdk-provider` and Mastra pick the route for you.
- **A provider the user named:** also require `.owned_by == "anthropic"`, for example.
- **A specific model the user named:** replace the whole filter with `.enabled and .id == "<model-id>"`. A model with an `expiration_date` still works until then; tell the user the date.

If more than one model is left, compare `description`, price, `context_length`, and `release_date`, and tell the user which one you chose. Prices are USD per token. Don't treat a model with `0` for both prices as free.

For model-specific notes, see the [models](https://neon.com/docs/ai-gateway/models.md), [embeddings](https://neon.com/docs/ai-gateway/embeddings.md), and [decision models](https://neon.com/docs/ai-gateway/decisions.md) docs.

## Environment Variables and Routes

Neon injects two variables into deployed Functions, and an env pull writes them locally. It does not set `OPENAI_API_KEY` or `OPENAI_BASE_URL`.

| Variable                   | Meaning                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `NEON_AI_GATEWAY_TOKEN`    | Bearer token (a Neon credential)                               |
| `NEON_AI_GATEWAY_BASE_URL` | The branch's gateway host without a path. Add the route below. |

| SDK | Base URL | Use it for |
| --- | --- | --- |
| `@neon/ai-sdk-provider`, Mastra | None, they read the variables | Default for new code |
| OpenAI SDK, chat completions | `${NEON_AI_GATEWAY_BASE_URL}/v1` | Most chat models. Check the model's `endpoints` |
| OpenAI SDK, Responses API | `${NEON_AI_GATEWAY_BASE_URL}/openai/v1` | Images from OpenAI models, tool calls on newer GPT models, and models that list only `/openai/v1/responses` |
| Anthropic SDK | `${NEON_AI_GATEWAY_BASE_URL}/anthropic` (the SDK adds `/v1/messages`) | Extended thinking, prompt caching |
| google-genai | `${NEON_AI_GATEWAY_BASE_URL}/gemini` (the SDK adds `/v1beta/models/...`) | Native Gemini features |

## Use the Vercel AI SDK (Recommended)

`@neon/ai-sdk-provider` reads the injected variables and picks the right route for each model:

```typescript
import { neon } from "@neon/ai-sdk-provider";
import { generateText } from "ai";

const { text } = await generateText({
  model: neon("<model-id>"),
  prompt: "Summarize Postgres for me.",
});
```

Don't use the bare `openai()` from `@ai-sdk/openai`: it reads `OPENAI_*`, which Neon doesn't set.

For an **agent**, a model that calls tools in a loop and then answers, add `tools` and a `stopWhen` budget:

```typescript
import { neon } from "@neon/ai-sdk-provider";
import { generateText, tool, stepCountIs } from "ai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

const { text } = await generateText({
  model: neon("<model-id>"),
  prompt: "How many open todos do I have, and what's the oldest one?",
  tools: {
    listTodos: tool({
      description: "List the user's open todos.",
      inputSchema: z.object({}),
      execute: async () =>
        db.select().from(todos).where(and(eq(todos.userId, user.id), eq(todos.done, false))), // the signed-in user
    }),
  },
  stopWhen: stepCountIs(5), // let the model call tools, then summarize
});
```

For a full agent on a Neon Function with streaming and tools, see the `neon-functions` skill's [ai-sdk.md](https://neon.com/docs/ai/skills/neon-functions/references/ai-sdk.md).

### Images

`generateImage()` doesn't work with the gateway. **Before you generate images, read [image-generation.md](references/image-generation.md).**

### Embeddings

```typescript
import { neon } from "@neon/ai-sdk-provider";
import { embed, embedMany } from "ai";

const model = neon.embeddingModel("<embedding-model-id>");
const providerOptions = { neon: { dimensions: 1024 } }; // the model's `dimensions`
const { embeddings } = await embedMany({
  model,
  values: documentBodies,
  providerOptions,
  maxParallelCalls: 1,
});
const { embedding } = await embed({
  model,
  value: queryText,
  providerOptions,
});
```

Some embedding models expect an instruction in front of queries or documents; check the model card. Keep the same model and dimensions for documents and queries, and keep the original query text for BM25. For schema, storage, batch limits, and an OpenAI SDK alternative, follow the `neon-postgres` skill's [vector search guide](https://neon.com/docs/ai/skills/neon-postgres/references/vector-search.md).

## Use Mastra

Choose [Mastra](https://mastra.ai) when the agent needs built-in memory, workflows, or tracing. A `neon/<model-id>` string is all it needs, because Mastra reads the injected variables:

```typescript
import { Agent } from "@mastra/core/agent";

export const personalAssistant = new Agent({
  id: "personal-assistant",
  name: "personal-assistant",
  instructions: "You are a concise personal assistant with long-term memory.",
  model: "neon/<model-id>",
  memory, // your Mastra memory store, e.g. @mastra/pg on DATABASE_URL
});
```

## Use a Plain SDK

For a single call or an existing integration, set the SDK's key and base URL from the [route table](#environment-variables-and-routes):

```typescript
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const res = await client.chat.completions.create({
  model: "<model-id>",
  messages: [{ role: "user", content: "What is Neon?" }],
});
```

## Neon Documentation

Check the current docs before you rely on an API, limit, or price: `neon docs "<terms>"` or `search_docs` on the Neon MCP server finds the page, and adding `.md` to its URL returns markdown.
