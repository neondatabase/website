---
title: Use Cognee with Neon AI Gateway
subtitle: Point Cognee's LLM and embedding settings at Neon AI Gateway's Chat Completions, Anthropic Messages, and embeddings endpoints, and store the metadata and vectors in Lakebase Postgres with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Cognee](https://github.com/topoteretes/cognee) is a Python framework that builds a memory layer from your documents. You add text, and Cognee cognifies it: a model reads each chunk, extracts entities and connections into a graph, and writes embeddings of the chunks. Later, a search answers a question from the graph, the vectors, or both. Cognee calls models through its own settings, so you point the LLM settings at a Chat Completions endpoint and the embedding settings at the embeddings endpoint.

Cognee uses Postgres in two places. Its relational metadata, such as datasets and pipeline runs, goes to a database, and its vector store can use pgvector in the same Postgres server. A [Neon](/docs/introduction) database in Lakebase Postgres can hold both. The graph store stays on local disk, in the state folder you set in the configuration below.

Each model request goes through the gateway. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. One Neon credential covers the chat, Claude, and embedding endpoints. You can rotate or revoke it with the Neon CLI.

This guide shows how to connect Cognee to the gateway, store its data in Lakebase Postgres, and run the add, cognify, and search steps. You'll also check structured output for several model families, rotate and revoke the credential, and turn off telemetry.

## Demo

The tabs below show Cognee 1.6.19 running through the gateway on Linux.

<Tabs labels={["Connection", "Search", "Stored rows"]}>

<TabItem>

**Connection** runs a structured-output call through Cognee's own LLM client. The model returns the first 10 prime numbers as a Pydantic model.

![Cognee structured output call printing the first 10 primes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/cognee-neon-ai-gateway/cognee-neon-ai-gateway-connection.png)

</TabItem>

<TabItem>

**Search** runs a `CHUNKS` search after cognify. The output lists the chunks that match the question for the dataset.

![Cognee CHUNKS search output for the harbor-tea-guide dataset](https://cdn.neonapi.io/public/guides/cognee-neon-ai-gateway/cognee-neon-ai-gateway-search.png)

</TabItem>

<TabItem>

**Stored rows** runs a read-only query against Lakebase Postgres. It lists the datasets, counts the data rows, and reads the first stored chunk and its vector length.

![Read-only query output listing Cognee datasets and a stored 1024-length vector in Lakebase Postgres](https://cdn.neonapi.io/public/guides/cognee-neon-ai-gateway/cognee-neon-ai-gateway-rows.png)

</TabItem>

</Tabs>

## How Cognee uses the gateway

Your Python program loads Cognee, and Cognee reads its settings from a `.env` file in the project folder. The LLM settings name a provider, a model, and a base URL, and the embedding settings do the same. When you run `cognify`, Cognee sends each chunk to the chat endpoint and asks for a structured answer, and the embeddings endpoint returns the vectors that go to pgvector. Cognee's metadata goes to Postgres on Neon through the relational settings, and the graph goes to a local folder. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/cognee-neon-ai-gateway/cognee-neon-ai-gateway-flow.svg" title="Flow diagram of Cognee sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints, with its data in Postgres on Neon" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages. This guide uses Python 3.13.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new folder to it:

```bash filename="Terminal"
neon login
mkdir cognee-neon && cd cognee-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name cognee-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` writes a `.neon` file that the other commands read, and a `.env.local` file with the project's database URLs. Cognee reads `.env`, so this guide copies the values it needs into `.env` and leaves `.env.local` alone.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to `.env`, and `chmod` keeps the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has no `/v1` at the end. Cognee's settings add the endpoint path themselves.

## Create a credential for Cognee

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. The command below creates one named `cog-cognee` and appends its token to `.env`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name cog-cognee -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the Cognee token without touching the `Default AI gateway credential` that new projects get.

## Configure Cognee

Cognee loads `.env` from the project folder when it starts. Add the settings below to the same file. Replace each placeholder with the value named in the comment. Copy the same base URL and token into the LLM and embedding lines.

```bash filename=".env"
NEON_AI_GATEWAY_BASE_URL=https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech
NEON_AI_GATEWAY_TOKEN=nt_live_...

# LLM: Chat Completions through /v1 for GPT, Kimi, and Gemini
LLM_PROVIDER=openai
LLM_MODEL=openai/gpt-5-5
LLM_ENDPOINT=https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech/v1
LLM_API_KEY=nt_live_...

# Embeddings: the gateway's /v1/embeddings endpoint, 1024-dimensional vectors
EMBEDDING_PROVIDER=openai_compatible
EMBEDDING_MODEL=qwen3-embedding-0-6b
EMBEDDING_ENDPOINT=https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech/v1
EMBEDDING_API_KEY=nt_live_...
EMBEDDING_DIMENSIONS=1024

# Relational metadata and pgvector on Postgres on Neon. Fill these in from DATABASE_URL_UNPOOLED in .env.local.
DB_PROVIDER=postgres
DB_HOST=<host>
DB_PORT=5432
DB_NAME=<database>
DB_USERNAME=<user>
DB_PASSWORD=<password>
DATABASE_CONNECT_ARGS={"ssl": "require"}
VECTOR_DB_PROVIDER=pgvector
VECTOR_DB_HOST=<host>
VECTOR_DB_PORT=5432
VECTOR_DB_NAME=<database>
VECTOR_DB_USERNAME=<user>
VECTOR_DB_PASSWORD=<password>

# Local state, so the graph store survives between runs
SYSTEM_ROOT_DIRECTORY=/absolute/path/to/cognee-neon/state/system
DATA_ROOT_DIRECTORY=/absolute/path/to/cognee-neon/state/data
CACHE_ROOT_DIRECTORY=/absolute/path/to/cognee-neon/state/cache
```

The `openai_compatible` embedding provider sends requests with the OpenAI SDK directly to the endpoint you give it. With the `openai` embedding provider and a non-OpenAI model name, LiteLLM rejects the `dimensions` argument, so this guide doesn't use that provider.

Use `DATABASE_URL_UNPOOLED`, the direct connection, for both database groups. Cognee creates one Postgres database for each dataset.

Cognee creates tables and the pgvector extension the first time it runs. Use the state folder paths you want for the graph. Without them, Cognee keeps the graph in a folder inside the Python package, which a new container doesn't keep.

## Install Cognee

Create the project and add Cognee with the extras for Postgres, structured output through instructor, and the Anthropic provider:

```bash filename="Terminal"
uv init --app --bare
uv add "cognee[postgres-binary,instructor,anthropic]"
```

The `postgres-binary` extra installs the Postgres driver as a wheel. The `instructor` extra is needed for the Claude structured output path described below. Run scripts with `uv run --env-file .env python <file>`, so Cognee and the scripts read the same settings.

## Check the connection

The check below calls Cognee's own LLM client, the same one `cognify` uses. It asks the model for a structured answer, and Cognee parses the reply into a Pydantic model:

```python filename="check_connection.py"
import asyncio

from pydantic import BaseModel

from cognee.infrastructure.llm.LLMGateway import LLMGateway


class Primes(BaseModel):
    primes: list[int]


async def main():
    result = await LLMGateway.acreate_structured_output(
        text_input="List the first 10 prime numbers.",
        system_prompt="Answer with the requested structure only.",
        response_model=Primes,
    )
    print("Primes from the model:", result.primes)


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

The output is one line with the model's answer, `Primes from the model: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]`. If the line appears, Cognee reached the chat endpoint, parsed the structured reply, and used the token from `.env`.

## Choose a model

These model families work with structured output through the gateway in Cognee. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models            | `LLM_PROVIDER` | `LLM_MODEL` example           | `LLM_ENDPOINT` | `STRUCTURED_OUTPUT_FRAMEWORK` |
| ----------------- | -------------- | ----------------------------- | -------------- | ----------------------------- |
| GPT, Kimi, Gemini | `openai`       | `openai/gpt-5-5`              | `/v1`          | `litellm_native` (default)    |
| Claude            | `anthropic`    | `anthropic/claude-sonnet-5-5` | `/anthropic`   | `instructor`                  |

To use a Claude model, set `LLM_PROVIDER`, `LLM_MODEL`, and `LLM_ENDPOINT` to the Claude row, and add `STRUCTURED_OUTPUT_FRAMEWORK=instructor` to `.env`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `cog-cognee` token ID with `neon credentials list`. The list also shows revoked credentials, so use the one without a `revoked_at` field. Then rotate it and write the new token into the three key lines in `.env`. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -Ev '^(NEON_AI_GATEWAY_TOKEN|LLM_API_KEY|EMBEDDING_API_KEY)=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
[ -n "$TOKEN" ] && echo "LLM_API_KEY=$TOKEN" >> .env
[ -n "$TOKEN" ] && echo "EMBEDDING_API_KEY=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Cognee reads `.env` when it starts, so restart any running script after the rotation. If `.env` still holds the old token, Cognee fails with this error:

```text
Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The same message appears for a revoked token. To stop Cognee from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Cognee](#create-a-credential-for-cognee). Then update the token lines in `.env`.

</Steps>

## Add, cognify, and search

Cognee runs three steps. `add` stores the raw text in the data table and writes its chunks. `cognify` extracts entities and connections from the chunks into the graph, and writes the vectors to pgvector. `search` answers a question from either or both stores, depending on the search type.

The script below runs the three steps for a short text about a tea shop. It takes a dataset name as an optional argument:

```python filename="flow.py"
import asyncio
import os
import sys
from pathlib import Path

import cognee
from cognee import SearchType

DATASET = sys.argv[1] if len(sys.argv) > 1 else "harbor-tea-run"


async def main():
    text = Path("data/tea-shop.md").read_text()
    await cognee.add(text, dataset_name=DATASET)
    print("ADD done", DATASET)
    await cognee.cognify(datasets=[DATASET])
    print("COGNIFY done")
    for query_type in [SearchType.GRAPH_COMPLETION, SearchType.RAG_COMPLETION, SearchType.CHUNKS]:
        results = await cognee.search(
            query_text="When does the shop open on weekends?",
            query_type=query_type,
            datasets=[DATASET],
        )
        print("SEARCH", query_type.value, results)


asyncio.run(main())
```

The text file is a short set of fake shop notes saved as `data/tea-shop.md`. Its first line is `# Harbor Tea Co. house notes`, and it says the shop opens at 9 on weekends. Run the script with `uv run --env-file .env python flow.py`.

Cognee keeps each dataset in its own Postgres database, and the database is named after the dataset ID. The graph for the dataset goes to the state folder. Cognee skips data it already processed, so use a new dataset name when you want to run cognify again on the same text.

<Admonition type="note" title="Search types">

Cognee has several search types, and this guide uses three of them:

- `GRAPH_COMPLETION` answers from the graph, and the model writes the answer.
- `RAG_COMPLETION` finds matching chunks, and the model writes an answer from them.
- `CHUNKS` returns the matching chunks without an answer.

For the rest, read the [Cognee search documentation](https://docs.cognee.ai/). `CYPHER` and `NATURAL_LANGUAGE` run raw graph queries and are off by default. Cognee refuses them unless `ALLOW_CYPHER_QUERY=true` is set, which this guide doesn't set.

</Admonition>

## Store data in Postgres on Neon

Cognee's use of Postgres comes in two parts. The relational database holds the metadata: datasets, data items, pipeline runs, and users. Each dataset also gets its own database, and that database holds the pgvector tables with the chunk vectors. The graph itself stays in the state folder.

The script below reads both parts with a read-only connection, so it can't change anything. It lists the datasets from the relational database, counts the data rows, and reads the first chunk and its vector length for two datasets:

```python filename="show_rows.py"
import os

import psycopg2
from dotenv import load_dotenv

load_dotenv()


def connect(dbname):
    conn = psycopg2.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        dbname=dbname,
        user=os.environ["DB_USERNAME"],
        password=os.environ["DB_PASSWORD"],
        sslmode="require",
    )
    # A read-only session refuses INSERT, UPDATE, and DELETE.
    conn.set_session(readonly=True, autocommit=True)
    return conn


# Relational metadata is in the database named by DB_NAME.
conn = connect(os.environ["DB_NAME"])
cur = conn.cursor()
cur.execute("SELECT name, created_at FROM datasets ORDER BY created_at")
for name, created_at in cur.fetchall():
    print(f"dataset {name} created {created_at:%Y-%m-%d %H:%M}")
cur.execute("SELECT count(*) FROM data")
print("data rows", cur.fetchone()[0])
cur.execute("SELECT id, name FROM datasets ORDER BY created_at")
datasets = cur.fetchall()
conn.close()

# Each dataset has its own database, named by the dataset ID.
for dataset_id, name in datasets:
    if name not in ("harbor-tea-run", "harbor-tea-claude"):
        continue
    db = connect(str(dataset_id))
    cur = db.cursor()
    cur.execute('SELECT count(*) FROM "DocumentChunk_text"')
    print(f"{name}: chunk rows", cur.fetchone()[0])
    cur.execute("SELECT left(payload->>'text', 48), vector_dims(vector) FROM \"DocumentChunk_text\" LIMIT 1")
    text, dims = cur.fetchone()
    print(f"{name}: first chunk {text!r}, vector length {dims}")
    db.close()
```

```bash filename="Terminal"
uv run --env-file .env python show_rows.py
```

The `datasets` and `data` lines show what you added. The chunk lines show the text Cognee stored, and `vector length 1024` shows that the vectors match `EMBEDDING_DIMENSIONS`. The database for each dataset holds one table per collection, such as `DocumentChunk_text`.

Cognee's pgvector store needs its own host, port, user, and password when access control is on, which Cognee enables by default. The settings above set them to the same database as the relational store.

## Use structured output for each model family

Cognify asks the model for JSON that matches a Pydantic model, and Cognee has two ways to do that. The default `litellm_native` framework sends the schema in the request. The `instructor` framework needs the `instructor` extra.

The GPT, Kimi, and Gemini models work with the default framework. Claude models need `STRUCTURED_OUTPUT_FRAMEWORK=instructor` in `.env` instead. The troubleshooting section shows the error you get with the default.

## Turn off telemetry

Cognee queues product events by default and posts them to its telemetry host, which `cognee/shared/utils.py` sets. Set `TELEMETRY_DISABLED` to a non-empty value to stop the queue from taking events:

```bash filename=".env"
TELEMETRY_DISABLED=1
```

With the variable set, Cognee queues no telemetry events.

## Check the gateway credential in CI

A CI job can skip `.env` and set the two gateway variables directly. Before the job runs Cognee, the script below checks the credential with one call through the OpenAI SDK. It reads only those variables, and it exits with an error if the call fails:

```python filename="ci_check.py"
import os
import sys

from openai import OpenAI

# Reads only the two gateway variables from the environment. No .env file is loaded here.
client = OpenAI(api_key=os.environ["NEON_AI_GATEWAY_TOKEN"], base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1")
try:
    reply = client.chat.completions.create(
        model="gpt-5-5",
        messages=[{"role": "user", "content": "Reply with the word OK."}],
    )
    print("CI OK", reply.choices[0].message.content.strip()[:20])
except Exception as error:
    print("CI FAIL", str(error)[:260])
    sys.exit(1)
```

Store the token as a secret and the base URL as a variable for the branch. A job with a valid token prints `CI OK`. A job with a bad token prints `CI FAIL` with the 401 message from the rotation section.

## Usage limits

Cognify sends each chunk and its extraction prompt to the model, and it sends embeddings for the chunks. A large text sends many requests, so a cognify run can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>NoSearchableMemoryError: No searchable memory in dataset ... its knowledge graph is empty</summary>

The graph store is empty. This happens when the state folder changed between runs, or when cognify ran in a container with no state folder. Set `SYSTEM_ROOT_DIRECTORY` to a folder that the next run can read, and use a new dataset name for a new cognify run.

</details>

<details>
<summary>litellm.UnsupportedParamsError: Setting dimensions is not supported for OpenAI text-embedding-3 and later models</summary>

The `openai` embedding provider sent a `dimensions` argument for a model name that LiteLLM treats as an OpenAI model. Set `EMBEDDING_PROVIDER=openai_compatible`, as the `.env` example does.

</details>

<details>
<summary>Error code: 400 - ai gateway upstream model rejected the request: output_format: This field is deprecated</summary>

The default structured output framework sent Claude a request with `output_format`. Set `STRUCTURED_OUTPUT_FRAMEWORK=instructor` and install the `instructor` extra, as described in [Use structured output for each model family](#use-structured-output-for-each-model-family).

</details>

<details>
<summary>OSError: Missing required pgvector credentials.</summary>

Access control is on by default, and pgvector needs its own connection settings. Add the `VECTOR_DB_HOST`, `VECTOR_DB_PORT`, `VECTOR_DB_USERNAME`, and `VECTOR_DB_PASSWORD` lines from the `.env` example.

</details>

<details>
<summary>Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token in `.env` was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` with the current token, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), and start the script again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use Cognee with Neon AI Gateway?">
No. Cognee sends its requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Why does the graph stay on disk when the relational data goes to Postgres?">
Cognee's default graph store keeps the graph in a local file. This guide keeps that default and points the state folder at a path you choose. The relational metadata and the pgvector collections are in Postgres on Neon, and you can read them with any Postgres client.
</FaqItem>

<FaqItem question="Which provider should I use for a Claude model?">
Use `LLM_PROVIDER=anthropic` with `LLM_ENDPOINT` set to the `/anthropic` path and `STRUCTURED_OUTPUT_FRAMEWORK=instructor`.
</FaqItem>

<FaqItem question="Should the app and Cognee use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. The Neon CLI creates each one with `neon credentials create`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [Cognee documentation](https://docs.cognee.ai/) for the rest of its search types and ingestion options.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
