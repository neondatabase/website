---
title: Use LightRAG with Neon AI Gateway
subtitle: Connect LightRAG's Python library and LightRAG Server to Neon AI Gateway's Chat Completions and embeddings endpoints, and keep its data in Lakebase Postgres, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:55:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LightRAG](https://github.com/HKUDS/LightRAG) is an open source framework for retrieval-augmented generation. It reads your documents, extracts the entities and relations in them, and answers questions from the text and graph entries it finds. You can call it from a Python script, or run it as a server with a web UI and a REST API.

LightRAG calls two kinds of models. A chat model extracts entities during indexing and writes the answers, and an embedding model turns text into vectors. The `openai` binding sends chat requests to the gateway's [Chat Completions](/docs/ai-gateway/chat-completions) endpoint and embedding requests to [embeddings](/docs/ai-gateway/embeddings). The `openai_responses` binding sends GPT models to the [OpenAI Responses](/docs/ai-gateway/openai-responses) endpoint instead.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

LightRAG stores its key-value, vector, and document status data in Lakebase Postgres through its PostgreSQL storage classes.

This guide shows how to index a document, query it in each LightRAG mode, and run LightRAG Server with its web UI. You'll also check the connection from CI and rotate the credential.

## Demo

The tabs below show LightRAG 1.5.8 running through the gateway on Linux.

<Tabs labels={["Session", "Postgres", "Web UI", "API"]}>

<TabItem>

**Session** shows a hybrid query answered from the indexed document. The log lines go to stderr, so the screenshot hides them.

![LightRAG answering a question in hybrid mode through Neon AI Gateway](https://cdn.neonapi.io/public/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Postgres** shows the rows that the storage classes wrote to Lakebase Postgres for one workspace, with the document's status.

![Rows that LightRAG wrote to Lakebase Postgres for one workspace](https://cdn.neonapi.io/public/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-rows.png)

</TabItem>

<TabItem>

**Web UI** shows the Retrieval panel of LightRAG Server. The `/hybrid` prefix in the query sets the mode, and the answer cites the document.

![LightRAG Server web UI answering a hybrid query through Neon AI Gateway](https://cdn.neonapi.io/public/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-retrieval.png)

</TabItem>

<TabItem>

**API** shows a `curl` call to the server's `/query` endpoint and the answer in the response.

![A curl call to LightRAG Server returning an answer from the indexed document](https://cdn.neonapi.io/public/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-api.png)

</TabItem>

</Tabs>

## How LightRAG uses the gateway

Your Python script builds one LightRAG object and gives it two functions. Both the chat function and the embedding function read the gateway base URL and the token from the environment. When you index a document, LightRAG splits it into chunks and sends each chunk to the chat model for extraction. When you query, it sends the question with the retrieved text to the chat model. The gateway receives only model requests and embedding requests: Chat Completions requests at `/v1`, embedding requests at `/v1/embeddings`, and Responses requests at `/openai/v1` when you use that binding.

<InlineSvg src="/docs/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-flow.svg" title="Flow diagram of LightRAG sending requests through Neon AI Gateway to the OpenAI Responses, Chat Completions, and embeddings endpoints, with its storage in Postgres on Neon" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. LightRAG requires Python 3.11 or later.
- [Docker](https://docs.docker.com/get-docker/), for LightRAG Server.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Create a folder, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link the folder to it:

```bash filename="Terminal"
neon login
mkdir lumen-notes && cd lumen-notes
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name lightrag-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the later commands know which project and branch to use. It also writes a `.env.local` file with the database variables. The scripts in this guide read `.env`, so you can leave `.env.local` as it is.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to `.env`, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. LightRAG adds the endpoint paths, so the base URL has no `/v1` at the end.

## Create a credential for LightRAG

The next command creates a credential named `lightrag-neon-ai-gateway` with the `ai_gateway:invoke` scope and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so the token stays out of your terminal output.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name lightrag-neon-ai-gateway -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for LightRAG without touching the `Default AI gateway credential` that new projects get. The next command adds the database connection string to `.env` as `DATABASE_URL`. It keeps the other lines in the file:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
```

## Install LightRAG

Create the project file with uv, then add LightRAG and the Postgres drivers. The `api` extra brings in the OpenAI client that the bindings use, and it's also what LightRAG Server needs:

```bash filename="Terminal"
uv init --app --bare
uv add "lightrag-hku[api]" asyncpg pgvector
```

The scripts run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the variables into the process, so the code reads them with `os.environ` and no key appears in the files.

## Connect LightRAG to the gateway

`lumen_rag.py` builds one LightRAG object for all the scripts. The chat function sends requests to `/v1` with `kimi-k3`, and the embedding function sends them to `/v1/embeddings` with `qwen3-embedding-0-6b`. The embedding model returns 1024 dimensions, so the `EmbeddingFunc` declares that size and the model name. LightRAG uses the model name to name the vector tables.

The `extract` role uses `gpt-6-luna` with low reasoning effort. Indexing sends each chunk to the extract model, so a smaller model keeps the cost down.

The function reads the Postgres settings from `DATABASE_URL`, because LightRAG reads `POSTGRES_*` variables and not a connection string. The graph stays in the `rag_storage` folder as a file. LightRAG's Postgres graph class needs the Apache AGE extension, and Postgres on Neon doesn't list it in `pg_available_extensions`, so the graph uses the default file.

```python filename="lumen_rag.py"
import os
from functools import partial
from urllib.parse import urlparse

from lightrag import LightRAG, RoleLLMConfig
from lightrag.llm.openai import openai_complete_if_cache, openai_embed
from lightrag.utils import EmbeddingFunc

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]
QUERY_MODEL = "kimi-k3"
EXTRACT_MODEL = "gpt-6-luna"

# PGKVStorage, PGVectorStorage, and PGDocStatusStorage read these settings.
db = urlparse(os.environ["DATABASE_URL"])
os.environ["POSTGRES_HOST"] = db.hostname
os.environ["POSTGRES_PORT"] = str(db.port or 5432)
os.environ["POSTGRES_USER"] = db.username
os.environ["POSTGRES_PASSWORD"] = db.password
os.environ["POSTGRES_DATABASE"] = db.path.lstrip("/")
os.environ["POSTGRES_SSL_MODE"] = "require"


async def chat(prompt, system_prompt=None, history_messages=None, model=QUERY_MODEL, **kwargs):
    return await openai_complete_if_cache(
        model,
        prompt,
        system_prompt=system_prompt,
        history_messages=history_messages or [],
        base_url=f"{BASE_URL}/v1",
        api_key=TOKEN,
        **kwargs,
    )


embedding = EmbeddingFunc(
    model_name="qwen3-embedding-0-6b",
    embedding_dim=1024,
    max_token_size=8192,
    func=partial(
        openai_embed.func,
        model="qwen3-embedding-0-6b",
        base_url=f"{BASE_URL}/v1",
        api_key=TOKEN,
    ),
)


def make_rag():
    return LightRAG(
        working_dir="./rag_storage",
        workspace="lumen-notes",
        llm_model_func=chat,
        llm_model_name=QUERY_MODEL,
        role_llm_configs={
            "extract": RoleLLMConfig(kwargs={"model": EXTRACT_MODEL, "reasoning_effort": "low"}),
        },
        embedding_func=embedding,
        kv_storage="PGKVStorage",
        vector_storage="PGVectorStorage",
        doc_status_storage="PGDocStatusStorage",
    )
```

Pass `openai_embed.func` instead of `openai_embed`, so that the 1024 size declared here is the only one that applies.

## Index a document

The sample document is a short set of fake bakery notes. Save it as `data/bakery.md`:

```md filename="data/bakery.md"
# Lumen Bakery house notes

Lumen Bakery opens at 6:30 in the morning on weekdays and at 7:30 on weekends. The kitchen closes at 4 in the afternoon.

Sourdough loaves are baked on Tuesdays, Thursdays, and Saturdays. Pre-orders close at 9 the evening before pickup.

Returns are accepted for 48 hours after a purchase, but only for cakes that arrive damaged. Staff replace the cake or refund the full price.

The bakery offers gluten-free bread on request. Bakers prepare it on a separate board and in a separate tray.

Gift cards never expire. A gift card balance can be split across two orders.
```

`index.py` splits the document into chunks, pulls out entities and relations, and stores the vectors and status in Postgres on Neon. The graph goes into `rag_storage`:

```python filename="index.py"
import asyncio

from lumen_rag import make_rag


async def main():
    rag = make_rag()
    await rag.initialize_storages()
    try:
        with open("data/bakery.md", encoding="utf-8") as f:
            await rag.ainsert(f.read(), file_paths="bakery.md")
        print("Indexed data/bakery.md")
    finally:
        await rag.finalize_storages()


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python index.py
```

The script prints `Indexed data/bakery.md` when it's done. Indexing the same text a second time fails for the copy, so run the script once per document.

## Query in each mode

`query.py` takes a question and a mode. The mode sets which parts of the index LightRAG searches:

- `naive` searches the text chunks only, with no graph.
- `local` finds entities that match the question, then reads the chunks linked to them.
- `global` searches the relations between entities.
- `hybrid` combines the `local` and `global` results.
- `mix` combines the graph results with a vector search over the chunks.

These definitions come from the [LightRAG documentation](https://github.com/HKUDS/LightRAG/blob/main/docs/ProgramingWithCore.md), which lists them under `QueryParam`.

```python filename="query.py"
import asyncio
import sys

from lightrag import QueryParam

from lumen_rag import make_rag


async def main():
    question = sys.argv[1]
    mode = sys.argv[2] if len(sys.argv) > 2 else "hybrid"
    rag = make_rag()
    await rag.initialize_storages()
    try:
        print(await rag.aquery(question, param=QueryParam(mode=mode)))
    finally:
        await rag.finalize_storages()


asyncio.run(main())
```

Ask the same question in each mode with a loop. LightRAG sends its logs to stderr, so add `2>/dev/null` to print only the answers:

```bash filename="Terminal"
for mode in naive local global hybrid mix; do
  uv run --env-file .env python query.py "When can I return a cake?" "$mode" 2>/dev/null
done
```

Each answer comes from the document, and the references name `bakery.md`.

## Check the rows in Postgres on Neon

The LightRAG storage classes create their tables on first use. The next script lists each `lightrag` table and counts the rows for one workspace. It opens a read-only session, so it can't change any data:

```python filename="inspect_rows.py"
import asyncio
import os
import sys
from urllib.parse import urlparse

import asyncpg

workspace = sys.argv[1] if len(sys.argv) > 1 else "lumen-notes"
db = urlparse(os.environ["DATABASE_URL"])


async def main():
    conn = await asyncpg.connect(
        host=db.hostname,
        port=db.port or 5432,
        user=db.username,
        password=db.password,
        database=db.path.lstrip("/"),
        ssl="require",
        server_settings={"default_transaction_read_only": "on"},
    )
    try:
        tables = await conn.fetch(
            "select table_name from information_schema.tables "
            "where table_schema = 'public' and table_name like 'lightrag%' order by table_name"
        )
        for row in tables:
            name = row["table_name"]
            count = await conn.fetchval(f'select count(*) from "{name}" where workspace = $1', workspace)
            print(f"{name}: {count} row(s)")
        print()
        print("lightrag_doc_status:")
        rows = await conn.fetch(
            "select id, status, chunks_count, file_path from lightrag_doc_status "
            "where workspace = $1 order by created_at limit 3",
            workspace,
        )
        for row in rows:
            print(f"  {row['id']}  {row['status']}  chunks={row['chunks_count']}  {row['file_path']}")
    finally:
        await conn.close()


asyncio.run(main())
```

```bash filename="Terminal"
uv run --env-file .env python inspect_rows.py lumen-notes
```

The `lightrag_doc_status` table shows the status of each document. `processed` means indexing finished. The vector tables carry the model name and dimension in their names, such as `lightrag_vdb_chunks_qwen3_embedding_0_6b_1024d`. LightRAG uses the suffix to isolate the data for each embedding model.

## Choose a model

These model families work with chat requests and LightRAG through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                       | LightRAG setting                           | Endpoint                      |
| ---------------------------- | ------------------------------------------ | ----------------------------- |
| Claude                       | `LLM_BINDING=openai`                       | Chat Completions              |
| GPT                          | `LLM_BINDING=openai` or `openai_responses` | Chat Completions or Responses |
| Kimi, GLM, Qwen, and gpt-oss | `LLM_BINDING=openai`                       | Chat Completions              |

Kimi and Claude Haiku models ran a full index and query in this guide. Run a full index with the other families before you rely on them. To change the model, set `model` in `lumen_rag.py` or the `*_LLM_MODEL` variables in `server.env`, and keep the binding for the family. For embeddings, `bge-large-en` and `gte-large-en` also return 1024 dimensions, as listed on the [embeddings](/docs/ai-gateway/embeddings) page. Change the model name and keep `embedding_dim` at 1024.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `lightrag-neon-ai-gateway` token ID in the output of `neon credentials list`. Then rotate it and write the new token into `.env`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

After the rotation, the old token fails with this error:

```text
openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

A running script or server keeps the old token until you restart it. Rotate, then run `uv run --env-file .env python index.py` again or restart the server with a new `server.env`.

To stop LightRAG from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked token returns the same `401` error. To connect again, create a new credential as in [Create a credential for LightRAG](#create-a-credential-for-lightrag).

</Steps>

## Run LightRAG Server in Docker

LightRAG Server runs the same storage and bindings as the library, behind a REST API and a web UI. The official image needs its settings as environment variables. The Postgres settings come from `DATABASE_URL` as before, so the next script writes a `server.env` file with the variables that the server reads. The file contains the token, so `chmod` keeps it readable by your user alone:

```python filename="make_server_env.py"
import os
from pathlib import Path
from urllib.parse import urlparse

base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]
db = urlparse(os.environ["DATABASE_URL"])

settings = {
    "LLM_BINDING": "openai",
    "LLM_BINDING_HOST": f"{base_url}/v1",
    "LLM_BINDING_API_KEY": token,
    "LLM_MODEL": "kimi-k3",
    "EXTRACT_LLM_BINDING": "openai",
    "EXTRACT_LLM_BINDING_HOST": f"{base_url}/v1",
    "EXTRACT_LLM_BINDING_API_KEY": token,
    "EXTRACT_LLM_MODEL": "gpt-6-luna",
    "EXTRACT_OPENAI_LLM_REASONING_EFFORT": "low",
    "EMBEDDING_BINDING": "openai",
    "EMBEDDING_BINDING_HOST": f"{base_url}/v1",
    "EMBEDDING_BINDING_API_KEY": token,
    "EMBEDDING_MODEL": "qwen3-embedding-0-6b",
    "EMBEDDING_DIM": "1024",
    "LIGHTRAG_KV_STORAGE": "PGKVStorage",
    "LIGHTRAG_VECTOR_STORAGE": "PGVectorStorage",
    "LIGHTRAG_DOC_STATUS_STORAGE": "PGDocStatusStorage",
    "LIGHTRAG_GRAPH_STORAGE": "NetworkXStorage",
    "POSTGRES_HOST": db.hostname,
    "POSTGRES_PORT": str(db.port or 5432),
    "POSTGRES_USER": db.username,
    "POSTGRES_PASSWORD": db.password,
    "POSTGRES_DATABASE": db.path.lstrip("/"),
    "POSTGRES_SSL_MODE": "require",
}

path = Path("server.env")
path.write_text("".join(f"{key}={value}\n" for key, value in settings.items()))
path.chmod(0o600)
print(f"Wrote {path} with {len(settings)} settings")
```

```bash filename="Terminal"
uv run --env-file .env python make_server_env.py
```

Start the server with the official image. The `-v` flag keeps the graph file in a Docker volume, so the graph survives when you replace the container. The `-p` flag binds the port to your own machine only:

```bash filename="Terminal"
docker volume create lightrag-neon-data
docker run -d --name lightrag-neon --init -p 127.0.0.1:9621:9621 \
  -v lightrag-neon-data:/app/data --env-file server.env \
  ghcr.io/hkuds/lightrag:latest
```

Check the health endpoint until it returns a JSON status:

```bash filename="Terminal"
curl -s http://localhost:9621/health
```

## Open the web UI

The web UI runs at `/webui/`, so open http://localhost:9621/webui/ in a browser. The Documents tab lists the indexed documents with their status and chunk count:

![LightRAG Server Documents tab listing an indexed document as completed](https://cdn.neonapi.io/public/guides/lightrag-neon-ai-gateway/lightrag-neon-ai-gateway-documents.png)

To index a document from the UI, use the Upload button. Then open the Retrieval tab and type a question. Start the question with a mode, such as `/hybrid`, to pick the mode for that question. The Parameters panel on the right sets the defaults for the browser.

## Call the API with curl

The server's `/query` endpoint takes a JSON body with a `query` and a `mode`. The command below asks for the hybrid mode and prints only the answer text:

```bash filename="Terminal"
curl -s http://localhost:9621/query -H "Content-Type: application/json" -d '{"query": "When can I return a cake?", "mode": "hybrid"}' | python3 -c "import json,sys; print(json.load(sys.stdin)[\"response\"])"
```

Remove the `python3` part to see the whole JSON, which also lists the references.

## Run LightRAG in scripts and CI

The check below runs without the `.env` file. It reads the two gateway variables from the environment, so a CI job can set them from its secrets. It embeds one sentence and asks one chat question. It exits with an error if the credential is wrong:

```python filename="ci/check_gateway.py"
import asyncio
import os

from lightrag.llm.openai import openai_complete_if_cache, openai_embed

base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]


async def main():
    vectors = await openai_embed.func(
        ["Lumen Bakery opens at 6:30 in the morning."],
        model="qwen3-embedding-0-6b",
        embedding_dim=1024,
        base_url=f"{base}/v1",
        api_key=token,
    )
    print(f"embedding dimensions: {vectors.shape[1]}")
    reply = await openai_complete_if_cache(
        "kimi-k3", "Say hello in five words.", base_url=f"{base}/v1", api_key=token
    )
    print(f"chat reply: {reply}")


asyncio.run(main())
```

Export the two variables in the job, then run the script with uv. The token comes from a CI secret, so it doesn't appear in the workflow file:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
uv run python ci/check_gateway.py
```

With a valid token, the script prints the embedding size and a reply:

```text
embedding dimensions: 1024
chat reply: Hello there, how are you?
```

With a revoked or wrong token, the script stops with the `401` error from the Troubleshooting section and exits with a non-zero status.

## Usage limits

Indexing makes model calls for each chunk, and a query sends the retrieved text with the question. A large document or many documents can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token is wrong, revoked, or rotated, so check the token ID with `neon credentials list`. Then update `NEON_AI_GATEWAY_TOKEN` in `.env`, or rotate the credential and create `server.env` again, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Internal server error (error_id: ...) with an AuthenticationError in the container logs</summary>

LightRAG Server returns `500` for a failed model call, and it writes the cause to the container logs. Run `docker logs lightrag-neon` to see `AuthenticationError`. The server reads `server.env` only at start, so run `make_server_env.py` again and recreate the container.

</details>

<details>
<summary>Sorry, I'm not able to provide an answer to that question.[no-context]</summary>

The `local`, `global`, or `hybrid` mode found no entities in the graph. The graph file is missing, so the server or script has an empty `rag_storage` or `/app/data`. Index the document again in the same folder or volume that holds the graph.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use LightRAG with Neon AI Gateway?">
No. The scripts and the server send their requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Which LightRAG binding should I use for GPT models?">
Use `openai` to send GPT models to Chat Completions, as the `gpt-6-luna` extraction role does. Use `openai_responses` to send them to the Responses endpoint at `/openai/v1`.
</FaqItem>

<FaqItem question="Why is the graph stored in a file and not in Postgres?">
LightRAG's Postgres graph class needs the Apache AGE extension. Postgres on Neon doesn't list it, so LightRAG keeps the graph in its default file. The other storage classes still use Postgres on Neon.
</FaqItem>

<FaqItem question="What happens to the text my scripts send?">
Your scripts send the document text, the retrieved chunks, and the questions in each request. For information on what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [LightRAG documentation](https://github.com/HKUDS/LightRAG/tree/main/docs) for the other storage classes, the role settings, and the server options.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
