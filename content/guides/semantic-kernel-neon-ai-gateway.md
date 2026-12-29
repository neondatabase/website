---
title: Use Semantic Kernel with Neon AI Gateway
subtitle: Connect Microsoft Semantic Kernel's Python and .NET clients to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:05:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Semantic Kernel](https://learn.microsoft.com/semantic-kernel/) is Microsoft's SDK for adding AI to Python and .NET apps. You create a `Kernel`, register a chat service and some plugins, and the SDK sends each model request for you. A plugin holds Python functions that the model can call. When the model asks for one, the SDK runs it and sends the result back.

Each service takes a client object from the vendor's own SDK, and that client holds the base URL. `OpenAIChatCompletion` and `OpenAITextEmbedding` take an `AsyncOpenAI` client, and `OpenAIResponsesAgent` takes one too. `AnthropicChatCompletion` takes an `AsyncAnthropic` client, and `GoogleAIChatCompletion` takes a `google-genai` client. Point each client at the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch, and its requests go there.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Semantic Kernel to each endpoint and how to check the connection with a kernel function. You'll also stream replies, get structured output, keep chat history, and run agents. You'll store embeddings in Lakebase Postgres for retrieval, trace runs with OpenTelemetry, and send chat requests from .NET.

## Demo

The tabs below show Semantic Kernel 1.48.0 for Python running through the gateway on Linux.

<Tabs labels={["Primes check", "Postgres retrieval"]}>

<TabItem>

**Primes check** shows the command and the ten primes that the connection check prints.

![Semantic Kernel printing the first ten primes after a function call through Neon AI Gateway](https://cdn.neonapi.io/public/guides/semantic-kernel-neon-ai-gateway/semantic-kernel-neon-ai-gateway-terminal-check.png)

</TabItem>

<TabItem>

**Postgres retrieval** shows the IDs and scores of the two notes closest to a question, and the answer the model writes from them.

![Semantic Kernel searching embeddings in Lakebase Postgres and answering through Neon AI Gateway](https://cdn.neonapi.io/public/guides/semantic-kernel-neon-ai-gateway/semantic-kernel-neon-ai-gateway-terminal-rag.png)

</TabItem>

</Tabs>

## How Semantic Kernel uses the gateway

Your Python script creates a `Kernel`, adds a chat service with the gateway base URL and the token from the environment, and registers plugin functions. When the script runs a prompt, the SDK sends the prompt and the function definitions to the endpoint for that service. If the model asks for a function, the SDK runs your Python function and sends its result in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/semantic-kernel-neon-ai-gateway/semantic-kernel-neon-ai-gateway-flow.svg" title="Flow diagram of Semantic Kernel sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, Chat Completions, and Gemini endpoints" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs the Python version and the packages for this project. Semantic Kernel requires Python 3.11 or later.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- For the .NET section only, the [.NET 9 SDK](https://dotnet.microsoft.com/download)

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir semantic-kernel-neon && cd semantic-kernel-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name semantic-kernel --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. Each client adds its own endpoint path, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for Semantic Kernel

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `semantic-kernel` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name semantic-kernel -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for this app without affecting the `Default AI gateway credential` that new projects get, or the credentials your other apps use.

## Install Semantic Kernel

Create the project file with uv, then add Semantic Kernel. The `postgres` extra installs `psycopg` for the Postgres store. The `anthropic` and `google` extras install the clients for those providers:

```bash filename="Terminal"
uv init --app --bare
uv add "semantic-kernel[postgres,anthropic,google]"
```

The examples in this guide run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the gateway variables into the process, so the scripts read them with `os.environ`, and no key appears in the code.

## Connect Semantic Kernel to the gateway

Each tab below is a complete script for one endpoint. All four endpoints accept the same token, and each script differs in its client and endpoint path.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

`OpenAIChatCompletion` sends requests to the Chat Completions endpoint at `/v1`. The example uses `kimi-k3`, and the other families in the model table below use this endpoint too.

```python filename="chat_completions.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion

kernel = Kernel()
kernel.add_service(
    OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
)


async def main() -> None:
    result = await kernel.invoke_prompt("Say hello in five words.")
    print(result)


asyncio.run(main())
```

Get a reply from `kimi-k3` with:

```bash filename="Terminal"
uv run --env-file .env python chat_completions.py
```

</TabItem>

<TabItem>

`OpenAIResponsesAgent` sends requests to the OpenAI Responses endpoint at `/openai/v1`. The gateway rejects requests that ask it to store a response, so the agent sets `store_enabled=False`.

```python filename="responses.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.agents import OpenAIResponsesAgent

agent = OpenAIResponsesAgent(
    ai_model_id="gpt-5-5",
    client=AsyncOpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    instructions="Keep answers short.",
    store_enabled=False,
)


async def main() -> None:
    response = await agent.get_response("Say hello in five words.")
    print(response.message.content)


asyncio.run(main())
```

Send the same question to `gpt-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python responses.py
```

</TabItem>

<TabItem>

`AnthropicChatCompletion` sends requests with an `AsyncAnthropic` client. The Anthropic client adds `/v1/messages` to the base URL, so the base URL ends in `/anthropic` and has no `/v1`. The service also takes the token as `api_key`. Without it, the service fails when it starts.

```python filename="anthropic_messages.py"
import asyncio
import os

from anthropic import AsyncAnthropic
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.anthropic import AnthropicChatCompletion

kernel = Kernel()
kernel.add_service(
    AnthropicChatCompletion(
        ai_model_id="claude-sonnet-5-5",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        async_client=AsyncAnthropic(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
)


async def main() -> None:
    result = await kernel.invoke_prompt("Say hello in five words.")
    print(result)


asyncio.run(main())
```

Try `claude-sonnet-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python anthropic_messages.py
```

</TabItem>

<TabItem>

`GoogleAIChatCompletion` takes a `google-genai` client. The base URL goes into the client's HTTP options, and the token goes in an `Authorization: Bearer` header, because the gateway checks that header for Gemini requests. The `api_key` argument is a placeholder. The Google client raises an error without a key, even when the header carries the token.

```python filename="gemini.py"
import asyncio
import os

from google import genai
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.google.google_ai import GoogleAIChatCompletion

http_options = genai.types.HttpOptions(
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
    api_version="v1beta",
    headers={"Authorization": f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
)

kernel = Kernel()
kernel.add_service(
    GoogleAIChatCompletion(
        gemini_model_id="gemini-3-1-pro",
        client=genai.Client(api_key="unused", http_options=http_options),
    )
)


async def main() -> None:
    result = await kernel.invoke_prompt("Say hello in five words.")
    print(result)


asyncio.run(main())
```

Try `gemini-3-1-pro` with:

```bash filename="Terminal"
uv run --env-file .env python gemini.py
```

</TabItem>

</Tabs>

## Check the connection

Run a kernel with one plugin. The model calls `first_primes` to get the list, then it answers. Semantic Kernel reads the function's name, description, and parameter types, and sends them to the model as the tool definition. Enable automatic function calling with `FunctionChoiceBehavior.Auto()`, so the SDK runs the function and sends its result back.

```python filename="check_connection.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings
from semantic_kernel.functions import KernelArguments, kernel_function


class PrimesPlugin:
    @kernel_function(name="first_primes", description="Return the first count prime numbers, starting at 2.")
    def first_primes(self, count: int) -> list[int]:
        primes: list[int] = []
        candidate = 2
        while len(primes) < count:
            if all(candidate % p for p in primes if p * p <= candidate):
                primes.append(candidate)
            candidate += 1
        return primes


kernel = Kernel()
kernel.add_service(
    OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
)
kernel.add_plugin(PrimesPlugin(), plugin_name="primes")

settings = OpenAIChatPromptExecutionSettings(function_choice_behavior=FunctionChoiceBehavior.Auto())


async def main() -> None:
    result = await kernel.invoke_prompt(
        "Use first_primes to get the first 10 prime numbers. Reply with only the numbers, separated by commas.",
        arguments=KernelArguments(settings=settings),
    )
    print(result)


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
nak_live_...                               semantic-kernel                    user            ai_gateway:invoke            2026-12-28T14:05:00Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                        | Service                   | Example model       | Endpoint           |
| --------------------------------------------- | ------------------------- | ------------------- | ------------------ |
| Claude                                        | `AnthropicChatCompletion` | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                           | `OpenAIResponsesAgent`    | `gpt-5-5`           | OpenAI Responses   |
| Gemini                                        | `GoogleAIChatCompletion`  | `gemini-3-1-pro`    | Gemini             |
| Kimi, GLM, Qwen, Grok, gpt-oss, and Llama 3.3 | `OpenAIChatCompletion`    | `kimi-k3`           | Chat Completions   |

Llama 4 Maverick is not in the table. It writes the function call as plain text, so the function doesn't run.

To use another model, change `ai_model_id` to its ID in the catalog, and keep the service for its family. Take the output limit and the reasoning options for that model from the `limit` and `reasoning_options` fields in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `semantic-kernel` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `semantic-kernel`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

A script that still holds the old token fails on its next request with this error:

```text
Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop the app from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Semantic Kernel](#create-a-credential-for-semantic-kernel).

</Steps>

## Stream the reply

Streaming prints the reply as the model produces it. `get_streaming_chat_message_content` yields one chunk at a time, and each chunk holds a piece of the text. The script prints each piece without a line break, then ends the line after the last chunk.

```python filename="stream.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings
from semantic_kernel.contents import ChatHistory

chat_service = OpenAIChatCompletion(
    ai_model_id="kimi-k3",
    async_client=AsyncOpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
)


async def main() -> None:
    history = ChatHistory()
    history.add_system_message("You are a creative storyteller.")
    history.add_user_message("Write a haiku about serverless databases.")

    async for chunk in chat_service.get_streaming_chat_message_content(history, OpenAIChatPromptExecutionSettings()):
        print(chunk.content, end="", flush=True)
    print()


asyncio.run(main())
```

Start the script with `uv run --env-file .env python stream.py`. The haiku prints as the model writes it.

## Get structured output

Structured output fills a Pydantic model from the reply. The `response_format` setting tells the service which model to fill, and the SDK sends the model's schema with the request. The script validates the reply's JSON with the model and prints the result.

```python filename="structured_output.py"
import asyncio
import os

from openai import AsyncOpenAI
from pydantic import BaseModel
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings
from semantic_kernel.contents import ChatHistory


class Release(BaseModel):
    product: str
    version: str
    breaking_changes: list[str]


chat_service = OpenAIChatCompletion(
    ai_model_id="kimi-k3",
    async_client=AsyncOpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
)


async def main() -> None:
    history = ChatHistory()
    history.add_system_message("Extract the release details from the text.")
    history.add_user_message("Acme Queue 4.0 is out. It drops the v1 API and renames the retry flag to max_attempts.")

    settings = OpenAIChatPromptExecutionSettings(response_format=Release)
    result = await chat_service.get_chat_message_content(history, settings)
    release = Release.model_validate_json(result.content)
    print(release)


asyncio.run(main())
```

The output is one line that contains the model's fields. The list field holds the breaking changes that the model found in the sentence.

## Keep chat history

A `ChatHistory` holds the messages of one conversation. Add each reply to the history with `add_message`, so the next request carries the earlier turns. Without it, the second request starts with no context.

```python filename="chat_history.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings
from semantic_kernel.contents import ChatHistory

chat_service = OpenAIChatCompletion(
    ai_model_id="kimi-k3",
    async_client=AsyncOpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
)


async def main() -> None:
    history = ChatHistory()
    history.add_system_message("Keep answers to one sentence.")
    settings = OpenAIChatPromptExecutionSettings()

    history.add_user_message("My name is Alice. Remember it.")
    first = await chat_service.get_chat_message_content(history, settings)
    history.add_message(first)
    print("TURN1", first.content)

    history.add_user_message("What is my name?")
    second = await chat_service.get_chat_message_content(history, settings)
    history.add_message(second)
    print("TURN2", second.content)


asyncio.run(main())
```

The second `TURN2` line answers from the first turn. Each `TURN` line prints the text of one reply.

## Run agents in a sequence

`SequentialOrchestration` runs agents one after another. Each agent here is a `ChatCompletionAgent` with its own instructions and the same chat service. Each agent receives the messages of the one before it, so the writer sees the facts that the researcher listed. `InProcessRuntime` runs the agents in the same process, and `get` waits for the last agent's result.

```python filename="sequential.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.agents import Agent, ChatCompletionAgent, SequentialOrchestration
from semantic_kernel.agents.runtime import InProcessRuntime
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion
from semantic_kernel.contents import ChatMessageContent


def get_agents() -> list[Agent]:
    service = OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
    researcher = ChatCompletionAgent(
        name="researcher",
        instructions="List three facts about the topic. Use short bullet points.",
        service=service,
    )
    writer = ChatCompletionAgent(
        name="writer",
        instructions="Write two sentences for a changelog from the facts you receive.",
        service=service,
    )
    return [researcher, writer]


def print_message(message: ChatMessageContent) -> None:
    print(f"# {message.name}\n{message.content}")


async def main() -> None:
    orchestration = SequentialOrchestration(members=get_agents(), agent_response_callback=print_message)

    runtime = InProcessRuntime()
    runtime.start()

    result = await orchestration.invoke(task="Topic: connection pooling in Postgres.", runtime=runtime)
    value = await result.get()
    print(f"***** Result *****\n{value}")

    await runtime.stop_when_idle()


asyncio.run(main())
```

The callback prints each agent's reply as it finishes, starting with `# researcher`. The `Result` line holds the last agent's reply.

## Run a group chat

`GroupChatOrchestration` puts several agents in one conversation. `RoundRobinGroupChatManager` decides who speaks next, in turn, and stops after `max_rounds` turns. Each agent sees the whole conversation so far.

```python filename="group_chat.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.agents import Agent, ChatCompletionAgent, GroupChatOrchestration, RoundRobinGroupChatManager
from semantic_kernel.agents.runtime import InProcessRuntime
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion
from semantic_kernel.contents import ChatMessageContent


def get_agents() -> list[Agent]:
    service = OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
    copywriter = ChatCompletionAgent(
        name="copywriter",
        description="Writes a short slogan.",
        instructions="Propose one short slogan for the product. Keep it under twelve words.",
        service=service,
    )
    critic = ChatCompletionAgent(
        name="critic",
        description="Reviews the slogan and suggests one change.",
        instructions="Review the latest slogan in one sentence and suggest one change.",
        service=service,
    )
    return [copywriter, critic]


def print_message(message: ChatMessageContent) -> None:
    print(f"**{message.name}**\n{message.content}")


async def main() -> None:
    orchestration = GroupChatOrchestration(
        members=get_agents(),
        manager=RoundRobinGroupChatManager(max_rounds=3),
        agent_response_callback=print_message,
    )

    runtime = InProcessRuntime()
    runtime.start()

    result = await orchestration.invoke(
        task="Create a slogan for a serverless Postgres database.",
        runtime=runtime,
    )
    value = await result.get()
    print(f"***** Result *****\n{value}")

    await runtime.stop_when_idle()


asyncio.run(main())
```

The `max_rounds` value sets how many turns the manager allows before the run ends. With two agents and `max_rounds=3`, the first agent speaks in the last round.

## Route a chat to a specialist agent

`HandoffOrchestration` starts with one agent that decides who should answer. `OrchestrationHandoffs` defines which agent can send the conversation to which other agent. Each specialist ends its turn by calling `complete_task`, which returns the answer to the caller.

```python filename="handoff.py"
import asyncio
import os

from openai import AsyncOpenAI
from semantic_kernel.agents import Agent, ChatCompletionAgent, HandoffOrchestration, OrchestrationHandoffs
from semantic_kernel.agents.runtime import InProcessRuntime
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion
from semantic_kernel.contents import ChatMessageContent


def get_agents() -> tuple[list[Agent], OrchestrationHandoffs]:
    service = OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
    triage = ChatCompletionAgent(
        name="triage",
        description="Routes support questions.",
        instructions="Decide who should handle the request. Send billing questions to billing and database questions to database.",
        service=service,
    )
    billing = ChatCompletionAgent(
        name="billing",
        description="Answers billing questions.",
        instructions="Answer billing questions in one sentence, then call complete_task.",
        service=service,
    )
    database = ChatCompletionAgent(
        name="database",
        description="Answers database questions.",
        instructions="Answer database questions in one sentence, then call complete_task.",
        service=service,
    )
    handoffs = (
        OrchestrationHandoffs()
        .add_many(
            source_agent=triage.name,
            target_agents={
                billing.name: "Transfer to this agent for billing questions",
                database.name: "Transfer to this agent for database questions",
            },
        )
        .add(source_agent=billing.name, target_agent=triage.name, description="Transfer back for other questions")
        .add(source_agent=database.name, target_agent=triage.name, description="Transfer back for other questions")
    )
    return [triage, billing, database], handoffs


def print_message(message: ChatMessageContent) -> None:
    print(f"**{message.name}**\n{message.content}")


async def main() -> None:
    agents, handoffs = get_agents()
    orchestration = HandoffOrchestration(
        members=agents,
        handoffs=handoffs,
        agent_response_callback=print_message,
    )

    runtime = InProcessRuntime()
    runtime.start()

    result = await orchestration.invoke(
        task="A developer asks how to test a schema change without touching production data.",
        runtime=runtime,
    )
    value = await result.get(timeout=120)
    print(f"***** Result *****\n{value}")

    await runtime.stop_when_idle()


asyncio.run(main())
```

The callback prints `triage` and then the specialist that answered. The `Result` line holds the summary that the orchestration returns after the specialist finishes.

## Store embeddings in Postgres on Neon

Retrieval stores a note as text and as a vector. The vector comes from `qwen3-embedding-0-6b` through the gateway's `/v1/embeddings` endpoint, and it has 1024 dimensions. The question is embedded the same way, and the Postgres store returns the notes closest to it. Store the connection string from your project in `.env`, then enable the `vector` extension:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
uv run --env-file .env python setup_pgvector.py
```

The first command adds `DATABASE_URL` to `.env` and keeps the other lines. The second command enables `pgvector` in the database and prints its version. The Postgres store needs the extension before it creates a table.

```python filename="setup_pgvector.py"
import os

import psycopg

with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    version = conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()
    print("pgvector", version[0])
```

The retrieval script defines a data model with `vectorstoremodel`. The `embedding` field is the vector, and the `dimensions` value must match the embedding model. The script stores the vectors it computes, then searches with the question's vector. The `score` is a cosine distance, so a lower number means a closer match.

```python filename="rag_postgres.py"
import asyncio
import os
from dataclasses import dataclass
from typing import Annotated

from openai import AsyncOpenAI
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings, OpenAITextEmbedding
from semantic_kernel.connectors.postgres import PostgresCollection, PostgresSettings
from semantic_kernel.contents import ChatHistory
from semantic_kernel.data.vector import VectorStoreField, vectorstoremodel

BASE = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]

embedder = OpenAITextEmbedding(
    ai_model_id="qwen3-embedding-0-6b",
    async_client=AsyncOpenAI(base_url=f"{BASE}/v1", api_key=TOKEN),
)


@vectorstoremodel(collection_name="guide_notes")
@dataclass
class Note:
    id: Annotated[str, VectorStoreField("key")]
    text: Annotated[str, VectorStoreField("data")]
    embedding: Annotated[list[float] | None, VectorStoreField("vector", dimensions=1024, type="float")] = None


NOTES = [
    "Neon branches copy a database at a point in time, so you can test schema changes safely.",
    "A Neon credential with the ai_gateway:invoke scope lets an app call the AI Gateway.",
    "Connection pooling reuses a small set of Postgres connections for many clients.",
]


async def main() -> None:
    vectors = await embedder.generate_embeddings(NOTES)
    records = [
        Note(id=str(i), text=text, embedding=list(vector))
        for i, (text, vector) in enumerate(zip(NOTES, vectors), start=1)
    ]
    settings = PostgresSettings(connection_string=os.environ["DATABASE_URL"])

    async with PostgresCollection(record_type=Note, settings=settings) as collection:
        if not await collection.collection_exists():
            await collection.ensure_collection_exists()
        await collection.upsert(records)

        question = "How do I let my app call the gateway?"
        query = await embedder.generate_embeddings([question])
        search = await collection.search(vector=list(query[0]), top=2)
        context = []
        async for result in search.results:
            print("HIT", round(result.score, 3), result.record.id)
            context.append(result.record.text)

    chat_service = OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(base_url=f"{BASE}/v1", api_key=TOKEN),
    )
    history = ChatHistory()
    history.add_system_message("Answer from the notes you receive. Keep the answer to one sentence.")
    history.add_user_message("Notes:\n- " + "\n- ".join(context) + f"\n\nQuestion: {question}")
    answer = await chat_service.get_chat_message_content(history, OpenAIChatPromptExecutionSettings())
    print("ANSWER", answer.content)


asyncio.run(main())
```

Start the retrieval script with `uv run --env-file .env python rag_postgres.py`. Each `HIT` line shows a score and the ID of a note. The `ANSWER` line is the reply that uses the two closest notes.

## Trace runs with OpenTelemetry

Semantic Kernel emits OpenTelemetry spans for model calls and function calls when `SEMANTICKERNEL_EXPERIMENTAL_GENAI_ENABLE_OTEL_DIAGNOSTICS` is `true`. The script sets that variable, creates a tracer provider with an exporter that prints span names, and then runs the connection check. Install the SDK first:

```bash filename="Terminal"
uv add opentelemetry-sdk
```

```python filename="observability.py"
import asyncio
import os
from collections.abc import Sequence

os.environ.setdefault("SEMANTICKERNEL_EXPERIMENTAL_GENAI_ENABLE_OTEL_DIAGNOSTICS", "true")

from opentelemetry import trace  # noqa: E402
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider  # noqa: E402
from opentelemetry.sdk.trace.export import SimpleSpanProcessor, SpanExporter, SpanExportResult  # noqa: E402
from openai import AsyncOpenAI  # noqa: E402
from semantic_kernel import Kernel  # noqa: E402
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior  # noqa: E402
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion, OpenAIChatPromptExecutionSettings  # noqa: E402
from semantic_kernel.functions import KernelArguments, kernel_function  # noqa: E402


class PrintSpanNames(SpanExporter):
    def export(self, spans: Sequence[ReadableSpan]) -> SpanExportResult:
        for span in spans:
            print("SPAN", span.name)
        return SpanExportResult.SUCCESS

    def shutdown(self) -> None:
        return None


provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(PrintSpanNames()))
trace.set_tracer_provider(provider)


class PrimesPlugin:
    @kernel_function(name="first_primes", description="Return the first count prime numbers, starting at 2.")
    def first_primes(self, count: int) -> list[int]:
        primes: list[int] = []
        candidate = 2
        while len(primes) < count:
            if all(candidate % p for p in primes if p * p <= candidate):
                primes.append(candidate)
            candidate += 1
        return primes


kernel = Kernel()
kernel.add_service(
    OpenAIChatCompletion(
        ai_model_id="kimi-k3",
        async_client=AsyncOpenAI(
            base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
        ),
    )
)
kernel.add_plugin(PrimesPlugin(), plugin_name="primes")
settings = OpenAIChatPromptExecutionSettings(function_choice_behavior=FunctionChoiceBehavior.Auto())


async def main() -> None:
    result = await kernel.invoke_prompt(
        "Use first_primes to get the first 10 prime numbers. Reply with only the numbers, separated by commas.",
        arguments=KernelArguments(settings=settings),
    )
    print(result)


asyncio.run(main())
provider.force_flush()
```

The output has `SPAN chat` lines for model calls, `SPAN execute_tool` lines for function calls, and a `SPAN AutoFunctionInvocationLoop` line for the loop that runs them, followed by the reply. The span names come from Semantic Kernel. Replace `PrintSpanNames` with an exporter for your tracing backend.

## Call the gateway from .NET

This section covers chat only. The .NET SDK takes an OpenAI client with a custom endpoint. `Microsoft.SemanticKernel` sends requests to the Chat Completions endpoint at `/v1`, the same path the Python chat service uses. Create the project and add the package:

```bash filename="Terminal"
dotnet new console -o semantic-kernel-dotnet && cd semantic-kernel-dotnet
dotnet add package Microsoft.SemanticKernel
```

The program reads the two gateway variables from the environment. Load them from `.env` before you run it, as the Terminal block after the file shows.

```csharp filename="Program.cs"
using System.ClientModel;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.ChatCompletion;
using OpenAI;

var baseUrl = Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_BASE_URL")!;
var token = Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_TOKEN")!;

var openAi = new OpenAIClient(
    new ApiKeyCredential(token),
    new OpenAIClientOptions { Endpoint = new Uri($"{baseUrl}/v1") });

var builder = Kernel.CreateBuilder();
builder.Services.AddOpenAIChatCompletion("kimi-k3", openAi);
var kernel = builder.Build();

var chat = kernel.GetRequiredService<IChatCompletionService>();
var reply = await chat.GetChatMessageContentAsync("Say hello in five words.");
Console.WriteLine(reply.Content);
```

```bash filename="Terminal"
export $(grep -E '^NEON_AI_GATEWAY_(BASE_URL|TOKEN)=' ../.env | xargs)
dotnet run
```

The output is one reply from `kimi-k3`. The `grep` line exports only the two gateway variables, so the connection string for the database stays out of the shell environment.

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

Each request carries the messages, the function definitions, and the function results from earlier steps. A long agent run or a long session sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

Each entry below shows the error text and what to do about it.

<details>
<summary>Error code: 401 - invalid or missing credential</summary>

The token in `.env` is missing, revoked, or from an older rotation. Check the token ID with `neon credentials list`. If the token is revoked, create a new one as in [Create a credential for Semantic Kernel](#create-a-credential-for-semantic-kernel), and run the script again.

</details>

<details>
<summary>ai gateway upstream model rejected the request: The gateway does not support store response for OpenAI Responses API.</summary>

The Responses agent asked the gateway to store the response. Set `store_enabled=False` on `OpenAIResponsesAgent`, as `responses.py` does.

</details>

<details>
<summary>ValueError: No API key was provided. Please pass a valid API key. Learn how to create an API key at https://ai.google.dev/gemini-api/docs/api-key.</summary>

The `google-genai` client needs an `api_key` argument even when the token goes in the `Authorization` header. Pass a placeholder such as `api_key="unused"`, as `gemini.py` does.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Should I use Semantic Kernel or Microsoft Agent Framework?">
The [Semantic Kernel README](https://github.com/microsoft/semantic-kernel) says Microsoft Agent Framework is the successor to Semantic Kernel. For agent work, the [Microsoft Agent Framework guide](/guides/microsoft-agent-framework-neon-ai-gateway) shows the same gateway setup with that framework's clients.
</FaqItem>

<FaqItem question="Why does the Responses agent need store_enabled set to False?">
The gateway doesn't store responses on the Responses endpoint. With the default setting, the agent asks the gateway to store the response, and the gateway returns a `400` error. `store_enabled=False` turns that request off.
</FaqItem>

<FaqItem question="What happens to the text my scripts send?">
Your scripts send the prompts, the function definitions, and the function results. For information on what the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [Gemini](/docs/ai-gateway/gemini), and [Embeddings](/docs/ai-gateway/embeddings) references for the endpoints this guide uses.
- Read the [Semantic Kernel documentation](https://learn.microsoft.com/semantic-kernel/) for plugins, agents, and vector stores.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
