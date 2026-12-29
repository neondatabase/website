---
title: Use LlamaIndex with Neon AI Gateway
subtitle: Connect LlamaIndex's Python model classes to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, Gemini, and embeddings endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T20:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LlamaIndex](https://www.llamaindex.ai/) is a Python framework for LLM applications. You use it to build agents that call your own functions, to answer questions from your documents, and to extract structured data from text. Each of its model classes sends requests to one provider API, and each one takes a base URL. `OpenAILike` sends Chat Completions requests, `OpenAIResponses` sends OpenAI Responses requests, `Anthropic` sends Anthropic Messages requests, and `GoogleGenAI` sends Gemini requests. Point each class at the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch, and the class sends its requests there.

Embeddings use the same pattern. `OpenAIEmbedding` takes an `api_base` and calls the gateway's `/v1/embeddings` endpoint, and the vectors can go to a Postgres table on Neon through the pgvector store.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect LlamaIndex to each endpoint and how to check the connection with a tool call. You'll also stream replies, get structured output, run an agent with two tools, pass control between agents, give an agent MCP tools, and store embeddings in Lakebase Postgres.

## Demo

The tabs below show LlamaIndex 0.14.26 running through the gateway on Linux.

<Tabs labels={["Session", "Multi-agent", "Structured output", "Retrieval"]}>

<TabItem>

**Session** shows an agent with two tools. It looks up the weather, converts the temperature to Fahrenheit, and prints each tool call and result before the final answer.

![LlamaIndex agent calling get_weather and celsius_to_fahrenheit through Neon AI Gateway](https://cdn.neonapi.io/public/guides/llamaindex-neon-ai-gateway/llamaindex-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Multi-agent** shows a weather agent that passes the conversion to a second agent, which calls its own tool.

![LlamaIndex AgentWorkflow passing control from WeatherAgent to ConversionAgent through Neon AI Gateway](https://cdn.neonapi.io/public/guides/llamaindex-neon-ai-gateway/llamaindex-neon-ai-gateway-handoff.png)

</TabItem>

<TabItem>

**Structured output** shows a Pydantic model filled from one chat reply, printed as a Python object and as JSON.

![LlamaIndex structured output printing a City model through Neon AI Gateway](https://cdn.neonapi.io/public/guides/llamaindex-neon-ai-gateway/llamaindex-neon-ai-gateway-structured.png)

</TabItem>

<TabItem>

**Retrieval** shows a question answered from a short document stored in a Lakebase Postgres table, with the embeddings made through the gateway.

![LlamaIndex answering from a Lakebase Postgres vector store through Neon AI Gateway](https://cdn.neonapi.io/public/guides/llamaindex-neon-ai-gateway/llamaindex-neon-ai-gateway-rag.png)

</TabItem>

</Tabs>

## How LlamaIndex uses the gateway

Your Python script creates a model object, and the model object holds the gateway base URL and the token from the environment. When the script calls the agent, LlamaIndex sends the request with the tool definitions to the endpoint for that model. If the model asks for a tool, LlamaIndex runs your Python function and sends its output back in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/llamaindex-neon-ai-gateway/llamaindex-neon-ai-gateway-flow.svg" title="A Python script on your machine reads the gateway base URL and token from a .env file. LlamaIndex sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway streams the reply back. When the reply asks for a tool, the script runs your Python function and sends the result in the next request. Embeddings go to the /v1/embeddings endpoint, and the vectors are stored in Lakebase Postgres." />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. The LlamaIndex packages require Python 3.11 or later.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir llamaindex-neon && cd llamaindex-neon
neon link --project-name llamaindex --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it. The same command also writes a `.env.local` file with the project's variables. The scripts in this guide read `.env`, so you can leave `.env.local` alone.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. Your scripts add the endpoint path to it, so the base URL has no `/v1` at the end.

## Create a credential for LlamaIndex

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `llamaindex` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name llamaindex -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for LlamaIndex without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install LlamaIndex

Create the project file with uv, then add the packages. The guide uses one package per provider class. Drop a package if you skip its section:

```bash filename="Terminal"
uv init --app --bare
uv add llama-index llama-index-llms-openai-like llama-index-llms-anthropic llama-index-llms-google-genai llama-index-embeddings-openai llama-index-vector-stores-postgres llama-index-tools-mcp
```

The examples in this guide run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the two gateway variables into the process, so the scripts read them with `os.environ`, and no key appears in the code.

## Connect LlamaIndex to the gateway

Each tab below is a complete script for one endpoint. All four endpoints accept the same token. Each script differs in its class and endpoint path.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAILike` sends requests to the Chat Completions endpoint at `/v1`. The flags `is_chat_model` and `is_function_calling_model` tell LlamaIndex that the model handles chat and tool calls, so the example sets both to `True`. The example uses `kimi-k3`, and the other families in the model table use this endpoint too.

```python filename="chat_completions.py"
import os

from llama_index.core.llms import ChatMessage
from llama_index.llms.openai_like import OpenAILike

llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)

response = llm.chat([ChatMessage(role="user", content="Say hello in five words.")])
print(response.message.content)
```

Get a reply from `kimi-k3` with:

```bash filename="Terminal"
uv run --env-file .env python chat_completions.py
```

</TabItem>

<TabItem>

`OpenAIResponses` sends requests to the OpenAI Responses endpoint at `/openai/v1`. GPT-5.5 is a reasoning model, and it rejects a `temperature` setting. LlamaIndex leaves `temperature` out of the request when `reasoning_options` is set, so the example sets it. The class also needs `context_window`, because LlamaIndex looks up the window size from a list of OpenAI model names, and gateway model IDs are not on that list.

```python filename="responses.py"
import os

from llama_index.core.llms import ChatMessage
from llama_index.llms.openai import OpenAIResponses

llm = OpenAIResponses(
    model="gpt-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    context_window=1050000,
    reasoning_options={"effort": "low"},
)

response = llm.chat([ChatMessage(role="user", content="Say hello in five words.")])
print(response.message.content)
```

Send the same question to `gpt-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python responses.py
```

</TabItem>

<TabItem>

`Anthropic` sends requests to the Anthropic Messages endpoint. The Anthropic client adds `/v1/messages` to the base URL, so the base URL ends in `/anthropic` and has no `/v1`.

```python filename="anthropic_messages.py"
import os

from llama_index.core.llms import ChatMessage
from llama_index.llms.anthropic import Anthropic

llm = Anthropic(
    model="claude-sonnet-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

response = llm.chat([ChatMessage(role="user", content="Say hello in five words.")])
print(response.message.content)
```

Try `claude-sonnet-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python anthropic_messages.py
```

</TabItem>

<TabItem>

`GoogleGenAI` sends requests to the Gemini endpoint under `/gemini`, with `v1beta` as the API version. The example sends the token in the `Authorization` header and passes a placeholder as `api_key`, because the SDK requires a value there. The example also sets `max_tokens` and `context_window` in the constructor, so the class doesn't look up model metadata when it starts.

```python filename="gemini.py"
import os

from google.genai import types
from llama_index.core.llms import ChatMessage
from llama_index.llms.google_genai import GoogleGenAI

token = os.environ["NEON_AI_GATEWAY_TOKEN"]

llm = GoogleGenAI(
    model="gemini-3-1-pro",
    api_key="unused",
    max_tokens=65536,
    context_window=1048576,
    http_options=types.HttpOptions(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        api_version="v1beta",
        headers={"Authorization": f"Bearer {token}"},
    ),
)

response = llm.chat([ChatMessage(role="user", content="Say hello in five words.")])
print(response.message.content)
```

Try `gemini-3-1-pro` with:

```bash filename="Terminal"
uv run --env-file .env python gemini.py
```

</TabItem>

</Tabs>

## Check the connection

Run an agent with one tool function. The model calls `first_primes` to get the list, then it answers. You can run the same check against each endpoint above by changing the class and the model ID. LlamaIndex turns the function's type hints and docstring into the tool definition, so the model sees the name and description from the code.

```python filename="check_connection.py"
import asyncio
import os

from llama_index.core.agent.workflow import FunctionAgent
from llama_index.llms.openai_like import OpenAILike

llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


agent = FunctionAgent(
    name="primes",
    description="Answers with prime numbers.",
    system_prompt="Use the tools to answer. Keep the answer short.",
    tools=[first_primes],
    llm=llm,
)


async def main() -> None:
    response = await agent.run(user_msg="Use first_primes to get the first 10 prime numbers, then list them.")
    print(response)


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

```text
The first 10 prime numbers are:

2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

The list comes from the return value of `first_primes`, so the model called the function and used its result.

To see the credential on the Neon side, run `neon credentials list`. Each credential appears with its scope:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               llamaindex                         user            ai_gateway:invoke            2026-12-28T03:20:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Class             | Example model       | Endpoint           |
| ----------------------------------------- | ----------------- | ------------------- | ------------------ |
| Claude                                    | `Anthropic`       | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                       | `OpenAIResponses` | `gpt-5-5`           | OpenAI Responses   |
| Gemini                                    | `GoogleGenAI`     | `gemini-3-1-pro`    | Gemini             |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `OpenAILike`      | `kimi-k3`           | Chat Completions   |

To use another model, change `model` to its ID in the catalog, and keep the class for its family. Take `context_window` and `max_tokens` from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json). Keep `reasoning_options` in the GPT example, because GPT-5.5 rejects a `temperature` setting.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `llamaindex` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `llamaindex`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID. A script reads `.env` when it starts, so restart any running script after you rotate:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script that still holds the old token fails on its next request with an error like this:

```text
openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop LlamaIndex from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for LlamaIndex](#create-a-credential-for-llamaindex).

</Steps>

## Stream the reply

`stream_chat` returns chunks as the model writes them. Each chunk carries the new text in `delta`, so the script prints the delta as it arrives and skips the joined text. The example asks `kimi-k3` for a haiku, using the same `OpenAILike` setup as the Chat Completions tab.

```python filename="stream.py"
import os

from llama_index.core.llms import ChatMessage
from llama_index.llms.openai_like import OpenAILike

llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)

messages = [ChatMessage(role="user", content="Write a haiku about serverless databases.")]
for chunk in llm.stream_chat(messages):
    print(chunk.delta, end="", flush=True)
print()
```

```bash filename="Terminal"
uv run --env-file .env python stream.py
```

## Get structured output

`as_structured_llm` wraps a model so that its reply fills a Pydantic model. The class's fields and their descriptions become the schema that the model fills. The object is in `response.raw`, and the script prints it as Python and as JSON.

```python filename="structured.py"
import os

from pydantic import BaseModel, Field

from llama_index.core.llms import ChatMessage
from llama_index.llms.openai_like import OpenAILike


class City(BaseModel):
    name: str
    country: str
    population_millions: float = Field(description="Population in millions, rounded to one decimal")


llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)

structured_llm = llm.as_structured_llm(City)
response = structured_llm.chat([ChatMessage(role="user", content="Describe Tokyo.")])
print(response.raw)
print(response.raw.model_dump_json(indent=2))
```

```bash filename="Terminal"
uv run --env-file .env python structured.py
```

The first line is the `City` object printed as a Python object. The JSON block is the same data, printed by `model_dump_json`.

## Give the agent two tools

A `FunctionAgent` runs a loop with the model. The model chooses a tool, LlamaIndex runs the Python function, and the result goes back to the model. The example gives the agent two tools, one that looks up the weather and one that converts Celsius to Fahrenheit. The model calls the lookup first, then the conversion, which is a two-step run.

The loop prints events as they arrive. A `ToolCall` event shows the function and its arguments, a `ToolCallResult` event shows the output, and an `AgentStream` event carries the text of the reply.

```python filename="agent.py"
import asyncio
import os

from llama_index.core.agent.workflow import AgentStream, FunctionAgent, ToolCall, ToolCallResult
from llama_index.llms.anthropic import Anthropic


def get_weather(city: str) -> str:
    """Return the current weather for a city, in Celsius."""
    forecasts = {"Paris": "14 C, light rain", "Tokyo": "21 C, clear"}
    return forecasts.get(city, "No data for this city")


def celsius_to_fahrenheit(celsius: float) -> float:
    """Convert a temperature from Celsius to Fahrenheit."""
    return celsius * 9 / 5 + 32


llm = Anthropic(
    model="claude-sonnet-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=2048,
)

agent = FunctionAgent(
    name="weather",
    description="Looks up weather and converts units.",
    system_prompt="Look up the weather first, then convert the temperature when the user asks for Fahrenheit.",
    tools=[get_weather, celsius_to_fahrenheit],
    llm=llm,
)


async def main() -> None:
    handler = agent.run(user_msg="What is the weather in Paris, in Fahrenheit?")
    async for event in handler.stream_events():
        if isinstance(event, ToolCall):
            print(f"\n[tool call] {event.tool_name}({event.tool_kwargs})")
        elif isinstance(event, ToolCallResult):
            print(f"\n[tool result] {event.tool_output.content}")
        elif isinstance(event, AgentStream) and event.delta:
            print(event.delta, end="", flush=True)
    print()


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python agent.py
```

Each `[tool call]` line shows a function the model asked for, and each `[tool result]` line shows what your function returned. The last line is the model's answer.

## Pass control between agents

`AgentWorkflow` runs several agents and passes control between them. Each agent lists the agents it can pass control to in `can_handoff_to`. The weather agent gets the temperature first, and then it passes the conversion to the conversion agent. LlamaIndex adds a `handoff` tool to the agents for this, and each transfer shows up as a tool call in the event stream.

```python filename="handoff.py"
import asyncio
import os

from llama_index.core.agent.workflow import AgentStream, AgentWorkflow, FunctionAgent, ToolCall, ToolCallResult
from llama_index.llms.openai_like import OpenAILike


def get_weather(city: str) -> str:
    """Return the current weather for a city, in Celsius."""
    forecasts = {"Paris": "14 C, light rain", "Tokyo": "21 C, clear"}
    return forecasts.get(city, "No data for this city")


def celsius_to_fahrenheit(celsius: float) -> float:
    """Convert a temperature from Celsius to Fahrenheit."""
    return celsius * 9 / 5 + 32


llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)

weather_agent = FunctionAgent(
    name="WeatherAgent",
    description="Looks up the weather for a city.",
    system_prompt="Look up the weather. Then hand off to ConversionAgent if the user wants Fahrenheit.",
    tools=[get_weather],
    can_handoff_to=["ConversionAgent"],
    llm=llm,
)

conversion_agent = FunctionAgent(
    name="ConversionAgent",
    description="Converts temperatures between units.",
    system_prompt="Convert the temperature with the tool and report the result in one sentence.",
    tools=[celsius_to_fahrenheit],
    can_handoff_to=["WeatherAgent"],
    llm=llm,
)

workflow = AgentWorkflow(agents=[weather_agent, conversion_agent], root_agent="WeatherAgent")


async def main() -> None:
    handler = workflow.run(user_msg="What is the weather in Paris, in Fahrenheit?")
    async for event in handler.stream_events():
        if isinstance(event, ToolCall):
            print(f"\n[tool call] {event.tool_name}({event.tool_kwargs})")
        elif isinstance(event, ToolCallResult):
            print(f"\n[tool result] {event.tool_output.content}")
        elif isinstance(event, AgentStream) and event.delta:
            print(event.delta, end="", flush=True)
    print()


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python handoff.py
```

The `handoff` tool call names the agent that takes over, and the next `[tool result]` line confirms the transfer. The final answer comes from `ConversionAgent`.

## Give the agent MCP tools

LlamaIndex can turn the tools of an MCP server into function tools for an agent. The server in this example runs over standard input and output. `BasicMCPClient` starts it as a child process, and `McpToolSpec` reads its tool list. The example uses version 2 of the `mcp` package, because `llama-index-tools-mcp` requires it.

```python filename="mcp_server.py"
from mcp.server.mcpserver import MCPServer

mcp = MCPServer("bakery")

HOURS = {"weekday": "6:30 to 16:00", "weekend": "7:30 to 16:00"}


@mcp.tool()
def bakery_hours(day_type: str) -> str:
    """Return the opening hours for a day type, either weekday or weekend."""
    return HOURS.get(day_type, "Unknown day type. Use weekday or weekend.")


if __name__ == "__main__":
    mcp.run()
```

The agent starts the server through the same Python interpreter, so the server uses the packages from this project.

```python filename="mcp_agent.py"
import asyncio
import os
import sys

from llama_index.core.agent.workflow import FunctionAgent
from llama_index.llms.openai_like import OpenAILike
from llama_index.tools.mcp import BasicMCPClient, McpToolSpec

llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)


async def main() -> None:
    client = BasicMCPClient(sys.executable, args=["mcp_server.py"])
    tools = await McpToolSpec(client=client).to_tool_list_async()
    agent = FunctionAgent(tools=tools, llm=llm)
    response = await agent.run(user_msg="When does the bakery open on a Saturday?")
    print(response)


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python mcp_agent.py
```

The reply comes from the `bakery_hours` tool on the MCP server, so the hours match `mcp_server.py`.

## Store embeddings in Postgres on Neon

This section adds retrieval. The script stores embeddings of a document in a table on your Neon branch, and the query script answers questions from that table. The embeddings come from `qwen3-embedding-0-6b` through the gateway's `/v1/embeddings` endpoint, which returns one 1024-dimension vector for each text.

The vector store needs the Postgres connection string, which the Neon CLI writes to `.env` as `DATABASE_URL`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
```

The example document is a short set of fake bakery notes:

```md filename="data/bakery.md"
# Lumen Bakery house notes

Lumen Bakery opens at 6:30 in the morning on weekdays and at 7:30 on weekends. The kitchen closes at 4 in the afternoon.

Sourdough loaves are baked on Tuesdays, Thursdays, and Saturdays. Pre-orders close at 9 the evening before pickup.

Returns are accepted for 48 hours after a purchase, but only for cakes that arrive damaged. Staff replace the cake or refund the full price.

The bakery offers gluten-free bread on request. Bakers prepare it on a separate board and in a separate tray.

Gift cards never expire. A gift card balance can be split across two orders.
```

`OpenAIEmbedding` checks its model name against a list of OpenAI models. Pass the gateway's model ID as `model_name`, and the class sends that ID to the gateway unchanged.

The vector store uses two connection strings. The sync one uses the `psycopg2` driver, and the async one uses `asyncpg`. `render_as_string(hide_password=False)` keeps the password in the string, because the store reads the string as is, and a masked password fails the login.

```python filename="ingest.py"
import os

from llama_index.core import Settings, SimpleDirectoryReader, StorageContext, VectorStoreIndex
from llama_index.embeddings.openai import OpenAIEmbedding
from llama_index.vector_stores.postgres import PGVectorStore
from sqlalchemy.engine import make_url

base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]

Settings.embed_model = OpenAIEmbedding(
    model_name="qwen3-embedding-0-6b",
    api_base=f"{base_url}/v1",
    api_key=token,
)

database_url = make_url(os.environ["DATABASE_URL"])
vector_store = PGVectorStore(
    connection_string=database_url.set(drivername="postgresql+psycopg2").render_as_string(hide_password=False),
    async_connection_string=database_url.set(drivername="postgresql+asyncpg", query={"ssl": "require"}).render_as_string(hide_password=False),
    table_name="notes",
    embed_dim=1024,
)

documents = SimpleDirectoryReader("data").load_data()
storage_context = StorageContext.from_defaults(vector_store=vector_store)
VectorStoreIndex.from_documents(documents, storage_context=storage_context, show_progress=False)
print(f"Stored {len(documents)} document(s) in the notes table.")
```

Run the ingest script once to store the document. It writes the vectors to a table named `notes`:

```bash filename="Terminal"
uv run --env-file .env python ingest.py
```

The query script reads the same table and answers the question with the model. Pass a question as an argument, or leave the default question in place:

```python filename="ask.py"
import os
import sys

from llama_index.core import Settings, VectorStoreIndex
from llama_index.embeddings.openai import OpenAIEmbedding
from llama_index.llms.openai_like import OpenAILike
from llama_index.vector_stores.postgres import PGVectorStore
from sqlalchemy.engine import make_url

base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]

Settings.embed_model = OpenAIEmbedding(
    model_name="qwen3-embedding-0-6b",
    api_base=f"{base_url}/v1",
    api_key=token,
)
Settings.llm = OpenAILike(
    model="kimi-k3",
    api_base=f"{base_url}/v1",
    api_key=token,
    is_chat_model=True,
    is_function_calling_model=True,
    context_window=1048576,
)

database_url = make_url(os.environ["DATABASE_URL"])
vector_store = PGVectorStore(
    connection_string=database_url.set(drivername="postgresql+psycopg2").render_as_string(hide_password=False),
    async_connection_string=database_url.set(drivername="postgresql+asyncpg", query={"ssl": "require"}).render_as_string(hide_password=False),
    table_name="notes",
    embed_dim=1024,
)

index = VectorStoreIndex.from_vector_store(vector_store)
query_engine = index.as_query_engine(similarity_top_k=2)
print(query_engine.query(sys.argv[1] if len(sys.argv) > 1 else "When can I return a cake?"))
```

```bash filename="Terminal"
uv run --env-file .env python ask.py 'What are the opening hours on weekends?'
```

The [Astro RAG chatbot guide](/guides/chatbot-astro-postgres-llamaindex) builds the same kind of store in TypeScript, with a web chat interface. This section keeps the retrieval to two scripts.

## Run LlamaIndex in scripts and CI

The scripts read two variables, so a CI job can skip the `.env` file and set them directly. Store the token as a secret, and set the base URL as a variable for the branch. The job then runs the script with the variables in the environment:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
uv run python check_connection.py
```

Use `uv run python` without `--env-file` in this case, because the variables are already set.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run or a long chat history sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>KeyError: 'NEON_AI_GATEWAY_TOKEN'</summary>

The script ran without the variable in its environment. Check that `.env` has the `NEON_AI_GATEWAY_TOKEN` line, and start the script with `uv run --env-file .env python`. The `.env` file must be in the folder where you run the command.

</details>

<details>
<summary>openai.BadRequestError: Error code: 400 - ai gateway upstream model rejected the request: Unsupported parameter: 'temperature' is not supported with this model.</summary>

The `OpenAIResponses` class sent a `temperature` value for a GPT model. Keep the `reasoning_options` argument in the Responses example. The class leaves out `temperature` when that argument is set.

</details>

<details>
<summary>ValueError: 'qwen3-embedding-0-6b' is not a valid OpenAIEmbeddingModelType</summary>

The gateway model ID went into the `model` argument, which accepts only OpenAI model names. Pass the ID as `model_name` instead, as the ingest and query scripts do.

</details>

<details>
<summary>openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The script is using a token that was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` in `.env` with the current token, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), and start the script again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use LlamaIndex with Neon AI Gateway?">
No. Each script sends its requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Which class should I use for each model family?">
GPT models use the OpenAI Responses endpoint, so the `OpenAIResponses` class sends them there. Claude and Gemini have their own endpoints. Kimi, GLM, Qwen, Grok, Llama, and gpt-oss use Chat Completions through `OpenAILike`.
</FaqItem>

<FaqItem question="Should the app and the agent use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. The Neon CLI creates each one with `neon credentials create`.
</FaqItem>

<FaqItem question="What happens to the prompts my scripts send?">
Your scripts send prompts, tool results, and the text of your documents in each request. For information on what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [LlamaIndex documentation](https://docs.llamaindex.ai/) for the other agent and index classes.
- Read the [Astro RAG chatbot guide](/guides/chatbot-astro-postgres-llamaindex) for a web chat app that uses the same vector store in TypeScript.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
