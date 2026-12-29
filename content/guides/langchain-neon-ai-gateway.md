---
title: Use LangChain with Neon AI Gateway
subtitle: Connect LangChain agents in Python and TypeScript to Neon AI Gateway's Chat Completions, Responses, Anthropic Messages, and Gemini endpoints with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T17:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LangChain](https://www.langchain.com/langchain) is a framework for building apps and agents with language models, in Python and TypeScript. It gives you model classes, tools, and an agent loop that runs on [LangGraph](https://www.langchain.com/langgraph). Each model class sends its requests to a base URL that you set.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project four model endpoints. LangChain's `ChatOpenAI` class uses the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) at `<base>/v1`, and it uses the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) at `<base>/openai/v1` when you turn on the Responses option for GPT models. `ChatAnthropic` uses the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) at `<base>/anthropic`, and `ChatGoogleGenerativeAI` uses the [Gemini endpoint](/docs/ai-gateway/gemini) at `<base>/gemini`.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect LangChain to each endpoint and check an agent that calls a tool. You'll also stream replies, get structured output, call MCP tools, store embeddings in Lakebase Postgres, and save agent memory in Postgres.

## Demo

The tabs below show the LangChain agent scripts running through the gateway on Linux. The Python examples use `langchain` 1.7.1, and the TypeScript examples use `langchain` 1.6.14.

<Tabs labels={["Python", "TypeScript", "Streaming"]}>

<TabItem>

**Python** shows `agent.py` calling a tool to get the first 10 prime numbers and printing the reply.

![LangChain agent.py running through Neon AI Gateway in a terminal](https://cdn.neonapi.io/public/guides/langchain-neon-ai-gateway/langchain-neon-ai-gateway-python.png)

</TabItem>

<TabItem>

**TypeScript** shows `agent.ts` with the same tool and prompt, run with `tsx`.

![LangChain agent.ts running through Neon AI Gateway in a terminal](https://cdn.neonapi.io/public/guides/langchain-neon-ai-gateway/langchain-neon-ai-gateway-typescript.png)

</TabItem>

<TabItem>

**Streaming** shows `stream.py` printing the reply as the model sends it.

![LangChain stream.py printing a streamed reply through Neon AI Gateway in a terminal](https://cdn.neonapi.io/public/guides/langchain-neon-ai-gateway/langchain-neon-ai-gateway-streaming.png)

</TabItem>

</Tabs>

## How LangChain uses the gateway

Your program creates a model object with the gateway URL and the token from an environment file. When you call the model or an agent, LangChain sends the messages and the tool definitions to the endpoint for that model. If the reply asks for a tool, your program runs the function and LangChain sends the result in the next request. The gateway only receives model requests, and your tool functions run on your machine:

<InlineSvg src="/docs/guides/langchain-neon-ai-gateway/langchain-neon-ai-gateway-flow.svg" title="A Python or TypeScript program on your machine creates LangChain model objects with the token from a .env file. LangChain sends each model request, with the tool definitions, to the Neon AI Gateway endpoint for that model on your branch's host. When the reply asks for a tool, your program runs the function and LangChain sends the result in the next request." />

## Prerequisites

- Python 3.12 or later with [uv](https://docs.astral.sh/uv/getting-started/installation/), or [Node.js](https://nodejs.org/) 22 or later with npm
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir langchain-neon && cd langchain-neon
neon link --project-name langchain --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for LangChain

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It works on one branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `langchain` and write it to a `.env` file with your branch's gateway URL:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
neon credentials create --scope ai_gateway:invoke --name langchain -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The first command writes `NEON_AI_GATEWAY_BASE_URL`, and the last command adds `NEON_AI_GATEWAY_TOKEN`. The `chmod` command makes the file readable only by your user, and the token stays out of your terminal output and shell history.

New projects also get a `Default AI gateway credential`. A separate credential for LangChain lets you rotate or revoke it without affecting your other apps.

## Get the gateway URL

`NEON_AI_GATEWAY_BASE_URL` is your branch's gateway host, and it has no path. Each endpoint adds its own path to that host, so the base URLs in the code are these:

| Endpoint           | Base URL in the code                  | Request path                                    |
| ------------------ | ------------------------------------- | ----------------------------------------------- |
| Chat Completions   | `$NEON_AI_GATEWAY_BASE_URL/v1`        | `/v1/chat/completions`                          |
| OpenAI Responses   | `$NEON_AI_GATEWAY_BASE_URL/openai/v1` | `/openai/v1/responses`                          |
| Anthropic Messages | `$NEON_AI_GATEWAY_BASE_URL/anthropic` | `/anthropic/v1/messages`                        |
| Gemini             | `$NEON_AI_GATEWAY_BASE_URL/gemini`    | `/gemini/v1beta/models/<model>:generateContent` |
| Embeddings         | `$NEON_AI_GATEWAY_BASE_URL/v1`        | `/v1/embeddings`                                |

The Chat Completions base URL ends in `/v1`, and the Anthropic base URL doesn't. The Anthropic client adds `/v1/messages` on its own, so a `/v1` suffix would send requests to the wrong path.

## Install LangChain

Create a project and install the LangChain packages for the model classes this guide uses. Python uses `uv`:

<CodeTabs labels={["Python", "TypeScript"]}>

```bash filename="Terminal"
uv init --bare --name langchain-neon
uv add langchain langchain-openai langchain-anthropic langchain-google-genai
```

```bash filename="Terminal"
npm init -y
npm pkg set type=module
npm install langchain @langchain/core @langchain/openai @langchain/anthropic @langchain/google-genai zod
npm install --save-dev tsx
```

</CodeTabs>

The TypeScript install adds `tsx`, which runs `.ts` files without a build step. If you use pnpm, Yarn, or Bun, the same packages install with their own commands, and you run the files with the matching tool:

<Tabs labels={["pnpm", "Yarn", "Bun"]}>

<TabItem>

```bash filename="Terminal"
pnpm add langchain @langchain/core @langchain/openai @langchain/anthropic @langchain/google-genai zod
pnpm add -D tsx
pnpm exec tsx --env-file=.env chat-completions.ts
```

</TabItem>

<TabItem>

```bash filename="Terminal"
yarn add langchain @langchain/core @langchain/openai @langchain/anthropic @langchain/google-genai zod
yarn add -D tsx
yarn tsx --env-file=.env chat-completions.ts
```

</TabItem>

<TabItem>

```bash filename="Terminal"
bun add langchain @langchain/core @langchain/openai @langchain/anthropic @langchain/google-genai zod
bun add -d tsx
bunx tsx --env-file=.env chat-completions.ts
```

</TabItem>

</Tabs>

## Connect LangChain to the gateway

Each file in this step sends one request to one endpoint. The Python files read both variables with `os.environ`, and the TypeScript files read them from `process.env`. Load the variables with `uv run --env-file .env` or `tsx --env-file=.env`, as the later steps show.

### Chat Completions

`ChatOpenAI` sends the request to `<base>/v1` with the token as the API key. This example uses `kimi-k3`, a model family that Chat Completions serves:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="chat_completions.py"
import os

from langchain_openai import ChatOpenAI

model = ChatOpenAI(
    model="kimi-k3",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

response = model.invoke("Reply with one sentence about Neon.")
print(response.text)
```

```typescript filename="chat-completions.ts"
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({
  model: "kimi-k3",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  configuration: { baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1` },
});

const response = await model.invoke("Reply with one sentence about Neon.");
console.log(response.text);
```

</CodeTabs>

### OpenAI Responses

The Responses option sends GPT models to `<base>/openai/v1`. Set `use_responses_api` in Python or `useResponsesApi` in TypeScript to turn it on:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="responses.py"
import os

from langchain_openai import ChatOpenAI

model = ChatOpenAI(
    model="gpt-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
    use_responses_api=True,
)

response = model.invoke("Reply with one sentence about Neon.")
print(response.text)
```

```typescript filename="responses.ts"
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({
  model: "gpt-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  useResponsesApi: true,
  configuration: { baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1` },
});

const response = await model.invoke("Reply with one sentence about Neon.");
console.log(response.text);
```

</CodeTabs>

### Anthropic Messages

`ChatAnthropic` takes the Anthropic base URL without `/v1`. Claude models use this endpoint:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="anthropic_messages.py"
import os

from langchain_anthropic import ChatAnthropic

model = ChatAnthropic(
    model="claude-sonnet-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    max_tokens=1024,
)

response = model.invoke("Reply with one sentence about Neon.")
print(response.text)
```

```typescript filename="anthropic-messages.ts"
import { ChatAnthropic } from "@langchain/anthropic";

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});

const response = await model.invoke("Reply with one sentence about Neon.");
console.log(response.text);
```

</CodeTabs>

### Gemini

`ChatGoogleGenerativeAI` sends requests to `<base>/gemini`. The Google SDK sends the key in an `x-goog-api-key` header, which the gateway doesn't read. The files also send the token as an `Authorization` header, which the gateway accepts:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="gemini.py"
import os

from langchain_google_genai import ChatGoogleGenerativeAI

token = os.environ["NEON_AI_GATEWAY_TOKEN"]

model = ChatGoogleGenerativeAI(
    model="gemini-3-8-flash",
    google_api_key=token,
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
    additional_headers={"Authorization": f"Bearer {token}"},
)

response = model.invoke("Reply with one sentence about Neon.")
print(response.text)
```

```typescript filename="gemini.ts"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

const token = process.env.NEON_AI_GATEWAY_TOKEN;

const model = new ChatGoogleGenerativeAI({
  model: "gemini-3-8-flash",
  apiKey: token,
  baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
  customHeaders: { Authorization: `Bearer ${token}` },
});

const response = await model.invoke("Reply with one sentence about Neon.");
console.log(response.text);
```

</CodeTabs>

## Check the connection

Run an agent with one tool to confirm the setup. The tool returns the first prime numbers, and the agent calls it when the prompt asks for primes. Create `agent.py` or `agent.ts` in your project folder:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="agent.py"
import os

from langchain.agents import create_agent
from langchain_anthropic import ChatAnthropic


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


model = ChatAnthropic(
    model="claude-sonnet-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    max_tokens=1024,
)

agent = create_agent(
    model=model,
    tools=[first_primes],
    system_prompt="You are a helpful assistant. Use your tools when they help.",
)

result = agent.invoke(
    {"messages": [{"role": "user", "content": "Get the first 10 prime numbers and list them."}]}
)
print(result["messages"][-1].content)
```

```typescript filename="agent.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { createAgent, tool } from "langchain";
import { z } from "zod";

const firstPrimes = tool(
  async ({ count }) => {
    const primes: number[] = [];
    for (let n = 2; primes.length < count; n++) {
      if (primes.every((p) => n % p !== 0)) primes.push(n);
    }
    return JSON.stringify(primes);
  },
  {
    name: "first_primes",
    description: "Return the first `count` prime numbers.",
    schema: z.object({ count: z.number().int() }),
  },
);

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});

const agent = createAgent({
  model,
  tools: [firstPrimes],
  systemPrompt: "You are a helpful assistant. Use your tools when they help.",
});

const result = await agent.invoke({
  messages: [{ role: "user", content: "Get the first 10 prime numbers and list them." }],
});
console.log(result.messages.at(-1)?.text);
```

</CodeTabs>

Run the Python file with `uv`, and run the TypeScript file with `tsx`:

```bash filename="Terminal"
uv run --env-file .env python agent.py
```

```bash filename="Terminal"
npx tsx --env-file=.env agent.ts
```

The reply lists the first 10 primes, from 2 to 29, as in the [Demo](#demo) tabs. The agent sends the tool result back to the model, which then writes the answer.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name       Principal Type  Scopes             Created At
nak_live_...                               langchain  user            ai_gateway:invoke  2026-12-09T19:02:11Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                   | Class in Python and TypeScript            | Endpoint                          |
| ---------------------------------------- | ----------------------------------------- | --------------------------------- |
| Claude                                   | `ChatAnthropic`                           | Anthropic Messages (`/anthropic`) |
| GPT                                      | `ChatOpenAI` with the Responses option on | OpenAI Responses (`/openai/v1`)   |
| Gemini, Kimi, GLM, Qwen, Grok, and Llama | `ChatOpenAI`                              | Chat Completions (`/v1`)          |

Gemini also works with `ChatGoogleGenerativeAI` on the Gemini endpoint, as shown in [Gemini](#gemini).

To use another model, change the `model` value in the class you use. Copy the model ID from the catalog, and take the context and output limits for each model from [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `langchain` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to `.env`. The list also shows revoked credentials, so if more than one has the name `langchain`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && awk -v t="$TOKEN" '/^NEON_AI_GATEWAY_TOKEN=/ {print "NEON_AI_GATEWAY_TOKEN=" t; next} {print}' .env > .env.new && mv .env.new .env && chmod 600 .env
```

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. The old token stops working as soon as you rotate, so restart any running program to read the new value from `.env`.

To stop LangChain from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the next model call raises an authentication error, such as `OpenAIAuthenticationError` in Python. To connect again, create a new credential as described in [Create a credential for LangChain](#create-a-credential-for-langchain).

</Steps>

## Stream the reply

Streaming sends the reply to your terminal as the model writes it. Pass `stream_mode="messages"` to `agent.stream` in Python, or `streamMode: "messages"` in TypeScript. The loop prints only model text, so the output of the tool doesn't appear in the reply:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="stream.py"
import os

from langchain.agents import create_agent
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessageChunk


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


model = ChatAnthropic(
    model="claude-sonnet-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    max_tokens=1024,
)

agent = create_agent(model=model, tools=[first_primes])

for chunk, _metadata in agent.stream(
    {"messages": [{"role": "user", "content": "Get the first 10 prime numbers and list them."}]},
    stream_mode="messages",
):
    if isinstance(chunk, AIMessageChunk) and chunk.text:
        print(chunk.text, end="", flush=True)
print()
```

```typescript filename="stream.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { AIMessageChunk } from "@langchain/core/messages";
import { createAgent, tool } from "langchain";
import { z } from "zod";

const firstPrimes = tool(
  async ({ count }) => {
    const primes: number[] = [];
    for (let n = 2; primes.length < count; n++) {
      if (primes.every((p) => n % p !== 0)) primes.push(n);
    }
    return JSON.stringify(primes);
  },
  {
    name: "first_primes",
    description: "Return the first `count` prime numbers.",
    schema: z.object({ count: z.number().int() }),
  },
);

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});

const agent = createAgent({ model, tools: [firstPrimes] });

const stream = await agent.stream(
  { messages: [{ role: "user", content: "Get the first 10 prime numbers and list them." }] },
  { streamMode: "messages" },
);
for await (const [chunk] of stream) {
  if (chunk instanceof AIMessageChunk && chunk.text) process.stdout.write(chunk.text);
}
console.log();
```

</CodeTabs>

## Get structured output

Structured output returns a typed object instead of text. In Python, pass a Pydantic class to `response_format`. In TypeScript, wrap the zod schema in `providerStrategy`, which asks the model for JSON that matches the schema without a tool call:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="structured.py"
import os

from langchain.agents import create_agent
from langchain_anthropic import ChatAnthropic
from pydantic import BaseModel, Field


class Primes(BaseModel):
    numbers: list[int] = Field(description="The prime numbers, in ascending order")
    count: int = Field(description="How many numbers are in the list")


model = ChatAnthropic(
    model="claude-sonnet-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    max_tokens=1024,
)

agent = create_agent(model=model, tools=[], response_format=Primes)

result = agent.invoke({"messages": [{"role": "user", "content": "List the first 5 prime numbers."}]})
print(result["structured_response"])
```

```typescript filename="structured.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { createAgent, providerStrategy } from "langchain";
import { z } from "zod";

const Primes = z.object({
  numbers: z.array(z.number()).describe("The prime numbers, in ascending order"),
  count: z.number().describe("How many numbers are in the list"),
});

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});

const agent = createAgent({ model, tools: [], responseFormat: providerStrategy(Primes) });

const result = await agent.invoke({
  messages: [{ role: "user", content: "List the first 5 prime numbers." }],
});
console.log(result.structuredResponse);
```

</CodeTabs>

The result has a `structured_response` field in Python and a `structuredResponse` field in TypeScript.

## Run an agent as a tool

A multi-agent setup gives a lead agent a tool that calls a second agent. The lead agent decides when to ask the math agent, and each agent sends its own model requests through the gateway:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="subagent.py"
import os

from langchain.agents import create_agent
from langchain.tools import tool
from langchain_anthropic import ChatAnthropic


def make_model() -> ChatAnthropic:
    return ChatAnthropic(
        model="claude-sonnet-5-5",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        max_tokens=1024,
    )


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


math_agent = create_agent(model=make_model(), tools=[first_primes], system_prompt="Answer math questions with the tools.")


@tool
def ask_math_agent(question: str) -> str:
    """Send a math question to the math agent and return its answer."""
    result = math_agent.invoke({"messages": [{"role": "user", "content": question}]})
    return result["messages"][-1].content


lead = create_agent(
    model=make_model(),
    tools=[ask_math_agent],
    system_prompt="You coordinate work. Send math questions to ask_math_agent.",
)

result = lead.invoke({"messages": [{"role": "user", "content": "List the first 5 primes using the math agent."}]})
print(result["messages"][-1].content)
```

```typescript filename="subagent.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { createAgent, tool } from "langchain";
import { z } from "zod";

const firstPrimes = tool(
  async ({ count }) => {
    const primes: number[] = [];
    for (let n = 2; primes.length < count; n++) {
      if (primes.every((p) => n % p !== 0)) primes.push(n);
    }
    return JSON.stringify(primes);
  },
  {
    name: "first_primes",
    description: "Return the first `count` prime numbers.",
    schema: z.object({ count: z.number().int() }),
  },
);

const makeModel = () =>
  new ChatAnthropic({
    model: "claude-sonnet-5-5",
    apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
    anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
    maxTokens: 1024,
  });

const mathAgent = createAgent({
  model: makeModel(),
  tools: [firstPrimes],
  systemPrompt: "Answer math questions with the tools.",
});

const askMathAgent = tool(
  async ({ question }) => {
    const result = await mathAgent.invoke({ messages: [{ role: "user", content: question }] });
    return result.messages.at(-1)?.text ?? "";
  },
  {
    name: "ask_math_agent",
    description: "Send a math question to the math agent and return its answer.",
    schema: z.object({ question: z.string() }),
  },
);

const lead = createAgent({
  model: makeModel(),
  tools: [askMathAgent],
  systemPrompt: "You coordinate work. Send math questions to ask_math_agent.",
});

const result = await lead.invoke({
  messages: [{ role: "user", content: "List the first 5 primes using the math agent." }],
});
console.log(result.messages.at(-1)?.text);
```

</CodeTabs>

## Call MCP tools

MCP tools come from a server that your program starts. The adapter in LangChain turns each tool on the server into a LangChain tool, and the agent sends the tool definitions with each model request. The example server checks whether a number is prime:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="mcp_server.py"
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("primes")


@mcp.tool()
def is_prime(n: int) -> bool:
    """Return True when `n` is a prime number."""
    if n < 2:
        return False
    return all(n % p for p in range(2, int(n**0.5) + 1))


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

```typescript filename="mcp-server.ts"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "primes", version: "1.0.0" });

server.registerTool(
  "is_prime",
  {
    description: "Return true when `n` is a prime number.",
    inputSchema: { n: z.number().int() },
  },
  async ({ n }) => {
    let prime = n >= 2;
    for (let d = 2; d * d <= n && prime; d++) if (n % d === 0) prime = false;
    return { content: [{ type: "text", text: String(prime) }] };
  },
);

await server.connect(new StdioServerTransport());
```

</CodeTabs>

Install the adapter and the MCP SDK in the same project. Python installs them with `uv`, and TypeScript installs them with npm:

<CodeTabs labels={["Python", "TypeScript"]}>

```bash filename="Terminal"
uv add langchain-mcp-adapters
```

```bash filename="Terminal"
npm install @langchain/mcp-adapters @modelcontextprotocol/sdk
```

</CodeTabs>

The agent starts the server as a subprocess and loads its tools before it runs:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="mcp_agent.py"
import asyncio
import os
import sys

from langchain.agents import create_agent
from langchain_anthropic import ChatAnthropic
from langchain_mcp_adapters.client import MultiServerMCPClient


async def main() -> None:
    client = MultiServerMCPClient(
        {
            "primes": {
                "transport": "stdio",
                "command": sys.executable,
                "args": ["mcp_server.py"],
            }
        }
    )
    tools = await client.get_tools()

    model = ChatAnthropic(
        model="claude-sonnet-5-5",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        max_tokens=1024,
    )
    agent = create_agent(model=model, tools=tools)

    result = await agent.ainvoke(
        {"messages": [{"role": "user", "content": "Is 221 a prime number? Use the tool."}]}
    )
    print(result["messages"][-1].content)


asyncio.run(main())
```

```typescript filename="mcp-agent.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { createAgent } from "langchain";

const client = new MultiServerMCPClient({
  primes: {
    transport: "stdio",
    command: process.execPath,
    args: ["--import", "tsx", "mcp-server.ts"],
  },
});
const tools = await client.getTools();

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});
const agent = createAgent({ model, tools });

const result = await agent.invoke({
  messages: [{ role: "user", content: "Is 221 a prime number? Use the tool." }],
});
console.log(result.messages.at(-1)?.text);
await client.close();
```

</CodeTabs>

## Store embeddings in Postgres on Neon

Embeddings turn text into vectors, and a vector store keeps them in a table that you can search by meaning. `OpenAIEmbeddings` sends the text to `<base>/v1/embeddings` with the `qwen3-embedding-0-6b` model, which returns 1024-dimensional vectors. The vector store writes them to Postgres through `pgvector`.

Add the connection string to `.env`, then install the Postgres packages. Python uses `langchain-postgres`, and TypeScript uses the `pgvector` store in `@langchain/community`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

<CodeTabs labels={["Python", "TypeScript"]}>

```bash filename="Terminal"
uv add langchain-postgres "psycopg[binary]"
```

```bash filename="Terminal"
npm install --legacy-peer-deps @langchain/community pg
```

</CodeTabs>

The `--legacy-peer-deps` flag skips a peer dependency check that stops npm with an `ERESOLVE` error, as the [troubleshooting](#troubleshooting) section describes.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="embeddings_pgvector.py"
import os

from langchain_core.documents import Document
from langchain_openai import OpenAIEmbeddings
from langchain_postgres import PGEngine, PGVectorStore

embeddings = OpenAIEmbeddings(
    model="qwen3-embedding-0-6b",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    check_embedding_ctx_length=False,
)

engine = PGEngine.from_connection_string(url=os.environ["DATABASE_URL"])
engine.init_vectorstore_table(
    table_name="docs",
    vector_size=1024,
    overwrite_existing=True,
)
store = PGVectorStore.create_sync(engine, embedding_service=embeddings, table_name="docs")

store.add_documents(
    [
        Document(page_content="Neon branches are copy-on-write copies of a database.", metadata={"topic": "branching"}),
        Document(page_content="Neon AI Gateway routes model requests with one credential.", metadata={"topic": "gateway"}),
        Document(page_content="pgvector stores embeddings in a vector column.", metadata={"topic": "pgvector"}),
    ]
)

for document in store.similarity_search("How do I call models with one token?", k=1):
    print(document.page_content)
```

```typescript filename="embeddings-pgvector.ts"
import { OpenAIEmbeddings } from "@langchain/openai";
import { PGVectorStore } from "@langchain/community/vectorstores/pgvector";
import { Document } from "@langchain/core/documents";

const embeddings = new OpenAIEmbeddings({
  model: "qwen3-embedding-0-6b",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  configuration: { baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1` },
  stripNewLines: true,
});

const store = await PGVectorStore.initialize(embeddings, {
  postgresConnectionOptions: { connectionString: process.env.DATABASE_URL },
  tableName: "docs_ts",
  columns: {
    idColumnName: "id",
    vectorColumnName: "embedding",
    contentColumnName: "content",
    metadataColumnName: "metadata",
  },
});

await store.addDocuments([
  new Document({ pageContent: "Neon branches are copy-on-write copies of a database.", metadata: { topic: "branching" } }),
  new Document({ pageContent: "Neon AI Gateway routes model requests with one credential.", metadata: { topic: "gateway" } }),
  new Document({ pageContent: "pgvector stores embeddings in a vector column.", metadata: { topic: "pgvector" } }),
]);

const [best] = await store.similaritySearch("How do I call models with one token?", 1);
console.log(best.pageContent);
await store.end();
```

</CodeTabs>

The Python example writes to a table named `docs`, and the TypeScript example writes to `docs_ts`, so running both leaves two separate tables.

## Save agent memory in Postgres on Neon

A LangGraph checkpointer saves the state of each conversation thread in Postgres. Pass the same `thread_id` to later calls, and the agent reads the earlier messages from the database. The `setup` call creates the checkpoint tables the first time it runs.

Install the checkpointer package in your project, using `langgraph-checkpoint-postgres` for Python and `@langchain/langgraph-checkpoint-postgres` for TypeScript:

<CodeTabs labels={["Python", "TypeScript"]}>

```bash filename="Terminal"
uv add langgraph-checkpoint-postgres "psycopg[binary]"
```

```bash filename="Terminal"
npm install --legacy-peer-deps @langchain/langgraph-checkpoint-postgres pg
```

</CodeTabs>

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="memory.py"
import os

from langchain.agents import create_agent
from langchain_anthropic import ChatAnthropic
from langgraph.checkpoint.postgres import PostgresSaver

model = ChatAnthropic(
    model="claude-sonnet-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    max_tokens=1024,
)

config = {"configurable": {"thread_id": "favorite-color"}}

with PostgresSaver.from_conn_string(os.environ["DATABASE_URL"]) as checkpointer:
    checkpointer.setup()
    agent = create_agent(model=model, tools=[], checkpointer=checkpointer, system_prompt="Be brief.")

    agent.invoke({"messages": [{"role": "user", "content": "My favorite color is teal. Remember it."}]}, config)
    result = agent.invoke({"messages": [{"role": "user", "content": "What is my favorite color? One word."}]}, config)
    print(result["messages"][-1].content)
```

```typescript filename="memory.ts"
import { ChatAnthropic } from "@langchain/anthropic";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { createAgent } from "langchain";

const model = new ChatAnthropic({
  model: "claude-sonnet-5-5",
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  anthropicApiUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
  maxTokens: 1024,
});

const checkpointer = PostgresSaver.fromConnString(process.env.DATABASE_URL);
await checkpointer.setup();

const agent = createAgent({
  model,
  tools: [],
  checkpointer,
  systemPrompt: "Be brief.",
});

const config = { configurable: { thread_id: "favorite-color-ts" } };
await agent.invoke({ messages: [{ role: "user", content: "My favorite color is teal. Remember it." }] }, config);
const result = await agent.invoke(
  { messages: [{ role: "user", content: "What is my favorite color? One word." }] },
  config,
);
console.log(result.messages.at(-1)?.text);
await checkpointer.end();
```

</CodeTabs>

The [LangGraph with Neon](/guides/langgraph-neon) guide builds a full agent on Postgres and goes further into the graph structure.

## Run LangChain in scripts and CI

Scripts read the same two variables from the environment, so a CI job doesn't need a `.env` file. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN` and set `NEON_AI_GATEWAY_BASE_URL` in the job. Then run the script:

```bash filename="ci/run-agent.sh"
#!/bin/sh
set -eu
uv run python agent.py
```

For TypeScript, run `npx tsx agent.ts` in the same job.

## Usage limits

Each request includes the messages and tool definitions, so each step of a long agent run sends more input. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request goes over a limit, the gateway returns `429`. Set `max_retries` on the model class to control how many times LangChain retries the request.

## Troubleshooting

<details>
<summary>Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token is revoked, or the program read a token that isn't valid. Run `neon credentials list` to check the `langchain` credential, then rotate or create one as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>OpenAIModelNotFoundError: Error code: 404</summary>

This happens with a GPT model on the Chat Completions base URL when the request includes tools. LangChain sends GPT-6 models with tools to the Responses API, and the Chat Completions base URL doesn't serve that path. Use `use_responses_api=True` with the `/openai/v1` base URL for GPT models, as in [OpenAI Responses](#openai-responses).

</details>

<details>
<summary>ERESOLVE unable to resolve dependency tree</summary>

npm stops on this error when you install `@langchain/community` without the `--legacy-peer-deps` flag. Install it with `npm install --legacy-peer-deps @langchain/community pg`, as shown in [Store embeddings in Postgres on Neon](#store-embeddings-in-postgres-on-neon).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI, Anthropic, or Google account to use LangChain with Neon AI Gateway?">
No. The token in `.env` authenticates each request to the gateway, and the gateway bills the usage to your Neon AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Does LangChain send traces to LangSmith?">
No, not in these examples. LangChain sends traces to LangSmith only when you set `LANGSMITH_TRACING` to `true` and provide a LangSmith API key. The guide doesn't set either one, so tracing stays off.
</FaqItem>

<FaqItem question="Which class should I use for each model?">
Use `ChatAnthropic` for Claude, `ChatOpenAI` with the Responses option for GPT, and `ChatOpenAI` for the other families in the table. `ChatGoogleGenerativeAI` works for Gemini on its own endpoint.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references.
- Read the [Embeddings](/docs/ai-gateway/embeddings) reference for the models that the embeddings example uses.
- Read the [LangChain documentation](https://docs.langchain.com/oss/python/langchain/overview) for the rest of the agent API.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
