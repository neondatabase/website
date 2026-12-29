---
title: Use Google ADK with Neon AI Gateway
subtitle: Build agents with Google's Agent Development Kit for Python and send Gemini, GPT, Claude, and open-weight model requests through Neon AI Gateway with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T01:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Agent Development Kit (ADK)](https://google.github.io/adk-docs/) is an open-source Python framework for building agents, giving them tools, and combining them into multi-agent systems. Each ADK model class sends requests to the endpoint you give it, so your code decides where the requests go.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Gemini endpoint](/docs/ai-gateway/gemini), a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). ADK's `Gemini` class takes a base URL for the first. `OpenAILlm` and `OpenAIResponsesLlm` take one for the second and third, and `AnthropicLlm` takes an Anthropic client with a base URL for the last.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to set up an ADK project, point each model class at its gateway endpoint, and test the agents in the ADK web UI. You'll also stream replies, pass work to sub-agents, connect MCP tools, and keep sessions in Lakebase Postgres.

## Demo

The tabs below show Google ADK 2.17.1 running through the gateway on Linux.

<Tabs labels={["Session", "Multi-agent", "Streaming"]}>

<TabItem>

**Session** shows the ADK web UI running `primes_gemini` on Gemini. The reply comes after a `get_primes` tool call, and the event list shows both steps.

![ADK web UI running primes_gemini on Gemini 3.8 Flash through Neon AI Gateway, with a get_primes call and the reply](https://cdn.neonapi.io/public/guides/google-adk-neon-ai-gateway/google-adk-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Multi-agent** shows the `primes_team` agent. The coordinator passes the request to `prime_writer`, which calls the tool, and then to `prime_explainer`, which writes the explanation.

![ADK web UI showing a coordinator agent transferring work to prime_writer and prime_explainer, with the agent graph on the left](https://cdn.neonapi.io/public/guides/google-adk-neon-ai-gateway/google-adk-neon-ai-gateway-team.png)

</TabItem>

<TabItem>

**Streaming** shows the `stream_primes.py` script on Claude Sonnet 5.5. The tool call and its result print as they happen, and the reply text prints as the model writes it.

![Terminal running python stream_primes.py primes_claude, printing a get_primes tool call, its result, and the list of primes](https://cdn.neonapi.io/public/guides/google-adk-neon-ai-gateway/google-adk-neon-ai-gateway-stream.png)

</TabItem>

</Tabs>

## How ADK uses the gateway

Your agent code builds a model object with the gateway base URL and the token from the environment. When you run the agent, ADK sends each model request with the tool definitions to the endpoint that the object points at. If the model replies with a tool call, ADK runs your Python function on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/google-adk-neon-ai-gateway/google-adk-neon-ai-gateway-flow.svg" title="Google ADK on your machine reads the Neon AI Gateway base URL and token from a .env file. Each agent sends model requests with its Python tool functions to one endpoint on your branch's gateway host, Gemini, Chat Completions, OpenAI Responses, or Anthropic Messages, depending on the model family. The gateway streams each reply back. When the model calls a tool, ADK runs the Python function locally and sends the result in the next request." />

## Prerequisites

- [Python](https://www.python.org/downloads/) 3.11 or later, and [uv](https://docs.astral.sh/uv/getting-started/installation/) to manage the project
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir adk-neon && cd adk-neon
neon link --project-name google-adk --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Create a credential for Google ADK

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `google-adk` and write it to a `.env` file in the project, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
neon credentials create --scope ai_gateway:invoke --name google-adk -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The first command writes your branch's gateway host to `.env`. The second limits the file to your user. The third appends the new token to the same file.

A separate credential for ADK lets you rotate or revoke it without touching the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Get the gateway URL

`.env` now holds `NEON_AI_GATEWAY_BASE_URL`, which looks like this:

```text
NEON_AI_GATEWAY_BASE_URL=https://br-muddy-moon-bnz49p6s-api.ai.c-10.us-east-2.aws.neon.tech
```

Each branch has its own gateway host, so this value changes when you use another branch. Each model class adds a path to the host, as the table shows:

| Endpoint           | Base URL in your agent code               | ADK class                                      |
| ------------------ | ----------------------------------------- | ---------------------------------------------- |
| Gemini             | `NEON_AI_GATEWAY_BASE_URL` + `/gemini`    | `Gemini`                                       |
| Chat Completions   | `NEON_AI_GATEWAY_BASE_URL` + `/v1`        | `OpenAILlm`                                    |
| OpenAI Responses   | `NEON_AI_GATEWAY_BASE_URL` + `/openai/v1` | `OpenAIResponsesLlm`                           |
| Anthropic Messages | `NEON_AI_GATEWAY_BASE_URL` + `/anthropic` | `AnthropicLlm` with an `AsyncAnthropic` client |

The Anthropic SDK adds `/v1/messages` to the `/anthropic` base URL, so don't add `/v1` there.

## Install Google ADK

Create the project file, then add ADK with the extras this guide uses:

```bash filename="Terminal"
uv init --bare --python 3.13
uv add "google-adk[extensions,mcp,db]" asyncpg python-dotenv mcp-server-time
```

The `extensions` extra brings in LiteLLM and the Anthropic SDK, `mcp` brings the MCP client that the [MCP tools](#give-an-agent-mcp-tools) section uses, and `db` brings SQLAlchemy for [session storage](#store-sessions-in-postgres-on-neon). The `asyncpg` package is the Postgres driver that session storage needs, `python-dotenv` loads `.env` in scripts, and `mcp-server-time` is the example MCP server.

## Connect Google ADK to the gateway

Each model endpoint gets its own agent folder under `agents/`. ADK's web UI and `adk run` both find an agent in a folder that has an `agent.py` file exposing `root_agent`. Each folder also needs an `__init__.py` with one line, `from . import agent`, so ADK can import it. The four files below each define a `get_primes` tool, which returns the first `count` prime numbers, and a model that points at one endpoint.

The Gemini agent sends the token in an `Authorization` header. The `google-genai` SDK requires an `api_key`, and it sends that value in an `x-goog-api-key` header, so set it to a placeholder and keep the token out of it.

```python filename="agents/primes_gemini/agent.py"
import os

from google.adk.agents import Agent
from google.adk.models import Gemini


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


token = os.environ["NEON_AI_GATEWAY_TOKEN"]
base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"]

root_agent = Agent(
    name="primes_gemini",
    model=Gemini(
        model="gemini-3-8-flash",
        base_url=f"{base_url}/gemini",
        client_kwargs={
            "api_key": "placeholder",
            "http_options": {
                "api_version": "v1beta",
                "headers": {"Authorization": f"Bearer {token}"},
            },
        },
    ),
    instruction="When the user asks for prime numbers, call get_primes and reply with the list.",
    tools=[get_primes],
)
```

The Chat Completions agent uses `OpenAILlm`, which takes the base URL and the token as arguments. This example uses `kimi-k3`. Other families that use Chat Completions, such as GLM, Qwen, Grok, gpt-oss, and Llama, work the same way with their model IDs.

```python filename="agents/primes_chat/agent.py"
import os

from google.adk.agents import Agent
from google.adk.integrations.openai import OpenAILlm


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


root_agent = Agent(
    name="primes_chat",
    model=OpenAILlm(
        model="kimi-k3",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instruction="When the user asks for prime numbers, call get_primes and reply with the list.",
    tools=[get_primes],
)
```

GPT models go to the Responses endpoint, using `OpenAIResponsesLlm` and the `/openai/v1` base URL. The file is the same as the Chat Completions one, with the class, the base URL, and the model changed:

```python filename="agents/primes_responses/agent.py"
import os

from google.adk.agents import Agent
from google.adk.integrations.openai import OpenAIResponsesLlm


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


root_agent = Agent(
    name="primes_responses",
    model=OpenAIResponsesLlm(
        model="gpt-5-5",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instruction="When the user asks for prime numbers, call get_primes and reply with the list.",
    tools=[get_primes],
)
```

Claude models use the Anthropic Messages endpoint. Pass an `AnthropicLlm` object with an `AsyncAnthropic` client, not a bare model name. The client gets the gateway's `/anthropic` base URL and the token as `auth_token`, which the SDK sends as a bearer header.

```python filename="agents/primes_claude/agent.py"
import os

from anthropic import AsyncAnthropic
from google.adk.agents import Agent
from google.adk.models.anthropic_llm import AnthropicLlm


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


client = AsyncAnthropic(
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

root_agent = Agent(
    name="primes_claude",
    model=AnthropicLlm(model="claude-sonnet-5-5", client=client),
    instruction="When the user asks for prime numbers, call get_primes and reply with the list.",
    tools=[get_primes],
)
```

Add an `__init__.py` file with the same line to each of the four folders. This is the one for `primes_gemini`:

```python filename="agents/primes_gemini/__init__.py"
from . import agent
```

## Check the connection

Run one agent from the project folder. ADK loads the `.env` file in the current folder, so the agent reads the gateway settings without extra setup:

```bash filename="Terminal"
uv run adk run agents/primes_gemini "Get the first 10 primes with the tool, then reply with the list."
```

ADK prints the agent's name in front of each reply. The reply lists the first 10 primes, from 2 to 29, after a `get_primes` call, as in the [Session](#demo) tab. Run the other three folders the same way to check their endpoints.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               google-adk                         user            ai_gateway:invoke            2026-12-28T04:17:29Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | ADK class            | Endpoint           |
| ----------------------------------------- | -------------------- | ------------------ |
| Gemini                                    | `Gemini`             | Gemini             |
| GPT                                       | `OpenAIResponsesLlm` | OpenAI Responses   |
| Claude                                    | `AnthropicLlm`       | Anthropic Messages |
| Kimi, GLM, Qwen, Grok, gpt-oss, and Llama | `OpenAILlm`          | Chat Completions   |

To use another model in one of these families, change the `model` value in the matching file. The per-model limits, prices, and reasoning levels are in [neon.com/models.json](https://neon.com/models.json).

Pass the model object to the agent, not a model name. ADK picks a backend from a bare name. According to the [Claude page](https://google.github.io/adk-docs/agents/models/anthropic/) in the ADK docs, a `claude-` name uses Google Cloud.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `google-adk` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. Then rotate it and write the new token into `.env` in place of the old line. The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && awk -v t="$TOKEN" 'BEGIN{FS=OFS="="} $1=="NEON_AI_GATEWAY_TOKEN"{$2=t}1' .env > .env.new && mv .env.new .env && chmod 600 .env
```

ADK reads `.env` when it starts, so restart `adk web` or `adk run` after you rotate. A running process keeps the old token, and its next request fails with an authentication error, as [Troubleshooting](#troubleshooting) describes.

To stop the agents from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, each request fails until you create a new credential and write it to `.env`. To connect again, follow [Create a credential for Google ADK](#create-a-credential-for-google-adk).

</Steps>

## Test agents in the ADK web UI

ADK includes a web UI for development. Start it from the project folder, so it finds the `agents` folder and its `.env` file:

```bash filename="Terminal"
uv run adk web agents
```

Open `http://127.0.0.1:8000` and choose an agent from the menu at the top. Type a message, and the event list shows each tool call and each transfer to a sub-agent. The [Session](#demo) and [Multi-agent](#demo) tabs show these views. The ADK docs say the web UI is for development only, so don't run it on a public address.

## Stream the reply

ADK streams text when you run an agent with `StreamingMode.SSE`. The runner then yields partial events while the model writes. The final event repeats the text, so the script prints the partial events and only the tool calls from that final event. Save this script as `stream_primes.py` in the project root, and pass the name of an agent folder to it:

```python filename="stream_primes.py"
import asyncio
import importlib
import sys

from dotenv import load_dotenv
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.runners import InMemoryRunner
from google.genai import types

load_dotenv()

# Pick one of the agent folders under agents/, for example primes_claude or primes_responses.
agent_name = sys.argv[1] if len(sys.argv) > 1 else "primes_chat"
root_agent = importlib.import_module(f"agents.{agent_name}.agent").root_agent


async def main() -> None:
    runner = InMemoryRunner(agent=root_agent, app_name=agent_name)
    session = await runner.session_service.create_session(app_name=agent_name, user_id="reader")
    message = types.Content(
        role="user",
        parts=[types.Part(text="Use get_primes to get the first 10 primes, then reply with the list.")],
    )
    config = RunConfig(streaming_mode=StreamingMode.SSE)
    async for event in runner.run_async(
        user_id="reader", session_id=session.id, new_message=message, run_config=config
    ):
        parts = event.content.parts if event.content and event.content.parts else []
        if event.partial:
            # Text chunks arrive here as the model writes them.
            for part in parts:
                if part.text:
                    print(part.text, end="", flush=True)
            continue
        # The complete event repeats the text, so only tool calls get printed here.
        for part in parts:
            if part.function_call:
                print(f"\n[tool call: {part.function_call.name}({part.function_call.args})]", flush=True)
            if part.function_response:
                print(f"[tool result: {part.function_response.response}]", flush=True)
    print()


asyncio.run(main())
```

Run it with the Claude agent:

```bash filename="Terminal"
uv run python stream_primes.py primes_claude
```

```text
[tool call: get_primes({'count': 10})]
[tool result: {'result': [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]}]
The first 10 primes are: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.
```

You need the `load_dotenv()` call here. `adk run` and `adk web` load `.env` for you, but a plain Python script does not, so the script has to load it before it imports an agent. Without that call, the `os.environ` lookups in the agent module raise a `KeyError`.

## Store sessions in Postgres on Neon

ADK keeps sessions in memory unless you give the runner a session service. `DatabaseSessionService` writes sessions and events to a SQL database through SQLAlchemy. Postgres works with it, so the session history can stay on the same project as your data. Add the connection string to `.env` with the Neon CLI:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

The command adds `DATABASE_URL` to the file and leaves the gateway variables in place. ADK's session service needs an async driver, so the script below switches the scheme to `postgresql+asyncpg`. It also moves the `sslmode` setting from the connection string into the `ssl` option that asyncpg reads, and drops `channel_binding`, which asyncpg doesn't read. Save the script as `neon_sessions.py`:

```python filename="neon_sessions.py"
import asyncio
import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from dotenv import load_dotenv
from google.adk.agents import Agent
from google.adk.integrations.openai import OpenAILlm
from google.adk.runners import Runner
from google.adk.sessions import DatabaseSessionService
from google.genai import types

load_dotenv()


def to_asyncpg_url(url: str) -> str:
    """Switch the URL to the asyncpg driver and turn sslmode into the ssl option that asyncpg reads."""
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query))
    query.pop("channel_binding", None)
    if query.pop("sslmode", None):
        query["ssl"] = "require"
    return urlunsplit(("postgresql+asyncpg", parts.netloc, parts.path, urlencode(query), ""))


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


async def main() -> None:
    session_service = DatabaseSessionService(db_url=to_asyncpg_url(os.environ["DATABASE_URL"]))
    agent = Agent(
        name="primes_sessions",
        model=OpenAILlm(
            model="kimi-k3",
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
        instruction="You remember what the user told you in this session.",
        tools=[get_primes],
    )
    runner = Runner(app_name="primes_sessions", agent=agent, session_service=session_service)
    session = await session_service.create_session(app_name="primes_sessions", user_id="reader")
    for text in [
        "My favorite number is 7. Remember it.",
        "What is my favorite number, and what are the first 5 primes?",
    ]:
        message = types.Content(role="user", parts=[types.Part(text=text)])
        async for event in runner.run_async(user_id="reader", session_id=session.id, new_message=message):
            if event.content and event.content.parts and event.content.parts[0].text:
                print(f"{event.author}: {event.content.parts[0].text}")
    print("session id:", session.id)
    stored = await session_service.get_session(app_name="primes_sessions", user_id="reader", session_id=session.id)
    print("events stored:", len(stored.events))


asyncio.run(main())
```

Run it with `uv run python neon_sessions.py`. The output prints the session ID and the number of stored events. The second question asks for a value from the first message, so the agent needs the stored history, which the service reads back from Neon. ADK creates its tables on the first run: `sessions`, `events`, `app_states`, `user_states`, and `adk_internal_metadata`.

## Give an agent MCP tools

ADK connects to an MCP server with `McpToolset` and a connection type. This example starts the `mcp-server-time` server over standard input and output, and passes the tools it lists to a Chat Completions agent. The model calls them the same way it calls `get_primes`. Save this as `agents/time_mcp/agent.py`, with an `__init__.py` that has the same one line as the other folders:

```python filename="agents/time_mcp/agent.py"
import os

from google.adk.agents import Agent
from google.adk.integrations.openai import OpenAILlm
from google.adk.tools.mcp_tool import McpToolset, StdioConnectionParams
from mcp import StdioServerParameters

root_agent = Agent(
    name="time_mcp",
    model=OpenAILlm(
        model="kimi-k3",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instruction="Use the time tools when the user asks about time.",
    tools=[
        McpToolset(
            connection_params=StdioConnectionParams(
                server_params=StdioServerParameters(command="mcp-server-time", args=["--local-timezone=UTC"]),
                timeout=60,
            ),
        )
    ],
)
```

Ask it for the time with `uv run adk run agents/time_mcp "What time is it in UTC now? Use a tool."`. According to the ADK docs, remote MCP servers use `StreamableHTTPConnectionParams` or `SseConnectionParams` instead, and those take a URL instead of a command.

## Pass work to sub-agents

A coordinator agent can pass a request to other agents listed in `sub_agents`. ADK adds a transfer tool to the coordinator, and the model calls it to pass the conversation on. Each sub-agent can use its own model, so this example runs the coordinator on Gemini, the tool-calling writer on Chat Completions, and the explainer on Claude. Save this as `agents/primes_team/agent.py`:

```python filename="agents/primes_team/agent.py"
import os

from anthropic import AsyncAnthropic
from google.adk.agents import Agent
from google.adk.integrations.openai import OpenAILlm
from google.adk.models import Gemini
from google.adk.models.anthropic_llm import AnthropicLlm

base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]


def get_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers."""
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes if p * p <= n):
            primes.append(n)
        n += 1
    return primes


prime_writer = Agent(
    name="prime_writer",
    description="Finds prime numbers with the get_primes tool.",
    model=OpenAILlm(model="kimi-k3", base_url=f"{base}/v1", api_key=token),
    instruction="Call get_primes with the requested count and return the list.",
    tools=[get_primes],
)

prime_explainer = Agent(
    name="prime_explainer",
    description="Explains in two sentences why a list of numbers is prime.",
    model=AnthropicLlm(
        model="claude-sonnet-5-5",
        client=AsyncAnthropic(base_url=f"{base}/anthropic", auth_token=token),
    ),
    instruction="Explain briefly why the numbers are prime. Use two sentences.",
)

root_agent = Agent(
    name="coordinator",
    model=Gemini(
        model="gemini-3-8-flash",
        base_url=f"{base}/gemini",
        client_kwargs={
            "api_key": "placeholder",
            "http_options": {"api_version": "v1beta", "headers": {"Authorization": f"Bearer {token}"}},
        },
    ),
    instruction=(
        "For a prime request, hand it to prime_writer. Then hand the list to prime_explainer. "
        "Reply with the list and the explanation."
    ),
    sub_agents=[prime_writer, prime_explainer],
)
```

Each `description` tells the coordinator when to transfer a request, so write it as a short statement of what the sub-agent does. The [Multi-agent](#demo) tab shows the transfers in the web UI. The coordinator's model needs to decide on each transfer, so use a model that supports tool calls, as in [Choose a model](#choose-a-model).

## Search the web with Gemini

Gemini can search Google while it answers. Add ADK's `google_search` tool to a Gemini agent, and the search runs inside the model call on Google's side. The gateway forwards the tool, as the [Gemini endpoint](/docs/ai-gateway/gemini#google-search-grounding) describes. Save this as `agents/gemini_search/agent.py`:

```python filename="agents/gemini_search/agent.py"
import os

from google.adk.agents import Agent
from google.adk.models import Gemini
from google.adk.tools import google_search

root_agent = Agent(
    name="search_gemini",
    model=Gemini(
        model="gemini-3-8-flash",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        client_kwargs={
            "api_key": "placeholder",
            "http_options": {
                "api_version": "v1beta",
                "headers": {"Authorization": f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
            },
        },
    ),
    instruction="Search the web before you answer. Name the sources.",
    tools=[google_search],
)
```

Ask it a question that needs current information with `uv run adk run agents/gemini_search "Find out what the first 10 primes are, and name your sources."` The reply cites the sites that the search returned. Keep search in its own agent and pass work to it from a coordinator, as the [sub-agents](#pass-work-to-sub-agents) section shows.

## Return structured output

Set `output_schema` on an agent to a Pydantic model, and ADK asks the model to reply with JSON that matches it. This example uses the Responses endpoint, so save the file as `agents/structured_gpt/agent.py`:

```python filename="agents/structured_gpt/agent.py"
import os

from google.adk.agents import LlmAgent
from google.adk.integrations.openai import OpenAIResponsesLlm
from pydantic import BaseModel, Field


class PrimeAnswer(BaseModel):
    numbers: list[int] = Field(description="The prime numbers, in order.")
    count: int = Field(description="How many numbers are in the list.")


root_agent = LlmAgent(
    name="structured_gpt",
    model=OpenAIResponsesLlm(
        model="gpt-5-5",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instruction="List the first 10 prime numbers as JSON that matches the schema.",
    output_schema=PrimeAnswer,
)
```

Run it with `uv run adk run agents/structured_gpt "Give the first 10 primes."` The reply is a JSON object with `numbers` and `count` keys. Parse the text with `PrimeAnswer.model_validate_json(text)`.

## Send requests through LiteLlm

ADK also has a `LiteLlm` wrapper that sends requests through the LiteLLM library. Use it when your code already runs on LiteLLM, or when you want its provider prefixes, such as `anthropic/` for Claude. The [LiteLLM guide](/guides/litellm-neon-ai-gateway) covers the gateway settings for LiteLLM, so this guide only shows the ADK side. Pass the Anthropic Messages base URL and the token to `LiteLlm`:

```python filename="agents/litellm_claude/agent.py"
import os

from google.adk.agents import Agent
from google.adk.models.lite_llm import LiteLlm

base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]

root_agent = Agent(
    name="litellm_claude",
    model=LiteLlm(model="anthropic/claude-haiku-5-5", api_base=f"{base}/anthropic", api_key=token),
    instruction="Answer briefly.",
)
```

## Usage limits

Each request includes the agent's instructions, its tool definitions, and the conversation so far. A long session with tool results can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Run agents in scripts and CI

`adk run` runs one message through an agent folder and prints the reply, so it works in a script or a CI job. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and write the job's `.env` file from the secret and the base URL before the command runs. Then run the agent folder you want:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
uv run adk run agents/primes_responses "Get the first 10 primes with the tool, then reply with the list."
```

## Troubleshooting

<details>
<summary>`openai.AuthenticationError: Error code: 401`</summary>

The token that the script read is revoked or rotated, or `.env` holds an old value. Run `neon credentials list -o yaml` and check the `google-adk` credential for a `revoked_at` field. If the credential is revoked, create a new one as in [Create a credential for Google ADK](#create-a-credential-for-google-adk). If it's active, restart the process so it reads the current `.env`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Google Cloud project or Vertex AI to use ADK with Neon AI Gateway?">
No. The Gemini class sends requests to the gateway's Gemini endpoint with your Neon token. The agents in this guide don't use Vertex AI, Google Cloud credentials, or a Gemini API key.
</FaqItem>

<FaqItem question="Can ADK use a local model such as Ollama or vLLM through the gateway?">
No, not through the gateway. The gateway serves hosted models, and it doesn't run a model on your machine. ADK's documentation describes Ollama and vLLM as local model servers that you reach through `LiteLlm`, which you can point at your own server with `api_base`. This guide doesn't test that route.
</FaqItem>

<FaqItem question="Does the ADK web UI need a Google account?">
No. `adk web` runs a local server, and it doesn't sign in to any account. According to the ADK docs, it stores sessions in a SQLite file for each agent by default. The script in [Store sessions in Postgres on Neon](#store-sessions-in-postgres-on-neon) keeps them in your project instead.
</FaqItem>

<FaqItem question="Should each agent use its own credential?">
One credential can serve the whole project. Keep a separate one for ADK if you want to rotate or revoke its token on its own, without changing your other apps.
</FaqItem>

</Faq>

## Next steps

- Read the [Gemini](/docs/ai-gateway/gemini), [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references.
- Read the [ADK documentation](https://google.github.io/adk-docs/) for agents, tools, sessions, and the web UI.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
