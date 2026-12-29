---
title: Use LiteLLM with Neon AI Gateway
subtitle: Call Neon AI Gateway's Chat Completions, Anthropic Messages, Gemini, and OpenAI Responses endpoints from LiteLLM's Python SDK or from a LiteLLM Proxy, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-27T18:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LiteLLM](https://www.litellm.ai/) is a Python library that gives many model providers one function signature. You call `litellm.completion()` with a model name such as `anthropic/claude-sonnet-5-5`, and LiteLLM turns the call into the request that the provider's API expects. The LiteLLM Proxy runs the same library as a server, so your apps can send requests to one OpenAI-compatible address.

LiteLLM has no Neon provider, so each model name points at a [Neon AI Gateway](/docs/ai-gateway/overview) endpoint with a custom `api_base`. Claude models use the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), GPT models use the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), Gemini models use the [Gemini endpoint](/docs/ai-gateway/gemini), and the other families use the [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Each branch of your project gets these endpoints.

One Neon credential covers all of them. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to call the gateway from Python with `litellm.completion()`, stream replies, get structured output, create embeddings, and cache Claude prompts. You'll also run the LiteLLM Proxy in Docker, store its virtual keys and spend in Lakebase Postgres, and call it with the OpenAI SDK.

## Demo

The tabs below show LiteLLM 1.115.0 running through the gateway on Linux, and the LiteLLM Proxy 1.115.1 Admin UI.

<Tabs labels={["Session", "Models"]}>

<TabItem>

**Session** shows the Python agent from [Check the connection](#check-the-connection) running `gpt-5-5` through the gateway. It writes `primes.mjs`, runs it with `node`, and prints the output.

![LiteLLM agent creating and running primes.mjs on GPT 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/litellm-neon-ai-gateway/litellm-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the LiteLLM Proxy Model Management page, which lists the models from `config.yaml`. The proxy reads them from the file at startup and routes each request to the endpoint in its entry.

![LiteLLM Proxy Model Management page listing the models from config.yaml](https://cdn.neonapi.io/public/guides/litellm-neon-ai-gateway/litellm-neon-ai-gateway-models.png)

</TabItem>

</Tabs>

## How LiteLLM uses the gateway

Your program calls LiteLLM with a model name and an `api_base`. LiteLLM reads the prefix in the model name, such as `anthropic/`, to choose the request format. It then sends the request to the `api_base`, with the token in the header that the provider expects. When the model asks for a tool, LiteLLM returns the tool call to your code. Your code runs the tool on your machine and calls LiteLLM again with the result. The gateway only receives model requests:

<InlineSvg src="/docs/guides/litellm-neon-ai-gateway/litellm-neon-ai-gateway-flow.svg" title="A LiteLLM program or LiteLLM Proxy on your machine reads the Neon AI Gateway token from a .env file. LiteLLM sends Claude requests to your branch's /anthropic endpoint, GPT requests to /openai/v1/responses, Gemini requests to /gemini/v1beta, and the other models to /v1/chat/completions. The gateway returns each reply. When the reply asks for a tool, your program runs it on your machine and sends the output in the next request." />

## Prerequisites

- Python 3.13 or later, with [`uv`](https://docs.astral.sh/uv/) or `pip` to install packages.
- [LiteLLM](https://docs.litellm.ai/docs/), installed in the steps below with `python -m pip install litellm python-dotenv`.
- Node.js 22 or later, for the `node` command that the primes task runs.
- Docker, for the LiteLLM Proxy section.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir litellm-neon && cd litellm-neon
neon link --project-name litellm --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects.

## Get the gateway URL

Run `neon env pull` to write the gateway host for your branch to `.env`, then limit the file to your user:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The `NEON_AI_GATEWAY_BASE_URL` value is the host for your branch. The next step adds the token to the same file.

## Create a credential for LiteLLM

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `litellm`, and append its token to `.env` in the same command, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name litellm -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The file now holds `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN`. The `Default AI gateway credential` issued to new projects stays separate, so you can rotate or revoke the LiteLLM token without affecting your apps.

## Install LiteLLM

Install the library and `python-dotenv`, which loads the `.env` file:

```bash filename="Terminal"
python -m pip install litellm python-dotenv
```

## Connect LiteLLM to the gateway

LiteLLM uses a different endpoint for each provider prefix, so the helper below maps a Neon model ID to the model name, base URL, and headers LiteLLM needs. Your code imports it, and it reads the two variables from `.env`:

```python filename="neon_litellm.py"
import os

import litellm
from dotenv import load_dotenv

load_dotenv()

# LiteLLM prints a provider hint for each call to a model ID that it can't price.
litellm.suppress_debug_info = True

BASE_URL = os.environ["NEON_AI_GATEWAY_BASE_URL"]
TOKEN = os.environ["NEON_AI_GATEWAY_TOKEN"]


def route(model_id):
    """Return the LiteLLM model name and connection options for a Neon model ID."""
    if model_id.startswith("claude-"):
        return {"model": f"anthropic/{model_id}", "api_base": f"{BASE_URL}/anthropic", "api_key": TOKEN}
    if model_id.startswith("gemini-"):
        return {
            "model": f"gemini/{model_id}",
            "api_base": f"{BASE_URL}/gemini/v1beta",
            "api_key": TOKEN,
            "extra_headers": {"Authorization": f"Bearer {TOKEN}"},
        }
    if model_id.startswith("gpt-") and not model_id.startswith("gpt-oss"):
        return {"model": f"openai/responses/{model_id}", "api_base": f"{BASE_URL}/openai/v1", "api_key": TOKEN}
    return {"model": f"openai/{model_id}", "api_base": f"{BASE_URL}/v1", "api_key": TOKEN}
```

Claude uses the `/anthropic` base without a `/v1` suffix, because LiteLLM adds `/v1/messages` on its own. Gemini uses LiteLLM's native provider, which sends the key in the `x-goog-api-key` header that the gateway doesn't read, so the helper also sets `Authorization`.

Next, save the agent that uses the helper. It gives the model one tool, `run_command`, and keeps calling the model until the model replies without a tool call:

```python filename="primes_agent.py"
import json
import subprocess
import sys
import tempfile

import litellm

from neon_litellm import route

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "run_command",
            "description": "Run a shell command in the workspace and return its output.",
            "parameters": {
                "type": "object",
                "properties": {"command": {"type": "string", "description": "The shell command to run."}},
                "required": ["command"],
            },
        },
    }
]


def run_command(command, workspace):
    result = subprocess.run(command, shell=True, cwd=workspace, capture_output=True, text=True, timeout=60)
    return result.stdout + result.stderr


def main(model_id, prompt):
    workspace = tempfile.mkdtemp(prefix="primes-")
    messages = [
        {"role": "system", "content": "You are a coding assistant. Use the run_command tool to run commands."},
        {"role": "user", "content": prompt},
    ]
    while True:
        response = litellm.completion(messages=messages, tools=TOOLS, **route(model_id))
        message = response.choices[0].message
        messages.append(message.model_dump(exclude_none=True))
        if not message.tool_calls:
            print(message.content)
            return
        for call in message.tool_calls:
            command = json.loads(call.function.arguments)["command"]
            print(f"$ {command}")
            output = run_command(command, workspace)
            print(output.rstrip())
            messages.append({"role": "tool", "tool_call_id": call.id, "content": output})


if __name__ == "__main__":
    model = sys.argv[1]
    prompt = "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
    main(model, prompt)
```

The loop runs each command in a temporary folder, so the files it writes stay out of your project.

## Check the connection

Run the agent with `gpt-5-5`, the GPT model from the [model table](#choose-a-model):

```bash filename="Terminal"
python primes_agent.py gpt-5-5
```

The agent prints each command before it runs it, then the command output, then the final reply. In the [Session](#demo) tab, the `node primes.mjs` line prints the first 10 primes, from 2 to 29. The last line is the model's summary of that run.

To view the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               litellm                            user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

The `litellm` row is the credential stored in the `.env` file. Its token ID starts with `nak_live_`, and the token doesn't appear in this list.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | LiteLLM prefix      | Endpoint                          |
| ----------------------------------------- | ------------------- | --------------------------------- |
| Claude                                    | `anthropic/`        | Anthropic Messages (`/anthropic`) |
| GPT                                       | `openai/responses/` | OpenAI Responses (`/openai/v1`)   |
| Gemini                                    | `gemini/`           | Gemini (`/gemini/v1beta`)         |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `openai/`           | Chat Completions (`/v1`)          |

The SDK calls Gemini through the native `gemini/` provider on the Gemini endpoint, and the proxy config in [Run the LiteLLM Proxy in Docker](#run-the-litellm-proxy-in-docker) routes Gemini through Chat Completions instead. Both routes work with the gateway.

To add a model, copy its ID from the catalog and pass it to `primes_agent.py` or `route()`. Check its context window and output limits in [`models.json`](https://neon.com/models.json). LiteLLM doesn't have prices for some Neon model IDs, such as `openai/gpt-5-5`, so `litellm.completion_cost()` returns `0.0` for them. Your AI Gateway balance tracks the actual charges.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `litellm` credential's token ID (`nak_live_...`) in the output of `neon credentials list`.

The list also shows revoked credentials. If more than one is named `litellm`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && sed -i '' "s/^NEON_AI_GATEWAY_TOKEN=.*/NEON_AI_GATEWAY_TOKEN=$TOKEN/" .env
```

The `sed -i ''` form works on macOS. On Linux, drop the empty quotes after `-i`.

A Python process reads `.env` once, when it starts, so a running agent keeps the old token. Start it again to use the new one. After a rotation, the old token stops working.

To stop LiteLLM from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential stops working. To connect again, create a new credential as in [Create a credential for LiteLLM](#create-a-credential-for-litellm).

</Steps>

## Stream the reply

Pass `stream=True` to receive the reply in chunks as the model generates it. The loop below prints each chunk as it arrives. Streaming also works with tool calls, so a streamed reply can include a tool call in its last chunks.

```python filename="stream_reply.py"
import litellm

from neon_litellm import route

stream = litellm.completion(
    messages=[{"role": "user", "content": "Write one sentence about prime numbers."}],
    stream=True,
    **route("kimi-k3"),
)
for chunk in stream:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)
print()
```

Run it with `python stream_reply.py`. The reply text comes from the model, so your output will differ from this run.

## Get structured output

Pass a JSON schema in `response_format` to get a reply that matches it. The example asks GPT for a JSON object with a count and a list, then parses the reply with `json.loads`:

```python filename="structured_output.py"
import json

import litellm

from neon_litellm import route

schema = {
    "type": "object",
    "properties": {
        "prime_count": {"type": "integer"},
        "first_primes": {"type": "array", "items": {"type": "integer"}},
    },
    "required": ["prime_count", "first_primes"],
    "additionalProperties": False,
}

response = litellm.completion(
    messages=[{"role": "user", "content": "List the first 5 prime numbers."}],
    response_format={
        "type": "json_schema",
        "json_schema": {"name": "primes", "schema": schema, "strict": True},
    },
    **route("gpt-5-5"),
)
print(json.loads(response.choices[0].message.content))
```

The output is a Python dictionary, for example `{'prime_count': 5, 'first_primes': [2, 3, 5, 7, 11]}`. This example uses a GPT model.

## Call models asynchronously

Use `litellm.acompletion()` to send several requests at once from an async program. The example sends the same question to two models and waits for both replies:

```python filename="async_calls.py"
import asyncio

import litellm

from neon_litellm import route


async def ask(model_id, question):
    response = await litellm.acompletion(messages=[{"role": "user", "content": question}], **route(model_id))
    return response.choices[0].message.content


async def main():
    question = "Name one prime number larger than 100."
    answers = await asyncio.gather(ask("claude-haiku-5-5", question), ask("gpt-5-5", question))
    for answer in answers:
        print(answer)


asyncio.run(main())
```

## Create embeddings

LiteLLM's `litellm.embedding()` sends the input to the `/v1/embeddings` endpoint on the Chat Completions base URL. The example embeds two strings with `qwen3-embedding-0-6b`, one of the embedding models in the catalog:

```python filename="embeddings.py"
import os

import litellm
from dotenv import load_dotenv

load_dotenv()

response = litellm.embedding(
    model="openai/qwen3-embedding-0-6b",
    input=["Neon AI Gateway", "LiteLLM"],
    api_base=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
)
print(len(response.data), "vectors of", len(response.data[0]["embedding"]), "dimensions")
```

The output reports two vectors of 1024 dimensions. To search them, store the vectors in a vector index, such as the [pgvector](/docs/extensions/pgvector) extension in Postgres.

## Cache Claude prompts

Claude caches a prompt when the request marks a content block with `cache_control`, and later requests that repeat the block read it from the cache. This works on the Anthropic Messages endpoint that `route()` picks for Claude. Anthropic's prompt caching docs say the cache covers everything up to the marked block, so put that block first. The example sends a long reference text twice and prints how much of the second request came from the cache:

```python filename="cache_prompt.py"
import litellm

from neon_litellm import route

REFERENCE = "Reference notes for the reviewer. " * 400

for question in ["Reply with the single word ok.", "Reply with the single word yes."]:
    messages = [
        {
            "role": "system",
            "content": [{"type": "text", "text": REFERENCE, "cache_control": {"type": "ephemeral"}}],
        },
        {"role": "user", "content": question},
    ]
    response = litellm.completion(messages=messages, **route("claude-haiku-5-5"))
    print(response.usage.prompt_tokens, "prompt tokens,", response.usage.cache_read_input_tokens, "read from cache")
```

The first request writes the cache, so its cache-read count is zero. The second request reads most of its prompt from the cache. Keep the cached block long, as the example does, so there is enough content to cache.

## Run the LiteLLM Proxy in Docker

The LiteLLM Proxy is a server that reads a `config.yaml` file. Each entry in `model_list` provides a name for your applications along with the LiteLLM model and endpoint behind it. The proxy exposes one OpenAI-compatible API for all of them. Save this file next to your `.env`, and replace the host in the `api_base` values with your own `base_url` from `NEON_AI_GATEWAY_BASE_URL`:

```yaml filename="config.yaml"
model_list:
  - model_name: gpt-5-5
    litellm_params:
      model: openai/responses/gpt-5-5
      api_base: https://br-long-dream-bndqpzxn-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1
      api_key: os.environ/NEON_AI_GATEWAY_TOKEN
  - model_name: claude-sonnet-5-5
    litellm_params:
      model: anthropic/claude-sonnet-5-5
      api_base: https://br-long-dream-bndqpzxn-api.ai.c-10.us-east-2.aws.neon.tech/anthropic
      api_key: os.environ/NEON_AI_GATEWAY_TOKEN
  - model_name: gemini-3-8-flash
    litellm_params:
      model: openai/gemini-3-8-flash
      api_base: https://br-long-dream-bndqpzxn-api.ai.c-10.us-east-2.aws.neon.tech/v1
      api_key: os.environ/NEON_AI_GATEWAY_TOKEN
  - model_name: kimi-k3
    litellm_params:
      model: openai/kimi-k3
      api_base: https://br-long-dream-bndqpzxn-api.ai.c-10.us-east-2.aws.neon.tech/v1
      api_key: os.environ/NEON_AI_GATEWAY_TOKEN

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

The `os.environ/` prefix tells the proxy to read a value from an environment variable when it starts. The token and the master key stay out of the file. Here the Gemini entry uses the Chat Completions endpoint because the proxy sends the key as a Bearer header on that route. The master key protects the proxy itself. Your clients send it to the proxy, and the proxy sends the Neon token to the gateway. The Neon token remains in the proxy's environment.

Generate the master key and export it with the other variables. Start the official image with the file mounted read-only:

```bash filename="Terminal"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 16)"
set -a && . ./.env && set +a
docker run --rm --name litellm-proxy -p 4000:4000 \
  -e NEON_AI_GATEWAY_TOKEN -e LITELLM_MASTER_KEY \
  -v "$PWD/config.yaml:/app/config.yaml:ro" \
  ghcr.io/berriai/litellm:main-stable --config /app/config.yaml --host 0.0.0.0 --port 4000
```

The `set -a` line loads `.env` into the shell, and `-e NAME` passes each variable into the container without printing its value. Keep this terminal open. Use a second terminal to call the proxy.

Create a small client that uses the OpenAI SDK. It sends the master key as its API key and calls the proxy's address instead of the gateway's:

```python filename="proxy_client.py"
import os

from openai import OpenAI

client = OpenAI(api_key=os.environ["LITELLM_MASTER_KEY"], base_url="http://localhost:4000/v1")

for model in ["gpt-5-5", "claude-sonnet-5-5", "gemini-3-8-flash", "kimi-k3"]:
    response = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": "Reply with the single word ok."}],
    )
    print(model, response.choices[0].message.content)
```

Install the SDK with `python -m pip install openai` and run the client in a second terminal where you exported `LITELLM_MASTER_KEY`. The client uses the model names from `model_list`, not the gateway's model IDs.

## Create virtual keys in Postgres on Neon

A database adds virtual keys, which are keys with their own model list and budget. Point the proxy at a Postgres database with `DATABASE_URL` and add the admin UI login. The proxy creates its tables when it starts.

Add the database connection strings to `.env` with the Neon CLI. The command writes `DATABASE_URL` and `DATABASE_URL_UNPOOLED` next to the gateway values:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
neon env pull --env DATABASE_URL_UNPOOLED --file .env
```

Add `general_settings.database_url` to `config.yaml` so the proxy reads the connection string from the environment:

```yaml filename="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
```

Set `DIRECT_URL` to the unpooled connection string. LiteLLM's migration code connects over `DIRECT_URL` when it is set. Set the admin UI username and password too, then start the proxy with the database variables. The example uses the same container name and port as before:

```bash filename="Terminal"
export UI_USERNAME=admin
export UI_PASSWORD="$(openssl rand -hex 16)"
export DIRECT_URL="$DATABASE_URL_UNPOOLED"
set -a && . ./.env && set +a
docker run --rm --name litellm-proxy -p 4000:4000 \
  -e DATABASE_URL -e DIRECT_URL -e NEON_AI_GATEWAY_TOKEN -e LITELLM_MASTER_KEY -e UI_USERNAME -e UI_PASSWORD \
  -v "$PWD/config.yaml:/app/config.yaml:ro" \
  ghcr.io/berriai/litellm:main-stable --config /app/config.yaml --host 0.0.0.0 --port 4000
```

On the first start, the proxy applies its migrations to the database and the log shows `litellm_proxy_extras` lines as it works. When the log shows `Uvicorn running`, open `http://localhost:4000/ui` in your browser and sign in with `UI_USERNAME` and `UI_PASSWORD`. The Model Management page lists the four entries from `config.yaml`, as in the [Models](#demo) tab.

Run this in a second terminal after you export `LITELLM_MASTER_KEY` there with the same value. It creates a virtual key for one team. The request names the models the key can use and a budget in dollars. The response contains the key in its `key` field. The command below writes that field to a file that only your user can read:

```bash filename="Terminal"
curl -s -X POST http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key_alias": "team-a", "models": ["gpt-5-5", "kimi-k3"], "max_budget": 5}' \
  | python3 -c 'import json, sys; print(json.load(sys.stdin)["key"])' > team-a.key
chmod 600 team-a.key
```

Give that key to the team. Its requests work for the two listed models, and a request for any other model returns a `403` error that names the model. The master key stays with the proxy, and your team's apps see only the virtual key.

## Run LiteLLM in scripts and CI

Any script that calls `route()` needs only the two variables from `.env`. In a CI job, store `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` as secrets and run the script with the environment that the job sets. The job doesn't need `.env`.

For the proxy, run the same `docker run` command in the job with the master key in a secret. Use a separate credential and a separate virtual key for each job so you can rotate one without changing the others.

## Usage limits

Each request includes its messages and any tool definitions, so a long conversation can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request exceeds a limit, the gateway returns `429`. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`litellm.AuthenticationError: GeminiException - {"error":{"message":"invalid or missing credential.`</summary>

LiteLLM sent the token only in the `x-goog-api-key` header, which the gateway doesn't read. Add `"extra_headers": {"Authorization": f"Bearer {TOKEN}"}` to the Gemini route, as the `route()` helper does.

</details>

<details>
<summary>`litellm.BadRequestError: OpenAIException - unknown model "openai/gpt-5-4-mini"`</summary>

The model name has its prefix twice. Pass the Neon model ID, such as `gpt-5-5`, to `route()`, and don't pass `openai/gpt-5-5`, because `route()` adds the prefix.

</details>

<details>
<summary>`Error code: 403 - The requested model 'claude-sonnet-5-5' is not available for this API key`</summary>

The virtual key's `models` list doesn't include the model. Create a new key with `POST /key/generate` that lists the model, or update the key's models in the admin UI.

</details>

<details>
<summary>DATABASE_URL uses unsupported scheme '&lt;missing scheme&gt;'</summary>

`docker run --env-file` keeps the quote marks that `neon env pull` writes around the value, so the proxy reads a connection string with no scheme. Load `.env` with `set -a && . ./.env && set +a` and pass the names with `-e`, as in the commands above.

</details>

<details>
<summary>Waiting for the Prisma migration lock (up to 600.0s)</summary>

The proxy prints this line on every start, before it migrates the database. It continues after the next line, `Acquired the Prisma migration lock`. If the log stays on the first line, another proxy session may still hold the lock on the same database. Stop the other proxy, then start this one again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does LiteLLM need a different prefix for each model family?">
Each prefix tells LiteLLM which request format to send. `anthropic/` sends the Anthropic Messages format, `openai/responses/` sends the OpenAI Responses format, `gemini/` sends the Gemini format, and `openai/` sends Chat Completions. The gateway accepts each format on its own endpoint, so the model name and the `api_base` must match.
</FaqItem>

<FaqItem question="Can I use one credential for the SDK and the proxy?">
Yes. The proxy and your scripts both send the Neon token to the gateway. Create a separate credential for each app if you want to rotate or revoke one without affecting the other.
</FaqItem>

<FaqItem question="Where does the proxy keep virtual keys?">
In the Postgres database that `DATABASE_URL` points to. The proxy creates its tables on the first start.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references.
- Read the [LiteLLM documentation](https://docs.litellm.ai/docs/) for the rest of its providers and proxy settings.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
