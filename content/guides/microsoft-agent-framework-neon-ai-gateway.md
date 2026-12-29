---
title: Use Microsoft Agent Framework with Neon AI Gateway
subtitle: Connect Microsoft Agent Framework's Python clients to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T08:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Microsoft Agent Framework](https://github.com/microsoft/agent-framework) is a Python and .NET library for building agents. You write a small program, create an `Agent` with a model client and a few tool functions, and the library sends each model request for you. Each client class in the Python package sends requests to one provider API. `OpenAIChatCompletionClient` sends Chat Completions requests, `OpenAIChatClient` sends OpenAI Responses requests, `AnthropicClient` sends Anthropic Messages requests, and `GeminiChatClient` sends Gemini requests. The first three take a base URL, and the Gemini client takes a Google client that holds one. Point each one at the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch, and its requests go there.

Embeddings use the same base URL. `OpenAIEmbeddingClient` calls the gateway's `/v1/embeddings` endpoint, and the vectors can go to a Postgres table through the `agent-framework-postgres` package.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Microsoft Agent Framework to each endpoint and how to check the connection with a tool call. You'll also stream replies, get structured output, keep a session, and add middleware. You'll run a sequential workflow, give an agent MCP tools, trace runs with OpenTelemetry, search embeddings in Lakebase Postgres, and open the DevUI web app.

## Demo

The tabs below show Microsoft Agent Framework 1.29.0 running through the gateway on Linux, with the DevUI web app from `agent-framework-devui` 1.0.0b261208.

<Tabs labels={["Primes check", "Structured output", "DevUI"]}>

<TabItem>

**Primes check** shows an agent calling a Python function for the first ten primes, then listing them in its reply.

![Microsoft Agent Framework printing the first ten primes after a tool call through Neon AI Gateway](https://cdn.neonapi.io/public/guides/microsoft-agent-framework-neon-ai-gateway/microsoft-agent-framework-neon-ai-gateway-terminal-check.png)

</TabItem>

<TabItem>

**Structured output** shows a Pydantic model filled from one reply and printed as a Python object.

![Microsoft Agent Framework printing a Release model extracted through Neon AI Gateway](https://cdn.neonapi.io/public/guides/microsoft-agent-framework-neon-ai-gateway/microsoft-agent-framework-neon-ai-gateway-terminal-structured.png)

</TabItem>

<TabItem>

**DevUI** shows the agent's chat page after a run. The events panel on the right lists each function call and its result.

![Microsoft Agent Framework DevUI showing a primes conversation through Neon AI Gateway](https://cdn.neonapi.io/public/guides/microsoft-agent-framework-neon-ai-gateway/microsoft-agent-framework-neon-ai-gateway-devui-run.png)

</TabItem>

</Tabs>

## How Microsoft Agent Framework uses the gateway

Your Python script creates a client object, and the client holds the gateway base URL and the token from the environment. When the script runs the agent, the library sends the request with the tool definitions to the endpoint for that client. If the model asks for a tool, the library runs your Python function and sends its output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/microsoft-agent-framework-neon-ai-gateway/microsoft-agent-framework-neon-ai-gateway-flow.svg" title="A Python script on your machine reads the gateway base URL and token from a .env file. Microsoft Agent Framework sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway streams the reply back. When the reply asks for a tool, the script runs your Python function and sends the result in the next request. Embeddings go to the /v1/embeddings endpoint, and the vectors are stored in Lakebase Postgres." />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs the Python version and the packages for this project. The Agent Framework packages require Python 3.11 or later.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir agent-framework-neon && cd agent-framework-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name microsoft-agent-framework --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. Each client adds its own endpoint path, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for Microsoft Agent Framework

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `agent-framework` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name agent-framework -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for this agent without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install Microsoft Agent Framework

Create the project file with uv, then add the packages. The `--prerelease allow` flag lets uv install the preview builds of the DevUI and Postgres packages:

```bash filename="Terminal"
uv init --app --bare
uv add --prerelease allow agent-framework agent-framework-devui agent-framework-postgres
```

The examples in this guide run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the gateway variables into the process, so the scripts read them with `os.environ`, and no key appears in the code.

## Point each client at the gateway

Each tab below is a complete script for one endpoint. All four endpoints accept the same token, and each script differs in its client class and endpoint path.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAIChatCompletionClient` sends requests to the Chat Completions endpoint at `/v1`. The example uses `kimi-k3`, and the other families in the model table below use this endpoint too.

```python filename="chat_completions.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.openai import OpenAIChatCompletionClient

agent = Agent(
    client=OpenAIChatCompletionClient(
        model="kimi-k3",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instructions="Keep answers short.",
)


async def main() -> None:
    result = await agent.run("Say hello in five words.")
    print(result.text)


asyncio.run(main())
```

Get a reply from `kimi-k3` with:

```bash filename="Terminal"
uv run --env-file .env python chat_completions.py
```

</TabItem>

<TabItem>

`OpenAIChatClient` sends requests to the OpenAI Responses endpoint at `/openai/v1`. The `default_options` argument sets `store` to `False` for each run of the agent. Without it, the library sends a `previous_response_id` field after a tool call, and the gateway rejects that field on Responses with a `400` error. According to the OpenAI Responses reference, `store` set to `False` tells the server not to keep the response.

```python filename="responses.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.openai import OpenAIChatClient

agent = Agent(
    client=OpenAIChatClient(
        model="gpt-5-5",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instructions="Keep answers short.",
    default_options={"store": False},
)


async def main() -> None:
    result = await agent.run("Say hello in five words.")
    print(result.text)


asyncio.run(main())
```

Send the same question to `gpt-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python responses.py
```

</TabItem>

<TabItem>

`AnthropicClient` sends requests to the Anthropic Messages endpoint. The Anthropic client adds `/v1/messages` to the base URL, so the base URL ends in `/anthropic` and has no `/v1`.

```python filename="anthropic_messages.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.anthropic import AnthropicClient

agent = Agent(
    client=AnthropicClient(
        model="claude-sonnet-5-5",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instructions="Keep answers short.",
)


async def main() -> None:
    result = await agent.run("Say hello in five words.")
    print(result.text)


asyncio.run(main())
```

Try `claude-sonnet-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python anthropic_messages.py
```

</TabItem>

<TabItem>

`GeminiChatClient` does not take a base URL. It wraps a `genai.Client` that you build yourself, so the base URL goes into that client's `http_options`. The example puts the token in an `Authorization: Bearer` header, because the gateway checks that header for Gemini requests. The `api_key` argument is a placeholder. Google's client raises an error when you create it without a key, so the placeholder satisfies it, and the gateway checks the token in the `Authorization` header.

```python filename="gemini.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.gemini import GeminiChatClient
from google import genai

http_options = genai.types.HttpOptions(
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
    api_version="v1beta",
    headers={"Authorization": f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
)

agent = Agent(
    client=GeminiChatClient(
        model="gemini-3-1-pro",
        client=genai.Client(api_key="unused", http_options=http_options),
    ),
    instructions="Keep answers short.",
)


async def main() -> None:
    result = await agent.run("Say hello in five words.")
    print(result.text)


asyncio.run(main())
```

Try `gemini-3-1-pro` with:

```bash filename="Terminal"
uv run --env-file .env python gemini.py
```

</TabItem>

</Tabs>

## Check the connection

Run an agent with one tool function. The model calls `first_primes` to get the list, then it answers. The library reads the function's type hints and docstring and sends them as the tool definition, so the model sees the name and description from your code.

```python filename="check_connection.py"
import asyncio
import os

from agent_framework import Agent, tool
from agent_framework.openai import OpenAIChatCompletionClient


@tool
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


agent = Agent(
    client=OpenAIChatCompletionClient(
        model="kimi-k3",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    name="primes",
    description="Lists prime numbers with a tool.",
    instructions="Use the tools to answer. Keep the answer short.",
    tools=[first_primes],
)


async def main() -> None:
    result = await agent.run("Use first_primes to get the first 10 prime numbers, then list them.")
    print(result.text)


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

```text
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

The list comes from the return value of `first_primes`, so the model called the function and used its result. Your output can differ in wording, but the numbers come from the function.

To see the credential on the Neon side, run `neon credentials list`. Each credential appears with its scope:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               agent-framework                    user            ai_gateway:invoke            2026-12-29T09:00:00Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Client                       | Example model       | Endpoint           |
| ----------------------------------------- | ---------------------------- | ------------------- | ------------------ |
| Claude                                    | `AnthropicClient`            | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                       | `OpenAIChatClient`           | `gpt-5-5`           | OpenAI Responses   |
| Gemini                                    | `GeminiChatClient`           | `gemini-3-1-pro`    | Gemini             |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `OpenAIChatCompletionClient` | `kimi-k3`           | Chat Completions   |

To use another model, change `model` to its ID in the catalog, and keep the client for its family. Take the output limit and the reasoning options for that model from the `limit` and `reasoning_options` fields in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `agent-framework` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `agent-framework`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID. A script reads `.env` when it starts, so restart any running script after you rotate:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script that still holds the old token fails on its next request with this error:

```text
Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop the agent from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Microsoft Agent Framework](#create-a-credential-for-microsoft-agent-framework).

</Steps>

## Stream the reply

Streaming prints the reply as the model produces it. The agent run returns a stream when you pass `stream=True`, and each update carries a piece of text. The final response is still available after the loop, which the script uses for its last line.

```python filename="stream.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = Agent(client=client, instructions="You are a creative storyteller.")


async def main() -> None:
    stream = agent.run("Write a haiku about serverless databases.", stream=True)
    async for update in stream:
        print(update.text, end="", flush=True)
    print()
    final = await stream.get_final_response()
    print(f"FINAL_CHARS {len(final.text)}")


asyncio.run(main())
```

The script prints each piece of text as it arrives, then a final line with the length of the full reply.

## Get structured output

Structured output fills a Pydantic model from the reply. The `response_format` option tells the client which model to fill, and the library sends the model's schema with the request. The parsed object is in `result.value`, so the script prints a `Release` object rather than text.

```python filename="structured.py"
import asyncio
import os

from pydantic import BaseModel

from agent_framework import Agent
from agent_framework.openai import OpenAIChatCompletionClient


class Release(BaseModel):
    product: str
    version: str
    breaking_changes: list[str]


client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = Agent(client=client, instructions="Extract the release details from the text.")


async def main() -> None:
    text = "Acme Queue 4.0 is out. It drops the v1 API and renames the retry flag to max_attempts."
    result = await agent.run(text, options={"response_format": Release})
    release = result.value
    print(release)


asyncio.run(main())
```

The output is one line with the fields of the model. The list field holds the breaking changes that the model found in the sentence.

## Keep a session across turns

A session stores the messages of one conversation in the agent's session object. Pass the same session to each `run` call, and the second call sees the first turn.

```python filename="session.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = Agent(client=client, instructions="Keep answers to one sentence.")


async def main() -> None:
    session = agent.create_session()
    first = await agent.run("My name is Alice. Remember it.", session=session)
    print("TURN1", first.text)
    second = await agent.run("What is my name?", session=session)
    print("TURN2", second.text)


asyncio.run(main())
```

The second line shows that the model kept the name from the first turn. Each `TURN` line prints the text of one reply.

## Add agent middleware

Middleware wraps each agent run. Your function runs before the agent starts, calls `call_next` to continue, and then runs again after the agent returns. Use it for logging or for checks on the input.

```python filename="middleware.py"
import asyncio
import os
from collections.abc import Awaitable, Callable

from agent_framework import Agent, AgentContext, tool
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)


async def log_runs(context: AgentContext, call_next: Callable[[], Awaitable[None]]) -> None:
    print("MW_AGENT_BEFORE", context.agent.name)
    await call_next()
    print("MW_AGENT_AFTER")


@tool
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


async def main() -> None:
    agent = Agent(
        client=client,
        name="primes",
        instructions="Use the tools to answer. Keep the answer short.",
        tools=[first_primes],
        middleware=[log_runs],
    )
    result = await agent.run("Use first_primes to get the first 10 prime numbers.")
    print("TEXT", result.text)


asyncio.run(main())
```

The output starts with `MW_AGENT_BEFORE primes`, then `MW_AGENT_AFTER`. The `TEXT` line comes last, because the script prints it after the run returns, and it holds the reply from the tool call.

## Run agents in a sequence

A `SequentialBuilder` runs one agent after another. The first agent's messages go to the second agent, so the writer sees the facts that the researcher listed. Each agent in the sequence uses the same client in this example.

```python filename="workflow.py"
import asyncio
import os

from agent_framework import Agent
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework.orchestrations import SequentialBuilder

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

researcher = Agent(
    client=client,
    name="researcher",
    instructions="List three facts about the topic. Use short bullet points.",
)
writer = Agent(
    client=client,
    name="writer",
    instructions="Write two sentences for a changelog from the facts you receive.",
)


async def main() -> None:
    workflow = SequentialBuilder(participants=[researcher, writer]).build()
    events = await workflow.run("Topic: connection pooling in Postgres.")
    outputs = events.get_outputs()
    for output in outputs:
        print("OUTPUT", type(output).__name__, str(output)[:400])
    print("EVENTS", len(events))


asyncio.run(main())
```

The script prints one `OUTPUT` line for each output the workflow produces, followed by a count of the workflow's events. The outputs can be long, because each one is a full agent reply.

## Give the agent MCP tools

An MCP server exposes tools over the Model Context Protocol. `MCPStdioTool` starts a server as a child process and reads its tools, so the agent can call them without you writing Python wrappers. The server below uses the `mcp` package to expose one tool.

```python filename="mcp_server.py"
from mcp.server.mcpserver import MCPServer

server = MCPServer("primes-tools")


@server.tool()
def is_prime(number: int) -> bool:
    """Return True when `number` is a prime number."""
    if number < 2:
        return False
    return all(number % d for d in range(2, int(number**0.5) + 1))


if __name__ == "__main__":
    server.run()
```

The agent script starts that server with the same Python interpreter, so the tools come from the project's virtual environment.

```python filename="mcp_tools.py"
import asyncio
import os
import sys

from agent_framework import Agent, MCPStdioTool
from agent_framework.openai import OpenAIChatCompletionClient

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

primes_server = MCPStdioTool(
    name="primes",
    command=sys.executable,
    args=["mcp_server.py"],
)


async def main() -> None:
    async with primes_server:
        agent = Agent(
            client=client,
            instructions="Use the tools to answer. Keep the answer short.",
            tools=[primes_server],
        )
        result = await agent.run("Use is_prime to check whether 91 and 97 are prime, then say which is prime.")
        print("MCP_TEXT", result.text)


asyncio.run(main())
```

The output line starts with `MCP_TEXT` and names 97 as the prime number.

## Trace runs with OpenTelemetry

`configure_otel_providers` turns on tracing for the agent and the client. With `enable_console_exporters=True`, the spans print to the terminal, so you can see each model call and each tool call without a collector.

```python filename="observability.py"
import asyncio
import os

from agent_framework import Agent, tool
from agent_framework.observability import configure_otel_providers
from agent_framework.openai import OpenAIChatCompletionClient

configure_otel_providers(
    service_name="maf-primes",
    enable_console_exporters=True,
)

client = OpenAIChatCompletionClient(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)


@tool
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


async def main() -> None:
    agent = Agent(
        client=client,
        name="primes",
        instructions="Use the tools to answer. Keep the answer short.",
        tools=[first_primes],
    )
    result = await agent.run("Use first_primes to get the first 10 prime numbers.")
    print("TEXT", result.text)


asyncio.run(main())
```

The `TEXT` line prints first, followed by a long block of span data. Each span names the operation it covers, and the model call spans show the model ID.

## Search embeddings in Postgres on Neon

Retrieval adds notes to a Postgres table, then answers a question from the closest notes. The embeddings come from `qwen3-embedding-0-6b` through the gateway's `/v1/embeddings` endpoint. The `pgvector` extension stores the vectors, and `agent-framework-postgres` manages the collection.

Add the connection string for Postgres on Neon to `.env`, then enable the extension:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
uv run --env-file .env python setup_pgvector.py
```

The first command adds `DATABASE_URL` to `.env` and keeps the other lines. The second command enables `pgvector` in the database. Its output is one line with the extension version.

The setup script enables the extension through `psycopg`, which the Postgres package installs with it.

```python filename="setup_pgvector.py"
import os

import psycopg

with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    version = conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()
    print("pgvector", version[0])
```

```python filename="rag_neon.py"
import asyncio
import os
from dataclasses import dataclass
from typing import Annotated

from agent_framework import Agent, VectorStoreField, vectorstoremodel
from agent_framework.openai import OpenAIChatCompletionClient, OpenAIEmbeddingClient
from agent_framework_postgres import PostgresStore

BASE = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

embedder = OpenAIEmbeddingClient(
    model="qwen3-embedding-0-6b",
    base_url=f"{BASE}/v1",
    api_key=TOKEN,
)


@vectorstoremodel(collection_name="guide_notes")
@dataclass
class Note:
    id: Annotated[str, VectorStoreField("key")]
    text: Annotated[str, VectorStoreField("data")]
    embedding: Annotated[list[float] | None, VectorStoreField("vector", dimensions=1024)] = None


NOTES = [
    "Neon branches copy a database at a point in time, so you can test schema changes safely.",
    "A Neon credential with the ai_gateway:invoke scope lets an app call the AI Gateway.",
    "Connection pooling reuses a small set of Postgres connections for many clients.",
]


async def main() -> None:
    vectors = await embedder.get_embeddings(NOTES)
    notes = [
        Note(str(i), text, list(vector.vector))
        for i, (text, vector) in enumerate(zip(NOTES, vectors), start=1)
    ]
    async with PostgresStore(connection_string=os.environ["DATABASE_URL"]) as store:
        collection = store.get_collection(Note)
        await collection.ensure_collection_exists()
        await collection.upsert(notes, generate_vectors=False)

        question = "How do I let my app call the gateway?"
        query = await embedder.get_embeddings([question])
        results = await collection.search(vector=list(query[0].vector), top=2)
        context = []
        async for result in results:
            context.append(result["record"].text)
            print("HIT", round(result["score"], 3), result["record"].id)

    agent = Agent(
        client=OpenAIChatCompletionClient(model="kimi-k3", base_url=f"{BASE}/v1", api_key=TOKEN),
        instructions="Answer from the notes you receive. Keep the answer to one sentence.",
    )
    answer = await agent.run("Notes:\n- " + "\n- ".join(context) + f"\n\nQuestion: {question}")
    print("ANSWER", answer.text)


asyncio.run(main())
```

The script stores three notes, searches them with the question, and sends the two closest notes to the chat model. Each `HIT` line shows a score and the ID of a note. The `ANSWER` line is the reply that uses the notes. The run also prints an `ExperimentalWarning` for `vectorstoremodel`, which the package marks as experimental.

## Open the DevUI web app

DevUI is a web page for chatting with an agent, and it shows each event of a run in a side panel. The `serve` function starts a local server on port 18912 and checks a bearer token. It reads that token from `DEVUI_AUTH_TOKEN`, so create the value in `.env` before you start the server:

```bash filename="Terminal"
echo "DEVUI_AUTH_TOKEN=$(openssl rand -hex 32)" >> .env
```

```python filename="devui_agent.py"
import os

from agent_framework import Agent, tool
from agent_framework.openai import OpenAIChatCompletionClient
from agent_framework_devui import serve


@tool
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


agent = Agent(
    client=OpenAIChatCompletionClient(
        model="kimi-k3",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    name="primes",
    description="Lists prime numbers with a tool.",
    instructions="Use the tools to answer. Keep the answer short.",
    tools=[first_primes],
)

if __name__ == "__main__":
    serve(entities=[agent], port=18912, auto_open=False)
```

Start the server with:

```bash filename="Terminal"
uv run --env-file .env python devui_agent.py
```

Open `http://127.0.0.1:18912/` in a browser and paste the value of `DEVUI_AUTH_TOKEN` into the token field. The server reads the token when it starts. The token only protects this local page, and it isn't a Neon credential. The server listens on `127.0.0.1` by default, so only your machine can reach the page.

## Run the check in scripts and CI

A CI job doesn't have a `.env` file. It sets the two gateway variables in the job's environment, and the script reads them there. The script checks that both variables are set, then runs the connection check. It exits with an error when the token is missing or rejected.

```bash filename="ci/check-gateway.sh"
#!/usr/bin/env bash
set -euo pipefail

: "${NEON_AI_GATEWAY_BASE_URL:?Set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?Set NEON_AI_GATEWAY_TOKEN}"

uv run python check_connection.py
```

The script exits with `0` when the check passes and with `1` when the gateway rejects the token. Your CI job can read that exit code like any other command. Keep the token in the CI secret store, not in the repository.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run or a long session sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. The OpenAI and Anthropic SDKs retry some errors on their own before they raise one.

## Troubleshooting

Each entry below shows the error text and what to do about it.

<details>
<summary>Error code: 401 - invalid or missing credential</summary>

The token in `.env` is missing, revoked, or from an older rotation. Check the token ID with `neon credentials list`. If the token is revoked, create a new one as in [Create a credential for Microsoft Agent Framework](#create-a-credential-for-microsoft-agent-framework), and run the script again.

</details>

<details>
<summary>Error code: 400 - ai gateway upstream model rejected the request: The gateway does not support the `previous_response_id` parameter for OpenAI Responses API.</summary>

Add `default_options={"store": False}` to any other `OpenAIChatClient` agent that uses tools, as `responses.py` does.

</details>

<details>
<summary>No environment file found at: .env</summary>

The script runs in a folder with no `.env` file. Run `neon env pull` and create the credential from the project folder, then run `uv run --env-file .env` from that same folder.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need `store` set to `False` for each model?">
No. Only the Responses client needs it, because the gateway rejects the `previous_response_id` field that the tool loop sends. The Chat Completions, Anthropic, and Gemini clients in this guide don't need it.
</FaqItem>

<FaqItem question="Can I use the same credential in a script and in DevUI?">
Yes. Both read `NEON_AI_GATEWAY_TOKEN` from `.env`. The DevUI token is a separate value, and the page uses it to protect the local server.
</FaqItem>

<FaqItem question="What happens to the text my scripts send?">
Your scripts send the prompts, the tool definitions, and the tool results. For information on what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [AI Gateway authentication](/docs/ai-gateway/authentication) page for the scope and the token format.
- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [embeddings](/docs/ai-gateway/embeddings) reference for the `/v1/embeddings` endpoint that the retrieval example uses.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
