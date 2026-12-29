---
title: Use AnythingLLM with Neon AI Gateway
subtitle: Connect AnythingLLM's Generic OpenAI provider to Neon AI Gateway's Chat Completions and embeddings endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T09:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) is an open-source chat app with document search and agents. You run it in Docker and open it in your browser, and it keeps your workspaces, documents, and chats on your machine.

AnythingLLM reads its model providers from settings, and its Generic OpenAI provider accepts any OpenAI-compatible base URL, so you can point it at [Neon AI Gateway's Chat Completions endpoint](/docs/ai-gateway/chat-completions). That same base URL also serves the [embeddings endpoint](/docs/ai-gateway/embeddings) that AnythingLLM uses for document search. Its Anthropic provider accepts a base URL too, which lets it use the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages).

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run AnythingLLM in Docker with the gateway as its LLM and embedder. You'll also store vectors in a Neon database, turn on agent mode with an MCP server, and call the developer API.

## Demo

The tabs below show AnythingLLM 1.21.0 running in Docker through the gateway.

<Tabs labels={["Session", "Models", "Agent", "Search"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 replying to a chat prompt with the first 10 prime numbers.

![AnythingLLM workspace with Claude Sonnet 5.5 replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/anythingllm-neon-ai-gateway/anythingllm-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the LLM settings with the Generic OpenAI provider, the gateway base URL, and the selected model.

![AnythingLLM LLM preference page set to Generic OpenAI with a Neon AI Gateway base URL and claude-sonnet-5-5 selected](https://cdn.neonapi.io/public/guides/anythingllm-neon-ai-gateway/anythingllm-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Agent** shows an `@agent` message that adds an entity to an MCP memory graph. The agent calls the MCP tools and reports the graph contents.

![AnythingLLM agent reply after adding a Neon entity to the memory graph through an MCP tool call](https://cdn.neonapi.io/public/guides/anythingllm-neon-ai-gateway/anythingllm-neon-ai-gateway-agent.png)

</TabItem>

<TabItem>

**Search** shows a workspace with a sample text file embedded through the gateway. The answer comes from the file's text.

![AnythingLLM workspace answering BLUE-HERON-7 from an embedded text file](https://cdn.neonapi.io/public/guides/anythingllm-neon-ai-gateway/anythingllm-neon-ai-gateway-search.png)

</TabItem>

</Tabs>

## How AnythingLLM uses the gateway

AnythingLLM reads the Neon token from its `.env` file, which it keeps in the storage folder. For each workspace chat, it sends the messages and the tool definitions to the gateway's Chat Completions endpoint. When the model calls a tool, AnythingLLM runs the tool in its own process, including the MCP servers, and sends the result in the next request. AnythingLLM embeds uploaded documents through the gateway's embeddings endpoint:

<InlineSvg src="/docs/guides/anythingllm-neon-ai-gateway/anythingllm-neon-ai-gateway-flow.svg" title="AnythingLLM runs in a Docker container and reads the Neon AI Gateway token from its .env file. It sends chat requests, with tool definitions, to your branch's gateway host at /v1/chat/completions, and document embeddings to /v1/embeddings. The gateway streams the reply back. When the reply is a tool call, AnythingLLM runs the tool and sends the result in the next request." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), with the AnythingLLM image from [Docker Hub](https://hub.docker.com/r/mintplexlabs/anythingllm). The steps below use `mintplexlabs/anythingllm:latest`. Run `docker --version` to check the Docker version you have.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir anythingllm-neon && cd anythingllm-neon
neon link --project-name anythingllm --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for AnythingLLM

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `anythingllm` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name anythingllm -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name anythingllm -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for AnythingLLM lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           anythingllm (wild-haze-49027072)
Branch            main (br-plain-frost-bog84evh)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-plain-frost-bog84evh-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

AnythingLLM takes the base URL with a `/v1` path for the Generic OpenAI provider and for embeddings. The Anthropic provider takes the base URL with an `/anthropic` path, as described in [Use the Anthropic provider](#use-the-anthropic-provider).

## Configure AnythingLLM

The script below writes the AnythingLLM settings to `~/anythingllm/.env` and starts the container. It reads the token from your keychain on macOS, or from `~/.neon-ai-gateway-token` on Linux and WSL. The `~/anythingllm` folder holds the settings, documents, chats, and vector data. Save the script as `run-anythingllm.sh`, with your own `BASE` value:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="run-anythingllm.sh" showLineNumbers
#!/bin/sh
set -eu
TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
BASE="https://br-plain-frost-bog84evh-api.ai.c-11.us-east-2.aws.neon.tech"
DATA="$HOME/anythingllm"
mkdir -p "$DATA"
touch "$DATA/.env"
chmod 600 "$DATA/.env"
(umask 077; cat > "$DATA/.env" <<EOF
STORAGE_DIR="/app/server/storage"
JWT_SECRET="$(openssl rand -hex 24)"
LLM_PROVIDER='generic-openai'
GENERIC_OPEN_AI_BASE_PATH='$BASE/v1'
GENERIC_OPEN_AI_MODEL_PREF='claude-sonnet-5-5'
GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT=1000000
GENERIC_OPEN_AI_MAX_TOKENS=8192
GENERIC_OPEN_AI_API_KEY='$TOKEN'
EMBEDDING_ENGINE='generic-openai'
EMBEDDING_BASE_PATH='$BASE/v1'
EMBEDDING_MODEL_PREF='qwen3-embedding-0-6b'
GENERIC_OPEN_AI_EMBEDDING_API_KEY='$TOKEN'
VECTOR_DB='lancedb'
EOF
)
docker run -d --name anythingllm -p 3001:3001 --cap-add SYS_ADMIN \
  -v "$DATA:/app/server/storage" -v "$DATA/.env:/app/server/.env" \
  -e STORAGE_DIR=/app/server/storage mintplexlabs/anythingllm:latest
```

</TabItem>

<TabItem>

```bash filename="run-anythingllm.sh" showLineNumbers
#!/bin/sh
set -eu
TOKEN="$(cat ~/.neon-ai-gateway-token)"
BASE="https://br-plain-frost-bog84evh-api.ai.c-11.us-east-2.aws.neon.tech"
DATA="$HOME/anythingllm"
mkdir -p "$DATA"
touch "$DATA/.env"
chmod 600 "$DATA/.env"
(umask 077; cat > "$DATA/.env" <<EOF
STORAGE_DIR="/app/server/storage"
JWT_SECRET="$(openssl rand -hex 24)"
LLM_PROVIDER='generic-openai'
GENERIC_OPEN_AI_BASE_PATH='$BASE/v1'
GENERIC_OPEN_AI_MODEL_PREF='claude-sonnet-5-5'
GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT=1000000
GENERIC_OPEN_AI_MAX_TOKENS=8192
GENERIC_OPEN_AI_API_KEY='$TOKEN'
EMBEDDING_ENGINE='generic-openai'
EMBEDDING_BASE_PATH='$BASE/v1'
EMBEDDING_MODEL_PREF='qwen3-embedding-0-6b'
GENERIC_OPEN_AI_EMBEDDING_API_KEY='$TOKEN'
VECTOR_DB='lancedb'
EOF
)
docker run -d --name anythingllm -p 3001:3001 --cap-add SYS_ADMIN \
  -v "$DATA:/app/server/storage" -v "$DATA/.env:/app/server/.env" \
  -e STORAGE_DIR=/app/server/storage mintplexlabs/anythingllm:latest
```

</TabItem>

</Tabs>

Run it with `sh run-anythingllm.sh`, then open `http://localhost:3001`. The script rewrites `.env` each time it runs, so make later changes in the file or in the AnythingLLM settings, which write to the same file.

In the script:

- `GENERIC_OPEN_AI_BASE_PATH` is the Chat Completions base URL. `GENERIC_OPEN_AI_MODEL_PREF` sets the default chat model, and `GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT` sets its context window.
- `GENERIC_OPEN_AI_MAX_TOKENS` caps the length of each reply.
- `EMBEDDING_ENGINE` and `EMBEDDING_BASE_PATH` point document embeddings at the gateway. `qwen3-embedding-0-6b` is the embedding model that this guide uses.
- `JWT_SECRET` signs AnythingLLM's login tokens. A changed secret signs out the browser sessions.
- `VECTOR_DB='lancedb'` stores vectors in the local storage folder. [Use Neon Postgres for vectors](#use-neon-postgres-for-vectors) switches this to Neon.

## Check the connection

Open the workspace list, create a workspace named `Neon chat`, and send this prompt in the chat:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29, as in the [Session](#demo) tab. The model shown above the reply is `claude-sonnet-5-5`, the default set in `GENERIC_OPEN_AI_MODEL_PREF`.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  anythingllm                        user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Open **Settings** > **AI Providers** > **LLM**, which the [Models](#demo) tab shows. The **Selected Model** list shows the models that the gateway reports at `/v1/models`. It includes embedding models, so choose a chat model from the list.

These model families work with chat and tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | AnythingLLM provider | Endpoint                 |
| ------------------------------------------ | -------------------- | ------------------------ |
| Claude                                     | Generic OpenAI       | `/v1/chat/completions`   |
| Claude                                     | Anthropic            | `/anthropic/v1/messages` |
| GPT                                        | Generic OpenAI       | `/v1/chat/completions`   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | Generic OpenAI       | `/v1/chat/completions`   |

For the GPT family, use GPT-5.5 for agent mode, because GPT-6 models don't complete tool calls through the Generic OpenAI provider. To add a model, copy its ID from the model catalog and select it under **Selected Model**. Per-model values, such as the context window, are in the [model catalog](/docs/ai-gateway/overview#available-models), and the output limits and reasoning levels are in [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `anythingllm` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `anythingllm`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
```

</TabItem>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; printf '%s' "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

AnythingLLM keeps sending the old token from `.env` until you replace it. Put the new token in `GENERIC_OPEN_AI_API_KEY` and `GENERIC_OPEN_AI_EMBEDDING_API_KEY` in `~/anythingllm/.env`, then restart the container with `docker restart anythingllm`.

To stop AnythingLLM from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After you revoke it, the gateway rejects the next request from AnythingLLM with this error:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

To connect again, create a new credential as in [Create a credential for AnythingLLM](#create-a-credential-for-anythingllm).

</Steps>

## Use the Anthropic provider

AnythingLLM's Anthropic provider reads its base URL from the `ANTHROPIC_BASE_URL` environment variable. Replace the `LLM_PROVIDER` line in the `.env` file with the settings below, then restart the container:

```bash filename="~/anythingllm/.env"
LLM_PROVIDER='anthropic'
ANTHROPIC_API_KEY='<your-neon-token>'
ANTHROPIC_BASE_URL='https://br-plain-frost-bog84evh-api.ai.c-11.us-east-2.aws.neon.tech/anthropic'
ANTHROPIC_MODEL_PREF='claude-sonnet-5-5'
```

```bash filename="Terminal"
docker restart anythingllm
```

The provider sends its requests to `/anthropic/v1/messages`, and the gateway accepts the token in the `x-api-key` header that the provider uses. Replace `<your-neon-token>` with the token from your keychain or from `~/.neon-ai-gateway-token`, and keep the file readable only by your user.

## Turn on agent mode with MCP tools

AnythingLLM runs agent skills when a chat message starts with `@agent`. Agents can call the built-in skills, and they can call the tools of [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) servers. An MCP server runs as a process inside the container, and `npx` needs to reach the npm registry to start a server.

This guide uses the [memory server](https://www.npmjs.com/package/@modelcontextprotocol/server-memory) from the MCP project. AnythingLLM reads MCP servers from `plugins/anythingllm_mcp_servers.json` in the storage folder, which is `~/anythingllm/plugins/` on your machine:

```bash filename="Terminal"
mkdir -p ~/anythingllm/plugins
cat > ~/anythingllm/plugins/anythingllm_mcp_servers.json <<'EOF'
{
  "mcpServers": {
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"]
    }
  }
}
EOF
docker restart anythingllm
```

Open **Settings** > **Agent Skills** > **MCP Servers** to check that the `memory` server is running and lists its tools. Then open the workspace and send this message:

```text shouldWrap
@agent Add an entity named Neon with entity type database to the memory graph. Then read the graph and list the entity names.
```

The [Agent](#demo) tab shows the reply. The agent calls the memory server's tools, then reports the entity names from the graph. AnythingLLM passes the tool definitions to the gateway with each request, so the model needs to support tool calls.

## Search your documents

Open the workspace and select **Upload a Document**, then choose a text file. AnythingLLM splits the file into chunks, embeds each chunk through the gateway's `/v1/embeddings` endpoint, and stores the vectors in the vector store. Then add the file to the workspace so that chats can search it.

Ask a question that the file answers. The reply answers from the file, and the Sources list names the file, as in the [Search](#demo) tab.

## Use Neon Postgres for vectors

AnythingLLM can store its vectors in PostgreSQL with the `pgvector` extension, and Neon supports `pgvector`. Create a separate database for the vectors, then get its connection string:

```bash filename="Terminal"
neon databases create --name anythingllm_vectors
neon connection-string --database-name anythingllm_vectors --pooled
```

Add the connection string to the `.env` file, and change `VECTOR_DB` to `pgvector`. Use your own connection string in place of the example:

```bash filename="~/anythingllm/.env"
VECTOR_DB='pgvector'
PGVECTOR_CONNECTION_STRING='postgresql://neondb_owner:npg_example@ep-example-pooler.c-11.us-east-2.aws.neon.tech/anythingllm_vectors?sslmode=require'
PGVECTOR_TABLE_NAME='anythingllm_vectors'
```

Restart the container with `docker restart anythingllm`. On the next upload, AnythingLLM runs `CREATE EXTENSION IF NOT EXISTS vector` and creates the `anythingllm_vectors` table in the new database, which stores 1024-dimension vectors for `qwen3-embedding-0-6b`.

## Call the developer API

Open **Settings** > **Developer API** and create an API key. Copy the key when AnythingLLM shows it. Then send a chat to a workspace by its slug, which is the lowercase name with dashes:

```bash filename="Terminal"
curl -s -X POST http://localhost:3001/api/v1/workspace/neon-chat/chat \
  -H "Authorization: Bearer $ANYTHINGLLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"message":"List the first 10 prime numbers. Reply with the list only.","mode":"chat"}'
```

The response is JSON, and the reply is in its `textResponse` field. Set `mode` to `query` to search the documents in the workspace before the model answers.

## Run AnythingLLM in scripts and CI

AnythingLLM's developer API doesn't need the browser, so a script can send chats with a developer API key. Store the key in your CI secret store, and pass it to the script as the `ANYTHINGLLM_API_KEY` environment variable. Use a separate key for each script, so you can revoke one without affecting the others.

Keep the gateway credential in the `.env` file on the host that runs the container, and don't copy it into the CI logs.

## Usage limits

A long chat or agent session can reach the AI Gateway usage limits. When you hit a limit, the gateway returns `429`, and you can send the message again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the `.env` file. The credential may be revoked or rotated. Check `neon credentials list -o yaml` for a `revoked_at` field, then update `GENERIC_OPEN_AI_API_KEY` and `GENERIC_OPEN_AI_EMBEDDING_API_KEY` in `~/anythingllm/.env` and restart the container.

</details>

<details>
<summary>Failed to start MCP server: &lt;name&gt; [NO_CODE] Connection timeout</summary>

AnythingLLM couldn't start the MCP server within its timeout. Check that the container can reach the npm registry, because `npx` downloads the server package on its first start. Then restart the container with `docker restart anythingllm`, and check the server status under **Agent Skills** > **MCP Servers**.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use AnythingLLM with Neon AI Gateway?">
No. The Generic OpenAI provider uses your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance. AnythingLLM only needs the gateway base URL and your token.
</FaqItem>

<FaqItem question="Why does the model list show embedding models?">
AnythingLLM lists the models that the gateway reports at `/v1/models`, and the embedding models are part of it. Choose a chat model for the workspace, and use `qwen3-embedding-0-6b` for document search.
</FaqItem>

<FaqItem question="Where does AnythingLLM store the Neon token?">
AnythingLLM writes the provider keys to the `.env` file in its storage folder, which is `~/anythingllm/.env` in this guide. It stores developer API keys in its database, `anythingllm.db`, in the same storage folder.
</FaqItem>

<FaqItem question="Does AnythingLLM send my documents to the gateway?">
AnythingLLM sends each document's text chunks to the embeddings endpoint, and it sends the retrieved chunks to the chat model with each question that uses them. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for how the gateway handles the data.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [embeddings](/docs/ai-gateway/embeddings), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) references.
- For AnythingLLM's provider settings and agent skills, see the [AnythingLLM documentation](https://docs.anythingllm.com/).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
