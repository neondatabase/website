---
title: Use LibreChat with Neon AI Gateway
subtitle: Connect LibreChat's custom endpoints to Neon AI Gateway's Chat Completions, Anthropic Messages, and OpenAI Responses endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T05:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LibreChat](https://github.com/danny-avila/LibreChat) is a self-hosted chat app with support for many model providers, agents, MCP tools, and file search. You run it with Docker Compose, which starts the app, MongoDB, Meilisearch, and a RAG API for file search.

LibreChat reads its providers from `librechat.yaml`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). This setup sends Claude to Anthropic Messages, GPT to Responses, and the other chat models to Chat Completions. File search uses the gateway's [embeddings endpoint](/docs/ai-gateway/embeddings).

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run LibreChat with the gateway as its custom endpoints, and how to add models, an agent with an MCP tool, and file search. You'll also see where the token is stored.

## Demo

The tabs below show LibreChat v0.8.9 running in Docker through the gateway.

<Tabs labels={["Session", "Models", "Agents", "Search"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 replying to a chat prompt with the first 10 prime numbers through the Claude endpoint.

![LibreChat chat showing Claude Sonnet 5.5 replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/librechat-neon-ai-gateway/librechat-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model selector with the Neon endpoints listed: OpenAI, Anthropic, Neon, Neon Claude, and Neon GPT.

![LibreChat model selector listing the Neon, Neon Claude, and Neon GPT endpoints next to the built-in OpenAI and Anthropic endpoints](https://cdn.neonapi.io/public/guides/librechat-neon-ai-gateway/librechat-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Agents** shows the Prime checker agent calling a `prime_check` tool from an MCP server, then answering from the tool result.

![LibreChat agent chat with a Ran prime_check step and the answer 91 is not prime](https://cdn.neonapi.io/public/guides/librechat-neon-ai-gateway/librechat-neon-ai-gateway-agent.png)

</TabItem>

<TabItem>

**Search** shows a chat with a large text file attached. LibreChat embeds the file with `qwen3-embedding-0-6b` through the gateway, and the answer comes from the file.

![LibreChat agent chat with rag-large.txt attached, a Searched your files step, and the answer CEDAR-KITE-42](https://cdn.neonapi.io/public/guides/librechat-neon-ai-gateway/librechat-neon-ai-gateway-search.png)

</TabItem>

</Tabs>

## How LibreChat uses the gateway

LibreChat's API container reads `librechat.yaml` and the `.env` file at startup. For each chat, it sends the request, with the tool definitions for an agent, to the endpoint of the model's configured provider. When the model calls an MCP tool, LibreChat runs it through the MCP server and sends the result in the next request. The RAG API sends uploaded file text to the embeddings endpoint and stores the vectors in its own Postgres database:

<InlineSvg src="/docs/guides/librechat-neon-ai-gateway/librechat-neon-ai-gateway-flow.svg" title="LibreChat runs in Docker Compose. Its API container reads the Neon AI Gateway token from the .env file. The API sends chat requests to your branch's gateway host: Claude to /anthropic, GPT to /openai/v1/responses, and the other chat models to /v1/chat/completions. The RAG API sends file embeddings to /v1/embeddings. The gateway streams each reply back to LibreChat, which runs any MCP tool calls against its own MCP server." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2. Run `docker compose version` to check.
- [Git](https://git-scm.com/downloads), to clone the LibreChat repository.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir librechat-neon && cd librechat-neon
neon link --project-name librechat --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for LibreChat

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `librechat` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name librechat -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name librechat -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for LibreChat lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           librechat (super-forest-17328392)
Branch            main (br-shiny-boat-boi5knd0)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-shiny-boat-boi5knd0-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Keep the `base_url` value, which the steps below call `<base_url>`.

## Clone LibreChat and create the configuration files

Clone the LibreChat repository and copy its environment template:

```bash filename="Terminal"
git clone https://github.com/danny-avila/LibreChat.git
cd LibreChat
cp .env.example .env
```

Set these values in `.env`. Most names are already in the template, either empty or commented out, so edit those lines and add the rest at the end. Replace each `<...>` with a value from `openssl rand -hex 32` (use `openssl rand -hex 16` for `CREDS_IV`):

```text filename=".env" shouldWrap
PORT=3080
DOMAIN_CLIENT=http://localhost:3080
DOMAIN_SERVER=http://localhost:3080
UID=<output of id -u>
GID=<output of id -g>
CREDS_KEY=<32-byte hex>
CREDS_IV=<16-byte hex>
JWT_SECRET=<32-byte hex>
JWT_REFRESH_SECRET=<32-byte hex>
MEILI_MASTER_KEY=<32-byte hex>
SEARCH=true
ALLOW_UNVERIFIED_EMAIL_LOGIN=true
SCHEDULES_SINGLE_PROCESS=true
NEON_AI_GATEWAY_BASE_URL=https://br-shiny-boat-boi5knd0-api.ai.c-11.us-east-2.aws.neon.tech
NEON_AI_GATEWAY_TOKEN=nt_live_...
RAG_OPENAI_BASEURL=https://br-shiny-boat-boi5knd0-api.ai.c-11.us-east-2.aws.neon.tech/v1
RAG_OPENAI_API_KEY=nt_live_...
EMBEDDINGS_PROVIDER=openai
EMBEDDINGS_MODEL=qwen3-embedding-0-6b
RAG_CHECK_EMBEDDING_CTX_LENGTH=false
EMBEDDINGS_CHUNK_SIZE=100
```

Set `NEON_AI_GATEWAY_BASE_URL` to your `<base_url>`, and `RAG_OPENAI_BASEURL` to the same value with `/v1` added. Then write the token into the two `nt_live_...` lines with the commands for your system. The `awk` command sets both lines to the same token and leaves the rest of the file unchanged:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
(umask 077; awk -v t="$TOKEN" 'BEGIN{FS=OFS="="} $1=="NEON_AI_GATEWAY_TOKEN" || $1=="RAG_OPENAI_API_KEY" {$2=t} {print}' .env > .env.new && mv .env.new .env)
```

</TabItem>

<TabItem>

```bash filename="Terminal"
TOKEN="$(cat ~/.neon-ai-gateway-token)"
(umask 077; awk -v t="$TOKEN" 'BEGIN{FS=OFS="="} $1=="NEON_AI_GATEWAY_TOKEN" || $1=="RAG_OPENAI_API_KEY" {$2=t} {print}' .env > .env.new && mv .env.new .env)
```

</TabItem>

</Tabs>

In this block:

- `NEON_AI_GATEWAY_TOKEN` is read by `librechat.yaml` through `${NEON_AI_GATEWAY_TOKEN}`, and the API container reads it from `.env` through the bind mount.
- `UID` and `GID` set the user the containers run as. LibreChat's Compose file reads them from `.env`.
- `ALLOW_UNVERIFIED_EMAIL_LOGIN` lets you sign in to a local account without an email server.
- `SCHEDULES_SINGLE_PROCESS` lets one API process run scheduled agents without Redis.
- `RAG_CHECK_EMBEDDING_CTX_LENGTH=false` makes the RAG API send each chunk as text, which is the input format the embeddings endpoint takes.
- `EMBEDDINGS_CHUNK_SIZE=100` keeps each embeddings request under the gateway's limit of 150 inputs, as the [embeddings reference](/docs/ai-gateway/embeddings#batch-input) describes. LibreChat's default of 200 is over that limit.

Next, create `librechat.yaml` in the same folder. It defines the three gateway endpoints, and each one reads the token from `.env`:

```yaml filename="librechat.yaml" showLineNumbers
version: 1.3.19
cache: true
endpoints:
  custom:
    - name: 'Neon'
      apiKey: '${NEON_AI_GATEWAY_TOKEN}'
      baseURL: '${NEON_AI_GATEWAY_BASE_URL}/v1'
      models:
        default:
          - 'gemini-3-8-flash'
          - 'gemini-3-1-pro'
          - 'kimi-k3'
          - 'glm-5-3'
          - 'qwen35-122b-a10b'
          - 'grok-4-7'
          - 'llama-4-maverick'
          - 'gpt-oss-120b'
        fetch: true
        filter: true
      dropParams: ['user']
      titleConvo: true
      titleModel: 'gemini-3-8-flash'
      modelDisplayLabel: 'Neon'
    - name: 'Neon Claude'
      provider: 'anthropic'
      apiKey: '${NEON_AI_GATEWAY_TOKEN}'
      baseURL: '${NEON_AI_GATEWAY_BASE_URL}/anthropic'
      models:
        default:
          - 'claude-sonnet-5-5'
          - 'claude-haiku-5-5'
          - 'claude-opus-5-5'
        fetch: false
      dropParams: ['clientOptions']
      titleConvo: true
      titleModel: 'claude-haiku-5-5'
      modelDisplayLabel: 'Claude'
    - name: 'Neon GPT'
      apiKey: '${NEON_AI_GATEWAY_TOKEN}'
      baseURL: '${NEON_AI_GATEWAY_BASE_URL}/openai/v1'
      models:
        default:
          - 'gpt-5-5'
          - 'gpt-6-1-sol'
        fetch: false
      addParams:
        useResponsesApi: true
      titleConvo: true
      titleModel: 'gpt-5-5'
      modelDisplayLabel: 'GPT'
```

The `Neon` endpoint uses `fetch: true` with `filter: true`. LibreChat asks the gateway's `/v1/models` for the list and keeps only the models in `default` that the gateway returns. `dropParams` is a LibreChat setting that removes the listed fields from the requests to that endpoint. For the `Neon` endpoint, it drops `user`, and the `Neon Claude` endpoint uses `provider: 'anthropic'`, so LibreChat calls the Anthropic Messages API at `/anthropic`. For `Neon GPT`, LibreChat sets `useResponsesApi`, so it calls `/openai/v1/responses`.

Finally, create `docker-compose.override.yml` next to LibreChat's `docker-compose.yml`. It mounts `librechat.yaml` into the API container and leaves out the admin panel, which needs its own secret:

```yaml filename="docker-compose.override.yml" showLineNumbers
services:
  api:
    volumes:
      - type: bind
        source: ./librechat.yaml
        target: /app/librechat.yaml
  admin-panel:
    profiles: ["admin"]
```

## Start LibreChat

Start the stack from the folder that holds `docker-compose.yml`:

```bash filename="Terminal"
docker compose up -d
```

Docker starts the API, MongoDB, Meilisearch, the RAG API, and its vector database. Wait for the API to start, then open `http://localhost:3080`. Create an account, then sign in with its email and password. You don't need to verify the email address.

## Check the connection

Open a new chat, choose **Neon Claude** and **claude-sonnet-5-5** in the model selector, and send this prompt:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29, as in the [Session](#demo) tab. To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  librechat                          user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose the models

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | LibreChat endpoint | Endpoint                 |
| ------------------------------------------------- | ------------------ | ------------------------ |
| Claude                                            | Neon Claude        | `/anthropic/v1/messages` |
| GPT                                               | Neon GPT           | `/openai/v1/responses`   |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | Neon               | `/v1/chat/completions`   |

To add a model from a family, add its ID under `models.default` of the matching endpoint in `librechat.yaml`, then restart the API with `docker compose up -d --force-recreate api`. For the `Neon` endpoint, the gateway list has to include the ID too, because `filter: true` keeps only the models it returns. Per-model values such as context window and prices are in the [model catalog](/docs/ai-gateway/overview#available-models) and in [`models.json`](https://neon.com/models.json), which also lists the output limits and reasoning levels.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `librechat` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `librechat`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

The old token stops working at once. Write the new token into `.env` with the `awk` command from [Clone LibreChat and create the configuration files](#clone-librechat-and-create-the-configuration-files), then recreate the containers that read it:

```bash filename="Terminal"
docker compose up -d --force-recreate api rag_api
```

To stop LibreChat from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A chat that uses a revoked token fails with a 401 error that includes `invalid or missing credential`. To connect again, create a new credential as in [Create a credential for LibreChat](#create-a-credential-for-librechat), then update `.env` and recreate the containers.

</Steps>

## Add an agent with an MCP tool

An agent is a saved model with instructions and tools. LibreChat calls a tool from an MCP server during a chat, and the model uses the tool result in its reply. Start with an MCP server that exposes one tool. The example below connects to a server with the streamable HTTP transport at `https://mcp.example.com/mcp`, so replace the URL with your server.

Add the server to `librechat.yaml`:

```yaml filename="librechat.yaml" showLineNumbers
mcpServers:
  prime:
    type: streamable-http
    url: 'https://mcp.example.com/mcp'
    timeout: 60000
```

Then open **Agent Builder**, create an agent, and choose **Neon Claude** as its provider and **claude-haiku-5-5** as its model. Add the `prime` server's tool under **Tools**, then add instructions that tell the agent when to use the tool and save it.

Start a chat with the agent and ask a question the tool answers. The chat shows a **Ran prime_check** step above the reply, as in the [Agents](#demo) tab. The same setup works for the GPT, Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss families.

If the MCP server runs on your machine, LibreChat blocks it by default. Add its host to `mcpSettings`, with the host and port in `allowedAddresses`:

```yaml filename="librechat.yaml" showLineNumbers
mcpSettings:
  allowedDomains:
    - 'host.docker.internal'
  allowedAddresses:
    - 'host.docker.internal:8000'
```

From a container, `host.docker.internal` reaches the host. Use the port your MCP server listens on.

## Search files with Neon embeddings

When LibreChat uploads a file to the RAG API, the API splits the text and sends the chunks to the gateway's embeddings endpoint. The vectors then go into the vector database that the RAG API uses. The `.env` lines from [Clone LibreChat](#clone-librechat-and-create-the-configuration-files) set the embeddings model and the batch size.

To use file search, open an agent that has the **File Search** tool enabled. Attach a file with the **+** button in the chat input, then ask a question the file answers. LibreChat shows a **Searched your files** step above the reply, and the answer comes from the file.

## Use the built-in OpenAI endpoint

The built-in OpenAI endpoint in LibreChat works with the gateway for GPT models on Chat Completions. Set `OPENAI_API_KEY` to your token, point `OPENAI_REVERSE_PROXY` at the `/v1` path, and list the models in `OPENAI_MODELS`:

```text filename=".env" shouldWrap
OPENAI_API_KEY=nt_live_...
OPENAI_REVERSE_PROXY=https://br-shiny-boat-boi5knd0-api.ai.c-11.us-east-2.aws.neon.tech/v1
OPENAI_MODELS=gpt-5-5
```

Recreate the API with `docker compose up -d --force-recreate api`. The built-in endpoint sends GPT models to Chat Completions only, so it can't use the Responses API. For Responses, use the **Neon GPT** endpoint from `librechat.yaml` instead.

The built-in Anthropic endpoint has no `dropParams` setting, so this guide configures Claude as the **Neon Claude** custom endpoint instead.

## Usage limits

Each chat sends the conversation so far, and an agent also sends its tool definitions, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). LibreChat shows a failed request as an error in the chat, and you can send the message again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>The model provider could not complete this request (status 401).</summary>

LibreChat shows the gateway's message under this line: `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.` The credential may be revoked or rotated, or the containers may still use the old value. Check the token ID with `neon credentials list`, write the current token into `.env` with the `awk` command from the setup steps, then run `docker compose up -d --force-recreate api rag_api`.

</details>

<details>
<summary>An error occurred while processing the request: Failed to provision 1 file(s) for search; aborting tool execution rather than searching without them</summary>

The RAG API could not create embeddings for the file. If `docker compose logs rag_api` shows `exceeding 150 limit for this model`, set `EMBEDDINGS_CHUNK_SIZE=100` in `.env` and recreate the RAG API with `docker compose up -d --force-recreate rag_api`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use LibreChat with Neon AI Gateway?">
No. LibreChat authenticates to the gateway with your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance. The app doesn't need a provider account.
</FaqItem>

<FaqItem question="Where is the token stored?">
In the `.env` file in the LibreChat folder. The Compose file mounts that file into the API container, and `librechat.yaml` reads the token from it through `${NEON_AI_GATEWAY_TOKEN}`.
</FaqItem>

<FaqItem question="Why does the Neon endpoint show only some of the gateway's models?">
With `filter: true`, LibreChat shows the models that appear in both `default` and the gateway's `/v1/models` list. Models that aren't in `default` don't appear, even if the gateway returns them.
</FaqItem>

<FaqItem question="Can I use a different MCP server?">
Yes. Add any streamable HTTP server under `mcpServers` in `librechat.yaml`, then add its tools to an agent. A server that runs on your machine also needs its host and port in `mcpSettings`.
</FaqItem>

<FaqItem question="Does LibreChat send my chats to the gateway?">
Yes. Each chat request goes to the gateway endpoint of the model, along with the conversation so far. File search sends the text of uploaded files to the embeddings endpoint. For how the gateway handles that data, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [embeddings](/docs/ai-gateway/embeddings) references.
- For LibreChat's configuration options, see the [LibreChat documentation](https://www.librechat.ai/docs) and the `librechat.example.yaml` file in its repository.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
