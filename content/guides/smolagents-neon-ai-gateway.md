---
title: Use smolagents with Neon AI Gateway
subtitle: Connect smolagents to Neon AI Gateway's Chat Completions endpoint for GPT, Kimi, Gemini, and other models, and to the Anthropic Messages endpoint for Claude, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[smolagents](https://github.com/huggingface/smolagents) is a Python library from Hugging Face for building agents. An agent gets a model and some tools, and it either writes Python code that calls the tools (`CodeAgent`) or asks for tool calls in JSON (`ToolCallingAgent`). Two of its model classes take a base URL, so you can point them at [Neon AI Gateway](/docs/ai-gateway/overview). The `OpenAIModel` class sends requests to the gateway's [Chat Completions endpoint](/docs/ai-gateway/chat-completions), and the `LiteLLMModel` class sends Claude requests to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages).

smolagents has no class for the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), so GPT models go to Chat Completions in this guide. Each branch of your project has one gateway host, with each endpoint under it. One Neon credential covers all of them. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to store the credential in a `.env` file that only your user can read, and how to point smolagents at the gateway. You'll also run a tool-calling agent, a code agent, streaming, structured output, a managed sub-agent, an MCP server, and the Gradio chat UI that comes with smolagents.

## Demo

The tabs below show smolagents 1.26.1 running through the gateway on Linux, with Python 3.13.

<Tabs labels={["Session", "Models", "Gradio UI"]}>

<TabItem>

**Session** shows `primes_agent.py` on Claude Sonnet 5.5. The agent calls the `first_primes` tool, which runs in your Python process, and then returns the list.

![smolagents running primes_agent.py on Claude Sonnet 5.5 through Neon AI Gateway, with the first_primes tool call and the final answer](https://cdn.neonapi.io/public/guides/smolagents-neon-ai-gateway/smolagents-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** runs the same script three times, on Claude Haiku 5.5 through Anthropic Messages, GPT 5.5 through Chat Completions, and Kimi K3 through Chat Completions. Each run prints the same list.

![Three runs of primes_agent.py in a terminal, for claude-haiku-5-5, gpt-5-5, and kimi-k3, each printing the first 10 primes](https://cdn.neonapi.io/public/guides/smolagents-neon-ai-gateway/smolagents-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Gradio UI** shows the chat page from `gradio_app.py` after the agent answers the primes task. The page runs locally, and it doesn't need an account.

![smolagents Gradio chat page showing a CodeAgent run that returns the first 10 primes](https://cdn.neonapi.io/public/guides/smolagents-neon-ai-gateway/smolagents-neon-ai-gateway-gradio.png)

</TabItem>

</Tabs>

## How smolagents uses the gateway

Your Python program builds a model object with the gateway's base URL and the token from your `.env` file. When an agent runs, smolagents sends each model request with its tool definitions to the endpoint for that model. When the model asks for a tool, smolagents runs the Python function in your process and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/smolagents-neon-ai-gateway/smolagents-neon-ai-gateway-flow.svg" title="smolagents in a Python program on your machine reads the Neon AI Gateway token and base URL from a .env file. The agent sends Claude requests to /anthropic/v1/messages through LiteLLM, and the other model families to /v1/chat/completions through OpenAIModel. When the model asks for a tool, the Python function runs on your machine and its result goes in the next request." />

## Prerequisites

- Python 3.12 or later, and [uv](https://docs.astral.sh/uv/getting-started/installation/) to install the packages.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir smolagents-neon && cd smolagents-neon
neon link --project-name smolagents --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Write the branch's gateway URL to a `.env` file. Then limit the file to your user, so other users on the machine can't read it:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

Check the base URL that the command wrote. It's the host for your branch:

```bash filename="Terminal"
grep NEON_AI_GATEWAY_BASE_URL .env
```

```text
NEON_AI_GATEWAY_BASE_URL=https://br-morning-truth-bocl58xg-api.ai.c-11.us-east-2.aws.neon.tech
```

Each endpoint has its own path under that host. Your code adds the path when it builds a model:

| API                | Base URL in your code                         | smolagents sends requests to                    |
| ------------------ | --------------------------------------------- | ----------------------------------------------- |
| Chat Completions   | `NEON_AI_GATEWAY_BASE_URL` + `/v1`            | `/v1/chat/completions`                          |
| Anthropic Messages | `NEON_AI_GATEWAY_BASE_URL` + `/anthropic`     | `/anthropic/v1/messages`                        |
| Gemini             | `NEON_AI_GATEWAY_BASE_URL` + `/gemini/v1beta` | `/gemini/v1beta/models/<model>:generateContent` |

## Create a credential for smolagents

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). The command below creates a credential named `smolagents` and appends its token to the `.env` file. The token goes from the CLI into the file, so it doesn't appear in your terminal or shell history:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name smolagents -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential for smolagents lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install smolagents

Create a project for the guide's files, then add smolagents with the extras that the examples use. The `openai` extra provides `OpenAIModel`, the `litellm` extra provides `LiteLLMModel`, the `gradio` extra provides the chat UI, and the `mcp` extra connects MCP servers. Keep the `mcp<2` pin, because the smolagents MCP adapter fails with MCP 2.x, as the troubleshooting section shows:

```bash filename="Terminal"
uv init --bare --name smolagents-neon
uv add "smolagents[openai,litellm,gradio,mcp]" "mcp<2" python-dotenv
```

The examples load `.env` with `python-dotenv`, so you don't need to export anything in your shell.

## Connect smolagents to the gateway

The three files below each send one short message and print the reply, which is `pong`. The first file uses `OpenAIModel` for Chat Completions. The second uses `LiteLLMModel` for Anthropic Messages, and the third uses `LiteLLMModel` for the native Gemini endpoint.

<Tabs labels={["Chat Completions", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAIModel` sends requests to the Chat Completions API. The `api_base` value ends in `/v1`, and smolagents adds `/chat/completions` to it. This file uses Kimi K3. To try another Chat Completions model, change `model_id`.

```python filename="chat_completions.py"
import os

from dotenv import load_dotenv
from smolagents import OpenAIModel

load_dotenv()

model = OpenAIModel(
    model_id="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

message = [{"role": "user", "content": [{"type": "text", "text": "Reply with only the word pong."}]}]
print(model.generate(message).content)
```

```bash filename="Terminal"
uv run python chat_completions.py
```

```text
pong
```

</TabItem>

<TabItem>

`LiteLLMModel` sends Claude requests to the Anthropic Messages API. The model ID starts with `anthropic/`, and `api_base` ends in `/anthropic`, without `/v1`, since the client adds `/v1/messages` to it. See the [LiteLLM guide](/guides/litellm-neon-ai-gateway) for the rest of the LiteLLM settings.

```python filename="anthropic_messages.py"
import os

from dotenv import load_dotenv
from smolagents import LiteLLMModel

load_dotenv()

model = LiteLLMModel(
    model_id="anthropic/claude-sonnet-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

message = [{"role": "user", "content": [{"type": "text", "text": "Reply with only the word pong."}]}]
print(model.generate(message).content)
```

```bash filename="Terminal"
uv run python anthropic_messages.py
```

```text
pong
```

</TabItem>

<TabItem>

LiteLLM's Gemini provider calls the native `generateContent` API under `/gemini/v1beta`. LiteLLM sends the key in an `x-goog-api-key` header by default, which the gateway doesn't read. This file also sends the token as a bearer `Authorization` header, as the [authentication](/docs/ai-gateway/authentication) page describes.

```python filename="gemini_native.py"
import os

from dotenv import load_dotenv
from smolagents import LiteLLMModel

load_dotenv()

token = os.environ["NEON_AI_GATEWAY_TOKEN"]
model = LiteLLMModel(
    model_id="gemini/gemini-3-8-flash",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini/v1beta",
    api_key=token,
    extra_headers={"Authorization": f"Bearer {token}"},
)

message = [{"role": "user", "content": [{"type": "text", "text": "Reply with only the word pong."}]}]
print(model.generate(message).content)
```

```bash filename="Terminal"
uv run python gemini_native.py
```

```text
pong
```

</TabItem>

</Tabs>

## Check the connection

The `primes_agent.py` file defines a `ToolCallingAgent` with one tool, `first_primes`. The agent has to call the tool to get the list, so the run checks the tool path as well as the model path. The `make_model` function picks the model class from the model ID, so you can switch models without changing the rest of the file:

```python filename="primes_agent.py"
import os
import sys

from dotenv import load_dotenv
from smolagents import REMOVE_PARAMETER, LiteLLMModel, OpenAIModel, ToolCallingAgent, tool

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


def make_model(model_id: str):
    if model_id.startswith("claude-"):
        return LiteLLMModel(
            model_id=f"anthropic/{model_id}",
            api_base=f"{BASE_URL}/anthropic",
            api_key=TOKEN,
            tool_choice="auto",
        )
    if model_id.startswith("gpt-oss"):
        return OpenAIModel(model_id=model_id, api_base=f"{BASE_URL}/v1", api_key=TOKEN, stop=REMOVE_PARAMETER)
    return OpenAIModel(model_id=model_id, api_base=f"{BASE_URL}/v1", api_key=TOKEN)


model_id = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("MODEL", "claude-sonnet-5-5")
agent = ToolCallingAgent(tools=[first_primes], model=make_model(model_id), max_steps=4)
print(agent.run("Use the first_primes tool to get the first 10 prime numbers, then reply with that list."))
```

Run it with no arguments to use Claude Sonnet 5.5:

```bash filename="Terminal"
uv run python primes_agent.py
```

The output shows two steps. In the first, the model calls `first_primes` with `count` set to 10, and the Python function runs on your machine. The `Observations` line is what that function returns. In the second, the model calls `final_answer` with the list. The last line is the answer, `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name        Principal Type  Scopes             Created At
nak_live_...                               smolagents  user            ai_gateway:invoke  2026-12-28T10:05:12Z
```

## Choose a model

Pass a model ID as the first argument, or set the `MODEL` variable. The `make_model` function picks the right class for the family:

```bash filename="Terminal"
uv run python primes_agent.py gpt-5-5
uv run python primes_agent.py kimi-k3
```

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                   | Model class and settings                                  | Endpoint           |
| ---------------------------------------- | --------------------------------------------------------- | ------------------ |
| Claude                                   | `LiteLLMModel` with `anthropic/` and `tool_choice="auto"` | Anthropic Messages |
| GPT                                      | `OpenAIModel`                                             | Chat Completions   |
| Gemini, Kimi, GLM, Qwen, Grok, and Llama | `OpenAIModel`                                             | Chat Completions   |
| gpt-oss                                  | `OpenAIModel` with `stop=REMOVE_PARAMETER`                | Chat Completions   |

Two details need care here. smolagents sends `tool_choice: "required"` by default whenever an agent has tools, and the Claude models through Anthropic Messages need `tool_choice="auto"` instead. The gpt-oss model is set up with `stop=REMOVE_PARAMETER`, which drops the `stop` parameter from its requests. Some GPT versions fail with tool calls on Chat Completions in this setup, so test a model before you rely on it.

To add a model, copy its ID from the model catalog. Context window and output limits for each model are in the `limit` field of [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `smolagents` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it. The command writes the new token into `.env` in place of the old one. The `[ -n "$TOKEN" ]` check keeps the old token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; awk -v t="$TOKEN" 'BEGIN {FS = OFS = "="} $1 == "NEON_AI_GATEWAY_TOKEN" {$2 = t} {print}' .env > .env.new && mv .env.new .env)
```

The scripts read the token from `.env` when they start. A running script keeps the old token, so start it again after a rotation. A request that still uses the old token fails with the error in the [troubleshooting](#troubleshooting) section.

To stop smolagents from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same error. To connect again, create a new credential as in [Create a credential for smolagents](#create-a-credential-for-smolagents).

</Steps>

## Let the agent write code with CodeAgent

`CodeAgent` asks the model to write Python code for each step. The code calls your tools as ordinary functions, and smolagents runs it. The `code_agent.py` file uses the same `first_primes` tool as before:

```python filename="code_agent.py"
import os

from dotenv import load_dotenv
from smolagents import CodeAgent, OpenAIModel, tool

load_dotenv()


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


model = OpenAIModel(
    model_id="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = CodeAgent(tools=[first_primes], model=model, max_steps=4)
print(agent.run("Use the first_primes tool to get the first 10 prime numbers, then reply with that list."))
```

```bash filename="Terminal"
uv run python code_agent.py
```

Watch out for the code the model writes. By default, `CodeAgent` runs that code in a local Python executor on your machine, with your user's permissions. According to the smolagents [secure code execution](https://huggingface.co/docs/smolagents/tutorials/secure_code_execution) tutorial, the local executor blocks imports that aren't on an allowed list and interrupts loops after a set number of operations. The same tutorial says that no local sandbox can be completely secure, so use a remote executor for code that you don't trust.

The same tutorial notes that you can set `executor_type` on the agent to run its code in a sandbox instead, with options `"e2b"`, `"modal"`, `"blaxel"`, and `"docker"`. Each option needs its own account or service, or a local Docker daemon, and this guide doesn't run them. The E2B option, for example, needs an E2B API key and the `e2b` extra, and the Docker option needs the `docker` extra and a running Docker daemon. The tutorial also notes that a remote executor runs only the code, so the model calls still come from your machine and need the credential there.

## Stream the reply

To see model output as it's generated, set `stream_outputs=True` on the agent. Pass `stream=True` to `agent.run` to get each step as it finishes. The `stream_primes.py` file prints the last step's output:

```python filename="stream_primes.py"
import os

from dotenv import load_dotenv
from smolagents import OpenAIModel, ToolCallingAgent, tool

load_dotenv()


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


model = OpenAIModel(
    model_id="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = ToolCallingAgent(tools=[first_primes], model=model, max_steps=4, stream_outputs=True)
for step in agent.run("Use the first_primes tool to get the first 10 prime numbers, then reply with that list.", stream=True):
    last = step
print(last.output)
```

```bash filename="Terminal"
uv run python stream_primes.py
```

```text
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

The same `stream_outputs=True` setting works with the Anthropic Messages model from the connection example. Set `tool_choice="auto"` on that model too, as in `make_model`.

## Get structured output

`use_structured_outputs_internally=True` asks the model to answer each `CodeAgent` step in a fixed JSON format. smolagents sends that format as a `response_format` field. The `structured_output.py` file uses GPT 5.5 on Chat Completions:

```python filename="structured_output.py"
import os

from dotenv import load_dotenv
from smolagents import CodeAgent, OpenAIModel, tool

load_dotenv()


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


model = OpenAIModel(
    model_id="gpt-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = CodeAgent(tools=[first_primes], model=model, max_steps=4, use_structured_outputs_internally=True)
print(agent.run("Use the first_primes tool to get the first 10 prime numbers, then reply with that list."))
```

```bash filename="Terminal"
uv run python structured_output.py
```

```text
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

This option depends on the model accepting a `response_format` field. In this setup, Claude and gpt-oss models fail with it, while GPT-5.5 and the other families in the table pass.

## Delegate work to a managed agent

A managed agent is an agent that another agent can call as a tool. You give it a `name` and a `description`, which the manager agent sees when it chooses what to call. This example uses Claude Sonnet 5.5 as the manager and Kimi K3 as the worker, both through the same credential. The `multi_agent.py` file:

```python filename="multi_agent.py"
import os

from dotenv import load_dotenv
from smolagents import CodeAgent, LiteLLMModel, OpenAIModel, ToolCallingAgent, tool

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


primes_agent = ToolCallingAgent(
    tools=[first_primes],
    model=OpenAIModel(model_id="kimi-k3", api_base=f"{BASE_URL}/v1", api_key=TOKEN),
    max_steps=4,
    name="primes_agent",
    description="Returns prime numbers with the first_primes tool.",
)

manager = CodeAgent(
    tools=[],
    model=LiteLLMModel(
        model_id="anthropic/claude-sonnet-5-5",
        api_base=f"{BASE_URL}/anthropic",
        api_key=TOKEN,
        tool_choice="auto",
    ),
    managed_agents=[primes_agent],
    max_steps=6,
)

print(manager.run("Ask the primes_agent for the first 10 prime numbers and reply with the list."))
```

```bash filename="Terminal"
uv run python multi_agent.py
```

```text
[2, 3, 5, 7, 11, 13, 17, 19, 23, 29]
```

The manager sends its request to Anthropic Messages, and the worker sends its requests to Chat Completions. Both calls go to the gateway with the same token.

## Give the agent MCP tools

smolagents connects to MCP servers with `MCPClient` and passes each server's tools to the agent like any other tool. The `math_server.py` file is a small MCP server that adds two numbers, running over standard input and output with the `mcp` package:

```python filename="math_server.py"
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("math")


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b


if __name__ == "__main__":
    mcp.run()
```

The `mcp_agent.py` file starts that server as a subprocess and gives its `add` tool to a `ToolCallingAgent`. The model sees the tool in its request, and smolagents sends the tool call to the server:

```python filename="mcp_agent.py"
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from mcp import StdioServerParameters
from smolagents import MCPClient, OpenAIModel, ToolCallingAgent

load_dotenv()

server = StdioServerParameters(
    command=sys.executable,
    args=[str(Path(__file__).with_name("math_server.py"))],
)
model = OpenAIModel(
    model_id="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

with MCPClient(server) as tools:
    agent = ToolCallingAgent(tools=tools, model=model, max_steps=4)
    print(agent.run("Use the add tool to add 2 and 40, then reply with the number."))
```

```bash filename="Terminal"
uv run python mcp_agent.py
```

```text
42
```

## Run the agent in the Gradio UI

smolagents includes `GradioUI`, a chat page that runs on your machine and shows each step of the agent's run. The `gradio_app.py` file serves a `CodeAgent` on Gradio's default local address, `127.0.0.1`, on port 7860:

```python filename="gradio_app.py"
import os

from dotenv import load_dotenv
from smolagents import CodeAgent, GradioUI, OpenAIModel, tool

load_dotenv()


@tool
def first_primes(count: int) -> str:
    """Return the first prime numbers as a comma-separated list.

    Args:
        count: How many prime numbers to return.
    """
    primes = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


model = OpenAIModel(
    model_id="kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

agent = CodeAgent(tools=[first_primes], model=model, max_steps=4)
GradioUI(agent, reset_agent_memory=True).launch(share=False)
```

```bash filename="Terminal"
GRADIO_ANALYTICS_ENABLED=False uv run python gradio_app.py
```

Open `http://127.0.0.1:7860` in your browser and send the primes task. The Gradio tab shows the code the agent wrote and the output of each step, as shown in the [Gradio UI](#demo) tab.

The command passes `share=False`, so Gradio doesn't create a public link. `GRADIO_ANALYTICS_ENABLED=False` turns off Gradio's usage analytics, which are on by default.

## Check which calls leave the gateway

The examples in this guide send model requests only to your branch's gateway host. Two other kinds of network calls can happen:

- The Gradio page loads its avatar image from `huggingface.co` in the browser.
- smolagents sends tracing data only when you install its `telemetry` extra and set up an exporter, as the [inspect runs](https://huggingface.co/docs/smolagents/tutorials/inspect_runs) tutorial shows. This guide doesn't install that extra.

The examples don't use the web search tools from the `toolkit` extra, and they don't call the Hugging Face Hub, so they don't need a Hugging Face token.

## Run smolagents in scripts and CI

A CI job needs the same two variables as your `.env` file. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN` with its own credential, then set `NEON_AI_GATEWAY_BASE_URL` for the job. Save this script as `ci/run-primes.sh`:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export GRADIO_ANALYTICS_ENABLED=False
uv run python primes_agent.py claude-haiku-5-5
```

The script reads the job's environment first, because `load_dotenv` doesn't overwrite variables that are already set.

## Usage limits

Each request includes smolagents' system prompt, the tool definitions, and the steps so far. A long agent run, or a managed agent that calls the model many times, can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits). The `max_steps` argument limits how many model calls one run makes.

## Troubleshooting

<details>
<summary>Error code: 400 - ai gateway upstream model rejected the request: Forced tool selection (tool_choice 'required' or a specific tool) is not supported for this model.</summary>

smolagents sent `tool_choice: "required"`, and the Claude model rejected it. Set `tool_choice="auto"` on the model. `make_model` in [Check the connection](#check-the-connection) does this for Claude models.

</details>

<details>
<summary>litellm.UnsupportedParamsError: claude-sonnet-5-5 does not support forced tool use</summary>

The `LiteLLMModel` rejected `tool_choice='required'` before it sent the request. Pass `tool_choice="auto"` to the `LiteLLMModel` instance, as in the Claude examples.

</details>

<details>
<summary>ImportError: cannot import name 'streamablehttp_client' from 'mcp.client.streamable_http'</summary>

The `mcp` package installed was version 2.x, and smolagents' MCP adapter needs the 1.x client. Run `uv add "mcp<2"` in the project folder, then run the script again.

</details>

<details>
<summary>Error code: 401 - invalid or missing credential</summary>

The gateway doesn't accept the token that smolagents sent. The same error comes back for a rotated or revoked token. Run `neon credentials list` to check that the `smolagents` credential still exists and isn't revoked. If you rotated it, check that `.env` holds the new token, then run the script again, because smolagents reads the token when the process starts.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI, Anthropic, or Hugging Face account to use smolagents with Neon AI Gateway?">
No. The examples read one Neon credential from `.env` and send each model request to the gateway. The gateway bills the usage to your AI Gateway prepaid balance. The examples don't use the Hugging Face Hub, so they don't need a Hugging Face token either.
</FaqItem>

<FaqItem question="Does smolagents keep agent memory in Lakebase Postgres?">
No. smolagents keeps a run's steps in memory inside the Python process. That memory is gone when the process exits. smolagents has no Postgres integration, so this guide doesn't store memory in Neon.
</FaqItem>

<FaqItem question="Can smolagents use the gateway's embeddings endpoint?">
Not with the built-in classes. The smolagents RAG example uses BM25, a keyword retriever, and doesn't call an embedding model, so this guide doesn't use the [embeddings endpoint](/docs/ai-gateway/embeddings).
</FaqItem>

<FaqItem question="Should I use one credential for smolagents and another for my app?">
Yes. A separate credential lets you rotate or revoke smolagents' token without affecting your app. Create one the same way as in [Create a credential for smolagents](#create-a-credential-for-smolagents), and give each app its own name.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [smolagents documentation](https://huggingface.co/docs/smolagents) for agents, tools, and executors.
- To use the same models through LiteLLM, see the [LiteLLM guide](/guides/litellm-neon-ai-gateway).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
