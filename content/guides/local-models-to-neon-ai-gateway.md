---
title: 'Use local AI models in development and Neon AI Gateway in production'
subtitle: 'Run your AI SDK app on local Ollama models in development, then switch to hosted open-weight and frontier models on Neon AI Gateway'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-13T00:00:00.000Z'
updatedOn: '2026-12-17T05:43:24.279Z'
---

Developing AI features against hosted APIs burns tokens on every prompt tweak, slows down iteration, and ties development to an internet connection. Running local models with [Ollama](https://ollama.com) lets you experiment for free without API costs, while [Neon AI Gateway](/docs/ai-gateway/overview) gives you hosted open-weight and frontier models in production.

With the [AI SDK](https://ai-sdk.dev), [`ai-sdk-ollama`](https://www.npmjs.com/package/ai-sdk-ollama), and [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider), you can keep one codebase for both environments and switch providers with a single environment variable.

In this guide, you'll build a TypeScript CLI customer support agent that:

- Triages tickets with a [decision model](/docs/ai-gateway/decisions) to classify category, score urgency, and check whether an order lookup is needed
- Streams replies with a chat model and attaches an order-lookup tool only when triage flags an order question
- Runs both models on Ollama locally without touching Neon credentials, then switches to hosted models on AI Gateway with no code changes

<CopyPrompt
  src="/prompts/local-models-to-neon-ai-gateway-prompt.md"
  description="Use this prompt to customize the guide and build it with your AI agent."
  buttonText="Copy prompt"
/>

## Prerequisites

1. **Node.js 22 or later:** Download from [nodejs.org](https://nodejs.org/).
2. **Ollama v0.35.0 or later:** Required for local decision models. Download from [ollama.com](https://ollama.com/download).
3. **A Neon account with AI Gateway credits:** The AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan, including the Free plan. Sign up at [console.neon.tech](https://console.neon.tech/signup).
4. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Set up the project

Create a new directory and initialize a Node.js project with TypeScript and the AI SDK dependencies:

```bash filename="Terminal"
mkdir ollama-to-neon-gateway && cd ollama-to-neon-gateway
npm init -y
npm pkg set type=module
npm pkg set scripts.triage="tsx src/index.ts"
npm install ai@7 @neon/ai-sdk-provider ai-sdk-ollama zod
npm install -D typescript tsx @types/node
mkdir src
```

Create `tsconfig.json` in the project root:

```json filename="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["node"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

## Pull local Ollama models

Start the Ollama server if it isn't already active. Keep the server open while you work through this guide, and use a second terminal to run the commands below.

```bash filename="Terminal"
ollama serve
```

Pull a chat model for replies and a decision model for triage. This guide uses `qwen3.5:9b` for chat and `nimble` for triage. To use different models, pick a chat model from the [local catalog](https://ollama.com/search?c=local) and a decision model from the [decision models catalog](https://ollama.com/search?c=local&c=decision).

```bash filename="Terminal"
ollama pull qwen3.5:9b
ollama pull nimble
```

Confirm both models are available:

```bash filename="Terminal"
ollama list
```

## Create a Neon project

Run `neon link` in your project root to create a Neon project and enable AI Gateway:

```bash filename="Terminal"
neon link
```

Follow the prompts:

1. **Organization:** Select your organization.
2. **Project:** Choose **Create new project** and name it (for example, `ai-gateway-demo`).
3. **Region:** Choose **AWS US East (Ohio)** (`aws-us-east-2`), **AWS US East (N. Virginia)** (`aws-us-east-1`), **AWS Europe (Frankfurt)** (`aws-eu-central-1`), or **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`). The AI Gateway is currently available only in these regions.
4. **Setup as code:** Accept **Manage this project's Neon setup as code**, then select **AI Gateway**. Postgres is always included.

The `neon link` command writes the `DATABASE_URL`, `NEON_AI_GATEWAY_BASE_URL`, and `NEON_AI_GATEWAY_TOKEN` variables for you. It writes them to `.env.local`, or to `.env` when that file already exists. You'll use these variables to connect to your AI Gateway from your app.

## Update the environment file

Add `AI_PROVIDER=ollama` to the environment file that `neon link` created to default to Ollama locally. Optionally override the default Ollama and AI Gateway models. This guide assumes `.env.local`; if you already had a `.env`, use that file instead. It should look like this:

```env filename=".env.local"
AI_PROVIDER=ollama

# Optional local overrides (defaults shown; adjust if you pulled other models)
# OLLAMA_BASE_URL=http://localhost:11434
# OLLAMA_MODEL=qwen3.5:9b
# OLLAMA_DECISION_MODEL=nimble

# Optional AI Gateway overrides (the code defaults to these; uncomment to change)
# NEON_MODEL=qwen35-122b-a10b
# NEON_DECISION_MODEL=typesafeai-jev-1-14-0

# Written by the Neon CLI
DATABASE_URL=postgresql://alex:AbC123dEf@ep-example.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-example-branch-123456-api.ai.c-2.us-east-2.aws.neon.tech
```

## Create the model switcher

Create a helper to select between Ollama and AI Gateway based on the `AI_PROVIDER` environment variable. This keeps your application code provider-agnostic. Create `src/model.ts` with the following code:

```ts filename="src/model.ts" showLineNumbers
import { neon } from '@neon/ai-sdk-provider';
import type { Experimental_DecisionModel, LanguageModel } from 'ai';
import { createOllama } from 'ai-sdk-ollama';

export type ProviderName = 'ollama' | 'neon';

const DEFAULT_OLLAMA_MODEL = 'qwen3.5:9b';
const DEFAULT_NEON_MODEL = 'qwen35-122b-a10b';
const DEFAULT_OLLAMA_DECISION_MODEL = 'nimble';
const DEFAULT_NEON_DECISION_MODEL = 'typesafeai-jev-1-14-0';

function getOllamaProvider() {
  return createOllama({
    baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    ...(process.env.OLLAMA_API_KEY ? { apiKey: process.env.OLLAMA_API_KEY } : {}),
  });
}

export function getProvider(): ProviderName {
  const value = (process.env.AI_PROVIDER ?? 'ollama').trim().toLowerCase();

  if (value === 'ollama' || value === 'neon') {
    return value;
  }

  throw new Error(`Unsupported AI_PROVIDER "${value}". Expected "ollama" or "neon".`);
}

export function getModelInfo(): {
  provider: ProviderName;
  modelId: string;
  decisionModelId: string;
} {
  const provider = getProvider();
  const modelId =
    provider === 'neon'
      ? (process.env.NEON_MODEL ?? DEFAULT_NEON_MODEL)
      : (process.env.OLLAMA_MODEL ?? DEFAULT_OLLAMA_MODEL);
  const decisionModelId =
    provider === 'neon'
      ? (process.env.NEON_DECISION_MODEL ?? DEFAULT_NEON_DECISION_MODEL)
      : (process.env.OLLAMA_DECISION_MODEL ?? DEFAULT_OLLAMA_DECISION_MODEL);

  return { provider, modelId, decisionModelId };
}

export function getModel(): LanguageModel {
  const { provider, modelId } = getModelInfo();

  if (provider === 'neon') {
    return neon(modelId);
  }

  return getOllamaProvider()(modelId);
}

export function getDecisionModel(): Experimental_DecisionModel {
  const { provider, decisionModelId } = getModelInfo();

  if (provider === 'neon') {
    return neon.decisionModel(decisionModelId) as Experimental_DecisionModel;
  }

  return getOllamaProvider().decisionModel(decisionModelId);
}
```

The `getModel()` and `getDecisionModel()` helpers return the correct model instance based on the `AI_PROVIDER` environment variable. Use these helpers to call the chat and decision models in your triage and reply code.

<Callout title="Using official @ai-sdk providers or another local server">
To use official `@ai-sdk/*` packages or another OpenAI-compatible server (`llama.cpp`, LM Studio, or vLLM), swap `createOllama` in `getModel()` for [`@ai-sdk/openai-compatible`](https://www.npmjs.com/package/@ai-sdk/openai-compatible). For local decision models in `getDecisionModel()`, use [`@ai-sdk/typesafe-ai`](https://www.npmjs.com/package/@ai-sdk/typesafe-ai) pointed at your local server's `/v1` base URL.
</Callout>

## Add ticket triage

Add a triage step that inspects each incoming message before drafting a reply. It uses a decision model to classify the ticket, score its urgency, and check if an order lookup is needed in a single pass. Create `src/triage.ts` with the following code:

```ts filename="src/triage.ts" showLineNumbers
import { experimental_decide as decide } from 'ai';
import { getDecisionModel } from './model';

export type TicketTriage = {
  category: 'shipping' | 'billing' | 'account' | 'other';
  priorityScore: number;
  needsOrderLookup: boolean;
  needsOrderLookupProbability: number;
};

export async function triageMessage(message: string): Promise<TicketTriage> {
  const { answers } = await decide({
    model: getDecisionModel(),
    state: { message },
    questions: {
      category: {
        type: 'choice',
        instructions: 'Which category fits this ticket?',
        criteria: {
          shipping: 'Delivery and tracking issues',
          billing: 'Payments, invoices, and refunds',
          account: 'Login, access, and profile settings',
          other: 'General questions',
        },
      },
      priority: {
        type: 'score',
        instructions: 'How urgent is this request?',
        criteria: ['Low urgency', 'Normal urgency', 'High urgency'],
      },
      needsOrderLookup: {
        type: 'boolean',
        instructions: 'Does this message ask about a specific order?',
      },
    },
  });

  return {
    category: answers.category.choice,
    priorityScore: answers.priority.score,
    needsOrderLookup: answers.needsOrderLookup.probability >= 0.5,
    needsOrderLookupProbability: answers.needsOrderLookup.probability,
  };
}
```

The `triageMessage()` function extracts structured information from the customer message. The returned `TicketTriage` object contains:

- `category`: The ticket category, one of `shipping`, `billing`, `account`, or `other`.
- `priorityScore`: A numeric score indicating urgency.
- `needsOrderLookup`: A boolean indicating whether the message mentions an order.
- `needsOrderLookupProbability`: The model's probability that an order lookup is needed.

## Add tool calling and replies

Build the reply generator that responds to the customer using the triage result. When triage flags an order question, it gives the chat model access to a `lookupOrder` tool so the reply can include real order details. Create `src/reply.ts` with the following code:

```ts filename="src/reply.ts" showLineNumbers
import { isStepCount, streamText, tool } from 'ai';
import { z } from 'zod';
import { getModel } from './model';
import type { TicketTriage } from './triage';

type OrderRecord = {
  customer: string;
  item: string;
  status: string;
  carrier: string;
  estimatedDelivery: string;
};

const ORDERS: Record<string, OrderRecord> = {
  'ORD-1042': {
    customer: 'Alex Lopez',
    item: 'Mechanical Keyboard',
    status: 'in_transit',
    carrier: 'UPS',
    estimatedDelivery: '2026-12-16',
  },
  'ORD-2088': {
    customer: 'Dana Smith',
    item: 'USB-C Dock',
    status: 'delivered',
    carrier: 'FedEx',
    estimatedDelivery: '2026-12-10',
  },
};

const lookupOrder = tool({
  description: 'Look up the status of an order by its order ID.',
  inputSchema: z.object({
    orderId: z.string().describe('Order ID, such as ORD-1042'),
  }),
  execute: async ({ orderId }) => {
    const normalizedId = orderId.trim().toUpperCase();
    console.log(`[tool] lookupOrder(${normalizedId})`);
    return ORDERS[normalizedId] ?? { error: `Order ${normalizedId} not found.` };
  },
});

export async function draftReply(message: string, triage: TicketTriage) {
  const result = streamText({
    model: getModel(),
    instructions:
      'You are a concise customer support assistant. Look up any order ID mentioned using lookupOrder before replying, and stick to facts returned by the tool.',
    prompt: `Customer message:\n${message}\n\nTriage:\n${JSON.stringify(triage)}`,
    tools: triage.needsOrderLookup ? { lookupOrder } : undefined,
    stopWhen: isStepCount(5),
  });

  for await (const chunk of result.textStream) {
    process.stdout.write(chunk);
  }

  const [usage, steps] = await Promise.all([result.usage, result.steps]);
  return { usage, steps: steps.length };
}
```

The `draftReply()` function streams the model's response directly to the terminal and uses a mock in-memory `ORDERS` map in place of a database table. Passing `tools` only when `triage.needsOrderLookup` is `true` skips tool definitions for general questions, and `stopWhen: isStepCount(5)` keeps the tool-calling loop bounded.

## Create the script entry point

Create `src/index.ts` to run the triage and reply steps in sequence:

```ts filename="src/index.ts" showLineNumbers
import { existsSync } from 'node:fs';
import { getModelInfo } from './model';
import { draftReply } from './reply';
import { triageMessage } from './triage';

const DEFAULT_MESSAGE =
  "Hi, I'm Alex Lopez. Order ORD-1042 was supposed to arrive yesterday and I still have not received it. Can you check where it is?";

if (existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
} else if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function main() {
  const message = process.argv.slice(2).join(' ').trim() || DEFAULT_MESSAGE;
  const { provider, modelId, decisionModelId } = getModelInfo();

  console.log(`Provider: ${provider} (chat: ${modelId}, decision: ${decisionModelId})`);

  const triage = await triageMessage(message);
  console.log('\nTriage:');
  console.log(JSON.stringify(triage, null, 2));

  console.log('\nReply:');
  const { usage, steps } = await draftReply(message, triage);

  console.log(
    `\n\nSteps: ${steps} | Tokens: ${usage.inputTokens ?? 0} in / ${usage.outputTokens ?? 0} out`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
```

The script runs `triageMessage()` first, prints the structured triage result, and then passes it to `draftReply()` to stream the reply.

## Run the script locally and on Neon AI Gateway

Run the script with a sample message to see how it works with your local Ollama models:

```bash filename="Terminal"
npm run triage
```

You should see output similar to this (exact scores and wording will vary):

```text
Provider: ollama (chat: qwen3.5:9b, decision: nimble)

Triage:
{
  "category": "shipping",
  "priorityScore": 1.3186649253815057,
  "needsOrderLookup": true,
  "needsOrderLookupProbability": 0.9982351968332561
}

Reply:
[tool] lookupOrder(ORD-1042)
Order ORD-1042 is currently in transit with UPS. The item is a Mechanical Keyboard, and the estimated delivery date is 2026-12-16.

Steps: 2 | Tokens: 1044 in / 307 out
```

Next, run the same command against AI Gateway by overriding `AI_PROVIDER` in your shell. This switches both triage and replies to hosted models without changing any code:

```bash filename="Terminal"
AI_PROVIDER=neon npm run triage
```

```text
Provider: neon (chat: qwen35-122b-a10b, decision: typesafeai-jev-1-14-0)

Triage:
{
  "category": "shipping",
  "priorityScore": 1.19,
  "needsOrderLookup": true,
  "needsOrderLookupProbability": 0.99
}

Reply:
[tool] lookupOrder(ORD-1042)


I've looked up your order ORD-1042. Here's what I found:

- **Item:** Mechanical Keyboard
- **Status:** In transit
- **Carrier:** UPS
- **Estimated Delivery:** December 16, 2026

Your order is currently still in transit with UPS. While you mentioned it was supposed to arrive yesterday, the system shows a new estimated delivery date of December 16, 2026. I recommend contacting UPS directly for more detailed tracking information about the current location of your package. If you need further assistance with this order, please let me know.

Steps: 2 | Tokens: 955 in / 367 out
```

You can also pass your own message as an argument. Try a question that doesn't mention an order, which should keep `needsOrderLookup` below `0.5` and skip the `lookupOrder` tool:

```bash filename="Terminal"
npm run triage -- "How do I update the billing email on my account?"
```

## Switch models

You can also swap the chat or decision model on AI Gateway by overriding `NEON_MODEL` or `NEON_DECISION_MODEL` in your environment. `NEON_DECISION_MODEL` must be a decision model. For example, run the script with `gpt-6-1-terra` for replies and `openjev-qwen35-4b` for triage:

```bash filename="Terminal"
AI_PROVIDER=neon NEON_MODEL=gpt-6-1-terra NEON_DECISION_MODEL=openjev-qwen35-4b npm run triage
```

`neon()` routes each chat model ID to the right gateway API (OpenAI, Anthropic, Gemini, and open-weight models), and `neon.decisionModel()` calls the decision models. You can browse all available models and pricing in the [model catalog](/docs/ai-gateway/models).

</Steps>

## Deploy to production

When you're ready to deploy, set `AI_PROVIDER=neon`, `NEON_AI_GATEWAY_BASE_URL`, and `NEON_AI_GATEWAY_TOKEN` in your hosting environment. Set `NEON_MODEL` or `NEON_DECISION_MODEL` as well if you want to override the defaults. If you deploy to [Neon Functions](/docs/compute/functions/overview), Neon injects the gateway URL and token automatically (see [Environment variables](/docs/compute/functions/environment-variables)), so you only need to set `AI_PROVIDER=neon`.

## Resources

- [Neon AI Gateway overview](/docs/ai-gateway/overview)
- [AI Gateway decisions](/docs/ai-gateway/decisions)
- [AI Gateway model reference](/docs/ai-gateway/models)

<NeedHelp/>
