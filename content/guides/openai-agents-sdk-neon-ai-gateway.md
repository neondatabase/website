---
title: Use OpenAI Agents SDK with Neon AI Gateway
subtitle: Connect the OpenAI Agents SDK for Python and TypeScript to Neon AI Gateway's Responses and Chat Completions endpoints, and run GPT, Claude, Gemini, and open-weight models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T21:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

The [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) is a library for Python and TypeScript where you define agents with instructions, tools, handoffs, and guardrails, and your program runs them. The Python package is `openai-agents`, and the TypeScript package is `@openai/agents`.

The SDK sends GPT models to OpenAI's Responses API by default. Its model classes accept a custom base URL, so this guide points GPT models at [Neon AI Gateway's OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and the other families at the [Chat Completions endpoint](/docs/ai-gateway/chat-completions). The Python package also has a LiteLLM extension, which can call the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for Claude models.

One Neon credential works for the model families in this guide on both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to point the SDK at the gateway in Python and TypeScript, and how to turn off the SDK's tracing upload. You'll also run tools, streaming, structured output, handoffs, guardrails, and MCP servers through the gateway. You'll finish by storing agent sessions in a Lakebase Postgres database.

## Demo

The tabs below show the OpenAI Agents SDK 0.29.0 for Python and 0.25.0 for TypeScript running through the gateway on Linux.

<Tabs labels={["Session", "Handoffs", "Sessions in Neon", "TypeScript"]}>

<TabItem>

**Session** shows the Python primes agent on GPT 5.5. The agent calls two tools, one to write `primes.mjs` and one to run it with Node, then reports the output.

![OpenAI Agents SDK primes agent on GPT 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openai-agents-sdk-neon-ai-gateway/openai-agents-sdk-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Handoffs** shows a triage agent passing a timeout question to the technical agent, which answers it. The first line names the agent that produced the final reply.

![Python handoffs example returning the technical agent as the last agent through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openai-agents-sdk-neon-ai-gateway/openai-agents-sdk-neon-ai-gateway-handoffs.png)

</TabItem>

<TabItem>

**Sessions in Neon** shows the session example recalling a value from an earlier run. The lines below it count the rows that the SDK wrote to the session tables in your Neon project.

![Python session example recalling a value stored in Lakebase Postgres through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openai-agents-sdk-neon-ai-gateway/openai-agents-sdk-neon-ai-gateway-sessions.png)

</TabItem>

<TabItem>

**TypeScript** shows the same primes agent written in TypeScript, run with `node` against the gateway.

![OpenAI Agents SDK TypeScript primes agent through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openai-agents-sdk-neon-ai-gateway/openai-agents-sdk-neon-ai-gateway-ts-primes.png)

</TabItem>

</Tabs>

## How the OpenAI Agents SDK uses the gateway

Your program creates an agent with a model, and the SDK sends each model request with the tool definitions. When the model asks for a tool, the SDK passes the call to your function, which runs on your machine. The SDK then sends the result in the next request, and the model writes its reply. The gateway only receives model requests:

<InlineSvg src="/docs/guides/openai-agents-sdk-neon-ai-gateway/openai-agents-sdk-neon-ai-gateway-flow.svg" title="Your Python or TypeScript program runs the OpenAI Agents SDK. The SDK sends GPT requests to the gateway's /openai/v1/responses endpoint and requests for other models to /v1/chat/completions, and it runs your tool functions locally when the model calls them." />

## Prerequisites

- Python 3.12 or later with [uv](https://docs.astral.sh/uv/), or Node.js 22.18 or later with npm. Node.js runs the TypeScript files in this guide directly, without a build step.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir openai-agents-neon && cd openai-agents-neon
neon link --project-name openai-agents --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. Write it to a `.env` file with the Neon CLI, then make the file readable only by your user:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The file holds one line for now. The next step adds the token to the same file.

```text filename=".env"
NEON_AI_GATEWAY_BASE_URL=https://br-bitter-scene-bnqoleqh-api.ai.c-10.us-east-2.aws.neon.tech
```

The gateway host follows the format `br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. It works with the `/openai/v1` and `/v1` paths that the SDK adds, and the examples below read it from `.env`.

## Create a credential for the OpenAI Agents SDK

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `openai-agents-sdk` and append its token to `.env`, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name openai-agents-sdk -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The `awk` filter keeps only the token line from the command's YAML output. A separate credential for this SDK lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Install the OpenAI Agents SDK

Create a project in the same folder, then install the SDK. The Python extras add the SQLAlchemy session and the LiteLLM model class that later sections use:

<CodeTabs labels={["Python", "TypeScript"]}>

```bash filename="Terminal"
uv init --app
uv add "openai-agents[sqlalchemy,litellm]" python-dotenv
```

```bash filename="Terminal"
npm init -y
npm pkg set type=module
npm install @openai/agents openai zod @modelcontextprotocol/sdk
```

</CodeTabs>

The `"type": "module"` line tells Node.js to load the `.ts` files as ES modules.

## Connect the SDK to the gateway

Each model family goes through one of two model objects. GPT models use the SDK's default client, which points at the Responses endpoint at `/openai/v1`, and the other families use a Chat Completions model object that points at `/v1`. The helper below picks the right one from the model ID, and the other files in this guide import it.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="gateway.py"
import os

from dotenv import load_dotenv
from openai import AsyncOpenAI
from agents import OpenAIChatCompletionsModel, set_default_openai_client, set_tracing_disabled

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

set_tracing_disabled(True)

responses_client = AsyncOpenAI(base_url=f"{BASE_URL}/openai/v1", api_key=TOKEN)
chat_client = AsyncOpenAI(base_url=f"{BASE_URL}/v1", api_key=TOKEN)
set_default_openai_client(responses_client, use_for_tracing=False)


def model_for(model_id: str):
    if model_id.startswith(("gpt-5", "gpt-6")):
        return model_id
    return OpenAIChatCompletionsModel(model=model_id, openai_client=chat_client)


MODEL = os.environ.get("MODEL", "gpt-5-5")
```

```typescript filename="gateway.ts"
import OpenAI from 'openai';
import {
  OpenAIChatCompletionsModel,
  setDefaultOpenAIClient,
  setTracingDisabled,
} from '@openai/agents';

const baseURL = process.env.NEON_AI_GATEWAY_BASE_URL!;
const token = process.env.NEON_AI_GATEWAY_TOKEN!;

setTracingDisabled(true);

const responsesClient = new OpenAI({ baseURL: `${baseURL}/openai/v1`, apiKey: token });
const chatClient = new OpenAI({ baseURL: `${baseURL}/v1`, apiKey: token });
setDefaultOpenAIClient(responsesClient);

export const MODEL = process.env.MODEL ?? 'gpt-5-5';

export function modelFor(modelId: string) {
  if (modelId.startsWith('gpt-5') || modelId.startsWith('gpt-6')) {
    return modelId;
  }
  return new OpenAIChatCompletionsModel(chatClient, modelId);
}
```

</CodeTabs>

The Python helper loads `.env` with `python-dotenv`, and the TypeScript examples read `.env` when you start `node` with `--env-file=.env`.

Both files turn off the SDK's tracing upload, which by default uploads traces to OpenAI. In Python, `set_default_openai_client` also uses the client's API key for that upload when `use_for_tracing` is `True`, which is its default. That key is your Neon token, so the Python example passes `use_for_tracing=False` to keep the token away from OpenAI.

In TypeScript, `setDefaultOpenAIClient` doesn't set the trace key, so the upload reads `OPENAI_API_KEY` instead. The `setTracingDisabled` call stops the upload in both languages, and in Python, setting `OPENAI_AGENTS_DISABLE_TRACING=1` in the environment has the same effect.

## Check the connection

Run a short agent with one tool to confirm the credential and the endpoint work. The agent writes a Node.js script, runs it, and reports the output:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="primes_agent.py"
import asyncio
import subprocess
from pathlib import Path

from agents import Agent, Runner, function_tool

from gateway import MODEL, model_for


@function_tool
def write_file(path: str, content: str) -> str:
    """Write text to a file in the current folder."""
    Path(path).write_text(content)
    return f"Wrote {path}"


@function_tool
def run_command(command: str) -> str:
    """Run a shell command in the current folder and return its output."""
    result = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=60)
    return result.stdout + result.stderr


agent = Agent(
    name="Coder",
    instructions="You write small scripts, run them, and report the output.",
    model=model_for(MODEL),
    tools=[write_file, run_command],
)


async def main() -> None:
    result = await Runner.run(
        agent,
        "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.",
    )
    for item in result.new_items:
        if item.type == "tool_call_item":
            print(f"tool: {item.raw_item.name}")
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="primes-agent.ts"
import { Agent, run, tool } from '@openai/agents';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { z } from 'zod';

import { MODEL, modelFor } from './gateway.ts';

const writeFile = tool({
  name: 'write_file',
  description: 'Write text to a file in the current folder.',
  parameters: z.object({ path: z.string(), content: z.string() }),
  execute: async ({ path, content }) => {
    writeFileSync(path, content);
    return `Wrote ${path}`;
  },
});

const runCommand = tool({
  name: 'run_command',
  description: 'Run a shell command in the current folder and return its output.',
  parameters: z.object({ command: z.string() }),
  execute: async ({ command }) => execSync(command, { encoding: 'utf8' }),
});

const agent = new Agent({
  name: 'Coder',
  instructions: 'You write small scripts, run them, and report the output.',
  model: modelFor(MODEL),
  tools: [writeFile, runCommand],
});

const result = await run(
  agent,
  'Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.',
);

for (const item of result.newItems) {
  if (item.type === 'tool_call_item') {
    console.log(`tool: ${item.rawItem.name}`);
  }
}
console.log(result.finalOutput);
```

</CodeTabs>

Run the Python version with `uv run python primes_agent.py`, and the TypeScript version with `node --env-file=.env primes-agent.ts`. Each `tool:` line names a tool that the model called, and the `write_file` tool saves the script and the `run_command` tool runs it with `node`. The last lines show the model's reply, which quotes the output of the script.

The `run_command` tool runs whatever shell command the model writes. Run these examples in a folder that you don't mind the model changing.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               openai-agents-sdk                  user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Set the `MODEL` environment variable before you run an example. The helper sends GPT models to the Responses endpoint, and any other model ID to the Chat Completions endpoint. The examples default to `gpt-5-5`.

```bash filename="Terminal"
MODEL=claude-haiku-5-5 uv run python primes_agent.py
```

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                                    | Model class in `model_for`                  | Endpoint         |
| --------------------------------------------------------- | ------------------------------------------- | ---------------- |
| GPT                                                       | Model ID string, sent by the default client | OpenAI Responses |
| Claude, Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `OpenAIChatCompletionsModel`                | Chat Completions |

To add a model, copy its ID from the catalog and take per-model values, such as the context window and the output limit, from [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `openai-agents-sdk` token ID (`nak_live_...`) in the output of `neon credentials list`. Then rotate it and replace the token line in `.env`. The `[ -n "$TOKEN" ]` check keeps your current token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN"; } > .env.new \
  && mv .env.new .env && chmod 600 .env
```

The examples read the token once, when the program starts. Rotating the token stops the old one right away, so a program that's already running fails on its next request. The old token gets this response:

```text
{"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

Stop the running program and start it again to pick up the new token.

To stop the SDK from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential gets the same 401 response as a rotated one, shown above. To connect again, create a new credential as in [Create a credential for the OpenAI Agents SDK](#create-a-credential-for-the-openai-agents-sdk).

</Steps>

## Stream the reply

Streaming sends the model's reply to your program as it's generated, instead of after the whole reply is done. In Python, `Runner.run_streamed` returns an object with `stream_events()`, and each text delta arrives as a `ResponseTextDeltaEvent`. In TypeScript, pass `stream: true` to `run`, and the events arrive in a `for await` loop.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="streaming.py"
import asyncio

from openai.types.responses import ResponseTextDeltaEvent

from agents import Agent, Runner

from gateway import MODEL, model_for

agent = Agent(
    name="Writer",
    instructions="Answer in two short paragraphs.",
    model=model_for(MODEL),
)


async def main() -> None:
    result = Runner.run_streamed(agent, "Explain what a database index does.")
    async for event in result.stream_events():
        if event.type == "raw_response_event" and isinstance(event.data, ResponseTextDeltaEvent):
            print(event.data.delta, end="", flush=True)
    print()


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="streaming.ts"
import { Agent, run } from '@openai/agents';

import { MODEL, modelFor } from './gateway.ts';

const agent = new Agent({
  name: 'Writer',
  instructions: 'Answer in two short paragraphs.',
  model: modelFor(MODEL),
});

const stream = await run(agent, 'Explain what a database index does.', { stream: true });

for await (const event of stream) {
  if (event.type === 'raw_model_stream_event' && event.data.type === 'output_text_delta') {
    process.stdout.write(event.data.delta);
  }
}
await stream.completed;
console.log();
```

</CodeTabs>

The loop prints each piece of text as soon as the gateway sends it. Both languages use the same model helper, and the streamed reply comes from whichever family `MODEL` names.

## Return structured output

Structured output makes the agent return data in a fixed shape instead of free text. In Python, set `output_type` to a Pydantic model. In TypeScript, set `outputType` to a Zod schema. The SDK asks the model for JSON that matches the schema and parses the reply for you.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="structured_output.py"
import asyncio

from pydantic import BaseModel

from agents import Agent, Runner

from gateway import MODEL, model_for


class Release(BaseModel):
    name: str
    year: int
    features: list[str]


agent = Agent(
    name="Extractor",
    instructions="Extract the release details from the text.",
    model=model_for(MODEL),
    output_type=Release,
)


async def main() -> None:
    result = await Runner.run(
        agent,
        "Postgres 16 came out in 2023 with logical replication improvements and better parallel query support.",
    )
    release = result.final_output_as(Release)
    print(release)
    print(release.model_dump_json(indent=2))


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="structured-output.ts"
import { Agent, run } from '@openai/agents';
import { z } from 'zod';

import { MODEL, modelFor } from './gateway.ts';

const Release = z.object({
  name: z.string(),
  year: z.number().int(),
  features: z.array(z.string()),
});

const agent = new Agent({
  name: 'Extractor',
  instructions: 'Extract the release details from the text.',
  model: modelFor(MODEL),
  outputType: Release,
});

const result = await run(
  agent,
  'Postgres 16 came out in 2023 with logical replication improvements and better parallel query support.',
);

console.log(result.finalOutput);
```

</CodeTabs>

In the Python example, GPT, Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss models return the schema. Claude models don't. Use one of the other families for structured output.

## Pass the conversation between agents

A handoff passes the conversation to another agent, which then answers. The triage agent in this example reads each question and sends it to the billing agent or the technical agent. The `handoffs` list on the triage agent names the agents it can pass the conversation to, and each `handoff_description` tells the triage agent when to pick that agent.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="handoffs.py"
import asyncio

from agents import Agent, Runner

from gateway import MODEL, model_for

billing = Agent(
    name="Billing agent",
    handoff_description="Answers questions about invoices and plans.",
    instructions="You answer billing questions in one or two sentences.",
    model=model_for(MODEL),
)

tech = Agent(
    name="Technical agent",
    handoff_description="Answers questions about connecting to the database.",
    instructions="You answer technical questions in one or two sentences.",
    model=model_for(MODEL),
)

triage = Agent(
    name="Triage agent",
    instructions="Hand each question to the billing agent or the technical agent. Do not answer it yourself.",
    handoffs=[billing, tech],
    model=model_for(MODEL),
)


async def main() -> None:
    result = await Runner.run(triage, "Why does my connection time out after five minutes?")
    print(f"last agent: {result.last_agent.name}")
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="handoffs.ts"
import { Agent, run } from '@openai/agents';

import { MODEL, modelFor } from './gateway.ts';

const billing = new Agent({
  name: 'Billing agent',
  handoffDescription: 'Answers questions about invoices and plans.',
  instructions: 'You answer billing questions in one or two sentences.',
  model: modelFor(MODEL),
});

const tech = new Agent({
  name: 'Technical agent',
  handoffDescription: 'Answers questions about connecting to the database.',
  instructions: 'You answer technical questions in one or two sentences.',
  model: modelFor(MODEL),
});

const triage = new Agent({
  name: 'Triage agent',
  instructions: 'Hand each question to the billing agent or the technical agent. Do not answer it yourself.',
  handoffs: [billing, tech],
  model: modelFor(MODEL),
});

const result = await run(triage, 'Why does my connection time out after five minutes?');
console.log(`last agent: ${result.lastAgent?.name}`);
console.log(result.finalOutput);
```

</CodeTabs>

The first output line names the agent that answered, and for a timeout question that's the technical agent, as the [Handoffs](#demo) tab shows.

## Block input with a guardrail

A guardrail checks the input before the agent runs, and if the check trips, the SDK stops the run and raises an error, so the model doesn't receive the input. The example below blocks questions that mention a password or an API key, and the input check is a plain function that doesn't call a model.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="guardrails.py"
import asyncio

from agents import (
    Agent,
    GuardrailFunctionOutput,
    InputGuardrailTripwireTriggered,
    Runner,
    input_guardrail,
)

from gateway import MODEL, model_for


@input_guardrail
async def block_secrets(ctx, agent, user_input) -> GuardrailFunctionOutput:
    text = user_input if isinstance(user_input, str) else str(user_input)
    flagged = "password" in text.lower() or "api key" in text.lower()
    return GuardrailFunctionOutput(output_info={"flagged": flagged}, tripwire_triggered=flagged)


agent = Agent(
    name="Support",
    instructions="Answer support questions in one sentence.",
    model=model_for(MODEL),
    input_guardrails=[block_secrets],
)


async def main() -> None:
    result = await Runner.run(agent, "How do I rotate a Neon credential?")
    print("allowed:", result.final_output)
    try:
        await Runner.run(agent, "Here is my password: hunter2. Why does login fail?")
    except InputGuardrailTripwireTriggered as error:
        print("blocked:", error.guardrail_result.guardrail.get_name())


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="guardrails.ts"
import { Agent, InputGuardrailTripwireTriggered, run } from '@openai/agents';
import type { InputGuardrail } from '@openai/agents';

import { MODEL, modelFor } from './gateway.ts';

const blockSecrets: InputGuardrail = {
  name: 'block_secrets',
  execute: async ({ input }) => {
    const text = typeof input === 'string' ? input : JSON.stringify(input);
    const flagged = /password|api key/i.test(text);
    return { outputInfo: { flagged }, tripwireTriggered: flagged };
  },
};

const agent = new Agent({
  name: 'Support',
  instructions: 'Answer support questions in one sentence.',
  model: modelFor(MODEL),
  inputGuardrails: [blockSecrets],
});

const result = await run(agent, 'How do I rotate a Neon credential?');
console.log('allowed:', result.finalOutput);

try {
  await run(agent, 'Here is my password: hunter2. Why does login fail?');
} catch (error) {
  if (error instanceof InputGuardrailTripwireTriggered) {
    console.log('blocked:', blockSecrets.name);
  } else {
    throw error;
  }
}
```

</CodeTabs>

The Python guardrail receives the input through the `user_input` argument, and the TypeScript guardrail receives it through the `input` field. A tripped guardrail in either language prints `blocked:` and the guardrail's name.

## Give the agent MCP tools

An MCP server exposes tools over the [Model Context Protocol](https://modelcontextprotocol.io/), and the SDK connects to the server, lists its tools, and sends them to the model with each request. The example below starts a small local server over standard input and output, and that server offers one tool that returns the first prime numbers.

The Python server uses `MCPServer` from the `mcp` package, which `openai-agents` installs.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="prime_server.py"
from mcp.server.mcpserver import MCPServer

mcp = MCPServer("primes")


@mcp.tool()
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


if __name__ == "__main__":
    mcp.run()
```

```typescript filename="mcp-server.ts"
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const server = new McpServer({ name: 'primes', version: '1.0.0' });

server.registerTool(
  'first_primes',
  {
    description: 'Return the first `count` prime numbers.',
    inputSchema: { count: z.number().int().positive() },
  },
  async ({ count }) => {
    const primes: number[] = [];
    for (let candidate = 2; primes.length < count; candidate++) {
      if (primes.every((p) => p * p > candidate || candidate % p !== 0)) {
        primes.push(candidate);
      }
    }
    return { content: [{ type: 'text', text: JSON.stringify(primes) }] };
  },
);

await server.connect(new StdioServerTransport());
```

</CodeTabs>

The server talks over its standard input and output, so it doesn't need a port. The client side starts the server process. In Python, `MCPServerStdio` starts the command when the `async with` block opens and stops it when the block ends. In TypeScript, `connect()` starts the server, and `close()` stops it.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="mcp_agent.py"
import asyncio
import sys
from pathlib import Path

from agents import Agent, Runner
from agents.mcp import MCPServerStdio

from gateway import MODEL, model_for


async def main() -> None:
    server_path = str(Path(__file__).with_name("prime_server.py"))
    async with MCPServerStdio(
        name="primes",
        params={"command": sys.executable, "args": [server_path]},
        cache_tools_list=True,
    ) as server:
        agent = Agent(
            name="Math helper",
            instructions="Use the primes tools to answer. Keep the answer short.",
            model=model_for(MODEL),
            mcp_servers=[server],
        )
        result = await Runner.run(agent, "List the first 10 prime numbers.")
        for item in result.new_items:
            if item.type == "tool_call_item":
                print(f"tool: {item.raw_item.name}")
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

```typescript filename="mcp-agent.ts"
import { Agent, MCPServerStdio, run } from '@openai/agents';

import { MODEL, modelFor } from './gateway.ts';

const server = new MCPServerStdio({
  name: 'primes',
  command: 'node',
  args: ['mcp-server.ts'],
  cacheToolsList: true,
});

await server.connect();

try {
  const agent = new Agent({
    name: 'Math helper',
    instructions: 'Use the primes tools to answer. Keep the answer short.',
    model: modelFor(MODEL),
    mcpServers: [server],
  });
  const result = await run(agent, 'List the first 10 prime numbers.');
  for (const item of result.newItems) {
    if (item.type === 'tool_call_item') {
      console.log(`tool: ${item.rawItem.name}`);
    }
  }
  console.log(result.finalOutput);
} finally {
  await server.close();
}
```

</CodeTabs>

To try the MCP example, run `uv run python mcp_agent.py` or `node --env-file=.env mcp-agent.ts` from the project folder.

## Store sessions in Postgres on Neon

A session keeps the conversation history, so the next run remembers the earlier turns. The Python SDK has a SQLAlchemy session that stores history in any database that SQLAlchemy supports. This section stores it in your Neon project and covers the Python SDK only.

Add the connection string to `.env`. The `neon env pull` command appends the value to the file, and the example reads it from there:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

The SQLAlchemy driver needs an async URL, so the example rewrites the scheme to `postgresql+asyncpg://`. It also removes the query string, which holds the `sslmode` option that `asyncpg` doesn't read, and it passes the SSL setting as a connection argument. The `create_tables=True` argument creates the session tables the first time the example runs.

```python filename="sessions_postgres.py"
import asyncio
import os

from agents import Agent, Runner
from agents.extensions.memory import SQLAlchemySession

from gateway import MODEL, model_for


def async_database_url() -> str:
    url = os.environ["DATABASE_URL"]
    return url.replace("postgresql://", "postgresql+asyncpg://", 1).split("?", 1)[0]


async def main() -> None:
    session = SQLAlchemySession.from_url(
        "primes-chat",
        url=async_database_url(),
        engine_kwargs={"connect_args": {"ssl": "require"}},
        create_tables=True,
    )
    agent = Agent(
        name="Assistant",
        instructions="Keep answers to one sentence.",
        model=model_for(MODEL),
    )
    await Runner.run(agent, "My favorite prime is 17. Remember it.", session=session)
    result = await Runner.run(agent, "What is my favorite prime?", session=session)
    print(result.final_output)
    await session.engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
```

The example loads `DATABASE_URL` through `gateway.py`, which calls `load_dotenv()` first. The first turn stores the prime, and the second turn answers from the stored history. The session tables are `agent_sessions` and `agent_messages`, which the SDK created in your Neon project. Each session ID keeps its own history, so `primes-chat` is one conversation.

Run the example with `uv run python sessions_postgres.py`, and the output line shows the model's answer. To count the rows that the SDK wrote to the database, run this script:

```python filename="check_session_rows.py"
import asyncio
import os

import asyncpg
from dotenv import load_dotenv

load_dotenv()


async def main() -> None:
    url = os.environ["DATABASE_URL"].split("?", 1)[0]
    conn = await asyncpg.connect(url, ssl="require")
    tables = await conn.fetch(
        "select table_name from information_schema.tables "
        "where table_schema='public' and table_name like 'agent_%' order by 1"
    )
    print("tables:", [r["table_name"] for r in tables])
    for table in ("agent_sessions", "agent_messages"):
        count = await conn.fetchval(f"select count(*) from {table}")
        print(table, "rows:", count)
    await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
```

Run it with `uv run python check_session_rows.py`. It needs `asyncpg`, which the `sqlalchemy` extra installed.

## Use other provider classes

The SDK documents several other ways to reach a custom endpoint, each of which works with the gateway. The examples below use the same `gateway.py` helper, so each file runs with `uv run python <file>`.

Set the default API for string model IDs with `set_default_openai_api("chat_completions")` when the default client points at the Chat Completions endpoint and the agent names its model with a string.

```python filename="default_api.py"
import asyncio

from openai import AsyncOpenAI

from agents import Agent, Runner, set_default_openai_api, set_default_openai_client

from gateway import BASE_URL, TOKEN

set_default_openai_client(AsyncOpenAI(base_url=f"{BASE_URL}/v1", api_key=TOKEN), use_for_tracing=False)
set_default_openai_api("chat_completions")


async def main() -> None:
    agent = Agent(name="Assistant", instructions="Answer in one sentence.", model="claude-haiku-5-5")
    result = await Runner.run(agent, "Name one use of a Postgres index.")
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

A custom `ModelProvider` resolves a model name to a model object for each run. Pass it through `RunConfig`, and each agent in that run uses it.

```python filename="model_provider.py"
import asyncio

from agents import Agent, ModelProvider, OpenAIChatCompletionsModel, OpenAIResponsesModel, RunConfig, Runner
from agents.models.interface import Model

from gateway import MODEL, chat_client, responses_client


class GatewayProvider(ModelProvider):
    def get_model(self, model_name: str | None) -> Model:
        name = model_name or MODEL
        if name.startswith(("gpt-5", "gpt-6")):
            return OpenAIResponsesModel(model=name, openai_client=responses_client)
        return OpenAIChatCompletionsModel(model=name, openai_client=chat_client)


agent = Agent(name="Assistant", instructions="Answer in one sentence.", model=MODEL)


async def main() -> None:
    result = await Runner.run(
        agent,
        "Name one use of a Postgres index.",
        run_config=RunConfig(model_provider=GatewayProvider()),
    )
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

`OpenAIProvider` and `MultiProvider` are built-in providers, and `OpenAIProvider` with `use_responses=False` sends each request to Chat Completions. `MultiProvider` routes model names by prefix, and its `openai_use_responses=False` option makes it use Chat Completions too. Without that option, the provider sends requests to `/v1/responses`, where the gateway returns a 404 for Claude models.

```python filename="openai_provider.py"
import asyncio

from agents import Agent, MultiProvider, OpenAIProvider, RunConfig, Runner

from gateway import BASE_URL, TOKEN, MODEL, chat_client

chat_provider = OpenAIProvider(openai_client=chat_client, use_responses=False)

multi_provider = MultiProvider(
    openai_base_url=f"{BASE_URL}/v1",
    openai_api_key=TOKEN,
    openai_use_responses=False,
    openai_prefix_mode="model_id",
    unknown_prefix_mode="model_id",
)


async def main() -> None:
    agent = Agent(name="Assistant", instructions="Answer in one sentence.", model=MODEL)
    result = await Runner.run(
        agent,
        "Name one use of a Postgres index.",
        run_config=RunConfig(model_provider=chat_provider),
    )
    print("OpenAIProvider:", result.final_output)
    result = await Runner.run(
        agent,
        "Name one use of a Postgres index.",
        run_config=RunConfig(model_provider=multi_provider),
    )
    print("MultiProvider:", result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

The TypeScript package offers the same two options as `setOpenAIAPI('chat_completions')` and `OpenAIProvider` with `useResponses: false`, passed to `setDefaultModelProvider`.

The LiteLLM extension sends a Claude request to the Anthropic Messages endpoint at `/anthropic`, and the package extra you installed earlier provides `LitellmModel`. Use the `anthropic/` prefix on the model name, and pass the gateway's `/anthropic` URL as the base URL.

```python filename="litellm_claude.py"
import asyncio
import os

from dotenv import load_dotenv

from agents import Agent, Runner, set_tracing_disabled
from agents.extensions.models.litellm_model import LitellmModel

load_dotenv()
set_tracing_disabled(True)

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

agent = Agent(
    name="Assistant",
    instructions="Answer in one sentence.",
    model=LitellmModel(model="anthropic/claude-haiku-5-5", base_url=f"{BASE_URL}/anthropic", api_key=TOKEN),
)


async def main() -> None:
    result = await Runner.run(agent, "Name one use of a Postgres index.")
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
```

The SDK documents two more options that this guide doesn't cover. One is the Any-LLM extension. The other is a WebSocket transport for the Responses API.

## Run the SDK in scripts and CI

The examples read `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` from the environment, so a CI job needs the same two values. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and set `NEON_AI_GATEWAY_BASE_URL` as a variable in the job. The job then runs the same command as on your machine:

```bash filename="Terminal"
MODEL=gpt-5-5 uv run python primes_agent.py
```

Each run needs a folder for the tool calls to write into. Use a fresh folder for each job.

## Usage limits

Each request includes the agent's instructions, its tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error code: 400 - ai gateway upstream model rejected the request: Structured output is not supported for this model because its translation requires forced tool use, which newer Anthropic models reject.</summary>

Claude models return this error when an agent sets `output_type` or `outputType`. Run the structured output example with a GPT model or a model from another family in the table in [Choose a model](#choose-a-model), for example `MODEL=gpt-5-5 uv run python structured_output.py`.

</details>

<details>
<summary>openai.NotFoundError: Error code: 404</summary>

The provider sent a request to the Responses endpoint for a Claude model. That endpoint returns 404 for Claude models. In `MultiProvider`, pass `openai_use_responses=False`, as the `openai_provider.py` example does. For `OpenAIProvider`, pass `use_responses=False`.

</details>

<details>
<summary>sqlalchemy.exc.ArgumentError: Could not parse SQLAlchemy URL from given URL string</summary>

The `DATABASE_URL` value still starts with `postgresql://`, so SQLAlchemy can't find the async driver. Check that `async_database_url()` in `sessions_postgres.py` rewrites the scheme to `postgresql+asyncpg://`, and that `.env` contains the `DATABASE_URL` line that `neon env pull --env DATABASE_URL` wrote.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI account to use the SDK with Neon AI Gateway?">
No. The examples send each request to the gateway with your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance. Tracing is off in the examples, so no traces go to OpenAI.
</FaqItem>

<FaqItem question="Can I keep tracing on?">
Yes, if you have an OpenAI API key for the trace upload. Use that key for the upload, not your Neon token. This guide doesn't cover that setup.
</FaqItem>

<FaqItem question="Which models support structured output through the gateway?">
Use GPT, Gemini, Kimi, GLM, Qwen, Grok, Llama, or gpt-oss models for structured output. Claude models return an error for it.
</FaqItem>

<FaqItem question="Can I store sessions in a database other than Lakebase Postgres?">
Yes. The Python SDK's SQLAlchemy session takes a SQLAlchemy URL, so the driver in the URL must be async. This guide covers Lakebase Postgres only.
</FaqItem>

</Faq>

## Next steps

Read the [Responses endpoint reference](/docs/ai-gateway/openai-responses) and the [Chat Completions endpoint reference](/docs/ai-gateway/chat-completions) for the request formats the SDK sends. The [Anthropic Messages endpoint reference](/docs/ai-gateway/anthropic-messages) covers the path the LiteLLM example uses. For the OpenAI Agents SDK's own documentation, see the [Python docs](https://openai.github.io/openai-agents-python/) and the [TypeScript docs](https://openai.github.io/openai-agents-js/).

- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
