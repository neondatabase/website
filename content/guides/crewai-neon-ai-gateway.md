---
title: Use CrewAI with Neon AI Gateway
subtitle: Connect CrewAI agents, crews, and flows to Neon AI Gateway's Anthropic Messages, OpenAI Responses, Chat Completions, and embeddings endpoints, and run Claude, GPT, and open-weight models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T19:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[CrewAI](https://docs.crewai.com/) is a Python framework for building teams of agents. You give each agent a role, a goal, and tools, then group the agents into a crew or a flow. Each agent calls a language model through CrewAI's `LLM` class.

CrewAI picks the SDK from the model string. A model written as `anthropic/` goes through the Anthropic SDK. A model with `custom_openai=True` and a base URL goes through the OpenAI SDK. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project three model endpoints: an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). This guide sends Claude to Anthropic Messages, GPT to Responses, and the other model families to Chat Completions. Knowledge and memory use the [embeddings endpoint](/docs/ai-gateway/embeddings).

One Neon credential covers all three endpoints and the embeddings endpoint. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to store the credential in a `.env` file that only your user can read, and how to point CrewAI at the gateway. You'll also run an agent with a tool, stream a reply, and get structured output. You'll run a crew with two models, run a flow, connect an MCP server, and add knowledge and memory.

## Demo

The tabs below show CrewAI 1.15.54 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Memory"]}>

<TabItem>

**Session** shows the `primes.py` agent on Claude Sonnet 5.5. The agent calls the `first_primes` tool, which runs in the Python process, and then returns the list.

![CrewAI running primes.py on Claude Sonnet 5.5 through Neon AI Gateway, with the first_primes tool call and the final answer](https://cdn.neonapi.io/public/guides/crewai-neon-ai-gateway/crewai-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** runs the same task on Claude Haiku 5.5 through Anthropic Messages, GPT 5.5 through Responses, and Kimi K3 through Chat Completions. Each run prints the same list.

![Three runs of primes.py in a terminal, one each for claude-haiku-5-5, gpt-5-5, and kimi-k3, each printing the first 10 primes](https://cdn.neonapi.io/public/guides/crewai-neon-ai-gateway/crewai-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Memory** shows the memory browser from `crewai memory`, which lists a release-notes memory that the embeddings endpoint stored.

![CrewAI memory browser listing the saved memory: The release notes go out on Fridays.](https://cdn.neonapi.io/public/guides/crewai-neon-ai-gateway/crewai-neon-ai-gateway-memory.png)

</TabItem>

</Tabs>

## How CrewAI uses the gateway

Your program builds a model object for each agent, with the gateway's base URL and the token from the environment. When an agent runs, CrewAI sends each model request together with the tool definitions to the endpoint for that model. When the model asks for a tool, CrewAI runs the Python function on your machine and sends the result in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/crewai-neon-ai-gateway/crewai-neon-ai-gateway-flow.svg" title="CrewAI on your machine reads the Neon AI Gateway token and base URL from a .env file. Each agent sends its model requests to the gateway endpoint for its model family: Claude to /anthropic/v1/messages, GPT to /openai/v1/responses, and the other families to /v1/chat/completions. Knowledge and memory send embedding requests to /v1/embeddings. When the model asks for a tool, CrewAI runs the Python function on your machine and sends the result in the next request." />

## Prerequisites

- [CrewAI](https://docs.crewai.com/en/installation), which needs Python 3.10 through 3.13, and [uv](https://docs.astral.sh/uv/getting-started/installation/) to install it.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project folder and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir crewai-neon && cd crewai-neon
neon link --project-name crewai --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Create a credential for CrewAI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The commands below write the branch's gateway URL and a new credential named `crewai` to a `.env` file. The token goes from the CLI into the file, so it doesn't show in your terminal or shell history:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
neon credentials create --scope ai_gateway:invoke --name crewai -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The `chmod` command limits the file to your user. A separate credential for CrewAI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Get the gateway URL

Check the base URL that the first command wrote. It's the host for your branch:

```bash filename="Terminal"
grep NEON_AI_GATEWAY_BASE_URL .env
```

```text
NEON_AI_GATEWAY_BASE_URL=https://br-morning-truth-bocl58xg-api.ai.c-11.us-east-2.aws.neon.tech
```

CrewAI needs a different base URL for each endpoint. Add the path of each endpoint to the base URL that `.env` holds:

| API                | Base URL in your code                     | CrewAI sends requests to |
| ------------------ | ----------------------------------------- | ------------------------ |
| Anthropic Messages | `NEON_AI_GATEWAY_BASE_URL` + `/anthropic` | `/anthropic/v1/messages` |
| OpenAI Responses   | `NEON_AI_GATEWAY_BASE_URL` + `/openai/v1` | `/openai/v1/responses`   |
| Chat Completions   | `NEON_AI_GATEWAY_BASE_URL` + `/v1`        | `/v1/chat/completions`   |

## Install CrewAI

Create a project file for the guide's code, then add CrewAI and `python-dotenv`. The `anthropic` extra installs the Anthropic SDK that CrewAI uses for Claude models:

```bash filename="Terminal"
uv init --bare --name crewai-neon
uv add "crewai[anthropic]" python-dotenv
```

According to CrewAI's [telemetry docs](https://docs.crewai.com/en/telemetry/telemetry), CrewAI collects anonymous usage statistics by default. Add `CREWAI_DISABLE_TELEMETRY=true` to `.env` to turn that off. The examples in this guide assume the setting is on:

```bash filename="Terminal"
echo "CREWAI_DISABLE_TELEMETRY=true" >> .env
```

## Connect CrewAI to the gateway

Each endpoint has its own `LLM` settings. The three files below send one short message to a model on that endpoint. Each file loads `.env` and prints the reply, which should be `pong`.

<Tabs labels={["Anthropic Messages", "OpenAI Responses", "Chat Completions"]}>

<TabItem>

Claude models use the `anthropic/` prefix, and the base URL ends in `/anthropic`. CrewAI adds `/v1/messages` to it.

```python filename="anthropic_messages.py"
import os

from crewai import LLM
from dotenv import load_dotenv

load_dotenv()

llm = LLM(
    model="anthropic/claude-sonnet-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=4096,
)

print(llm.call([{"role": "user", "content": "Reply with only the word pong."}]))
```

```bash filename="Terminal"
uv run python anthropic_messages.py
```

```text
pong
```

</TabItem>

<TabItem>

GPT models use `custom_openai=True` with `api="responses"`, and the base URL ends in `/openai/v1`.

```python filename="openai_responses.py"
import os

from crewai import LLM
from dotenv import load_dotenv

load_dotenv()

llm = LLM(
    model="gpt-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    custom_openai=True,
    api="responses",
)

print(llm.call([{"role": "user", "content": "Reply with only the word pong."}]))
```

```bash filename="Terminal"
uv run python openai_responses.py
```

```text
pong
```

</TabItem>

<TabItem>

The other model families use `custom_openai=True` with a base URL that ends in `/v1`. This example uses Kimi K3.

```python filename="chat_completions.py"
import os

from crewai import LLM
from dotenv import load_dotenv

load_dotenv()

llm = LLM(
    model="kimi-k3",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    custom_openai=True,
)

print(llm.call([{"role": "user", "content": "Reply with only the word pong."}]))
```

```bash filename="Terminal"
uv run python chat_completions.py
```

```text
pong
```

</TabItem>

</Tabs>

## Check the connection

The `primes.py` file defines one agent with one tool, `first_primes`. The agent has to call the tool to get the list, so the run checks the tool path as well as the model path. The `make_llm` function picks the endpoint from the model name:

```python filename="primes.py"
import os
import sys

from crewai import LLM, Agent, Crew, Task
from crewai.tools import tool
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]


def make_llm(model: str) -> LLM:
    if model.startswith("claude-"):
        return LLM(
            model=f"anthropic/{model}",
            base_url=f"{BASE_URL}/anthropic",
            api_key=TOKEN,
            max_tokens=4096,
        )
    if model.startswith("gpt-") and not model.startswith("gpt-oss"):
        return LLM(
            model=model,
            base_url=f"{BASE_URL}/openai/v1",
            api_key=TOKEN,
            custom_openai=True,
            api="responses",
        )
    return LLM(
        model=model,
        base_url=f"{BASE_URL}/v1",
        api_key=TOKEN,
        custom_openai=True,
    )


@tool("first_primes")
def first_primes(count: int) -> str:
    """Return the first `count` prime numbers as a comma-separated list."""
    print(f"[first_primes] running on this machine with count={count}")
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return ", ".join(str(p) for p in primes)


model = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("MODEL", "claude-sonnet-5-5")

agent = Agent(
    role="Math assistant",
    goal="Answer number questions with the tools you have",
    backstory="You check number facts with the first_primes tool and report the result.",
    llm=make_llm(model),
    tools=[first_primes],
    verbose=True,
)

task = Task(
    description="Use the first_primes tool to get the first 10 prime numbers, then reply with that list.",
    expected_output="The first 10 prime numbers, separated by commas.",
    agent=agent,
)

result = Crew(agents=[agent], tasks=[task]).kickoff()
print("RESULT:", result.raw)
```

Run it with no arguments to use Claude Sonnet 5.5:

```bash filename="Terminal"
uv run python primes.py
```

CrewAI prints the agent panels as the run goes. The `[first_primes]` line shows that your process ran the tool. The `RESULT:` line is the final answer, and it should list the first 10 primes, from 2 to 29, as in the [Session](#demo) tab. CrewAI also writes warnings about approximate token counts. The run still completes, and the [troubleshooting](#troubleshooting) section explains them.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                          Principal Type  Scopes             Created At
nak_live_...                               Default AI gateway credential  user            ai_gateway:invoke  2026-12-28T02:08:12Z
nak_live_...                               Default object storage credential  user        storage:read, storage:write  2026-12-28T02:08:12Z
nak_live_...                               crewai                        user            ai_gateway:invoke  2026-12-28T02:10:44Z
```

## Choose a model

Pass a model ID as the first argument, or set the `MODEL` variable. `make_llm` picks the endpoint from the model family, so you don't change any code:

```bash filename="Terminal"
uv run python primes.py gpt-5-5
uv run python primes.py kimi-k3
```

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                   | Connection (`make_llm` branch)               | Endpoint           |
| ---------------------------------------- | -------------------------------------------- | ------------------ |
| Claude                                   | `anthropic/` prefix, base URL + `/anthropic` | Anthropic Messages |
| GPT                                      | `custom_openai=True`, `api="responses"`      | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, and Llama | `custom_openai=True`                         | Chat Completions   |

Gemini models use Chat Completions in this guide.

To add a model, copy its ID from the model catalog. For each model's context window and output limit, read its `limit` field in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `crewai` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials. If more than one is named `crewai`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in `.env` in place of the old one. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; awk -v t="$TOKEN" 'BEGIN {FS = OFS = "="} $1 == "NEON_AI_GATEWAY_TOKEN" {$2 = t} {print}' .env > .env.new && mv .env.new .env)
```

CrewAI reads the token from the environment when a process starts, so a running process keeps the old token. Start the script again after a rotation. A request that still uses the old token fails with the authentication error listed in the [troubleshooting](#troubleshooting) section.

To stop CrewAI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential gives the same error. To connect again, create a new credential as in [Create a credential for CrewAI](#create-a-credential-for-crewai).

</Steps>

## Stream the reply

Set `stream=True` on the `LLM` and listen for `LLMStreamChunkEvent` on CrewAI's event bus. Each chunk arrives as the model writes it, and the handler below prints each one as it arrives:

```python filename="stream_reply.py"
import os

from crewai import LLM
from crewai.events import crewai_event_bus
from crewai.events.types.llm_events import LLMStreamChunkEvent
from dotenv import load_dotenv

load_dotenv()


@crewai_event_bus.on(LLMStreamChunkEvent)
def print_chunk(source, event):
    print(event.chunk, end="", flush=True)


llm = LLM(
    model="claude-sonnet-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=1024,
    stream=True,
)

llm.call([{"role": "user", "content": "Count from one to five, one number per line."}])
print()
```

```bash filename="Terminal"
uv run python stream_reply.py
```

```text
1
2
3
4
5
```

The same `stream=True` setting also streams through the Responses and Chat Completions routes. To use them, change the `LLM` settings from the [Connect CrewAI](#connect-crewai-to-the-gateway) examples.

## Get structured output

Pass a Pydantic model as `response_model` to `llm.call`. CrewAI asks the model for JSON that matches the model, parses it, and returns a model instance:

```python filename="structured_reply.py"
import os

from crewai import LLM
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv()


class Dog(BaseModel):
    name: str
    age: int
    breed: str


llm = LLM(
    model="gpt-5-5",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    custom_openai=True,
    api="responses",
)

dog = llm.call(
    "Meet Kona! She is 3 years old and is a black German shepherd. Return her name, age, and breed.",
    response_model=Dog,
)
print(dog)
```

```bash filename="Terminal"
uv run python structured_reply.py
```

```text
name='Kona' age=3 breed='black German shepherd'
```

The same `response_model` argument also works with Kimi K3 on the Chat Completions route.

## Run a crew with two models

A crew can give each agent its own `LLM`. This crew uses Kimi K3 through Chat Completions for the research task and Claude Sonnet 5.5 through Anthropic Messages for the writing task. Both models use the same credential:

```python filename="two_models_crew.py"
import os

from crewai import LLM, Agent, Crew, Process, Task
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

researcher = Agent(
    role="Researcher",
    goal="Find the first prime numbers",
    backstory="You list numbers carefully.",
    llm=LLM(model="kimi-k3", base_url=f"{BASE_URL}/v1", api_key=TOKEN, custom_openai=True),
)

writer = Agent(
    role="Writer",
    goal="Write one short sentence about a list of numbers",
    backstory="You write short, plain sentences.",
    llm=LLM(model="anthropic/claude-sonnet-5-5", base_url=f"{BASE_URL}/anthropic", api_key=TOKEN, max_tokens=4096),
)

list_task = Task(
    description="List the first 5 prime numbers, separated by commas.",
    expected_output="Five numbers separated by commas.",
    agent=researcher,
)

sentence_task = Task(
    description="Write one sentence that states the list from the previous task.",
    expected_output="One sentence.",
    agent=writer,
    context=[list_task],
)

crew = Crew(agents=[researcher, writer], tasks=[list_task, sentence_task], process=Process.sequential)
print(crew.kickoff().raw)
```

```bash filename="Terminal"
uv run python two_models_crew.py
```

```text
The list is 2, 3, 5, 7, 11.
```

## Run a flow

A [flow](https://docs.crewai.com/en/concepts/flows) runs Python steps in order and passes their results along. This flow builds the question in its first step, and its second step sends that question to a model on the Chat Completions route:

```python filename="flow_reply.py"
import os

from crewai import LLM
from crewai.flow.flow import Flow, listen, start
from dotenv import load_dotenv

load_dotenv()


class PrimeFlow(Flow):
    @start()
    def pick_question(self):
        self.state["count"] = 5
        return f"List the first {self.state['count']} prime numbers, separated by commas."

    @listen(pick_question)
    def ask_model(self, question):
        llm = LLM(
            model="qwen35-122b-a10b",
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
            custom_openai=True,
        )
        return llm.call([{"role": "user", "content": question}])


flow = PrimeFlow()
print(flow.kickoff())
```

```bash filename="Terminal"
uv run python flow_reply.py
```

```text
2, 3, 5, 7, 11
```

## Give the agent an MCP tool

CrewAI connects to MCP servers through the `mcps` field on an agent. The model sees each server's tools in its request, and CrewAI sends the tool calls to the server. This small server adds two numbers. It uses the `mcp` package, which CrewAI installs with its MCP support:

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

The agent starts the server as a subprocess over standard input and output. The command uses the same Python interpreter as the agent:

```python filename="mcp_agent.py"
import os
import sys
from pathlib import Path

from crewai import LLM, Agent, Crew, Task
from crewai.mcp import MCPServerStdio
from dotenv import load_dotenv

load_dotenv()

agent = Agent(
    role="Calculator",
    goal="Add numbers with the math server tools",
    backstory="You use the add tool for sums and report the result.",
    llm=LLM(
        model="llama-4-maverick",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        custom_openai=True,
    ),
    mcps=[
        MCPServerStdio(
            command=sys.executable,
            args=[str(Path(__file__).with_name("math_server.py"))],
        )
    ],
)

task = Task(
    description="Use the add tool to add 2 and 40, then reply with the number.",
    expected_output="A number.",
    agent=agent,
)

print(Crew(agents=[agent], tasks=[task]).kickoff().raw)
```

```bash filename="Terminal"
uv run python mcp_agent.py
```

```text
42
```

## Use the embeddings endpoint for knowledge and memory

CrewAI's knowledge and memory features embed text before they search it. CrewAI uses OpenAI's embedding model by default, so set the embedder to a model from the gateway's catalog and point it at `/v1/embeddings`. This example uses `qwen3-embedding-0-6b`, which returns 1024-dimensional vectors. It attaches a text source as knowledge and stores one memory in the local `./memory` folder:

```python filename="knowledge_and_memory.py"
import os

from crewai import LLM, Agent, Crew, Memory, Task
from crewai.knowledge.source.string_knowledge_source import StringKnowledgeSource
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

EMBEDDER = {
    "provider": "openai",
    "config": {
        "model_name": "qwen3-embedding-0-6b",
        "api_key": TOKEN,
        "api_base": f"{BASE_URL}/v1",
    },
}

CHAT = LLM(model="kimi-k3", base_url=f"{BASE_URL}/v1", api_key=TOKEN, custom_openai=True)

knowledge = StringKnowledgeSource(
    content="The docs team's release code is ruby-kestrel-42.",
)

agent = Agent(
    role="Docs assistant",
    goal="Answer from the knowledge you have",
    backstory="You read the knowledge before you answer.",
    llm=CHAT,
    knowledge_sources=[knowledge],
    embedder=EMBEDDER,
)

task = Task(
    description="What is the docs team's release code? Reply with the code only.",
    expected_output="The release code.",
    agent=agent,
)

print("KNOWLEDGE:", Crew(agents=[agent], tasks=[task]).kickoff().raw)

memory = Memory(llm=CHAT, embedder=EMBEDDER, storage="./memory")
memory.remember("The release notes go out on Fridays.")
for match in memory.recall("When do the release notes go out?"):
    print("MEMORY:", match.record.content)
```

```bash filename="Terminal"
uv run python knowledge_and_memory.py
```

```text
KNOWLEDGE: ruby-kestrel-42
MEMORY: The release notes go out on Fridays.
```

Memory stays in `./memory` between runs. Open the memory browser with `uv run crewai memory --storage-path ./memory` to see the saved entries, as in the [Memory](#demo) tab.

## Run CrewAI in scripts and CI

A CI job needs the same two variables as your `.env` file. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN` with its own credential, then set `NEON_AI_GATEWAY_BASE_URL` for the job. Save this script as `ci/run-primes.sh`:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export CREWAI_DISABLE_TELEMETRY=true
uv run python primes.py claude-haiku-5-5
```

The script reads the job's environment first, because `load_dotenv` doesn't overwrite variables that are already set.

## Usage limits

Each request includes CrewAI's agent instructions, the tool definitions, and the conversation so far. A crew with several agents or a long flow can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>ValueError: custom_openai=True requires base_url, api_base, OPENAI_BASE_URL, or OPENAI_API_BASE</summary>

The `custom_openai=True` setting needs a base URL. Pass `base_url` to the `LLM`, then run the script again.

</details>

<details>
<summary>WARNING:crewai.llms.base_llm:Using an approximate input token count for model 'kimi-k3'</summary>

The warning means CrewAI estimated the input token count, because a native count wasn't available for that model. The run still completes, so you can ignore the warning.

</details>

<details>
<summary>AuthenticationError: Error code: 401 - invalid or missing credential</summary>

The gateway doesn't accept the token that CrewAI sent. The same error comes back for a token that was rotated or revoked. Run `neon credentials list` to check that the `crewai` credential still exists and isn't revoked. If you rotated it, save the new token in `.env` with the rotation command, then run the script again, because CrewAI reads the token when it starts.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI API key to use CrewAI with Neon AI Gateway?">
No. The examples read one Neon credential from `.env` and send each model request to the gateway. The gateway bills the usage to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Does CrewAI store memory or knowledge in Lakebase Postgres?">
No. CrewAI keeps memory in a local LanceDB store and knowledge in a local Qdrant store by default. CrewAI's flow persistence uses a local SQLite file. This guide doesn't add a Postgres backend, so the data stays in the local folders.
</FaqItem>

<FaqItem question="Why does this guide use Responses for GPT and Chat Completions for the other models?">
GPT models use the OpenAI Responses API, so the guide sends them to the Responses endpoint. The other families in the table run their tool calls through Chat Completions, which is the route this guide uses for them.
</FaqItem>

<FaqItem question="Should I use one credential for CrewAI and another for my app?">
Yes. A separate credential lets you rotate or revoke CrewAI's token without affecting your app. Create one with `neon credentials create --scope ai_gateway:invoke --name <name>`, and give each app its own name.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Chat Completions](/docs/ai-gateway/chat-completions), and [embeddings](/docs/ai-gateway/embeddings) references.
- For crews, flows, tools, and knowledge, see the [CrewAI documentation](https://docs.crewai.com/).
- To give CrewAI agents access to the Neon API, see [Build AI agents with CrewAI, Composio, and Neon](/guides/composio-crewai-neon).
- To scaffold a CrewAI project with the AgentStack CLI, see [Building AI agents with AgentStack and Neon](/guides/agentstack-neon).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
