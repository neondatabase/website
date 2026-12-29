---
title: Use Mem0 with Neon AI Gateway
subtitle: Connect Mem0's Python memory layer to Neon AI Gateway's Chat Completions, Anthropic Messages, and embeddings endpoints, and store the memories in pgvector on Lakebase Postgres, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:45:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Mem0](https://mem0.ai/) is an open-source memory layer for LLM apps and agents. When you give it a conversation, it uses a model to pull out user facts, stores them, and returns the relevant ones on later searches. The Python package `mem0ai` has a `Memory` class that does the work in your own process.

`Memory` uses three pieces that each take a base URL. A language model extracts the facts, an embedding model turns them into vectors, and a vector store keeps the vectors. This guide points the model and the embedder at [Neon AI Gateway](/docs/ai-gateway/overview) and stores the vectors in a pgvector table on Lakebase Postgres. The model calls go to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for most families and to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for Claude. The embeddings go to the [embeddings endpoint](/docs/ai-gateway/embeddings).

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to store, search, update, and delete memories with `Memory`. You'll also run an agent that reads its memories before a tool call and writes new ones after it. It also runs Mem0's REST server against the same database.

## Demo

The tabs below show Mem0 2.2.1 running through the gateway on Linux.

<Tabs labels={["Memory API", "Agent", "Rows"]}>

<TabItem>

**Memory API** runs `add`, `search`, `get`, `get_all`, `update`, `history`, and `delete` on one user.

![Mem0 Memory API calls printing added, searched, updated, and deleted memories through Neon AI Gateway](https://cdn.neonapi.io/public/guides/mem0-neon-ai-gateway/mem0-neon-ai-gateway-memory.png)

</TabItem>

<TabItem>

**Agent** shows a run of the primes task. The agent reads a saved preference before the tool call, which asks for lists in rows of five, and it writes the new exchange to memory after the answer.

![Mem0 agent run reading a saved preference, calling first_primes, and writing the answer to memory through Neon AI Gateway](https://cdn.neonapi.io/public/guides/mem0-neon-ai-gateway/mem0-neon-ai-gateway-agent.png)

</TabItem>

<TabItem>

**Rows** shows a read-only query on the pgvector table on Lakebase Postgres. Each row holds the memory text in `payload`, and the vector column holds the embedding.

![Read-only query output listing Mem0 memory rows in a pgvector table on Lakebase Postgres](https://cdn.neonapi.io/public/guides/mem0-neon-ai-gateway/mem0-neon-ai-gateway-rows.png)

</TabItem>

</Tabs>

## How Mem0 uses the gateway

Your Python script builds a `Memory` object from a config dictionary. The config holds the gateway base URL and the token from the environment, and it names the model and the embedder. When you call `add`, Mem0 sends the messages to the model and asks it for facts in JSON. Then it sends each fact to the embedder and writes the vector to Postgres. When you call `search`, Mem0 embeds your query and compares it with the stored vectors. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/mem0-neon-ai-gateway/mem0-neon-ai-gateway-flow.svg" title="Flow diagram of Mem0 sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints, with memories in Postgres on Neon" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. The `mem0ai` package requires Python 3.10 or later, and this guide uses 3.12.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- Docker, if you want to run the REST server in the last section

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it. The project also gives you a Postgres database, which the vector store uses:

```bash filename="Terminal"
neon login
mkdir mem0-neon && cd mem0-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name mem0 --region-id aws-us-east-2
```

`neon link` writes a `.neon` file and a `.env.local` file with the project's variables. The scripts in this guide read `.env`, so you can leave `.env.local` alone.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to a `.env` file, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The config adds `/v1` or `/anthropic` to it, so the base URL has no path at the end.

## Create a credential for Mem0

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. The command below creates one named `mem0` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name mem0 -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for Mem0 without touching the `Default AI gateway credential` that new projects get, or the credentials your other apps use.

The Neon CLI also writes the Postgres connection string to `.env`. The vector store reads it as `DATABASE_URL`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
```

## Install Mem0

Create the project file with uv, then add the packages. The `pool` extra of `psycopg` is required because Mem0's pgvector store uses a connection pool:

```bash filename="Terminal"
uv init --app --bare
uv add mem0ai openai anthropic "psycopg[binary,pool]"
```

The scripts in this guide run with `uv run --env-file .env python <file>`. The `--env-file` flag loads the gateway variables and `DATABASE_URL` into the process, so the scripts read them with `os.environ`, and no key appears in the code.

## Connect Mem0 to the gateway

Mem0 takes one config dictionary with three sections: `llm`, `embedder`, and `vector_store`. The file below builds that dictionary for the model you pass in. The model call uses the `openai` provider with `<base>/v1` for Chat Completions. The embedder uses the same provider and the same base URL, with `qwen3-embedding-0-6b` and 1024 dimensions. The vector store uses `pgvector` on the database from `DATABASE_URL`.

```python filename="memory_config.py"
import os

from mem0 import Memory


def build_memory(provider: str = "openai", model: str = "kimi-k3", collection: str = "mm0_memories") -> Memory:
    base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
    token = os.environ["NEON_AI_GATEWAY_TOKEN"]
    if provider == "anthropic":
        llm = {
            "provider": "anthropic",
            "config": {"model": model, "anthropic_base_url": f"{base}/anthropic", "api_key": token, "max_tokens": 2000, "enable_sampling_parameters": False},
        }
    else:
        llm = {
            "provider": "openai",
            "config": {
                "model": model,
                "openai_base_url": f"{base}/v1",
                "api_key": token,
                "is_reasoning_model": model.startswith(("gpt-5", "gemini-3-8")),
            },
        }
    return Memory.from_config(
        {
            "llm": llm,
            "embedder": {
                "provider": "openai",
                "config": {
                    "model": "qwen3-embedding-0-6b",
                    "openai_base_url": f"{base}/v1",
                    "api_key": token,
                    "embedding_dims": 1024,
                },
            },
            "vector_store": {
                "provider": "pgvector",
                "config": {
                    "connection_string": os.environ["DATABASE_URL"],
                    "collection_name": collection,
                    "embedding_model_dims": 1024,
                },
            },
        }
    )
```

Two settings depend on the model family. For Chat Completions models, `is_reasoning_model` tells Mem0 to send only the messages, tools, tool choice, response format, and `reasoning_effort`, so `temperature`, `top_p`, and `max_tokens` are left out. The gpt-5 and gemini-3-8 IDs set it to `True`. For Claude, `enable_sampling_parameters` controls whether Mem0 sends sampling parameters. The config sets it to `False`, and the Claude runs in this guide pass with it set.

## Check the connection

Run the memory API against the gateway. The script below runs each method on one user, so you can see what each call returns:

```python filename="memories.py"
import sys

from memory_config import build_memory

provider = sys.argv[1] if len(sys.argv) > 1 else "openai"
model = sys.argv[2] if len(sys.argv) > 2 else "kimi-k3"
user = f"tour-{model}"
m = build_memory(provider, model)
m.delete_all(user_id=user)

added = m.add([{"role": "user", "content": "I'm vegetarian and I moved to Lisbon."}, {"role": "assistant", "content": "Noted."}], user_id=user)
print("ADD infer", [r["event"] + ":" + r["memory"] for r in added["results"]])
raw = m.add("Prefers tea over coffee.", user_id=user, infer=False)
print("ADD raw", [r["event"] for r in raw["results"]])

hits = m.search("What does this user eat?", filters={"user_id": user}, top_k=3)
print("SEARCH", [h["memory"] + " score " + str(round(h["score"], 2)) for h in hits["results"]])

rows = m.get_all(filters={"user_id": user})["results"]
print("GET_ALL count", len(rows))
first = rows[0]["id"]
one = m.get(first)
print("GET", one["memory"])
upd = m.update(first, "User is vegetarian and moved to Porto.")
print("UPDATE", upd)
print("HISTORY", [h["event"] for h in m.history(first)])
print("DELETE", m.delete(rows[-1]["id"]))
print("GET_ALL after delete", len(m.get_all(filters={"user_id": user})["results"]))
```

```bash filename="Terminal"
uv run --env-file .env python memories.py openai kimi-k3
```

Mem0 prints two spaCy warnings when it starts. They come from the optional `nlp` extra, which this guide doesn't install. Each other line is the result of one call. The `add` call with `infer` left at its default sends the messages to the model, which returns the facts it found. The `infer=False` call stores the text as it is, without a model call. `search` returns each memory with a similarity score. `update` changes the text, `history` lists the `ADD` and `UPDATE` events for one memory, and `delete` removes it.

The `add`, `update`, and `delete` calls also write rows to the vector store, so you'll see those changes in the next section.

Run the same script with Claude. `build_memory` sends the Claude requests to `<base>/anthropic` when the provider is `anthropic`:

```bash filename="Terminal"
uv run --env-file .env python memories.py anthropic claude-haiku-5-5
```

The Anthropic client adds `/v1/messages` to the base URL, so the Mem0 config ends the base URL in `/anthropic` and not `/v1`. Mem0 sends sampling parameters to Haiku models by default, so the config sets `enable_sampling_parameters` to `False`. Claude Sonnet 5.5 runs with the same settings:

```bash filename="Terminal"
uv run --env-file .env python memories.py anthropic claude-sonnet-5-5
```

Other models that Chat Completions serves use the `openai` branch of the same file. The Gemini and GPT runs in the model table use that branch.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models          | Provider or endpoint | Endpoint                              |
| --------------- | -------------------- | ------------------------------------- |
| Claude          | `anthropic`          | Anthropic Messages                    |
| GPT             | `openai`             | Chat Completions and OpenAI Responses |
| Gemini and Kimi | `openai`             | Chat Completions                      |

To use another model, change the model ID in the `llm` config and keep the provider for its family. For Claude, take `max_tokens` from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json).

The embedder uses `qwen3-embedding-0-6b`, which is the only embedding model this guide tests. The embeddings reference lists three models, all with 1024 dimensions, so `embedding_dims` and `embedding_model_dims` stay at 1024 for each of them.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `mem0` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `mem0`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

The Neon CLI warns that a replica may briefly accept the previous secret, so the old token can still work for a moment. A script that still holds the old token fails on its next call to the gateway, with an error like this:

```text
openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

Restart a running script after you rotate, because `.env` is read when the script starts. Update the `.env` file of the REST server too, and restart the container.

To stop Mem0 from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next call fails with the same `401` message, so check the token ID with `neon credentials list` when a script suddenly fails. To connect again, create a new credential as in [Create a credential for Mem0](#create-a-credential-for-mem0).

</Steps>

## Store the memories in Postgres on Neon

The pgvector store keeps its rows in a table named after `collection_name`, and the database has the `vector` extension enabled. Each row holds one memory. The `vector` column holds the embedding, and the `payload` column holds JSON with the text, the `user_id`, and the timestamps.

The query below reads the table in a read-only transaction, so it can't change any rows. It lists the column types, the newest rows for one user, the row count, and the installed `vector` extension:

```python filename="show_rows.py"
import os

import psycopg

# Read-only session: every statement runs in a read-only transaction.
with psycopg.connect(os.environ["DATABASE_URL"], options="-c default_transaction_read_only=on") as conn:
    cols = conn.execute(
        "select column_name, data_type from information_schema.columns "
        "where table_name = 'mm0_memories' order by ordinal_position"
    ).fetchall()
    print("COLUMNS", cols)
    rows = conn.execute(
        "select id, payload->>'user_id' as user_id, payload->>'data' as memory, "
        "payload->>'created_at' as created_at "
        "from mm0_memories where payload->>'user_id' = %s order by created_at desc limit 5",
        ("primes-reader",),
    ).fetchall()
    for row in rows:
        print("ROW", row)
    print("COUNT", conn.execute("select count(*) from mm0_memories").fetchone()[0])
    print("EXT", conn.execute("select extname, extversion from pg_extension where extname = 'vector'").fetchall())
```

```bash filename="Terminal"
uv run --env-file .env python show_rows.py
```

The `COLUMNS` line lists the three columns of the table. `vector` has the type `USER-DEFINED` because pgvector adds that type to Postgres. Each `ROW` line shows one memory, with its `user_id` and the `created_at` timestamp. The `EXT` line confirms the `vector` extension version.

Mem0 stores what its model extracts. A row can contain a fact that you didn't write, for example a line about the tool the agent called. Read the rows before you rely on them, and use `delete` to remove the ones you don't want.

## Use memories in an agent

An agent reads memories before it answers and writes new ones after. The script below does that around a tool call. It searches the saved memories for the question, adds them to the system prompt, runs the tool loop with `first_primes`, and then stores the question and answer with `memory.add`.

The seed script stores one preference first, so the agent has something to read:

```python filename="remember.py"
from memory_config import build_memory

memory = build_memory("openai", "kimi-k3", collection="mm0_memories")
result = memory.add([{"role": "user", "content": "When you list numbers for me, put them in rows of five."}], user_id="primes-reader")
print("REMEMBER", [r["event"] + ":" + r["memory"] for r in result["results"]])
```

```bash filename="Terminal"
uv run --env-file .env python remember.py
```

The agent script uses the Chat Completions endpoint by default. The same file also runs the tool loop on the Responses endpoint and the Anthropic Messages endpoint, which you pick with the first argument:

```python filename="primes_agent.py"
import json
import os
import sys

from openai import OpenAI

from memory_config import build_memory


def first_primes(count: int) -> list[int]:
    """Return the first `count` prime numbers, starting at 2."""
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


BASE = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]
ENDPOINT = sys.argv[1] if len(sys.argv) > 1 else "chat"
MODEL = sys.argv[2] if len(sys.argv) > 2 else "kimi-k3"
USER = "primes-reader"
QUESTION = "Use first_primes to get the first 10 prime numbers, then answer in the format I prefer."

memory = build_memory("openai", "kimi-k3", collection="mm0_memories")
facts = [h["memory"] for h in memory.search(QUESTION, filters={"user_id": USER}, top_k=5)["results"]]
print("MEMORY READ", facts)
system = "Answer briefly. Known about the user: " + "; ".join(facts)

if ENDPOINT == "chat":
    client = OpenAI(base_url=f"{BASE}/v1", api_key=TOKEN)
    tools = [{"type": "function", "function": {"name": "first_primes", "description": "Return the first N prime numbers.", "parameters": {"type": "object", "properties": {"count": {"type": "integer"}}, "required": ["count"]}}}]
    messages = [{"role": "system", "content": system}, {"role": "user", "content": QUESTION}]
    while True:
        reply = client.chat.completions.create(model=MODEL, messages=messages, tools=tools).choices[0].message
        if not reply.tool_calls:
            answer = reply.content
            break
        messages.append(reply)
        for call in reply.tool_calls:
            print("TOOL CALL", call.function.name, call.function.arguments)
            messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(first_primes(**json.loads(call.function.arguments)))})
elif ENDPOINT == "responses":
    client = OpenAI(base_url=f"{BASE}/openai/v1", api_key=TOKEN)
    tools = [{"type": "function", "name": "first_primes", "description": "Return the first N prime numbers.", "parameters": {"type": "object", "properties": {"count": {"type": "integer"}}, "required": ["count"], "additionalProperties": False}, "strict": True}]
    items = [{"role": "user", "content": QUESTION}]
    while True:
        resp = client.responses.create(model=MODEL, instructions=system, input=items, tools=tools, store=False, reasoning={"effort": "low"})
        calls = [o for o in resp.output if o.type == "function_call"]
        if not calls:
            answer = resp.output_text
            break
        items += resp.output
        for call in calls:
            print("TOOL CALL", call.name, call.arguments)
            items.append({"type": "function_call_output", "call_id": call.call_id, "output": json.dumps(first_primes(**json.loads(call.arguments)))})
elif ENDPOINT == "anthropic":
    import anthropic
    client = anthropic.Anthropic(base_url=f"{BASE}/anthropic", api_key=TOKEN)
    tools = [{"name": "first_primes", "description": "Return the first N prime numbers.", "input_schema": {"type": "object", "properties": {"count": {"type": "integer"}}, "required": ["count"]}}]
    messages = [{"role": "user", "content": QUESTION}]
    while True:
        reply = client.messages.create(model=MODEL, max_tokens=2000, system=system, messages=messages, tools=tools)
        if reply.stop_reason != "tool_use":
            answer = "".join(b.text for b in reply.content if b.type == "text")
            break
        messages.append({"role": "assistant", "content": reply.content})
        results = []
        for block in reply.content:
            if block.type == "tool_use":
                print("TOOL CALL", block.name, json.dumps(block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(first_primes(**block.input))})
        messages.append({"role": "user", "content": results})

print("ANSWER", answer)
memory.add([{"role": "user", "content": QUESTION}, {"role": "assistant", "content": answer}], user_id=USER)
print("MEMORY WRITTEN", len(memory.get_all(filters={"user_id": USER})["results"]), "rows for", USER)
```

```bash filename="Terminal"
uv run --env-file .env python primes_agent.py chat kimi-k3
uv run --env-file .env python primes_agent.py chat gemini-3-8-flash
uv run --env-file .env python primes_agent.py responses gpt-5-5
uv run --env-file .env python primes_agent.py anthropic claude-sonnet-5-5
```

The `MEMORY READ` line shows the memories the agent found, and the `TOOL CALL` line shows the arguments the model sent. The `MEMORY WRITTEN` line shows how many rows the user has after the run. The agent uses a separate model for the memory step, so the Responses and Anthropic runs still extract memories through `kimi-k3`.

## Run Mem0's REST server

Mem0 includes a FastAPI server in the `server` folder of its repository. It exposes the memory calls over HTTP, and it keeps its own users and API keys in a second database called `mem0_app`. This guide runs the server against the same Neon project.

Create the app database with the Neon CLI:

```bash filename="Terminal"
neon databases create --name mem0_app
```

Clone the repository, then add the vector size to the `pgvector` config in `DEFAULT_CONFIG`. The table size must match the embedding model. The gateway embeddings have 1024 dimensions, and Mem0's pgvector default is 1536, so set the size to 1024:

```bash filename="Terminal"
git clone --depth 1 https://github.com/mem0ai/mem0.git
cd mem0/server
```

```python filename="server/main.py"
DEFAULT_CONFIG = {
    "version": "v1.1",
    "vector_store": {
        "provider": "pgvector",
        "config": {
            "host": POSTGRES_HOST,
            "port": int(POSTGRES_PORT),
            "dbname": POSTGRES_DB,
            "user": POSTGRES_USER,
            "password": POSTGRES_PASSWORD,
            "collection_name": POSTGRES_COLLECTION_NAME,
            "embedding_model_dims": 1024,
        },
    },
```

The server reads its settings from a `.env` file in the same folder. Write the file from the values in your project's `.env` file, and fill in the rest with your own values. The database host and password come from `DATABASE_URL`, and the gateway token and base URL come from `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL`:

```bash filename="server/.env"
POSTGRES_HOST=<host from DATABASE_URL>
POSTGRES_PORT=5432
POSTGRES_DB=<database name from DATABASE_URL>
POSTGRES_USER=<user from DATABASE_URL>
POSTGRES_PASSWORD=<password from DATABASE_URL>
POSTGRES_COLLECTION_NAME=memories
APP_DB_NAME=mem0_app
OPENAI_API_KEY=<NEON_AI_GATEWAY_TOKEN>
OPENAI_BASE_URL=<NEON_AI_GATEWAY_BASE_URL>/v1
MEM0_DEFAULT_LLM_MODEL=kimi-k3
MEM0_DEFAULT_EMBEDDER_MODEL=qwen3-embedding-0-6b
ADMIN_API_KEY=<a long random string>
JWT_SECRET=<a long random string>
AUTH_DISABLED=false
MEM0_TELEMETRY=false
```

The server's `openai` provider reads `OPENAI_BASE_URL` for its model and embedder, so the gateway receives those calls too. Run the migrations and start the server in a Python container. The `.env` file goes to the container with `--env-file`, so the token stays out of the command line:

```bash filename="Terminal"
docker run --rm --init -p 127.0.0.1:8000:8000 --env-file .env -v "$PWD":/app -w /app python:3.12-slim-bookworm \
  sh -c "pip install -q -r requirements.txt && alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port 8000"
```

Once the server prints `Application startup complete`, send requests with the `ADMIN_API_KEY` value in the `X-API-Key` header. The first request below stores a memory, and the second searches for it:

```bash filename="Terminal"
export ADMIN_API_KEY=$(awk -F= '/^ADMIN_API_KEY=/{print $2}' .env)
curl -s -X POST http://127.0.0.1:8000/memories \
  -H "X-API-Key: $ADMIN_API_KEY" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"I like hiking on weekends in Porto."}],"user_id":"rest-demo"}'

curl -s -X POST http://127.0.0.1:8000/search \
  -H "X-API-Key: $ADMIN_API_KEY" -H "Content-Type: application/json" \
  -d '{"query":"What does the user do on weekends?","user_id":"rest-demo"}'
```

Requests without a key get a `401`.

## Turn off telemetry

Mem0 sends anonymous usage events to PostHog by default. Set `MEM0_TELEMETRY` to `False` to turn them off. The package reads the variable when it loads, and it accepts `true`, `1`, or `yes` as the on values. Any other value turns telemetry off.

The check below prints the flag and whether the telemetry client exists:

```python filename="telemetry_check.py"
import os
from pathlib import Path

from mem0.memory import telemetry

print("MEM0_TELEMETRY env", repr(os.environ.get("MEM0_TELEMETRY")))
print("flag", telemetry.MEM0_TELEMETRY)
t = telemetry.AnonymousTelemetry()
print("posthog client", "off" if t.posthog is None else "on")
print("config file exists", (Path.home() / ".mem0" / "config.json").exists())
```

```bash filename="Terminal"
MEM0_TELEMETRY=False uv run --env-file .env python telemetry_check.py
uv run --env-file .env python telemetry_check.py
```

With `MEM0_TELEMETRY=False`, the `posthog client` line prints `off`. The second run uses the default and prints `on`.

## Run Mem0 in scripts and CI

The CI script below reads only environment variables. It stores one memory and searches for it, so it tests the model, the embedder, and the database. It exits with `1` when any call fails:

```python filename="ci_check.py"
import os
import sys

from mem0 import Memory

# Reads only environment variables, so the same script runs in CI without a .env file.
config = {
    "llm": {
        "provider": "openai",
        "config": {
            "model": "kimi-k3",
            "openai_base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
        },
    },
    "embedder": {
        "provider": "openai",
        "config": {
            "model": "qwen3-embedding-0-6b",
            "openai_base_url": f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
            "api_key": os.environ["NEON_AI_GATEWAY_TOKEN"],
            "embedding_dims": 1024,
        },
    },
    "vector_store": {
        "provider": "pgvector",
        "config": {
            "connection_string": os.environ["DATABASE_URL"],
            "collection_name": "mm0_ci",
            "embedding_model_dims": 1024,
        },
    },
}

try:
    memory = Memory.from_config(config)
    memory.add([{"role": "user", "content": "The CI job checks the memory store."}], user_id="ci")
    hits = memory.search("What does the CI job check?", filters={"user_id": "ci"}, top_k=1)
except Exception as error:
    print("CI CHECK FAILED", type(error).__name__, str(error)[:200])
    sys.exit(1)
print("CI CHECK OK", len(hits["results"]), "hit(s)")
```

Set the variables in the CI job, and store the token as a secret. The job doesn't need a `.env` file:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
export DATABASE_URL="$CI_DATABASE_URL"
uv run python ci_check.py
```

With a valid token, the script prints `CI CHECK OK` and exits with `0`. With a revoked token, it prints `CI CHECK FAILED` with the `401` error and exits with `1`, so the job fails. The CI script writes to `mm0_ci`, a separate collection, so its test rows stay apart from your app's memories.

## Usage limits

Each `add` call with inference sends the messages and the model's instructions to the gateway, and the model returns the facts. A long conversation sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. Use `infer=False` for text that you don't need the model to read.

## Troubleshooting

<details>
<summary>mem0.exceptions.LLMError: LLM extraction failed: Error code: 400 - ai gateway upstream model rejected the request: Model gemini-3.8-flash does not support the temperature parameter.</summary>

Mem0 sent a `temperature` value to a model that runs in reasoning mode. Set `is_reasoning_model` to `True` for that model in the `llm` config, as `memory_config.py` does for the gpt-5 and gemini-3-8 IDs.

</details>

<details>
<summary>psycopg_pool.PoolTimeout: couldn't get a connection after 30.00 sec</summary>

Mem0 can't reach the database. Check that `DATABASE_URL` is in `.env` and that the script runs with `--env-file .env`. If `DATABASE_URL` in `.env` has quotes around it, remove them. `docker run --env-file` passes the quotes to the database driver, and the connection fails.

</details>

<details>
<summary>ImportError: Neither 'psycopg' nor 'psycopg2' library is available. Please install one of them using 'pip install psycopg[pool]' or 'pip install psycopg2'</summary>

The `psycopg` package is installed without its `pool` extra. Run `uv add "psycopg[binary,pool]"`, as in [Install Mem0](#install-mem0).

</details>

<details>
<summary>openai.AuthenticationError: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The script is using a token that was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` in `.env` with the current token, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), and start the script again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Mem0 Platform account to use this guide?">
No. This guide uses the open-source `Memory` class and the REST server from the repository, which run in your own process and your own database. The hosted Mem0 Platform needs its own account, and this guide doesn't use it.
</FaqItem>

<FaqItem question="Which models can extract memories?">
The model table in this guide lists the families that the memory API tested. Mem0 asks the model for its facts as JSON, so pick a model that returns JSON output through Chat Completions or Anthropic Messages.
</FaqItem>

<FaqItem question="Where does the history of changes get stored?">
Mem0's `history` method reads from a SQLite file. By default, the file is in your home folder under `.mem0`. The REST server sets its own path with `HISTORY_DB_PATH`. The vector rows stay in Lakebase Postgres.
</FaqItem>

<FaqItem question="Should the app and the agent use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. Create each one with `neon credentials create`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [Mem0 documentation](https://docs.mem0.ai/) for the other memory methods and the pgvector options.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
