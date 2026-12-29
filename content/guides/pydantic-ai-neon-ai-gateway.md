---
title: Use Pydantic AI with Neon AI Gateway
subtitle: Run Pydantic AI agents on Claude, GPT, Gemini, Kimi, GLM, Qwen, and Grok through Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T23:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Pydantic AI](https://pydantic.dev/docs/ai/overview/) is a Python agent framework from the team behind Pydantic. You write a model object, attach Python functions as tools, and call `agent.run()` from your own code.

Each model class talks to one API, and each one takes a base URL. `OpenAIChatModel` and `OpenAIResponsesModel` take it through `OpenAIProvider`. `AnthropicModel` takes it through `AnthropicProvider`, and `GoogleModel` takes it through a `google-genai` client. [Neon AI Gateway](/docs/ai-gateway/overview) serves [Chat Completions](/docs/ai-gateway/chat-completions) at `/v1`, [OpenAI Responses](/docs/ai-gateway/openai-responses) at `/openai/v1`, [Anthropic Messages](/docs/ai-gateway/anthropic-messages) at `/anthropic`, and [Gemini](/docs/ai-gateway/gemini) at `/gemini`. This guide sends GPT models to Responses, Claude to Anthropic Messages, Gemini to the Gemini endpoint, and the other models to Chat Completions.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the gateway URL and token from a `.env` file, connect each endpoint, and check the connection with a tool. You'll also stream replies, get structured output, call MCP tools, delegate work to a second agent, create embeddings, and store message history in Lakebase Postgres.

## Demo

The tabs below show Pydantic AI 2.84.0 running through the gateway on Linux.

<Tabs labels={["Session", "Web UI", "Models", "Delegation"]}>

<TabItem>

**Session** shows `anthropic_messages.py` running the primes check on Claude Sonnet 5.5 and printing the list it returns.

![Terminal output of anthropic_messages.py listing the first 10 primes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/pydantic-ai-neon-ai-gateway/pydantic-ai-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Web UI** shows the chat page from `web_ui.py` answering a question after the picker switches to Claude Sonnet 5.5.

![Pydantic AI web chat UI with a Claude Sonnet 5.5 reply through Neon AI Gateway](https://cdn.neonapi.io/public/guides/pydantic-ai-neon-ai-gateway/pydantic-ai-neon-ai-gateway-web.png)

</TabItem>

<TabItem>

**Models** shows the model picker in the same page, which lists GPT 5.5 and Claude Sonnet 5.5.

![Pydantic AI web chat UI model picker listing GPT 5.5 and Claude Sonnet 5.5](https://cdn.neonapi.io/public/guides/pydantic-ai-neon-ai-gateway/pydantic-ai-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Delegation** shows `delegate.py`, where a planner on GPT 5.5 calls a writer on Claude Haiku 5.5 for each section.

![Terminal output of delegate.py with two sections written by a second agent through Neon AI Gateway](https://cdn.neonapi.io/public/guides/pydantic-ai-neon-ai-gateway/pydantic-ai-neon-ai-gateway-delegate.png)

</TabItem>

</Tabs>

## How Pydantic AI uses the gateway

Your program builds a model object with the gateway URL and the token from the environment. When you call `agent.run()`, Pydantic AI sends the prompt and the tool definitions to that endpoint. If the model asks for a tool, Pydantic AI calls your Python function in your own process and sends the return value in the next request. The gateway only receives model requests.

<InlineSvg src="/docs/guides/pydantic-ai-neon-ai-gateway/pydantic-ai-neon-ai-gateway-flow.svg" title="A Pydantic AI program on your machine reads the gateway URL and token from .env. It sends GPT requests to the branch's /openai/v1 endpoint, Claude requests to /anthropic, Gemini requests to /gemini, and the other models to Chat Completions at /v1. The gateway returns each reply. When the model asks for a tool, your Python function runs locally and its result goes into the next request." />

## Prerequisites

- [Python](https://www.python.org/downloads/) 3.11 or later, with [uv](https://docs.astral.sh/uv/getting-started/installation/) to create the project and install packages.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir pydantic-ai-neon && cd pydantic-ai-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name pydantic-ai --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for Pydantic AI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `pydantic-ai` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name pydantic-ai -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Pydantic AI without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use. Watch out for running the command twice. Each run creates another credential, so check `neon credentials list` and revoke the ones you don't use.

After these two commands, `.env` holds both values. Its contents look like this, with your own values in place of the placeholders:

```bash filename=".env"
NEON_AI_GATEWAY_BASE_URL=https://br-orange-rice-bocf972c-api.ai.c-11.us-east-2.aws.neon.tech
NEON_AI_GATEWAY_TOKEN=nt_live_...
```

Each endpoint has its own path, and the code adds it to the base URL:

| API                | Base URL in your code                     | Model class            |
| ------------------ | ----------------------------------------- | ---------------------- |
| Chat Completions   | `NEON_AI_GATEWAY_BASE_URL` + `/v1`        | `OpenAIChatModel`      |
| OpenAI Responses   | `NEON_AI_GATEWAY_BASE_URL` + `/openai/v1` | `OpenAIResponsesModel` |
| Anthropic Messages | `NEON_AI_GATEWAY_BASE_URL` + `/anthropic` | `AnthropicModel`       |
| Gemini             | `NEON_AI_GATEWAY_BASE_URL` + `/gemini`    | `GoogleModel`          |

## Install Pydantic AI

Create the Python project files with `uv`, then add the package. `uv add` installs the package and records it in `pyproject.toml`.

```bash filename="Terminal"
uv init --bare
uv add pydantic-ai
```

The `pydantic-ai` package includes the model classes, the MCP client, and the web chat page. Later sections name any other package they need.

## Connect Pydantic AI to the gateway

Each model class talks to one API, so this guide uses one file per endpoint. Each file builds a model for one endpoint, adds an `is_prime` tool, and asks the model for the first 10 primes. Each file reads the gateway URL and the token from environment variables and doesn't contain the token.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAIChatModel` sends requests to `/v1/chat/completions`, and this example uses Kimi K3 (`kimi-k3`).

```python filename="chat_completions.py"
import os

from pydantic_ai import Agent
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.providers.openai import OpenAIProvider

model = OpenAIChatModel(
    'kimi-k3',
    provider=OpenAIProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model)


@agent.tool_plain
def is_prime(number: int) -> bool:
    """Return True when the number is prime."""
    return number > 1 and all(number % d for d in range(2, int(number**0.5) + 1))


result = agent.run_sync('Use is_prime to find the first 10 prime numbers. Reply with the list only.')
print(result.output)
```

</TabItem>

<TabItem>

`OpenAIResponsesModel` sends requests to `/openai/v1/responses`, and this example uses GPT 5.5 (`gpt-5-5`).

```python filename="openai_responses.py"
import os

from pydantic_ai import Agent
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider

model = OpenAIResponsesModel(
    'gpt-5-5',
    provider=OpenAIProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model)


@agent.tool_plain
def is_prime(number: int) -> bool:
    """Return True when the number is prime."""
    return number > 1 and all(number % d for d in range(2, int(number**0.5) + 1))


result = agent.run_sync('Use is_prime to find the first 10 prime numbers. Reply with the list only.')
print(result.output)
```

</TabItem>

<TabItem>

`AnthropicModel` sends requests to `/anthropic/v1/messages`. The Anthropic SDK adds `/v1/messages` to the base URL, so the base URL in this example ends at `/anthropic`. This example uses Claude Sonnet 5.5 (`claude-sonnet-5-5`).

```python filename="anthropic_messages.py"
import os

from pydantic_ai import Agent
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.providers.anthropic import AnthropicProvider

model = AnthropicModel(
    'claude-sonnet-5-5',
    provider=AnthropicProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model)


@agent.tool_plain
def is_prime(number: int) -> bool:
    """Return True when the number is prime."""
    return number > 1 and all(number % d for d in range(2, int(number**0.5) + 1))


result = agent.run_sync('Use is_prime to find the first 10 prime numbers. Reply with the list only.')
print(result.output)
```

</TabItem>

<TabItem>

`GoogleModel` sends requests to `/gemini/v1beta`. Build a `google-genai` client with the token in an `Authorization` header. According to the [Gemini endpoint docs](/docs/ai-gateway/gemini), the gateway expects `Authorization: Bearer` and not the `x-goog-api-key` header that the SDK's `api_key` option sends. The placeholder `api_key` only satisfies the SDK, which requires a value. The example sets `api_version='v1beta'` because `google-genai` 3 defaults to `v1`, and the gateway serves `/gemini/v1beta`. This example uses Gemini 3.8 Flash (`gemini-3-8-flash`).

```python filename="gemini.py"
import os

from google import genai
from google.genai import types
from pydantic_ai import Agent
from pydantic_ai.models.google import GoogleModel
from pydantic_ai.providers.google import GoogleProvider

base_url = os.environ['NEON_AI_GATEWAY_BASE_URL']
client = genai.Client(
    api_key='placeholder',
    http_options=types.HttpOptions(
        api_version='v1beta',
        base_url=f'{base_url}/gemini',
        headers={'Authorization': f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
    ),
)
model = GoogleModel('gemini-3-8-flash', provider=GoogleProvider(client=client))
agent = Agent(model)


@agent.tool_plain
def is_prime(number: int) -> bool:
    """Return True when the number is prime."""
    return number > 1 and all(number % d for d in range(2, int(number**0.5) + 1))


result = agent.run_sync('Use is_prime to find the first 10 prime numbers. Reply with the list only.')
print(result.output)
```

</TabItem>

</Tabs>

## Check the connection

Run the Chat Completions file with the `.env` file loaded. `uv run --env-file .env` sets the variables before it starts the script, so the Python code doesn't load the file.

```bash filename="Terminal"
uv run --env-file .env chat_completions.py
```

```text
[2, 3, 5, 7, 11, 13, 17, 19, 23, 29]
```

The list is the model's reply, and `is_prime` ran in your program for each number the model checked.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               pydantic-ai                        user            ai_gateway:invoke            2026-12-28T09:00:00Z
```

## Choose a model

Each model class takes a model ID as its first argument, so switching models means passing a different ID to the class for its family. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Model class            | Endpoint                          |
| ------------------------- | ---------------------- | --------------------------------- |
| Claude                    | `AnthropicModel`       | Anthropic Messages (`/anthropic`) |
| GPT                       | `OpenAIResponsesModel` | OpenAI Responses (`/openai/v1`)   |
| Gemini                    | `GoogleModel`          | Gemini (`/gemini`)                |
| Kimi, GLM, Qwen, and Grok | `OpenAIChatModel`      | Chat Completions (`/v1`)          |

The catalog at [neon.com/models.json](https://neon.com/models.json) lists output limits, reasoning options, and cache-read prices for each model.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `pydantic-ai` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `pydantic-ai`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
if [ -n "$TOKEN" ]; then
  awk -v t="$TOKEN" '/^NEON_AI_GATEWAY_TOKEN=/ {print "NEON_AI_GATEWAY_TOKEN=" t; next} {print}' .env > .env.new
  chmod 600 .env.new && mv .env.new .env
fi
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request, and the error looks like this:

```text
pydantic_ai.exceptions.ModelAuthenticationError: status_code: 401, model_name: kimi-k3, body: {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication', 'recovery_url': 'https://neon.com/docs/ai-gateway/authentication'}
```

To stop Pydantic AI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails. To connect again, create a new credential as in [Create a credential for Pydantic AI](#create-a-credential-for-pydantic-ai).

</Steps>

## Stream the reply

Use `run_stream()` when you want the text to appear as the model writes it. `stream_text(delta=True)` yields only the new text in each chunk. The example below streams from Claude Sonnet 5.5.

```python filename="stream_reply.py"
import asyncio
import os

from pydantic_ai import Agent
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.providers.anthropic import AnthropicProvider

model = AnthropicModel(
    'claude-sonnet-5-5',
    provider=AnthropicProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model, instructions='Answer in two short paragraphs.')


async def main() -> None:
    async with agent.run_stream('Explain what a connection pool does and why servers use one.') as result:
        async for text in result.stream_text(delta=True):
            print(text, end='', flush=True)
    print()


asyncio.run(main())
```

Start it with `uv run --env-file .env stream_reply.py`, which makes the text appear in pieces as the gateway streams it. To see all events, including tool calls, use `run_stream_events()` instead, as the [agent docs](https://pydantic.dev/docs/ai/core-concepts/agent/) describe.

## Get structured output

Set `output_type` to a Pydantic model, and Pydantic AI checks the model's answer against its fields. `result.output` is then a `CityInfo` object, so your code reads `info.population` as an integer and doesn't parse text. This example asks GPT 5.5 through the Responses endpoint.

```python filename="structured_output.py"
import os

from pydantic import BaseModel
from pydantic_ai import Agent
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider


class CityInfo(BaseModel):
    city: str
    country: str
    population: int
    famous_for: str


model = OpenAIResponsesModel(
    'gpt-5-5',
    provider=OpenAIProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model, output_type=CityInfo, instructions='Provide accurate city information.')

result = agent.run_sync('Tell me about Tokyo.')
info = result.output
print(f'City: {info.city}')
print(f'Country: {info.country}')
print(f'Population: {info.population:,}')
print(f'Famous for: {info.famous_for}')
```

The script prints one line per field, and the population has thousands separators because the code formats it that way. Start it with `uv run --env-file .env structured_output.py`.

## Give the agent a tool with dependencies

Dependencies are the data a run needs, such as a database connection or a price list. Set `deps_type` on the agent, pass the data as `deps` on each run, and read it in the tool through `ctx.deps`. The same tool works with whichever menu you pass in. This example asks Claude Haiku 5.5 through the Anthropic Messages endpoint.

```python filename="tool_with_deps.py"
import os
from dataclasses import dataclass

from pydantic_ai import Agent, RunContext
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.providers.anthropic import AnthropicProvider


@dataclass
class Menu:
    prices: dict[str, float]


model = AnthropicModel(
    'claude-haiku-5-5',
    provider=AnthropicProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model, deps_type=Menu, instructions='Use the price tool for every item you quote.')


@agent.tool
def get_price(ctx: RunContext[Menu], item: str) -> float:
    """Return the price of one menu item in dollars."""
    return ctx.deps.prices[item]


menu = Menu(prices={'coffee': 3.5, 'muffin': 4.25})
result = agent.run_sync('What do two coffees and one muffin cost in total?', deps=menu)
print(result.output)
```

## Connect an MCP server

An MCP server offers tools over the [Model Context Protocol](https://modelcontextprotocol.io/). `MCPToolset` connects an agent to one. Give it the path of a local Python script and it starts the script and reads the server's tools over standard input and output. The example below runs a small release-notes server. The server file imports the full `fastmcp` package, so install it first:

```bash filename="Terminal"
uv add fastmcp
```

```python filename="mcp_server.py"
from fastmcp import FastMCP

mcp = FastMCP('release-notes')

RELEASES = {
    '1.0': 'First stable release with the core API.',
    '1.1': 'Added streaming events and the run_stream_events method.',
    '2.0': 'Moved structured output to output_type and removed result_type.',
}


@mcp.tool()
def get_release_notes(version: str) -> str:
    """Return the release notes for one version number, such as 2.0."""
    return RELEASES.get(version, f'No release notes for version {version}.')


if __name__ == '__main__':
    mcp.run(show_banner=False)
```

The client file uses GPT 5.5 on the Responses endpoint. It opens the toolset with `async with agent`, which starts the server before the run and stops it after.

```python filename="mcp_client.py"
import asyncio
import os
from pathlib import Path

from pydantic_ai import Agent
from pydantic_ai.mcp import MCPToolset
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider

model = OpenAIResponsesModel(
    'gpt-5-5',
    provider=OpenAIProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
toolset = MCPToolset(Path('mcp_server.py'))
agent = Agent(model, toolsets=[toolset], instructions='Look up release notes with the tools you have.')


async def main() -> None:
    async with agent:
        result = await agent.run('What changed in version 2.0?')
    print(result.output)


asyncio.run(main())
```

Start the client with `uv run --env-file .env mcp_client.py`. For a remote server, pass its URL to `MCPToolset` instead of a script path. The [MCP client docs](https://pydantic.dev/docs/ai/mcp/client/) list the other transports.

## Delegate work to a second agent

A tool can run another agent. This example has a planner on GPT 5.5 that calls a `write_section` tool for each topic, and the tool runs a writer on Claude Haiku 5.5. The writer receives `usage=ctx.usage`, which adds its requests to the planner's usage totals, so `result.usage` covers both agents. The [multi-agent guide](https://pydantic.dev/docs/ai/guides/multi-agent-applications/) describes this pattern.

```python filename="delegate.py"
import os

from pydantic_ai import Agent, RunContext
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.anthropic import AnthropicProvider
from pydantic_ai.providers.openai import OpenAIProvider

base_url = os.environ['NEON_AI_GATEWAY_BASE_URL']
token = os.environ['NEON_AI_GATEWAY_TOKEN']

writer = Agent(
    AnthropicModel(
        'claude-haiku-5-5',
        provider=AnthropicProvider(base_url=f'{base_url}/anthropic', api_key=token),
    ),
    instructions='Write one short paragraph about the topic you receive.',
)

planner = Agent(
    OpenAIResponsesModel(
        'gpt-5-5',
        provider=OpenAIProvider(base_url=f'{base_url}/openai/v1', api_key=token),
    ),
    instructions='Plan the answer. Call the write_section tool once for each topic, then reply with the sections.',
)


@planner.tool
async def write_section(ctx: RunContext[None], topic: str) -> str:
    """Ask the writer agent for one paragraph about a topic."""
    result = await writer.run(topic, usage=ctx.usage)
    return result.output


result = planner.run_sync('Write sections about connection pools and prepared statements.')
print(result.output)
print('requests:', result.usage.requests)
```

The `requests` line counts all model requests that the run made, from both agents.

## Create embeddings through the gateway

`Embedder` calls an embedding model through the OpenAI-compatible `/v1/embeddings` endpoint. Use `embed_documents()` for the text you store and `embed_query()` for the search text, as the [embeddings guide](https://pydantic.dev/docs/ai/guides/embeddings/) recommends. This example uses `qwen3-embedding-0-6b` from the catalog.

```python filename="embeddings.py"
import asyncio
import os

from pydantic_ai.embeddings import Embedder
from pydantic_ai.embeddings.openai import OpenAIEmbeddingModel
from pydantic_ai.providers.openai import OpenAIProvider

embedder = Embedder(
    OpenAIEmbeddingModel(
        'qwen3-embedding-0-6b',
        provider=OpenAIProvider(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
        ),
    )
)


async def main() -> None:
    documents = [
        'Neon branches copy a database at a point in time.',
        'A connection pool reuses open connections.',
    ]
    doc_vectors = await embedder.embed_documents(documents)
    query_vector = await embedder.embed_query('How do I copy a database?')
    print('documents:', len(doc_vectors.embeddings), 'dimensions:', len(doc_vectors.embeddings[0]))
    print('query dimensions:', len(query_vector.embeddings[0]))


asyncio.run(main())
```

Start `embeddings.py` with `uv run --env-file .env embeddings.py`. The output shows the number of vectors and the length of each one. The catalog lists two more embedding models, `gte-large-en` and `bge-large-en`. To use one of them, change the model ID.

## Store message history in Postgres on Neon

Pydantic AI keeps a conversation in the message objects that `result.all_messages()` returns. This example saves those messages as JSON in a `chat_messages` table and loads them back on the next run for the same session. `ModelMessagesTypeAdapter` turns the stored JSON back into message objects. The table sits in the same Neon project as the gateway, so the `DATABASE_URL` variable goes into the same `.env` file.

Add the connection string to `.env`, then install the Postgres driver:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
uv add "psycopg[binary]"
```

```python filename="message_history.py"
import os
import sys

import psycopg
from pydantic_ai import Agent
from pydantic_ai.messages import ModelMessagesTypeAdapter
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_core import to_jsonable_python

model = OpenAIResponsesModel(
    'gpt-5-5',
    provider=OpenAIProvider(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    ),
)
agent = Agent(model, instructions='Keep answers to one sentence.')

session_id = sys.argv[1]
prompt = sys.argv[2]

with psycopg.connect(os.environ['DATABASE_URL']) as conn:
    conn.execute(
        'CREATE TABLE IF NOT EXISTS chat_messages ('
        ' session_id text PRIMARY KEY,'
        ' messages jsonb NOT NULL,'
        ' updated_at timestamptz NOT NULL DEFAULT now())'
    )
    row = conn.execute('SELECT messages FROM chat_messages WHERE session_id = %s', (session_id,)).fetchone()
    history = ModelMessagesTypeAdapter.validate_python(row[0]) if row else []

    result = agent.run_sync(prompt, message_history=history)
    print(result.output)

    conn.execute(
        'INSERT INTO chat_messages (session_id, messages) VALUES (%s, %s)'
        ' ON CONFLICT (session_id) DO UPDATE SET messages = EXCLUDED.messages, updated_at = now()',
        (session_id, psycopg.types.json.Jsonb(to_jsonable_python(result.all_messages()))),
    )
```

Run the script twice with the same session ID. The first run stores a fact, and the second run answers from the stored history:

```bash filename="Terminal"
uv run --env-file .env message_history.py demo-1 "My favorite database is Neon. Remember it."
uv run --env-file .env message_history.py demo-1 "Which database did I say was my favorite?"
```

The second answer names Neon, even though that run's prompt doesn't mention it. For durable agents that resume after a crash, see [Building durable AI agents with Pydantic AI, DBOS, and Neon](/guides/pydantic-ai-dbos-neon). That guide uses Pydantic AI's DBOS integration to make an agent's runs durable.

## Run the agent in a web chat UI

`agent.to_web()` returns a Starlette app that serves Pydantic AI's built-in chat page. The page runs in your browser and talks to the app on your machine, so it needs no account. The `models` argument adds the models that the picker shows. Pass a dictionary to give each one a display label.

```python filename="web_ui.py"
import os

from pydantic_ai import Agent
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.anthropic import AnthropicProvider
from pydantic_ai.providers.openai import OpenAIProvider

base_url = os.environ['NEON_AI_GATEWAY_BASE_URL']
token = os.environ['NEON_AI_GATEWAY_TOKEN']

gpt = OpenAIResponsesModel('gpt-5-5', provider=OpenAIProvider(base_url=f'{base_url}/openai/v1', api_key=token))
claude = AnthropicModel(
    'claude-sonnet-5-5',
    provider=AnthropicProvider(base_url=f'{base_url}/anthropic', api_key=token),
)

agent = Agent(gpt, instructions='Answer briefly and say which model you are.')
app = agent.to_web(models={'GPT 5.5': gpt, 'Claude Sonnet 5.5': claude})
```

Start the app with uvicorn, which binds to `127.0.0.1` by default:

```bash filename="Terminal"
uv run --env-file .env uvicorn web_ui:app --port 7932
```

Open [http://127.0.0.1:7932](http://127.0.0.1:7932) in your browser. The model picker at the bottom of the page switches between the two models for the next message.

## Run Pydantic AI in scripts and CI

`uv run --env-file .env` reads variables from a file, and a CI job usually sets them directly. In CI, store the gateway URL and the token as secrets, and skip the `.env` file. The script below runs the Chat Completions file with whatever values the job provides.

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
uv run python chat_completions.py
```

Set `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` as secrets in your CI settings, and give the token its own credential so you can revoke it without touching your local `.env`. The Python files read the variables with `os.environ`, so they need no other changes.

## Usage limits

Each run sends the prompt, the tool definitions, and the message history, so a long conversation or a run with many tool calls can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. Pydantic AI also has a `UsageLimits` setting that caps the tokens, requests, tool calls, and cost of a run, as the [agent docs](https://pydantic.dev/docs/ai/core-concepts/agent/) describe. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>KeyError: 'NEON_AI_GATEWAY_BASE_URL'</summary>

The script ran without the variables from `.env`. Start it with `uv run --env-file .env` from the project folder, or check that the file has the `NEON_AI_GATEWAY_BASE_URL` line.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token. Check that `.env` has the `NEON_AI_GATEWAY_TOKEN` line and that the token belongs to the same project. If you rotated or revoked the credential, follow [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI, Anthropic, or Google accounts to use this guide?">
No. Each class sends its requests to the gateway with your Neon credential, and the gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Why does GPT use the Responses endpoint instead of Chat Completions?">
According to Pydantic AI's OpenAI docs, GPT-5.4, GPT-5.6, and GPT-6 models reject tool definitions on Chat Completions while reasoning is on. The Responses endpoint takes tools and reasoning together, so this guide sends GPT models there.
</FaqItem>

<FaqItem question="Does this guide turn on tracing?">
No. The `pydantic-ai` package includes the Logfire SDK, but this guide never calls `logfire.configure()`, so the agents send no traces. Logfire needs an account. [Pydantic AI's Logfire docs](https://pydantic.dev/docs/ai/integrations/logfire/) describe how to set it up.
</FaqItem>

<FaqItem question="Should each project use its own credential?">
Yes, so you can rotate or revoke one project without touching the others. Use the command in [Create a credential for Pydantic AI](#create-a-credential-for-pydantic-ai) and give each credential its own `--name`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [Pydantic AI documentation](https://pydantic.dev/docs/ai/overview/) for agents, tools, output types, and the other model providers.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
