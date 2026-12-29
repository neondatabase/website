---
title: Use Strands Agents with Neon AI Gateway
subtitle: Connect Strands Agents' model classes to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T03:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Strands Agents](https://strandsagents.com/docs/user-guide/sdk/model-providers/) is an open-source Python SDK from AWS for building agents. You write a short program that creates an `Agent`, gives it a model and some tools, and calls it with a prompt. When it runs, the SDK sends each model request, along with the tool definitions, to the provider behind the model object.

Strands uses Amazon Bedrock when an agent has no model. Every example in this guide creates a model object for the gateway, so no request goes to Bedrock and no AWS credentials are needed. Each model class takes a base URL through `client_args`. `OpenAIModel` sends Chat Completions requests to `/v1`, and `OpenAIResponsesModel` sends OpenAI Responses requests to `/openai/v1`. `AnthropicModel` sends Anthropic Messages requests to `/anthropic`, and `GeminiModel` sends Gemini requests to `/gemini`.

`LiteLLMModel` can reach the same endpoints through LiteLLM. The [LiteLLM guide](/guides/litellm-neon-ai-gateway) covers that setup, so this guide doesn't repeat it.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Strands Agents to each endpoint and how to check the connection with a tool call. You'll also stream replies, get structured output, connect MCP tools, run agents as tools and as a swarm, keep a session between runs, and export traces.

## Demo

The tabs below show Strands Agents 1.71.0 running through the gateway on Linux.

<Tabs labels={["Session", "Streaming", "Structured output", "Agents as tools"]}>

<TabItem>

**Session** shows `check_connection.py` calling the `first_primes` tool on Claude Sonnet 5.5 and listing the result.

![Strands Agents calling first_primes on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/strands-agents-neon-ai-gateway/strands-agents-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Streaming** shows `stream_reply.py` printing a reply as the model writes it, on GPT 5.5 through the OpenAI Responses endpoint.

![Strands Agents streaming a haiku from GPT 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/strands-agents-neon-ai-gateway/strands-agents-neon-ai-gateway-stream.png)

</TabItem>

<TabItem>

**Structured output** shows `structured_output.py` filling a Pydantic model from a tool call.

![Strands Agents returning a structured prime report from Grok 4.7 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/strands-agents-neon-ai-gateway/strands-agents-neon-ai-gateway-structured.png)

</TabItem>

<TabItem>

**Agents as tools** shows `agents_as_tools.py`, where Claude calls a prime specialist agent and adds up its result.

![Strands Agents running a specialist agent as a tool through Neon AI Gateway](https://cdn.neonapi.io/public/guides/strands-agents-neon-ai-gateway/strands-agents-neon-ai-gateway-agents.png)

</TabItem>

</Tabs>

## How Strands Agents uses the gateway

Your Python script creates a model object with the gateway base URL and the token from the environment. When you call the agent, Strands sends the prompt and the tool definitions to the endpoint of that model object. If the model asks for a tool, Strands runs your Python function and sends the result in the next request. The gateway only receives model requests, and your tool functions run on your machine.

<InlineSvg src="/docs/guides/strands-agents-neon-ai-gateway/strands-agents-neon-ai-gateway-flow.svg" title="A Python script on your machine creates a Strands model object with the gateway base URL and the token from a .env file. Strands sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway streams the reply back. When the reply asks for a tool, the script runs your Python function and sends the result in the next request." />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. Strands Agents requires Python 3.10 or later.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir strands-neon && cd strands-neon
neon link --project-name strands-agents --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for Strands Agents

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `strands` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name strands -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Strands Agents without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install Strands Agents

Create the project file with uv, then add the package with the extras for the three providers this guide uses:

```bash filename="Terminal"
uv init --app --bare
uv add "strands-agents[openai,anthropic,gemini]"
```

The `openai` extra covers Chat Completions and Responses, `anthropic` covers Claude, and `gemini` covers Gemini. `OpenAIResponsesModel` checks that the installed `openai` package is version 2.0 or later. The examples run with `uv run --env-file .env python <file>`, so the scripts read both gateway variables from `.env` and no key appears in the code.

## Connect Strands Agents to the gateway

Each tab below is a complete script for one endpoint. Each script builds one model object and sends it a question. The scripts read the base URL and the token from the environment.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAIModel` sends requests to the Chat Completions endpoint at `/v1`. The example uses `kimi-k3`, and the other families in the model table use this endpoint too.

```python filename="connect_chat_completions.py"
import os

from strands import Agent
from strands.models.openai import OpenAIModel

model = OpenAIModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="kimi-k3",
    params={"max_tokens": 4096},
)

agent = Agent(model=model, callback_handler=None)
print(agent("Say hello in five words."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python connect_chat_completions.py
```

</TabItem>

<TabItem>

`OpenAIResponsesModel` sends requests to the OpenAI Responses endpoint at `/openai/v1`. Use this class for GPT models, because the Chat Completions endpoint rejects tool calls from some GPT-6 models. The example uses `gpt-5-5`.

```python filename="connect_responses.py"
import os

from strands import Agent
from strands.models.openai_responses import OpenAIResponsesModel

model = OpenAIResponsesModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="gpt-5-5",
    params={"max_output_tokens": 4096},
)

agent = Agent(model=model, callback_handler=None)
print(agent("Say hello in five words."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python connect_responses.py
```

</TabItem>

<TabItem>

`AnthropicModel` passes the base URL to the Anthropic client, and the client adds `/v1/messages` to it. The base URL for this endpoint ends in `/anthropic` and has no `/v1`. The example uses `claude-sonnet-5-5`.

```python filename="connect_anthropic.py"
import os

from strands import Agent
from strands.models.anthropic import AnthropicModel

model = AnthropicModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="claude-sonnet-5-5",
    max_tokens=4096,
)

agent = Agent(model=model, callback_handler=None)
print(agent("Say hello in five words."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python connect_anthropic.py
```

</TabItem>

<TabItem>

`GeminiModel` passes the base URL through the Google GenAI client's `http_options`, with `v1beta` as the API version. The gateway reads the token from the `Authorization` header and doesn't read `x-goog-api-key`. The example therefore sends the token in the header, and the API key field gets a placeholder that the SDK requires. The example uses `gemini-3-1-pro`.

```python filename="connect_gemini.py"
import os

from google.genai import types
from strands import Agent
from strands.models.gemini import GeminiModel

token = os.environ["NEON_AI_GATEWAY_TOKEN"]

model = GeminiModel(
    client_args={
        "api_key": "unused",
        "http_options": types.HttpOptions(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
            api_version="v1beta",
            headers={"Authorization": f"Bearer {token}"},
        ),
    },
    model_id="gemini-3-1-pro",
    params={"max_output_tokens": 4096},
)

agent = Agent(model=model, callback_handler=None)
print(agent("Say hello in five words."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python connect_gemini.py
```

</TabItem>

</Tabs>

## Check the connection

The check gives the agent one tool and asks it to use the tool, which is a Python function in `primes.py`. The `@tool` decorator turns the function into a tool that the model can call, and the next section explains how it does that.

```python filename="primes.py"
from strands import tool


@tool
def first_primes(count: int) -> list[int]:
    """Return the first prime numbers, starting at 2.

    Args:
        count: How many prime numbers to return.
    """
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes
```

The script in `check_connection.py` gives this tool to a Claude agent and asks for the first 10 primes:

```python filename="check_connection.py"
import os

from strands import Agent
from strands.models.anthropic import AnthropicModel

from primes import first_primes

model = AnthropicModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="claude-sonnet-5-5",
    max_tokens=4096,
)

agent = Agent(
    model=model,
    tools=[first_primes],
    system_prompt="Use the tools to answer. Keep the answer short.",
)
agent("Use first_primes to get the first 10 prime numbers, then list them.")
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

The default callback handler prints each tool call as it happens and then the text of the reply. The `Tool #1` line means the model called `first_primes` once, and the reply lists the numbers that the function returned:

```text
Tool #1: first_primes
The first 10 prime numbers are 2, 3, 5, 7, 11, 13, 17, 19, 23 and 29.
```

To see the credential on the Neon side, run `neon credentials list`. Each credential appears with its scope:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               strands                            user            ai_gateway:invoke            2026-12-28T04:36:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Class                  | Example model       | Endpoint           |
| ----------------------------------------- | ---------------------- | ------------------- | ------------------ |
| Claude                                    | `AnthropicModel`       | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                       | `OpenAIResponsesModel` | `gpt-5-5`           | OpenAI Responses   |
| Gemini                                    | `GeminiModel`          | `gemini-3-1-pro`    | Gemini             |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `OpenAIModel`          | `kimi-k3`           | Chat Completions   |

To use another model, change `model_id` to its ID in the catalog and keep the class for its family. Take `max_tokens` from the `limit.output` field of that model in [neon.com/models.json](https://neon.com/models.json), so the value fits the model's output limit.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `strands` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `strands`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request, and the error ends with a message like this one:

```text
anthropic.AuthenticationError: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (path: /anthropic/v1/messages, type: authentication_error)
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop Strands Agents from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Strands Agents](#create-a-credential-for-strands-agents).

</Steps>

## Give the agent a tool

The `@tool` decorator reads three things from a function. Strands uses the function name as the tool name, the first paragraph of the docstring as the description, and the `Args` section as the description of each parameter. The type hints set the parameter types in the tool definition that the model receives. The function runs in your process when the model calls it, so a tool can read files or query a database as ordinary Python does.

Watch out for tools that change data. The model decides when to call them, based on the description. Keep the description accurate about what the function does, and add checks inside the function for inputs it shouldn't accept. To give an agent more tools, decorate more functions and list them in `tools`.

## Stream the reply

The `stream_async` method yields events while the model writes. Text arrives in events that carry a `data` key, and the script prints those pieces as they come. The example sends the agent a prompt and turns off the default callback handler, so the terminal shows only the text:

```python filename="stream_reply.py"
import asyncio
import os

from strands import Agent
from strands.models.openai_responses import OpenAIResponsesModel

model = OpenAIResponsesModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="gpt-5-5",
    params={"max_output_tokens": 4096},
)


async def main() -> None:
    agent = Agent(model=model, callback_handler=None)
    async for event in agent.stream_async("Write a haiku about databases."):
        if "data" in event:
            print(event["data"], end="", flush=True)
    print()


asyncio.run(main())
```

Launch `stream_reply.py` with `uv run --env-file .env python stream_reply.py`. The output is a short poem, printed line by line as the model writes it:

```text
Rows bloom in silence
Queries hum through indexed fields
Data dreams at rest
```

Events also cover tool calls and the end of the turn, so a web page or a log can show progress beyond the text. Filter on the keys that you need.

## Get structured output

Pass a Pydantic model as `structured_output_model`, and Strands returns the reply as an instance of that model. The `Field` descriptions tell the model what each field holds. The script reads the parsed object from `result.structured_output`:

```python filename="structured_output.py"
import os

from pydantic import BaseModel, Field
from strands import Agent
from strands.models.openai import OpenAIModel

from primes import first_primes


class PrimeReport(BaseModel):
    primes: list[int] = Field(description="The prime numbers, in order")
    count: int = Field(description="How many primes are in the list")
    largest: int = Field(description="The largest prime in the list")


model = OpenAIModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="grok-4-7",
    params={"max_tokens": 4096},
)

agent = Agent(model=model, tools=[first_primes], callback_handler=None)
result = agent(
    "Use first_primes to get the first 10 prime numbers, then fill in the report.",
    structured_output_model=PrimeReport,
)
print(result.structured_output)
```

The script prints one line when you start `structured_output.py` this way:

```text
primes=[2, 3, 5, 7, 11, 13, 17, 19, 23, 29] count=10 largest=29
```

The example uses `grok-4-7` on Chat Completions. Models that return reasoning text on this endpoint, such as Kimi and GLM, make Strands log a warning on the next turn, as the [troubleshooting](#troubleshooting) section describes.

## Connect MCP tools

An MCP server offers tools over the Model Context Protocol, and Strands can load them into an agent. The example below starts a small server with one tool over standard input and output, and the agent connects to it. The client starts the server for you, so you don't need a second terminal.

The server uses the `MCPServer` class from the `mcp` package:

```python filename="mcp_primes_server.py"
from mcp.server.mcpserver import MCPServer

mcp = MCPServer("primes")


@mcp.tool()
def first_primes(count: int) -> list[int]:
    """Return the first prime numbers, starting at 2.

    Args:
        count: How many prime numbers to return.
    """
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

The agent wraps the server in an `MCPClient`, and it passes the client in `tools`. Strands starts the server when the agent first needs it and stops it afterward:

```python filename="mcp_tools.py"
import os
import sys

from mcp import StdioServerParameters, stdio_client
from strands import Agent
from strands.models.anthropic import AnthropicModel
from strands.tools.mcp import MCPClient

model = AnthropicModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="claude-sonnet-5-5",
    max_tokens=4096,
)

server_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mcp_primes_server.py")
mcp_client = MCPClient(
    lambda: stdio_client(StdioServerParameters(command=sys.executable, args=[server_path]))
)

agent = Agent(model=model, tools=[mcp_client], system_prompt="Use the tools to answer. Keep the answer short.")
agent("Use first_primes to get the first 10 prime numbers, then list them.")
```

Start `mcp_tools.py` with `uv run --env-file .env python mcp_tools.py`. The output has the same shape as the check, because the model calls a tool and then answers:

```text
Tool #1: first_primes
Here are the first 10 primes: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.
```

The MCP client also connects to remote servers over HTTP. Strands documents those transports in its [MCP tools docs](https://strandsagents.com/docs/user-guide/sdk/tools/mcp-tools/).

## Run specialists as tools

A multi-agent setup can give one agent to another as a tool. The orchestrator calls the specialist with a request, the specialist answers with its own model and tools, and the orchestrator uses that answer in its reply. The example passes the specialist in the `tools` list directly. It uses `grok-4-7` for the specialist, which has the `first_primes` tool, and `claude-sonnet-5-5` for the orchestrator:

```python filename="agents_as_tools.py"
import os

from strands import Agent
from strands.models.anthropic import AnthropicModel
from strands.models.openai import OpenAIModel

from primes import first_primes


def chat_model(model_id: str) -> OpenAIModel:
    return OpenAIModel(
        client_args={
            "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
        },
        model_id=model_id,
        params={"max_tokens": 4096},
    )


prime_specialist = Agent(
    name="prime_specialist",
    description="Finds prime numbers. Give it the number of primes you need.",
    model=chat_model("grok-4-7"),
    system_prompt="Use first_primes to answer. Reply with the list only.",
    tools=[first_primes],
    callback_handler=None,
)

orchestrator = Agent(
    model=AnthropicModel(
        client_args={
            "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
        },
        model_id="claude-sonnet-5-5",
        max_tokens=4096,
    ),
    system_prompt="Ask the prime specialist for the primes, then add them up and report the total.",
    tools=[prime_specialist],
)

orchestrator("Find the first 10 primes and tell me their sum.")
```

Execute `agents_as_tools.py` through `uv run --env-file .env python agents_as_tools.py`. The first line names the tool that the orchestrator called, which is the specialist:

```text
Tool #1: prime_specialist
The prime specialist returned the first 10 primes: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.

Their sum is **129**.
```

The specialist's description is what the orchestrator reads when it chooses a tool, so write it as a short statement of what the specialist does. The [multi-agent docs](https://strandsagents.com/docs/user-guide/sdk/multi-agent/agents-as-tools/) describe `.as_tool()` for setting a custom name or description.

## Pass work between agents with a swarm

A swarm passes control from one agent to another. Each agent gets a tool that passes the conversation to a named agent, and the first agent in the list starts. The example below starts with a researcher on GPT 5.5 and passes the work to a writer on Kimi K3. Each agent in a swarm can use its own model:

```python filename="swarm_handoff.py"
import os

from strands import Agent
from strands.models.openai import OpenAIModel
from strands.models.openai_responses import OpenAIResponsesModel
from strands.multiagent import Swarm

researcher = Agent(
    name="researcher",
    description="Works out the facts for a question.",
    model=OpenAIResponsesModel(
        client_args={
            "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
        },
        model_id="gpt-5-5",
        params={"max_output_tokens": 4096},
    ),
    system_prompt="Work out the facts. Then hand off to the writer with the facts.",
    callback_handler=None,
)

writer = Agent(
    name="writer",
    description="Writes the final answer for the user.",
    model=OpenAIModel(
        client_args={
            "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
        },
        model_id="kimi-k3",
        params={"max_tokens": 4096},
    ),
    system_prompt="Write the final answer in two sentences, using the facts from the researcher.",
    callback_handler=None,
)

swarm = Swarm([researcher, writer], entry_point=researcher, max_handoffs=4)
result = swarm("Which prime numbers are between 10 and 30?")
print(" -> ".join(node.node_id for node in result.node_history))
print(result.results[result.node_history[-1].node_id].result)
```

Invoke `swarm_handoff.py` using `uv run --env-file .env python swarm_handoff.py`. The first line shows the path the conversation took through the agents, and the second line is the writer's answer:

```text
researcher -> writer
The prime numbers between 10 and 30 are 11, 13, 17, 19, 23, and 29. The endpoints 10 and 30 are not prime themselves, so they are naturally excluded from the list.
```

The `max_handoffs` argument caps how many transfers a run can make, so a pair of agents can't pass the conversation back and forth without end.

## Keep the session between runs

By default, an agent forgets its conversation when the script ends. A session manager saves the conversation to storage and loads it the next time you create an agent with the same session ID. The example below uses `SnapshotSessionManager` with local files. Strands recommends it for new agents, because it saves the whole agent in one snapshot. The Strands package has no Postgres session store, so this guide keeps sessions in files:

```python filename="session_chat.py"
import os
import sys

from strands import Agent
from strands.models.anthropic import AnthropicModel
from strands.session import SnapshotSessionManager
from strands.storage import LocalFileStorage

model = AnthropicModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="claude-sonnet-5-5",
    max_tokens=4096,
)

session_manager = SnapshotSessionManager(
    session_id="primes-notes",
    storage=LocalFileStorage("sessions"),
)
agent = Agent(
    model=model,
    session_manager=session_manager,
    system_prompt="Keep answers short. When asked for a fact from earlier, reply with only that fact.",
    callback_handler=None,
)
print(agent(sys.argv[1]))
```

Run the script once to tell the agent a fact, then run it again in a new process to ask for it back:

```bash filename="Terminal"
uv run --env-file .env python session_chat.py "My favorite prime is 7. Remember that."
uv run --env-file .env python session_chat.py "What is my favorite prime? Answer with the number only."
```

The second run prints `7`, which it can only know from the first run's saved conversation. Strands writes the session under `sessions/` in the project folder. Long conversations grow until they reach the model's context window, and the [context management docs](https://strandsagents.com/docs/user-guide/sdk/context-management/) describe how Strands trims them.

## Export traces with OpenTelemetry

Strands can record each step of a run as OpenTelemetry spans, with model calls, tool calls, and event loop cycles as separate spans. Traces stay off until your code calls `StrandsTelemetry`. The example below turns on the console exporter, which prints the spans to the terminal:

```python filename="tracing.py"
import os

from strands import Agent
from strands.models.anthropic import AnthropicModel
from strands.telemetry import StrandsTelemetry

from primes import first_primes

StrandsTelemetry().setup_console_exporter()

model = AnthropicModel(
    client_args={
        "base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
    },
    model_id="claude-sonnet-5-5",
    max_tokens=4096,
)

agent = Agent(model=model, tools=[first_primes], callback_handler=None)
agent("Use first_primes to get the first 5 prime numbers.")
```

Run it with `uv run --env-file .env python tracing.py`. The output is a long JSON block for each span. Each span includes the prompt text and the tool inputs, so keep console output out of shared logs. To send spans to a collector instead, install the `otel` extra with `uv add "strands-agents[otel]"`, call `setup_otlp_exporter()`, and set `OTEL_EXPORTER_OTLP_ENDPOINT` in `.env`. The [observability docs](https://strandsagents.com/docs/user-guide/sdk/observability-evaluation/traces/) list the other environment variables that the exporter reads.

## Run Strands Agents in scripts and CI

The scripts read two variables, so a CI job can skip the `.env` file and set them directly. Store the token as a secret, and set the base URL as a variable for the branch. The job then runs the script with the variables in the environment:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
uv run python check_connection.py
```

Use `uv run python` without `--env-file` in this case, because the variables are already set. With a valid token the script exits with code 0. With a token the gateway rejects, it prints the `401` error from [Rotate and revoke the credential](#rotate-and-revoke-the-credential) and exits with code 1, so the CI job fails.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run or a long session sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>KeyError: 'NEON_AI_GATEWAY_BASE_URL'</summary>

The script ran without the variables in its environment. Run it with `uv run --env-file .env python <file>` from the folder that holds `.env`, or export the variables in the same shell before you run `uv run python`.

</details>

<details>
<summary>anthropic.AuthenticationError: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (path: /anthropic/v1/messages, type: authentication_error)</summary>

The token in `.env` is revoked, rotated, or from another project. Run `neon credentials list` to check that the `strands` credential still exists, then rotate it or create a new one as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). Restart the script after you update `.env`.

</details>

<details>
<summary>reasoningContent is not supported in multi-turn conversations with the Chat Completions API</summary>

Strands prints this line as a log message, and the run continues. It appears when a Chat Completions model returns reasoning text in one turn, such as Kimi K3 and GLM 5.3 do, and the next turn sends the conversation back. Strands drops that reasoning text from the request. The `grok-4-7` model on the same endpoint doesn't log the line, so the examples in this guide use it for the multi-turn steps.

</details>

<details>
<summary>Failed to start MCP client: the client initialization failed: unhandled errors in a TaskGroup (1 sub-exception)</summary>

The MCP server failed to start, so the agent can't load its tools. The usual causes are a wrong server path in `mcp_tools.py` or a server file that fails to import. Run the server file on its own with `uv run python mcp_primes_server.py` to see the underlying error. With `mcp` 2.x, `from mcp.server.fastmcp import FastMCP` fails, so the server uses `from mcp.server.mcpserver import MCPServer`, as in this guide.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Strands Agents send requests to Amazon Bedrock with this setup?">
No. The examples pass a model object for the gateway to each agent. Strands uses Amazon Bedrock only when an agent has no model, so you don't need AWS credentials for this guide.
</FaqItem>

<FaqItem question="Why does GPT use the OpenAI Responses class and not the Chat Completions class?">
The Chat Completions endpoint on the gateway rejects tool calls from some GPT-6 models unless reasoning is off. `OpenAIResponsesModel` sends the same requests to the Responses endpoint, which handles tool calls for those models.
</FaqItem>

<FaqItem question="Should I use one credential for Strands Agents and another for my app?">
Yes. A separate credential lets you rotate or revoke the token for Strands Agents without affecting your app. Create one with `neon credentials create`, using a name that tells you which tool uses it.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [Strands Agents model provider docs](https://strandsagents.com/docs/user-guide/sdk/model-providers/) for the rest of each class's settings.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
