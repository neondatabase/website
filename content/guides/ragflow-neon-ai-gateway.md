---
title: Use RAGFlow with Neon AI Gateway
subtitle: Run RAGFlow in Docker, add Neon AI Gateway as a model provider for Chat Completions, Anthropic Messages, and embeddings, and build a knowledge base and chat assistant with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:50:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[RAGFlow](https://ragflow.io) is an open-source RAG engine with a web UI. You upload documents into a knowledge base, and RAGFlow splits them into chunks, indexes them, and answers questions from the chunks in a chat assistant. Its model providers accept a custom base URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of a Neon project model endpoints, so RAGFlow can send its chat and embedding requests there.

One Neon credential covers these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run RAGFlow with Docker, add the gateway as a model provider, and build a knowledge base and a chat assistant that cites its sources. You'll also call the assistant through the RAGFlow HTTP API. RAGFlow keeps its own data in MySQL, Elasticsearch, and MinIO, so this guide doesn't store that data in Postgres on Neon.

## Demo

The tabs below show RAGFlow v1.1.0 running in Docker on Linux, with the gateway as its model provider.

<Tabs labels={["Providers", "Models", "Knowledge", "Chat"]}>

<TabItem>

**Default models.** The LLM is kimi-k3 and the embedding model is qwen3-embedding-0-6b, both from the gateway provider instance.

![RAGFlow Set default models page with kimi-k3 as the LLM and qwen3-embedding-0-6b as the embedding model, both from neon-ai-gateway](https://cdn.neonapi.io/public/guides/ragflow-neon-ai-gateway/ragflow-neon-ai-gateway-providers.png)

</TabItem>

<TabItem>

**Models.** The models that the gateway returns for your branch, as RAGFlow lists them after you select **List models**.

![RAGFlow model list with the models that Neon AI Gateway returns for the branch](https://cdn.neonapi.io/public/guides/ragflow-neon-ai-gateway/ragflow-neon-ai-gateway-provider-models.png)

</TabItem>

<TabItem>

**Knowledge.** The Retrieval tab returns the chunk that answers the question. The chunk comes from a document uploaded to the knowledge base and indexed with the gateway's embedding model.

![RAGFlow Retrieval tab returning the Primes club document chunk for the question about the meeting place](https://cdn.neonapi.io/public/guides/ragflow-neon-ai-gateway/ragflow-neon-ai-gateway-knowledge.png)

</TabItem>

<TabItem>

**Chat.** A chat assistant on kimi-k3 answers from the knowledge base and marks the chunk it used with a citation number.

![RAGFlow chat assistant answering where the Primes club meets, with citation markers next to the answer](https://cdn.neonapi.io/public/guides/ragflow-neon-ai-gateway/ragflow-neon-ai-gateway-chat.png)

</TabItem>

</Tabs>

## How RAGFlow uses the gateway

RAGFlow runs as a set of containers. Its web UI and API run in one container, and Elasticsearch, MySQL, MinIO, and other services run next to it. Each model provider is an instance with a base URL and a key. When you parse a file in a knowledge base, RAGFlow sends its chunks to the embeddings endpoint.

When you chat, RAGFlow sends the question and the retrieved chunks to the chat endpoint for that model's family. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/ragflow-neon-ai-gateway/ragflow-neon-ai-gateway-flow.svg" title="Flow diagram of RAGFlow sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose, and enough memory for the RAGFlow stack. The [RAGFlow Docker README](https://github.com/infiniflow/ragflow/blob/v1.1.0/docker/README.md) describes the services and their settings.
- Git, to clone the RAGFlow source at the v1.1.0 tag
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir ragflow-neon && cd ragflow-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name ragflow-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the later commands know which project and branch to use. It also writes database connection values to `.env.local`. RAGFlow doesn't read that file, so you can leave it as it is.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI writes that host to a `.env` file, and `chmod` makes the file readable by your user only:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`, with no `/v1` at the end. The OpenAI-API-Compatible provider takes that URL with `/v1` added, and the Anthropic provider takes it with `/anthropic` added.

## Create a credential for RAGFlow

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `ragflow` and append its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name ragflow -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

You paste this token into each RAGFlow provider instance in the steps below. Keep the `.env` file private, because anyone with the token can call the gateway.

## Start RAGFlow with Docker

Clone the RAGFlow source at the v1.1.0 tag, then start the stack from its `docker` folder:

```bash filename="Terminal"
git clone --branch v1.1.0 --depth 1 https://github.com/infiniflow/ragflow.git
cd ragflow/docker
docker compose up -d
docker compose ps
```

The first start pulls the images and creates the databases, so it can take a while. Wait until the `ragflow-cpu` service shows as running, then open `http://localhost` in your browser. The web UI listens on port 80 by default.

The `docker/.env` file sets the passwords for the MySQL, Elasticsearch, and MinIO services. Before the first start on a machine that other hosts can reach, replace `ADMIN_DEFAULT_PASSWORD` in that file, as the [RAGFlow Docker README](https://github.com/infiniflow/ragflow/blob/v1.1.0/docker/README.md) describes. The same README says that `MEM_LIMIT` caps the memory of each Compose service that applies it, and that its default is about 7.5 GiB.

## Create a local account

On the sign-in page, select **Sign up**, then enter an email address, a nickname, and a password. Tick the agreement checkbox and continue. The sign-up form returns to the sign-in page, so sign in with the same email and password. The account is stored in RAGFlow's own database on your machine, so RAGFlow doesn't need an external sign-in.

## Add the gateway as a model provider

RAGFlow reaches models through provider instances. Open **Integrations** > **Models**, select **OpenAI-API-Compatible**, and add an instance for the gateway's Chat Completions and embeddings endpoints:

1. Set **Instance name** to `neon-ai-gateway`. RAGFlow accepts only digits, letters, underscores, and hyphens in this field.
2. Paste the token from `.env` into **API Key**.
3. Set **Base URL** to your `NEON_AI_GATEWAY_BASE_URL` value with `/v1` at the end.
4. Select **List models**. RAGFlow calls the gateway's model list, and the instance shows the models for your branch.
5. Select **Save**.

Then add the Anthropic provider for Claude by selecting **Anthropic** in the same list. Its base URL field starts with the public Anthropic address. Select the `x` next to that address to clear the field, then type your base URL with `/anthropic` at the end. Set the instance name to `neon-ai-gateway-claude`, paste the same token, select **List models**, and select **Save**.

RAGFlow stores each key in the `api_key` column of the `tenant_llm` table in its MySQL database. You enter it once per instance.

Open **Set default models** and set **LLM** to `kimi-k3` from `neon-ai-gateway`. Set **Embedding** to `qwen3-embedding-0-6b` from `neon-ai-gateway`. RAGFlow saves each choice when you select it.

## Create a knowledge base

A knowledge base holds the documents that the assistant can search. Open **Context**, select **+**, and name the knowledge base `primes-club-notes`. Keep the embedding model that RAGFlow picked from your default settings, which is `qwen3-embedding-0-6b` from `neon-ai-gateway`, and select **Save**.

Open the knowledge base, select **+**, and choose **Upload file**. Pick a plain text file that states a fact you can ask about, such as a club document that names its meeting room, and select **Save**. The file appears in the Files list with no chunks yet.

Select the file's checkbox, then select **Parse** in the bar at the bottom of the list. RAGFlow splits the file into chunks and sends each chunk to the gateway's `/v1/embeddings` endpoint. The **Chunks** column shows the count when the file finishes parsing.

## Check retrieval

Open the knowledge base's **Retrieval** tab, type a question that the file answers, and select **Run**. The results list shows the chunks that RAGFlow would pass to a model. Check that the chunk you expect appears in the results before you attach the knowledge base to a chat assistant.

## Create a chat assistant

A chat assistant uses one model and one or more knowledge bases. Open **Application**, select **+**, and name the assistant `primes-assistant`. Then open its **Configuration** page:

1. Under **LLM Model**, select `kimi-k3` from `neon-ai-gateway`.
2. Under **Datasets**, select `primes-club-notes`.
3. Select **Save**.

Select **New conversation** and send a question that the file answers. This guide's example asks where the Primes club meets:

```text
Where does the Primes club meet?
```

The reply answers from the file, and a number in brackets, such as `[1]`, points to the chunk it used. Each message goes to the gateway's `/v1/chat/completions` endpoint, and the retrieved chunks go in the same request.

## Use Claude through the Anthropic provider

Claude models go through the Anthropic provider, which sends Anthropic Messages requests to `/anthropic/v1/messages`. Open the assistant's **Configuration** page, select the LLM Model, and choose `claude-sonnet-5-5` from `neon-ai-gateway-claude`. Select **Save**, then send the same question in a new conversation. The answer cites the same chunk.

## Choose a model

These model families work through the gateway with RAGFlow. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models         | RAGFlow provider      | Endpoint                                 |
| -------------- | --------------------- | ---------------------------------------- |
| Claude         | Anthropic             | Anthropic Messages at `<base>/anthropic` |
| Kimi           | OpenAI-API-Compatible | Chat Completions at `<base>/v1`          |
| Qwen embedding | OpenAI-API-Compatible | Embeddings at `<base>/v1/embeddings`     |

RAGFlow's OpenAI-API-Compatible provider sends a `thinking` field with each chat request, and the gateway rejects those requests for GPT, Gemini, gpt-oss, and Grok models and for `claude-sonnet-5-5`.

To use another model, add it to the instance with **List models**, then pick it in the LLM Model field or in the knowledge base's embedding model. Take per-model values, such as the context window or prices, from [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the token ID (`nak_live_...`) for `ragflow` in the first column of `neon credentials list`. Then rotate it and write the new token into `.env` in place of the old line. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

The old token stops working right away. Until you replace it in RAGFlow, a chat fails with this message:

```text
search failed: GetVector failed: embedding model call failed: query embedding failed: vLLM embeddings API error: 401 Unauthorized, body: {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

Replace the token in both instances, `neon-ai-gateway` first and then `neon-ai-gateway-claude`:

1. Open the instance and clear the **API Key** field.
2. Paste the new token from the `NEON_AI_GATEWAY_TOKEN` line in `.env` into **API Key**.
3. Select **List models**. Save alone keeps the old key, so select this before you save.
4. Select **Save**.

To stop RAGFlow from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After the revoke, the chat fails with the same message as a rotated-out token.

</Steps>

## Call the assistant through the HTTP API

RAGFlow serves its HTTP API at `/api/v1` on the same host as the web UI. Create an API key for your user from the API page in the RAGFlow UI, and copy the key into a shell variable. The key is separate from the gateway credential.

The chat completions route takes the assistant's ID and a question. Find the assistant ID in the address of its **Configuration** page. Then run this request:

```bash filename="Terminal"
export RAGFLOW_API_KEY="<your-ragflow-api-key>"
curl -s -X POST "http://localhost/api/v1/chat/completions" \
  -H "Authorization: Bearer $RAGFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"chat_id": "<chat-id>", "question": "Where does the Primes club meet?", "stream": false}'
```

The response carries `"code": 0` on success. The answer is in `data.answer`, and its citation markers point to the chunks that RAGFlow sent. Each call sends a Chat Completions request to the gateway.

## Usage limits

A long conversation or a large knowledge base sends more tokens with each request, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>instance name may only contain digits, letters, underscores, hyphens, and Chinese characters</summary>

RAGFlow rejects an instance name with a space. Use a name with letters, digits, underscores, or hyphens, such as `neon-ai-gateway`.

</details>

<details>
<summary>search failed: GetVector failed: embedding model call failed: query embedding failed: vLLM embeddings API error: 401 Unauthorized</summary>

The OpenAI-API-Compatible instance has a token that the gateway no longer accepts. Replace the key in that instance with a current token, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>ai gateway upstream model rejected the request: Unknown parameter: 'thinking'.</summary>

The model rejects the `thinking` field that RAGFlow sends on Chat Completions requests. Choose a model from the table in [Choose a model](#choose-a-model).

</details>

<details>
<summary>URL resolves to a non-public address (192.168.65.254), which is not allowed</summary>

RAGFlow refuses a provider URL that resolves to a private address, such as a proxy on `host.docker.internal` on your machine. Point the provider at the public gateway URL. If the provider must use a private address, the `ALLOW_ANY_HOST` setting in `docker/.env` turns off that check. Set it back to `0` afterwards.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does RAGFlow store its data in Postgres on Neon?">
No. The RAGFlow stack runs MySQL, Elasticsearch, and MinIO containers on your machine, next to the RAGFlow service. The Neon project in this guide provides the gateway endpoints and the credential.
</FaqItem>

<FaqItem question="Why does Claude need its own provider instance?">
The Anthropic provider sends Anthropic Messages requests to `<base>/anthropic`. The OpenAI-API-Compatible provider sends Chat Completions requests to `<base>/v1`. Each provider takes its own base URL, so each one needs its own instance.
</FaqItem>

<FaqItem question="Where does RAGFlow keep the gateway token?">
The token sits in the `tenant_llm` table of RAGFlow's MySQL database, in the `api_key` column. Anyone who can read that table can use the token, so keep the database private.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read [Get started with Neon AI Gateway](/docs/ai-gateway/get-started) for the credential and gateway URL basics.
- See the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for the OpenAI-compatible models in this guide.
- See the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for the Claude models.
- See the [Embeddings endpoint](/docs/ai-gateway/embeddings) for the models that index the knowledge base.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
