---
title: Use Haystack with Neon AI Gateway
subtitle: Connect Haystack's OpenAI and Anthropic components to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and embeddings endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T09:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Haystack](https://haystack.deepset.ai/) is an open source Python framework from deepset for LLM applications. You use it to build pipelines of components, agents that call your own Python functions, and retrieval over your documents. Its generator components send each model request to a provider API. `OpenAIChatGenerator` sends Chat Completions requests, `OpenAIResponsesChatGenerator` sends OpenAI Responses requests, and `AnthropicChatGenerator` sends Anthropic Messages requests. The OpenAI classes take a base URL parameter, and the Anthropic class reads one from the `ANTHROPIC_BASE_URL` environment variable. Each one points at the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch.

Embeddings take the same route. `OpenAIDocumentEmbedder` and `OpenAITextEmbedder` accept a base URL, so they call the gateway's `/v1/embeddings` endpoint. The vectors go to a table in Postgres through `PgvectorDocumentStore`.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Haystack to each endpoint and how to check the connection with a tool call. You'll also run an agent with two tools, stream a reply, get structured output, build a pipeline, and store embeddings in Lakebase Postgres for retrieval.

## Demo

The tabs below show Haystack 3.6.0 running through the gateway on Linux.

<Tabs labels={["Session", "Streaming", "Structured output", "Retrieval"]}>

<TabItem>

**Session** shows an agent with two tools. It looks up the weather, converts the temperature to Fahrenheit, and prints each tool call and result before the final answer.

![Haystack agent calling get_weather and celsius_to_fahrenheit through Neon AI Gateway](https://cdn.neonapi.io/public/guides/haystack-neon-ai-gateway/haystack-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Streaming** shows a numbered list that prints as the model writes it.

![Haystack printing a streamed numbered list through Neon AI Gateway](https://cdn.neonapi.io/public/guides/haystack-neon-ai-gateway/haystack-neon-ai-gateway-streaming.png)

</TabItem>

<TabItem>

**Structured output** shows a Pydantic model filled from one chat reply, printed as JSON and as a Python object.

![Haystack printing a City model through Neon AI Gateway](https://cdn.neonapi.io/public/guides/haystack-neon-ai-gateway/haystack-neon-ai-gateway-structured.png)

</TabItem>

<TabItem>

**Retrieval** shows a question answered from four short documents in a Lakebase Postgres table, with the embeddings made through the gateway.

![Haystack answering from a Lakebase Postgres document store through Neon AI Gateway](https://cdn.neonapi.io/public/guides/haystack-neon-ai-gateway/haystack-neon-ai-gateway-retrieval.png)

</TabItem>

</Tabs>

## How Haystack uses the gateway

Your Python script builds a generator with the gateway base URL and the token from the environment. When an agent runs, Haystack sends the messages and the tool definitions to the endpoint for that model. If the model asks for a tool, Haystack passes the request to your function, whose output goes back to the model in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/haystack-neon-ai-gateway/haystack-neon-ai-gateway-flow.svg" title="A Python script on your machine reads the gateway base URL and token from a .env file. Haystack sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway returns the reply. When the reply asks for a tool, the script runs your Python function and sends the result in the next request. Embeddings go to the /v1/embeddings endpoint, and the vectors are stored in Lakebase Postgres." />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir haystack-neon && cd haystack-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name haystack --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL has no `/v1` at the end.

## Create a credential for Haystack

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `haystack` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name haystack -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Haystack without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Turn off telemetry

Haystack sends anonymous usage statistics by default. According to [Haystack's telemetry docs](https://docs.haystack.deepset.ai/docs/telemetry), setting the `HAYSTACK_TELEMETRY_ENABLED` environment variable to `False` turns that off. The examples read `.env`, so add the variable there:

```bash filename="Terminal"
echo "HAYSTACK_TELEMETRY_ENABLED=False" >> .env
```

## Install Haystack

Create the project file with uv, then add the Haystack core package, the Anthropic integration, and the pgvector integration. The Anthropic and pgvector packages are separate from `haystack-ai`:

```bash filename="Terminal"
uv init --app --bare
uv add haystack-ai anthropic-haystack pgvector-haystack
```

The examples in this guide run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the variables into the process before Python starts, so the scripts read them with `os.environ`, and no key appears in the code.

## Connect Haystack to the gateway

Each tab below is a complete script for one endpoint. The Chat Completions and OpenAI Responses tabs pass the token to Haystack with `Secret.from_env_var`, so the script reads it from the environment.

Haystack's Google GenAI integration can't send the `Authorization: Bearer` header that the Gemini endpoint needs. Run Gemini models through the Chat Completions tab instead.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages"]}>

<TabItem>

`OpenAIChatGenerator` sends requests to the Chat Completions endpoint at `/v1`. The `api_base_url` parameter sets the base, and the token comes from `NEON_AI_GATEWAY_TOKEN`. The example uses `kimi-k3`, and the other families in the model table use this endpoint too.

```python filename="chat_completions.py"
import os

from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret

generator = OpenAIChatGenerator(
    model="kimi-k3",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

reply = generator.run(messages=[ChatMessage.from_user("Say hello in five words.")])["replies"][0]
print(reply.text)
```

Get a reply from `kimi-k3` with:

```bash filename="Terminal"
uv run --env-file .env python chat_completions.py
```

</TabItem>

<TabItem>

`OpenAIResponsesChatGenerator` sends requests to the OpenAI Responses endpoint at `/openai/v1`. The GPT models in the model table use this endpoint. The example uses `gpt-5-5`, which is a reasoning model, and it leaves the reasoning settings at their defaults.

```python filename="responses.py"
import os

from haystack.components.generators.chat import OpenAIResponsesChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret

generator = OpenAIResponsesChatGenerator(
    model="gpt-5-5",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

reply = generator.run(messages=[ChatMessage.from_user("Say hello in five words.")])["replies"][0]
print(reply.text)
```

Send the same question to `gpt-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python responses.py
```

</TabItem>

<TabItem>

`AnthropicChatGenerator` has no base URL parameter. The Anthropic SDK that it uses reads `ANTHROPIC_BASE_URL` from the environment, so the script sets that variable before it creates the generator. The SDK adds `/v1/messages` to the base, so the value ends in `/anthropic` and has no `/v1`.

```python filename="anthropic_messages.py"
import os

from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from haystack_integrations.components.generators.anthropic import AnthropicChatGenerator

os.environ["ANTHROPIC_BASE_URL"] = f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic"

generator = AnthropicChatGenerator(
    model="claude-sonnet-5-5",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
)

reply = generator.run(messages=[ChatMessage.from_user("Say hello in five words.")])["replies"][0]
print(reply.text)
```

Try `claude-sonnet-5-5` with:

```bash filename="Terminal"
uv run --env-file .env python anthropic_messages.py
```

</TabItem>

</Tabs>

## Check the connection

Run an agent with one tool function. The model calls `first_primes` to get the list, then it answers. You can run the same check against each endpoint above by changing the generator and the model ID. The `@tool` decorator takes the function's name and docstring, and Haystack sends that definition to the model.

```python filename="check_connection.py"
import os

from haystack.components.agents import Agent
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.tools import tool
from haystack.utils import Secret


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


generator = OpenAIChatGenerator(
    model=os.environ.get("MODEL", "kimi-k3"),
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

agent = Agent(
    chat_generator=generator,
    system_prompt="Use the tools to answer. Keep the answer short.",
    tools=[first_primes],
)

result = agent.run(
    messages=[ChatMessage.from_user("Use first_primes to get the first 10 prime numbers, then list them.")],
)
print(result["last_message"].text)
```

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

```text
First 10 primes: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.
```

The list comes from the return value of `first_primes`, so the model called the function and used its result. The `MODEL` variable lets you run the same check with another model ID, for example `MODEL=gpt-5-5 uv run --env-file .env python check_connection.py`. That form sends the model through Chat Completions.

To see the credential on the Neon side, run `neon credentials list`. The `haystack` row shows the `ai_gateway:invoke` scope.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Generator                      | Example model       | Endpoint           |
| ------------------------------------------------- | ------------------------------ | ------------------- | ------------------ |
| Claude                                            | `AnthropicChatGenerator`       | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                               | `OpenAIResponsesChatGenerator` | `gpt-5-5`           | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `OpenAIChatGenerator`          | `kimi-k3`           | Chat Completions   |

To use another model, change `model` to its ID in the catalog, and keep the generator for its family. The GPT family also works through `OpenAIChatGenerator` on Chat Completions.

Take the `max_tokens` value, if you set one, from the `limit.output` field of that model in [neon.com/models.json](https://neon.com/models.json), so it fits the model's output limit.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `haystack` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `haystack`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request, and the error ends with a message like this one:

```text
openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop Haystack from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Haystack](#create-a-credential-for-haystack).

</Steps>

## Stream the reply

A generator with a `streaming_callback` calls the function for each chunk as the model writes it. The example passes Haystack's `print_streaming_chunk`, which prints the text and any tool events. The example asks `kimi-k3` for a numbered list of three points.

```python filename="stream.py"
import os

from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.components.generators.utils import print_streaming_chunk
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret

generator = OpenAIChatGenerator(
    model="kimi-k3",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    streaming_callback=print_streaming_chunk,
)

generator.run(messages=[ChatMessage.from_user("List three benefits of serverless Postgres as a numbered list. Write each item in one short line, with no dashes.")])
print()
```

```bash filename="Terminal"
uv run --env-file .env python stream.py
```

Write your own callback when you need a different output format, such as a web page or a log line.

## Get structured output

Pass a Pydantic model as `response_format` in `generation_kwargs`. The OpenAI models use it as a JSON schema, so the reply has the fields of the class. The script prints the raw JSON before it validates it into a `City` object.

```python filename="structured.py"
import os

from pydantic import BaseModel

from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret


class City(BaseModel):
    name: str
    country: str
    population_millions: float
    landmarks: list[str]


generator = OpenAIChatGenerator(
    model="gpt-5-5",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    generation_kwargs={"response_format": City},
)

reply = generator.run(messages=[ChatMessage.from_user("Describe Tokyo.")])["replies"][0]
print(reply.text)
print(City.model_validate_json(reply.text))
```

```bash filename="Terminal"
uv run --env-file .env python structured.py
```

The first line is the JSON from the model. The second line is the same data as a `City` object, which shows the reply matches the class.

## Give the agent two tools

An `Agent` runs a loop with the model. The model picks a tool, Haystack runs the Python function, and the result goes back to the model. The example gives the agent two tools, one that looks up the weather and one that converts Celsius to Fahrenheit. The model calls the lookup first, then the conversion.

After the run, the script reads the messages from the result. Each tool call and each tool result becomes one line, and the last line is the model's answer.

```python filename="agent_weather.py"
import os

from haystack.components.agents import Agent
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.tools import tool
from haystack.utils import Secret


@tool
def get_weather(city: str) -> str:
    """Return the current weather for a city, in Celsius."""
    forecasts = {"Paris": "14 C, light rain", "Tokyo": "21 C, clear"}
    return forecasts.get(city, "No data for this city")


@tool
def celsius_to_fahrenheit(celsius: float) -> float:
    """Convert a temperature from Celsius to Fahrenheit."""
    return celsius * 9 / 5 + 32


generator = OpenAIChatGenerator(
    model="kimi-k3",
    api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
    api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

agent = Agent(
    chat_generator=generator,
    system_prompt="Look up the weather first, then convert the temperature when the user asks for Fahrenheit.",
    tools=[get_weather, celsius_to_fahrenheit],
)

result = agent.run(messages=[ChatMessage.from_user("What is the weather in Paris, in Fahrenheit?")])

for message in result["messages"]:
    for call in message.tool_calls:
        print(f"[tool call] {call.tool_name}({call.arguments})")
    for response in message.tool_call_results:
        print(f"[tool result] {response.result}")

print(result["last_message"].text)
```

```bash filename="Terminal"
uv run --env-file .env python agent_weather.py
```

Each `[tool call]` line shows a function the model asked for, and each `[tool result]` line shows what the function returned. The last line is the model's answer, built from those results.

## Build a pipeline

A `Pipeline` connects components through named sockets. The example connects a `ChatPromptBuilder`, which fills a template, to a generator. The builder's `prompt` output feeds the generator's `messages` input. The run call passes values to the builder by name.

```python filename="pipeline.py"
import os

from haystack import Pipeline
from haystack.components.builders import ChatPromptBuilder
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret

pipeline = Pipeline()
pipeline.add_component(
    "prompt_builder",
    ChatPromptBuilder(
        template=[
            ChatMessage.from_user(
                "Write a one-sentence product description for {{ product }}. The audience is {{ audience }}."
            )
        ],
        required_variables=["product", "audience"],
    ),
)
pipeline.add_component(
    "llm",
    OpenAIChatGenerator(
        model="kimi-k3",
        api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
        api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    ),
)
pipeline.connect("prompt_builder.prompt", "llm.messages")

result = pipeline.run(
    {"prompt_builder": {"product": "a serverless Postgres database", "audience": "backend developers"}}
)
print(result["llm"]["replies"][0].text)
```

```bash filename="Terminal"
uv run --env-file .env python pipeline.py
```

The output is one sentence from the model. Each run can word it differently.

## Store embeddings in Postgres on Neon

This section adds retrieval. The first script writes four short documents to a table on your Neon branch, with one 1024-dimension vector for each document. The second script embeds a question, finds the closest documents in the table, and asks the model to answer from them. Both scripts use `qwen3-embedding-0-6b` through the gateway's `/v1/embeddings` endpoint.

The document store needs the Postgres connection string. The Neon CLI writes the direct connection string to `.env` as `DATABASE_URL_UNPOOLED`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL_UNPOOLED --file .env
chmod 600 .env
```

Haystack's pgvector docs don't name a pooled or a direct connection, so the examples use the direct string. The `PgvectorDocumentStore` reads the value from `connection_string`, and the examples pass the variable name explicitly.

The ingest script holds the example documents. Each document has fake tea shop notes, so you can replace them with your own text:

```python filename="rag_ingest.py"
import os

from haystack import Document, Pipeline
from haystack.components.embedders import OpenAIDocumentEmbedder
from haystack.components.writers import DocumentWriter
from haystack.document_stores.types import DuplicatePolicy
from haystack.utils import Secret
from haystack_integrations.document_stores.pgvector import PgvectorDocumentStore

document_store = PgvectorDocumentStore(
    connection_string=Secret.from_env_var("DATABASE_URL_UNPOOLED"),
    embedding_dimension=1024,
    recreate_table=True,
)

documents = [
    Document(content="Harbor Tea Co opens at 7:00 on weekdays and at 8:00 on weekends.", meta={"source": "hours.md"}),
    Document(content="Loose-leaf tins can be returned within 30 days if the seal is unbroken.", meta={"source": "returns.md"}),
    Document(content="Gift cards never expire, and a balance can be split across two orders.", meta={"source": "gifts.md"}),
    Document(content="Oolong and green teas are brewed with water below 85 degrees Celsius.", meta={"source": "brewing.md"}),
]

pipeline = Pipeline()
pipeline.add_component(
    "embedder",
    OpenAIDocumentEmbedder(
        api_key=Secret.from_env_var("NEON_AI_GATEWAY_TOKEN"),
        api_base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        model="qwen3-embedding-0-6b",
    ),
)
pipeline.add_component("writer", DocumentWriter(document_store=document_store, policy=DuplicatePolicy.OVERWRITE))
pipeline.connect("embedder.documents", "writer.documents")

result = pipeline.run({"embedder": {"documents": documents}})
print(f"Wrote {result['writer']['documents_written']} documents. The table holds {document_store.count_documents()}.")
```

Run the ingest script once. The `recreate_table` setting recreates the table on each run, so run the script again to refresh the documents:

```bash filename="Terminal"
uv run --env-file .env python rag_ingest.py
```

The query script embeds the question with `OpenAITextEmbedder`, retrieves the two closest documents with `PgvectorEmbeddingRetriever`, and passes them to `kimi-k3`. The template tells the model to answer from the documents only:

```python filename="rag_query.py"
import os
import sys

from haystack import Pipeline
from haystack.components.builders import ChatPromptBuilder
from haystack.components.embedders import OpenAITextEmbedder
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from haystack_integrations.components.retrievers.pgvector import PgvectorEmbeddingRetriever
from haystack_integrations.document_stores.pgvector import PgvectorDocumentStore

base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = Secret.from_env_var("NEON_AI_GATEWAY_TOKEN")

document_store = PgvectorDocumentStore(
    connection_string=Secret.from_env_var("DATABASE_URL_UNPOOLED"),
    embedding_dimension=1024,
)

template = """
Answer the question using only these documents.
{% for doc in documents %}
- {{ doc.content }}
{% endfor %}
Question: {{ query }}
"""

pipeline = Pipeline()
pipeline.add_component(
    "embedder",
    OpenAITextEmbedder(api_key=token, api_base_url=f"{base_url}/v1", model="qwen3-embedding-0-6b"),
)
pipeline.add_component("retriever", PgvectorEmbeddingRetriever(document_store=document_store, top_k=2))
pipeline.add_component(
    "prompt_builder",
    ChatPromptBuilder(template=[ChatMessage.from_user(template)], required_variables=["documents", "query"]),
)
pipeline.add_component(
    "llm",
    OpenAIChatGenerator(model="kimi-k3", api_key=token, api_base_url=f"{base_url}/v1"),
)
pipeline.connect("embedder.embedding", "retriever.query_embedding")
pipeline.connect("retriever.documents", "prompt_builder.documents")
pipeline.connect("prompt_builder.prompt", "llm.messages")

query = sys.argv[1] if len(sys.argv) > 1 else "When can I return a tin of tea?"
result = pipeline.run({"embedder": {"text": query}, "prompt_builder": {"query": query}})
print(result["llm"]["replies"][0].text)
```

```bash filename="Terminal"
uv run --env-file .env python rag_query.py 'When can I return a tin of tea?'
```

The answer uses the return policy from the document that matched the question. The model sees only the two retrieved documents.

## Run Haystack in scripts and CI

The scripts read the two gateway variables, so a CI job can skip the `.env` file and set them directly. Store the token as a secret, and set the base URL as a variable for the branch. The job then runs the script with the variables in the environment:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
uv run python check_connection.py
```

Use `uv run python` without `--env-file` in this case, because the variables are already set. A bad token makes the step fail with the 401 error from [Rotate and revoke the credential](#rotate-and-revoke-the-credential), so the job stops.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run or a long chat history sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>KeyError: 'NEON_AI_GATEWAY_BASE_URL'</summary>

The script ran without the base URL in its environment. Check that `.env` has the `NEON_AI_GATEWAY_BASE_URL` line, and start the script with `uv run --env-file .env python`. The `.env` file must be in the folder where you run the command.

</details>

<details>
<summary>openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The script is using a token that was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` in `.env` with the current token, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), and start the script again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use Haystack with Neon AI Gateway?">
No. Each script sends its requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Which generator should I use for each model family?">
Use `OpenAIResponsesChatGenerator` for GPT models, `AnthropicChatGenerator` for Claude models, and `OpenAIChatGenerator` for the other families, including Gemini.
</FaqItem>

<FaqItem question="Does Haystack send usage data by default?">
Yes. Haystack sends anonymous usage statistics unless you set `HAYSTACK_TELEMETRY_ENABLED` to `False`, as the [Turn off telemetry](#turn-off-telemetry) step shows.
</FaqItem>

<FaqItem question="Should the app and the agent use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. The Neon CLI creates each one with `neon credentials create`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [Haystack documentation](https://docs.haystack.deepset.ai/) for the other agent, pipeline, and retrieval components.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
