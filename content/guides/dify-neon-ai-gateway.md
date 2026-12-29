---
title: Use Dify with Neon AI Gateway
subtitle: Run a self-hosted Dify stack with its database on Postgres on Neon, and point its model providers at Neon AI Gateway's Chat Completions, Anthropic Messages, Responses, and embeddings endpoints with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:50:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Dify](https://dify.ai) is an open-source platform for building chatbots, agents, workflows, and knowledge bases. You can self-host it with Docker. Its model providers accept a custom base URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of a Neon project model endpoints, so Dify can send its requests there.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Dify 1.21.1 on Docker, store its data in Postgres on Neon, and add the gateway as a model provider. You'll also build a chatbot, an agent that uses a tool, a workflow, and a knowledge base, and call one of your apps through the Dify app API.

## Demo

The tabs below show Dify 1.21.1 running in Docker, with each app type calling the gateway.

<Tabs labels={["Providers", "Chatbot", "Agent", "Workflow", "Knowledge", "Knowledge chat"]}>

<TabItem>

**Model providers.** The OpenAI-API-compatible, Anthropic, and OpenAI plugins, each with its own credential.

![Dify model provider settings with the OpenAI, Anthropic, and OpenAI-API-compatible providers](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-providers.png)

</TabItem>

<TabItem>

**Chatbot.** A chatbot app on kimi-k3 through the OpenAI-API-compatible provider.

![Dify chatbot preview answering the primes question with kimi-k3](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Agent.** An agent app on kimi-k3 that uses the Code Interpreter tool for the primes task.

![Dify agent preview showing the Code Interpreter tool call and the primes answer](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-agent.png)

</TabItem>

<TabItem>

**Workflow.** A workflow with a Start node, an LLM node on kimi-k3, and an End node, run with a count of 10.

![Dify workflow test run result listing the first 10 prime numbers](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-workflow.png)

</TabItem>

<TabItem>

**Knowledge.** A knowledge base for the sample document, indexed through the gateway's embeddings endpoint.

![Dify knowledge base page showing the sample document with embedding completed](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-knowledge.png)

</TabItem>

<TabItem>

**Retrieval.** The chatbot answers from the sample document in the knowledge base.

![Dify chatbot answering where the Primes club meets from the knowledge base](https://cdn.neonapi.io/public/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-knowledge-chat.png)

</TabItem>

</Tabs>

## How Dify uses the gateway

Dify runs as a set of containers: a web console, an API service, a worker, and a plugin daemon. Each model provider runs as a plugin. When an app calls a model, the API service asks the plugin daemon, and the plugin sends the request to the base URL and key you saved for that provider. The gateway receives the request, sends it to the model, and returns the reply to Dify:

<InlineSvg src="/docs/guides/dify-neon-ai-gateway/dify-neon-ai-gateway-flow.svg" title="Flow diagram of Dify sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints, with its data in Postgres on Neon" />

Dify keeps its own data in Postgres on Neon. The `dify` database stores apps, datasets, and logs. The `dify_plugin` database stores plugin state. The `dify_vectors` database holds the knowledge base embeddings, using the pgvector extension.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2.35.0 or later
- Git, to clone the Dify source at the 1.21.1 tag
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir dify-neon && cd dify-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name dify-neon --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the following commands know which project and branch to use. It also writes `DATABASE_URL` to `.env.local`, with the pooled host and the password that you need in the next step. Then create the three databases that Dify uses:

```bash filename="Terminal"
neon databases create --name dify
neon databases create --name dify_plugin
neon databases create --name dify_vectors
```

## Get Dify running on Docker

Clone the Dify source at the 1.21.1 tag, then copy its example environment file into the `docker` folder:

```bash filename="Terminal"
git clone --branch 1.21.1 --depth 1 https://github.com/langgenius/dify.git
cd dify/docker
cp .env.example .env
```

Open `.env` and set the database and vector store values to the pooled host, role, and password from `DATABASE_URL` in `.env.local` in your project folder. Copy those values into the file yourself, so the password stays out of your shell history. These lines send Dify's database to Postgres on Neon:

```bash filename="docker/.env"
COMPOSE_PROFILES=collaboration
DB_TYPE=postgresql
DB_HOST=<pooled-host>
DB_PORT=5432
DB_USERNAME=<role>
DB_PASSWORD=<password>
DB_DATABASE=dify
DB_PLUGIN_DATABASE=dify_plugin
DB_SSL_MODE=require
VECTOR_STORE=pgvector
PGVECTOR_HOST=<pooled-host>
PGVECTOR_PORT=5432
PGVECTOR_USER=<role>
PGVECTOR_PASSWORD=<password>
PGVECTOR_DATABASE=dify_vectors
EXPOSE_NGINX_PORT=19061
CONSOLE_WEB_URL=http://localhost:19061
DIFY_AGENT_LOCAL_SANDBOX_AUTH_TOKEN=<output of openssl rand -hex 32>
```

`COMPOSE_PROFILES=collaboration` overrides Dify's default profiles, so the bundled Postgres and Weaviate containers don't start. `EXPOSE_NGINX_PORT` is the port where the Dify console opens on your machine, so choose a free one. Set `DIFY_AGENT_LOCAL_SANDBOX_AUTH_TOKEN` to a local sandbox token from `openssl rand -hex 32`.

Start the stack and wait until the API container reports healthy:

```bash filename="Terminal"
docker compose up -d
docker compose ps
```

Dify runs its database migrations when the API container starts for the first time. Those migrations create the tables in the `dify` database on Neon. Open `http://localhost:19061/install` and create the admin account.

## Create a credential for Dify

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `dify` and write it to `.env` in the project folder, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name dify -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

The first command writes the gateway base URL for your branch to `.env`, and `chmod 600` makes the file readable only by your user. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, and the `echo` line appends the token. You paste this token into Dify's provider settings in the next steps.

## Add the gateway as a model provider

Dify reaches models through provider plugins. Install the three plugins below from the Dify Marketplace in **Plugins**, then add a credential for each in **Integrations** > **Model Provider**. Use the token from `.env` for each credential, and replace `<base>` with the `NEON_AI_GATEWAY_BASE_URL` value from `.env`.

| Plugin                | Gateway endpoint                                | Models                      |
| --------------------- | ----------------------------------------------- | --------------------------- |
| OpenAI-API-compatible | `<base>/v1` for Chat Completions and embeddings | Kimi, Qwen embedding models |
| Anthropic             | `<base>/anthropic` for Anthropic Messages       | Claude                      |
| OpenAI                | `<base>/openai/v1` for Responses                | GPT                         |

For the OpenAI-API-compatible plugin, add a credential with the API key, the base URL `<base>/v1`, and a model name. Then add each model with its type. The model name is the ID from the [model catalog](/docs/ai-gateway/overview#available-models), such as `kimi-k3` or `qwen3-embedding-0-6b`.

For the Anthropic plugin, set the API URL to `<base>/anthropic`, because the plugin adds `/v1/messages` to it.

For the OpenAI plugin, set the API base to `<base>/openai/v1` and the API Protocol to Responses API. The plugin sends a Responses request to check the key when you save it, so a saved credential means the gateway accepted that request.

<Admonition type="important" title="Responses and the OpenAI-API-compatible plugin">
The OpenAI-API-compatible plugin version 0.0.95 sends Chat Completions requests even when you choose Responses API for a model. Use the OpenAI plugin for GPT models through Responses, as in the steps above. A gpt-5-5 model also passed the plugin's validation call on Chat Completions at `<base>/v1`.
</Admonition>

## Check the connection

Open **Studio** and create a chatbot app. Under **Orchestrate**, choose kimi-k3 from the OpenAI-API-compatible provider, then send a question in the **Debug & Preview** panel:

```text
List the first 10 prime numbers, and say in one sentence how you checked them.
```

The reply lists `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Chatbot](#demo) tab. Each message goes to the gateway's `/v1/chat/completions` endpoint.

## Choose a model

Dify lists each model you add under its provider. These model families work through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models         | Provider              | Endpoint                           |
| -------------- | --------------------- | ---------------------------------- |
| Claude         | Anthropic             | Anthropic Messages at `/anthropic` |
| Kimi           | OpenAI-API-compatible | Chat Completions at `/v1`          |
| Qwen embedding | OpenAI-API-compatible | Embeddings at `/v1/embeddings`     |

GPT models use the OpenAI plugin, as in [Add the gateway as a model provider](#add-the-gateway-as-a-model-provider). The Anthropic plugin has a fixed model list, so you choose a Claude model from it. For the OpenAI-API-compatible plugin, add each model under **Manage Credentials** and set its model type. Open [neon.com/models.json](https://neon.com/models.json) for each model's context size and output limits.

## Build an agent that uses a tool

Agents need the model to support tool calls. In the custom model's settings, set **Tool Call** under **Function Call Type**. Dify sets it to Not Support by default, and an agent with that setting doesn't call tools.

Create an agent app, select kimi-k3, and add the **Code Interpreter** tool under **Tools**. Ask it for the primes task:

```text
Print the first 10 prime numbers. Use the code interpreter tool to compute them.
```

Dify shows the tool call as **Used Code Interpreter** above the reply, as in the [Agent](#demo) tab. Dify 1.21.1 labels this app type **Legacy agent**. The gateway receives the question with the tool definition first. Dify then sends the tool's output back, and the model writes the reply from it.

## Run a workflow

Workflows connect nodes. This example has a Start node with a `count` input, an LLM node on kimi-k3 whose prompt uses that input, and an End node that returns the LLM's text. Set the LLM node's system prompt to `You answer with a plain list of numbers and nothing else.` and its user prompt to `List the first {{#start.count#}} prime numbers.`

Select **Test Run**, enter `10` for `count`, and start the run. The **Result** tab shows the list, as in the [Workflow](#demo) tab.

## Add a knowledge base

A knowledge base stores your documents as vectors. Dify sends each chunk to the embeddings endpoint and stores the vectors in the `dify_vectors` database on Neon, using pgvector.

Create a knowledge base, pick **qwen3-embedding-0-6b** as the embedding model, and upload a text file. When you select **Save & Process**, Dify indexes the file. Embedding requests go to `/v1/embeddings`.

To use the knowledge base in a chatbot, add it under **Knowledge** in the app's configuration, and include `{{context}}` in the instructions where you want the retrieved text. Ask a question that the file answers, as in the [Knowledge chat](#demo) tab.

To check the rows on the database side, run a read-only query against the `dify_vectors` database. Each knowledge base writes a table named `embedding_vector_index_<dataset-id>_nod`, and the rows have an `embedding` column with the vectors.

## Call the app through the Dify app API

Each app has its own API key, which you create under **Access Point** in the app. Dify checks the key as an app key, so it's separate from the gateway credential. Save it to a file named `.dify-app-key` with a `chmod 600` mode, then load it into a variable and call the app's chat endpoint:

```bash filename="Terminal"
DIFY_APP_KEY=$(cat .dify-app-key)
curl -X POST http://localhost:19061/v1/chat-messages \
  -H "Authorization: Bearer $DIFY_APP_KEY" \
  -H "Content-Type: application/json" \
  -d '{"inputs": {}, "query": "Where does the Primes club meet?", "response_mode": "blocking", "user": "guide-reader"}'
```

The JSON response's `answer` field holds the reply. When the knowledge base is attached, the field reads `The Primes club meets in room 4B.` Without the key, Dify returns `401`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `dify` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```text
Token ID                                   Name   Principal Type  Scopes             Created At
nak_live_...                               dify   user            ai_gateway:invoke  2026-12-28T15:31:12Z
```

Then rotate it and write the new token into `.env` in place of the old line. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Then update each provider credential in Dify with the new token from `.env`. The old token stops working right away. A chat that still uses it fails with the error in the [Troubleshooting](#troubleshooting) section below. Knowledge base embedding requests with the old token fail with a `401` too.

To stop Dify from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

</Steps>

## Run Dify in scripts and CI

Dify's apps run inside the stack, so a script calls the Dify app API, as in [Call the app through the Dify app API](#call-the-app-through-the-dify-app-api). The Dify containers hold the gateway credential. Keep the app key and the gateway token in your CI secrets and don't commit `.env`.

## Usage limits

When a model request fails with a gateway limit error, Dify shows the error in the app. Check [prepaid credits](/docs/ai-gateway/prepaid-credits) to see how usage is billed.

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

When the token is revoked or rotated out, the gateway returns `401` with this message. Dify shows the error inside the plugin's traceback as `API request failed with status code 401`. Save the new token in each provider credential, or create a new credential with `neon credentials create`.

</details>

<details>
<summary>Agent doesn't call the tool</summary>

Make sure the model's **Function Call Type** is set to Tool Call. Not Support is the default.

</details>

<details>
<summary>GPT model returns 404 on the OpenAI-API-compatible plugin</summary>

The plugin sends Chat Completions requests to the API base. When the base is `<base>/openai/v1`, the gateway returns `404`. Set the base to `<base>/v1` for Chat Completions. Or add the GPT model under the OpenAI plugin with the API Protocol set to Responses API, as in [Add the gateway as a model provider](#add-the-gateway-as-a-model-provider).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Dify need a Neon account?">
Dify runs on your own machine, and its database and vectors use Postgres on Neon. You need a Neon account for the database and for the AI Gateway credential.
</FaqItem>

<FaqItem question="Can I use one credential for all providers?">
Yes. The OpenAI-API-compatible, Anthropic, and OpenAI plugins can each use the same token. Rotate it, then update each provider credential in Dify.
</FaqItem>

<FaqItem question="Which model should I use for an agent?">
Pick a model with Tool Call set under Function Call Type in Dify, such as kimi-k3 in this guide.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read [Get started with Neon AI Gateway](/docs/ai-gateway/get-started) for the credential and gateway URL basics.
- See the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for the Kimi models in this guide.
- See the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for the Claude models.
- See the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) for GPT models through the OpenAI plugin.
- See the [Embeddings endpoint](/docs/ai-gateway/embeddings) for the models that index the knowledge base.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
