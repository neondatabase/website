---
title: Use DSPy with Neon AI Gateway
subtitle: Connect DSPy's language models and embedder to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and embeddings endpoints, and run Claude, GPT, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T22:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[DSPy](https://dspy.ai) is a Python framework for language model programs. You describe a step with a signature, such as `question -> answer`, and DSPy builds the prompt, sends it to a model, and parses the reply. Its `dspy.LM` class takes a model name and an `api_base`, so you can point it at a gateway. `dspy.Embedder` takes the same two settings for embeddings.

The model name decides the protocol, and an `anthropic/` prefix sends Anthropic Messages requests. An `openai/` prefix sends OpenAI requests, and the `model_type` setting picks Chat Completions or Responses.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), and an [embeddings endpoint](/docs/ai-gateway/embeddings). This guide sends Claude to Anthropic Messages, GPT to Responses, and the other chat models to Chat Completions.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect DSPy to the gateway and check the connection with a ReAct agent that calls a Python function. You'll also stream a reply, get structured output, give an agent MCP tools, embed text, compile a program with an optimizer, and control DSPy's response cache.

## Demo

The tabs below show DSPy 3.5.1 running through the gateway on Linux.

<Tabs labels={["Session", "Endpoints", "Stream"]}>

<TabItem>

**Session** shows the ReAct primes agent script running and printing the first 10 primes.

![DSPy ReAct primes agent printing the first 10 primes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/dspy-neon-ai-gateway/dspy-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Endpoints** shows one small program for each of the Chat Completions, Responses, and Anthropic Messages endpoints, each answering the same question.

![Three DSPy programs answering through Chat Completions, Responses, and Anthropic Messages through Neon AI Gateway](https://cdn.neonapi.io/public/guides/dspy-neon-ai-gateway/dspy-neon-ai-gateway-endpoints.png)

</TabItem>

<TabItem>

**Stream** shows the tokens of a reply printed as the model writes them.

![DSPy printing a one-sentence streamed answer through Neon AI Gateway](https://cdn.neonapi.io/public/guides/dspy-neon-ai-gateway/dspy-neon-ai-gateway-stream.png)

</TabItem>

</Tabs>

## How DSPy uses the gateway

DSPy runs inside your Python program. Your program builds a `dspy.LM` with your branch host and the token from the environment. When a module runs, DSPy turns the signature, the inputs, and any tool functions into a request, and it sends that request to the endpoint for the model. When the model asks for a tool, DSPy runs your Python function and sends the result in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/dspy-neon-ai-gateway/dspy-neon-ai-gateway-flow.svg" title="A Python program using DSPy reads the Neon AI Gateway token and branch host from a .env file. DSPy sends Claude requests to the branch's /anthropic/v1/messages endpoint, GPT requests to /openai/v1/responses, the other chat models to /v1/chat/completions, and embedding requests to /v1/embeddings. When the model asks for a tool, DSPy runs the Python function on your machine and sends the result in the next request." />

## Prerequisites

- [Python](https://www.python.org/downloads/) 3.13 or later, and [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs DSPy and runs the examples.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir dspy-neon && cd dspy-neon
neon link --project-name dspy --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The first command below writes that host to a `.env` file, which the examples read. The `chmod` line limits the file to your user:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

## Create a credential for DSPy

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It works on one branch and the branches created from it, as [AI Gateway authentication](/docs/ai-gateway/authentication) describes. The command below appends a new credential named `dspy` to the same file. The token doesn't appear in your terminal:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name dspy -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The file ends up with two variables, and the token below is a placeholder:

```text filename=".env"
NEON_AI_GATEWAY_BASE_URL=https://br-aged-base-bo4u1i1f-api.ai.c-11.us-east-2.aws.neon.tech
NEON_AI_GATEWAY_TOKEN=nt_live_...
```

A separate credential for DSPy lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials. Add `.env` to `.gitignore` so the token stays out of Git.

## Install DSPy

Initialize a uv project in the same folder, then add DSPy with the `numpy` and `openai` extras:

```bash filename="Terminal"
uv init --bare --name dspy-neon
uv add "dspy[numpy,openai]"
```

The extras add the OpenAI SDK and NumPy, which `dspy.Embedder` needs for hosted models.

## Connect DSPy to the gateway

DSPy uses the same `dspy.LM` class for each provider. The model prefix and the `api_base` decide the endpoint and the protocol. Each file below connects to one endpoint and answers one question. Save each file, then run it with `uv run --env-file .env`, which loads the two variables before Python starts.

### Connect over Chat Completions

Chat Completions runs at `<base>/v1`, so use the `openai/` prefix and set `model_type="chat"`. The default, `auto`, selects the Responses API for OpenAI models, and this endpoint doesn't serve that path. This file uses Kimi K3:

```python filename="connect_chat.py"
import os

import dspy

lm = dspy.LM(
    "openai/kimi-k3",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    model_type="chat",
    max_tokens=1000,
)
dspy.configure(lm=lm)

answer = dspy.Predict("question -> answer")(question="What is the capital of Australia?")
print(answer.answer)
```

```bash filename="Terminal"
uv run --env-file .env python connect_chat.py
```

### Connect over OpenAI Responses

The Responses endpoint runs at `<base>/openai/v1`, and DSPy adds `/responses` to that base. GPT models on this path need `temperature=1.0` and a `max_tokens` value of 16000 or more, because DSPy checks those settings for OpenAI reasoning models. This file uses GPT 5.5:

```python filename="connect_responses.py"
import os

import dspy

lm = dspy.LM(
    "openai/gpt-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    model_type="responses",
    temperature=1.0,
    max_tokens=16000,
)
dspy.configure(lm=lm)

answer = dspy.Predict("question -> answer")(question="What is the capital of Australia?")
print(answer.answer)
```

```bash filename="Terminal"
uv run --env-file .env python connect_responses.py
```

### Connect over Anthropic Messages

The Anthropic Messages endpoint runs at `<base>/anthropic/v1`, and DSPy adds `/messages`. Use the `anthropic/` prefix with that base, and this file uses Claude Sonnet 5.5:

```python filename="connect_anthropic.py"
import os

import dspy

lm = dspy.LM(
    "anthropic/claude-sonnet-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=1000,
)
dspy.configure(lm=lm)

answer = dspy.Predict("question -> answer")(question="What is the capital of Australia?")
print(answer.answer)
```

```bash filename="Terminal"
uv run --env-file .env python connect_anthropic.py
```

The three files print `Canberra`, which shows that each endpoint answered.

## Check the connection

Check the setup with a ReAct agent. ReAct is a loop where the model chooses a tool, DSPy runs it, and the result goes back to the model until the model submits the answer. This example gives the agent one Python function, `first_primes`, whose name, docstring, and type hints DSPy reads and sends to the model with the tool definition.

```python filename="primes_agent.py"
import os

import dspy


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting with 2."""
    found, n = [], 2
    while len(found) < count:
        if all(n % p for p in range(2, int(n ** 0.5) + 1)):
            found.append(n)
        n += 1
    return found


lm = dspy.LM(
    "anthropic/claude-sonnet-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=4000,
)
dspy.configure(lm=lm)

agent = dspy.ReAct("question -> answer", tools=[first_primes], max_iters=5)
result = agent(question="Use the first_primes tool to get the first 10 prime numbers, then reply with them as a comma-separated list.")
print(result.answer)
```

```bash filename="Terminal"
uv run --env-file .env python primes_agent.py
```

The output is the list of the first 10 primes, from 2 to 29.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               dspy                               user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Endpoint           | `dspy.LM` settings                                                                         |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| Claude                                            | Anthropic Messages | `anthropic/<model-id>` with `api_base` set to `<base>/anthropic/v1`                        |
| GPT                                               | OpenAI Responses   | `openai/<model-id>` with `api_base` set to `<base>/openai/v1` and `model_type="responses"` |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | Chat Completions   | `openai/<model-id>` with `api_base` set to `<base>/v1` and `model_type="chat"`             |

To change models, replace the model ID after the prefix in the `dspy.LM` call. For Llama models, set `max_tokens` to the output limit that [neon.com/models.json](https://neon.com/models.json) lists for that model.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `dspy` credential's ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to `.env`. The list also shows revoked credentials. If more than one is named `dspy`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. The `grep` and `mv` lines keep the old token if the rotation fails:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.tmp; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.tmp; mv .env.tmp .env; chmod 600 .env; }
unset TOKEN
```

A running program reads `.env` only when it starts, so stop it and run it again after a rotation. The old token returns this error on its next request:

```text
dspy._vendor.lm15.errors.AuthError: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

To stop DSPy from calling models with the credential, revoke it. A revoked credential returns the same error. To connect again, create a new credential as in [Create a credential for DSPy](#create-a-credential-for-dspy).

```bash filename="Terminal"
neon credentials revoke <token-id>
```

</Steps>

## Stream the reply

`dspy.streamify` wraps a module and yields the tokens of one output field as the model writes them. A `StreamListener` names the field. The last item in the stream is the `Prediction` with all the outputs. This example turns the cache off, since a cached answer skips the token chunks, as the [Control the response cache](#control-the-response-cache) section explains.

```python filename="stream_reply.py"
import asyncio
import os

import dspy

lm = dspy.LM(
    "anthropic/claude-haiku-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=1000,
    cache=False,
)
dspy.configure(lm=lm)

predict = dspy.Predict("question -> answer")
stream_predict = dspy.streamify(
    predict,
    stream_listeners=[dspy.streaming.StreamListener(signature_field_name="answer")],
)


async def main():
    async for chunk in stream_predict(question="What color is the sky on a clear day, and why? Answer in one sentence."):
        if isinstance(chunk, dspy.streaming.StreamResponse):
            print(chunk.chunk, end="", flush=True)
        elif isinstance(chunk, dspy.Prediction):
            print()


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python stream_reply.py
```

## Get structured output

A signature can use a Pydantic model as an output field. DSPy asks the model for JSON that matches the model's fields and parses the reply into a `City` object. The `print` call shows the `City` object, not the JSON text.

```python filename="structured_output.py"
import os

import dspy
from pydantic import BaseModel


class City(BaseModel):
    name: str
    country: str


class ExtractCity(dspy.Signature):
    """Extract the city that the text mentions."""

    text: str = dspy.InputField()
    city: City = dspy.OutputField()


lm = dspy.LM(
    "anthropic/claude-haiku-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=1000,
)
dspy.configure(lm=lm)

result = dspy.Predict(ExtractCity)(text="We flew into Lisbon, Portugal, last spring.")
print(result.city)
```

```bash filename="Terminal"
uv run --env-file .env python structured_output.py
```

The output is the parsed `City` object:

```text
name='Lisbon' country='Portugal'
```

## Give the agent MCP tools

`dspy.Tool.from_mcp_tool` turns each tool from an MCP session into a DSPy tool. ReAct sends those tools to the model the same way it sends Python functions. Add the MCP extra first:

```bash filename="Terminal"
uv add "dspy[mcp]"
```

The example starts a local MCP server with the `first_primes` tool over stdio. The client starts the server, lists its tools, and passes them to a ReAct agent.

```python filename="mcp_server.py"
try:
    from mcp.server.fastmcp import FastMCP as MCPServer
except ImportError:
    from mcp.server import MCPServer

server = MCPServer("primes")


@server.tool()
def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting with 2."""
    found, n = [], 2
    while len(found) < count:
        if all(n % p for p in range(2, int(n ** 0.5) + 1)):
            found.append(n)
        n += 1
    return found


if __name__ == "__main__":
    server.run()
```

```python filename="mcp_agent.py"
import asyncio
import os

import dspy
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

lm = dspy.LM(
    "anthropic/claude-haiku-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=1000,
)
dspy.configure(lm=lm)


async def main():
    server = StdioServerParameters(command="python", args=["mcp_server.py"])
    async with stdio_client(server) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            listed = await session.list_tools()
            tools = [dspy.Tool.from_mcp_tool(session, tool) for tool in listed.tools]
            agent = dspy.ReAct("question -> answer", tools=tools, max_iters=5)
            result = await agent.acall(question="Use the first_primes tool to get the first 10 prime numbers, then reply with them as a comma-separated list.")
    print(result.answer)


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python mcp_agent.py
```

## Retrieve passages with embeddings

`dspy.Embedder` sends embedding requests to `<base>/v1/embeddings`, and this example uses `qwen3-embedding-0-6b`. `dspy.retrievers.Embeddings` embeds the corpus when you create it and embeds each query when you call it. The catalog also lists `bge-large-en` and `gte-large-en` as embedding models.

```python filename="embeddings_search.py"
import os

import dspy

embedder = dspy.Embedder(
    "openai/qwen3-embedding-0-6b",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)

corpus = [
    "Neon is a serverless Postgres service.",
    "Bananas are a good source of potassium.",
    "Branches let you copy a database for testing.",
]
retrieve = dspy.retrievers.Embeddings(corpus=corpus, embedder=embedder, k=2)

result = retrieve("How do I test schema changes on a copy of my database?")
for passage in result.passages:
    print(passage)
```

```bash filename="Terminal"
uv run --env-file .env python embeddings_search.py
```

The loop prints the two passages closest to the query.

## Compile the program with an optimizer

An optimizer runs your program on labeled examples, keeps the runs that the metric accepts, and adds them to the prompt as demonstrations. `BootstrapFewShot` is one of DSPy's optimizers. Its model calls also go through the gateway, so the same credential covers them. This example uses four short examples and saves the compiled program to `optimized_city.json`.

```python filename="optimize.py"
import os

import dspy

lm = dspy.LM(
    "anthropic/claude-haiku-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=500,
)
dspy.configure(lm=lm)

trainset = [
    dspy.Example(text="The Eiffel Tower stands in Paris.", city="Paris").with_inputs("text"),
    dspy.Example(text="Shibuya crossing is in Tokyo.", city="Tokyo").with_inputs("text"),
    dspy.Example(text="The Alhambra overlooks Granada.", city="Granada").with_inputs("text"),
    dspy.Example(text="Our new office opened in Lisbon.", city="Lisbon").with_inputs("text"),
]


def city_matches(example, prediction, trace=None):
    return example.city.lower() == prediction.city.lower()


program = dspy.Predict("text -> city")
optimizer = dspy.BootstrapFewShot(metric=city_matches, max_bootstrapped_demos=2, max_labeled_demos=2)
compiled = optimizer.compile(program, trainset=trainset)

print("Demonstrations kept:", len(compiled.predictors()[0].demos))
print("Answer:", compiled(text="The Brandenburg Gate stands in Berlin.").city)
compiled.save("optimized_city.json")
```

```bash filename="Terminal"
uv run --env-file .env python optimize.py
```

Compiling takes longer than a single call, and the file that `save` writes holds the chosen demonstrations.

## Control the response cache

DSPy caches each LM response twice. It keeps an in-memory cache for the current process and writes a disk cache under `~/.dspy_cache`. A call with the same inputs and settings reads the answer from the cache, so it doesn't reach the gateway. The `cache_demo.py` example shows this with `get_lm_usage()`, which returns an empty dictionary for a cached call.

```python filename="cache_demo.py"
import os

import dspy

lm = dspy.LM(
    "anthropic/claude-haiku-5-5",
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    max_tokens=200,
)
dspy.configure(lm=lm, track_usage=True)

predict = dspy.Predict("question -> answer")
question = "What is the capital of Italy?"

first = predict(question=question)
second = predict(question=question)
print("First call answer:", first.answer)
print("Second call answered from the cache:", second.get_lm_usage() == {})

fresh = predict(question=question, config={"rollout_id": 1, "temperature": 1.0})
print("Call with a new rollout_id answered from the cache:", fresh.get_lm_usage() == {})

with dspy.context(lm=dspy.LM(lm.model, api_base=lm.kwargs["api_base"], api_key=lm.kwargs["api_key"], max_tokens=200, cache=False)):
    uncached = predict(question=question)
print("Call with cache=False answered from the cache:", uncached.get_lm_usage() == {})
```

```bash filename="Terminal"
uv run --env-file .env python cache_demo.py
```

The second call returns the same answer without a new request. A different `rollout_id` makes DSPy send a new request, which is useful when you want a fresh sample from a model at a nonzero temperature. To turn the cache off for one model, pass `cache=False` to `dspy.LM`. To turn it off for the whole program, run `dspy.configure_cache(enable_disk_cache=False, enable_memory_cache=False)` before your first call.

The cache keys don't include the endpoint or the token, according to the [DSPy 3.5 upgrade notes](https://github.com/stanfordnlp/dspy/blob/main/docs/docs/community/upgrading-to-3-5.md). If you switch to another branch, delete `~/.dspy_cache` or turn the disk cache off, since a cached answer comes back whatever host made it. Provider-side prompt caching is a separate feature, which [Prompt caching](/docs/ai-gateway/prompt-caching) describes.

## Run DSPy in scripts and CI

The examples read two variables, so a CI job needs the same two values. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, pass the branch host as `NEON_AI_GATEWAY_BASE_URL`, and run the program with `uv run python`, without `--env-file`. The job's environment supplies both values, and each CI run starts with an empty cache unless the job restores `~/.dspy_cache` from an earlier run.

## Usage limits

Each request includes the signature's instructions, the tool definitions, and the conversation so far. A long ReAct run can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request exceeds a limit, the gateway returns `429`. DSPy retries it, and the `num_retries` argument of `dspy.LM` sets how many times.

## Troubleshooting

<details>
<summary>`LMInvalidRequestError: [openai/gpt-5-5] 404 page not found`</summary>

DSPy sent a GPT model to `/v1/responses`, which the Chat Completions endpoint doesn't serve. Set `model_type="chat"` for `<base>/v1`, or use `<base>/openai/v1` with `model_type="responses"`.

</details>

<details>
<summary>`LMInvalidRequestError: [anthropic/claude-haiku-5-5] 404 page not found`</summary>

The `api_base` for an `anthropic/` model is missing `/v1`. DSPy adds `/messages`, so the base must end in `/anthropic/v1`.

</details>

<details>
<summary>``LMConfigurationError: [openai/gpt-5-5] OpenAI's reasoning models require passing temperature=1.0 or None and max_tokens >= 16000 or None to `dspy.LM(...)`, e.g., dspy.LM('openai/gpt-5', temperature=1.0, max_tokens=16000)``</summary>

DSPy checks the settings of OpenAI reasoning models before it sends a request. Pass `temperature=1.0` and a `max_tokens` value of 16000 or more to `dspy.LM`, as the Responses example does.

</details>

<details>
<summary>`dspy.utils.exceptions.LMAuthError: [anthropic/claude-sonnet-5-5] invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication`</summary>

The token in `.env` is revoked, rotated, or missing. Run `neon credentials list` to check the `dspy` credential, then follow [Rotate and revoke the credential](#rotate-and-revoke-the-credential). Restart the program after you update `.env`.

</details>

<details>
<summary>``ImportError: openai is required to use dspy.Embedder with a hosted model. Install with `pip install dspy[openai]` or `pip install openai`.``</summary>

Install the extras for `dspy.Embedder` with `uv add "dspy[numpy,openai]"`, as in [Install DSPy](#install-dspy).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does DSPy need LiteLLM to use Neon AI Gateway?">
No. DSPy 3.5 has a native engine that handles the `openai/` and `anthropic/` prefixes without LiteLLM. Installing only `dspy` is enough for the chat, Responses, and Anthropic examples in this guide. For a setup that routes through LiteLLM, see [Use LiteLLM with Neon AI Gateway](/guides/litellm-neon-ai-gateway).
</FaqItem>

<FaqItem question="Does DSPy have a Postgres store or a way to pass work between agents?">
DSPy's documentation doesn't describe a Postgres store, memory backed by a database, or a way to pass a conversation from one agent to another. To use Postgres on Neon with DSPy, call it from your own code, as the [Python guide](/docs/guides/python) shows. To combine agents, call one module from another in Python.
</FaqItem>

<FaqItem question="Can I use a model that the table doesn't list?">
Yes. Copy the model ID from the [model catalog](/docs/ai-gateway/overview#available-models) and use the row that matches its family. The same credential works for the new model.
</FaqItem>

</Faq>

## Next steps

- Read the [models reference](/docs/ai-gateway/models) for the rules that apply to each endpoint, and the [troubleshooting page](/docs/ai-gateway/troubleshooting) for gateway error messages.
- Read the [DSPy documentation](https://dspy.ai) for modules, optimizers, and adapters.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
