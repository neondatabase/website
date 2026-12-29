---
title: Use Open Notebook with Neon AI Gateway
subtitle: Connect Open Notebook's OpenAI Compatible and Anthropic Compatible providers to Neon AI Gateway's Chat Completions, Anthropic Messages, and embeddings endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:30:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Open Notebook](https://github.com/lfnovo/open-notebook) is a self-hosted, open-source research assistant. You collect sources, such as web pages, PDF files, and text files, into a notebook. Then you chat with them and run transformations that write summaries and insights. It runs in Docker, uses [SurrealDB](https://surrealdb.com) as its database, and opens in your browser.

Open Notebook reads its model providers from **Manage > Models**. Two of its provider types take a custom base URL. The OpenAI Compatible provider sends chat requests to the gateway's [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and embedding requests to its [embeddings endpoint](/docs/ai-gateway/embeddings). The Anthropic Compatible provider sends Claude requests to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages).

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Open Notebook with Docker, connect the gateway as two providers, and choose the default models. You'll also create a notebook with a source, chat over it with citations, run a transformation, and call the REST API.

## Demo

The tabs below show Open Notebook 1.16.0 running in Docker through the gateway.

<Tabs labels={["Models", "Chat", "Transformation"]}>

<TabItem>

**Models** shows the default model assignments. Claude Sonnet 5.5 is the chat model, and `qwen3-embedding-0-6b` is the embedding model. Both providers appear below them as configured.

![Open Notebook Models page with Claude Sonnet 5.5 as the chat model and qwen3-embedding-0-6b as the embedding model, above the Neon AI Gateway connections](https://cdn.neonapi.io/public/guides/open-notebook-neon-ai-gateway/open-notebook-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Chat** shows a notebook chat about an uploaded text file. The answer ends with a numbered reference that points to the source.

![Open Notebook notebook chat with a text file source, an answer about the Anthropic Messages path, and a numbered reference](https://cdn.neonapi.io/public/guides/open-notebook-neon-ai-gateway/open-notebook-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Transformation** shows the Simple Summary transformation run on the same text in the transformation playground. The screenshot shows the input text and the start of the output.

![Open Notebook transformation playground with the gateway notes as input and the start of a Simple Summary output](https://cdn.neonapi.io/public/guides/open-notebook-neon-ai-gateway/open-notebook-neon-ai-gateway-transform.png)

</TabItem>

</Tabs>

## How Open Notebook uses the gateway

When you chat, run a transformation, or ask a question, Open Notebook sends the request to the gateway endpoint for the model that the step uses. Claude goes to `/anthropic/v1/messages`, the other chat models go to `/v1/chat/completions`, and the embedding model goes to `/v1/embeddings`. Adding a source also calls the embeddings endpoint, so the file text goes to the gateway. The Ask feature asks its Tools Model for a JSON plan first, so that model must return valid JSON.

<InlineSvg src="/docs/guides/open-notebook-neon-ai-gateway/open-notebook-neon-ai-gateway-flow.svg" title="Flow diagram of Open Notebook sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Compose v2. Run `docker compose version` to check the version you have.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Open Notebook runs on your machine, so the Neon project in this guide provides only the gateway. Create a folder for Open Notebook, then create a project and link the folder to it:

```bash filename="Terminal"
mkdir open-notebook && cd open-notebook
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name open-notebook --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so later Neon commands in this folder use the same project. It also writes a `.env.local` file. Docker Compose reads only `.env`, so Open Notebook doesn't use that file.

## Create a credential for Open Notebook

A Neon AI Gateway credential is a bearer token with the `ai_gateway:invoke` scope. Create one named `open-notebook`, and save the token to a file that only your user can read. This keeps the token out of your terminal output:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name open-notebook -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch gateway-token.txt && chmod 600 gateway-token.txt
echo "$TOKEN" > gateway-token.txt
unset CREDENTIAL TOKEN
```

Open `gateway-token.txt` in a text editor and copy the token. You paste it into the API Key field of each gateway provider. A separate credential for Open Notebook lets you rotate or revoke it without affecting other apps.

## Get the gateway URL

Each branch has its own gateway host. Save the base URL to a file with the Neon CLI, then print it:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file gateway.env
cat gateway.env
```

```text
NEON_AI_GATEWAY_BASE_URL=https://br-summer-block-boo83epl-api.ai.c-11.us-east-2.aws.neon.tech
```

The two provider settings in the next steps add a path to this base URL. The OpenAI Compatible provider uses the base URL with `/v1` at the end, and the Anthropic Compatible provider uses it with `/anthropic` at the end.

## Start Open Notebook

Download the Compose file from the Open Notebook repository. Then create a `.env` file with the encryption key, a local sign-in password, and the database credentials, and start both services:

```bash filename="Terminal"
curl -o docker-compose.yml https://raw.githubusercontent.com/lfnovo/open-notebook/main/docker-compose.yml
(umask 077; cat > .env <<EOF
OPEN_NOTEBOOK_ENCRYPTION_KEY=$(openssl rand -hex 32)
OPEN_NOTEBOOK_PASSWORD=$(openssl rand -hex 16)
SURREAL_USER=onb_admin
SURREAL_PASSWORD=$(openssl rand -hex 24)
EOF
)
docker compose up -d
```

Open Notebook encrypts the provider keys with `OPEN_NOTEBOOK_ENCRYPTION_KEY`. If that value changes later, the saved keys can't be decrypted, so keep the `.env` file. `OPEN_NOTEBOOK_PASSWORD` is the password you enter on the sign-in page. It's in `.env`, and only your user can read that file.

The Compose file publishes the UI and API ports on all network interfaces. If other devices can reach this machine, change the two port lines of the `open_notebook` service to `127.0.0.1` before you start, as the [install guide](https://github.com/lfnovo/open-notebook/blob/main/docs/1-INSTALLATION/docker-compose.md) describes.

Check that both services are running. Give the services a moment to start, then check them:

```bash filename="Terminal"
docker compose ps
curl http://localhost:5055/health
```

Open `http://localhost:8502` and sign in with the `OPEN_NOTEBOOK_PASSWORD` value from `.env`.

## Add the gateway as an OpenAI Compatible provider

Under **Manage** in the sidebar, open **Models**, then find **OpenAI Compatible** and click **Add Configuration**. The form asks for three values:

- **Configuration Name:** `Neon AI Gateway`
- **API Key:** paste the token from `gateway-token.txt`
- **Base URL:** your gateway URL with `/v1` at the end, for example `https://br-summer-block-boo83epl-api.ai.c-11.us-east-2.aws.neon.tech/v1`

Click **Add Configuration**, then click **Test**. The Test button checks the connection to the gateway.

Next, click **Models** on the same configuration. In the **Discover Models** dialog, set **Model Type** to **Language**. Tick `gpt-5-5`, `kimi-k3`, `glm-5-3`, `qwen35-122b-a10b`, `grok-4-7`, `gpt-oss-120b`, and `llama-4-maverick`, then click **Add**. Set **Model Type** to **Embedding**, tick `qwen3-embedding-0-6b`, and click **Add**.

## Add the gateway as an Anthropic Compatible provider

Find **Anthropic Compatible** and click **Add Configuration**. Use the same API key, a configuration name such as `Neon AI Gateway (Claude)`, and your gateway URL with `/anthropic` at the end. The Anthropic Messages client adds `/v1/messages` to that path.

Click **Add Configuration**, then **Test**. In the **Discover Models** dialog, set **Model Type** to **Language**, tick `claude-sonnet-5-5` and `claude-haiku-5-5`, and click **Add**.

## Set the default models

Open **Models** again. Under **Default Model Assignments**, set these two required defaults:

- **Chat Model:** `claude-sonnet-5-5` from Anthropic Compatible
- **Embedding Model:** `qwen3-embedding-0-6b` from OpenAI Compatible

Leave the other defaults on **Use fallback (chat default)**. The **Transformation Model** runs summaries and insights, and the **Tools Model** runs the Ask feature's JSON step. The **Large Context Model** takes prompts that are too long for the other models, as the [Open Notebook provider guide](https://github.com/lfnovo/open-notebook/blob/main/docs/4-AI-PROVIDERS/index.md) describes.

Leave **Text-to-Speech Model** and **Speech-to-Text Model** on **None**. This guide leaves out podcasts and audio transcription, because the gateway's model catalog has no speech models.

Click **Test Model** next to `claude-sonnet-5-5`. The dialog reports **Model Test Passed** and shows the model's reply, which confirms the request reached the gateway.

## Choose a model

These model families work for chat, transformations, and Ask through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                           | Provider             | Endpoint                 |
| ------------------------------------------------ | -------------------- | ------------------------ |
| Claude                                           | Anthropic Compatible | `/anthropic/v1/messages` |
| GPT                                              | OpenAI Compatible    | `/v1/chat/completions`   |
| Kimi, GLM, Qwen, Grok, gpt-oss, and Llama        | OpenAI Compatible    | `/v1/chat/completions`   |
| Embedding models, such as `qwen3-embedding-0-6b` | OpenAI Compatible    | `/v1/embeddings`         |

To add a model, tick it in the Discover Models dialog of the matching provider, then click **Test Model** on it. Output limits, reasoning levels, and cache prices are in [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the token ID of the `open-notebook` credential with `neon credentials list`, then rotate it and save the new token to the same file:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > gateway-token.txt
unset CREDENTIAL TOKEN
```

Open Notebook keeps the old token in each configuration until you replace it. Open **Models**, click the edit icon on both gateway configurations, paste the new token into **API Key**, and save. Neon's CLI warns that a replica may briefly accept the previous token, so update both configurations promptly.

If a configuration still has the old token, the next model call fails, and Open Notebook signs you out and shows the sign-in page. The [Troubleshooting](#troubleshooting) section shows the API message for this case.

To stop Open Notebook from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the gateway rejects the token with `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication`. Open Notebook shows the same sign-in page. To connect again, create a new credential, as in [Create a credential for Open Notebook](#create-a-credential-for-open-notebook), and update both configurations.

</Steps>

## Create a notebook and add a source

Open **Notebooks** in the sidebar, click **New Notebook**, enter a name such as `Neon AI Gateway notes`, and click **Create New Notebook**. In the notebook, click **Add Source**, then **Add Source** from the menu. Choose **Upload File** and select a text file. The text below works as a source:

```text filename="gateway-notes.txt"
Neon AI Gateway notes

Neon AI Gateway is the LLM gateway built into a Neon project. Each branch of the project gets its own gateway host.

The gateway has four request paths on that host. Chat Completions is at /v1. OpenAI Responses is at /openai/v1. Anthropic Messages is at /anthropic. Embeddings are at /v1/embeddings.

One Neon credential works on all four paths. A credential is a bearer token with the ai_gateway:invoke scope. You can rotate it or revoke it with the Neon CLI.

The gateway bills model usage to the AI Gateway prepaid balance. It charges each provider's list price, with no Neon markup. When the prepaid balance is under $2, the gateway returns 429.

The embedding model qwen3-embedding-0-6b returns 1024-dimensional vectors.
```

Click **Next**, then **Done**. Open Notebook splits the file and embeds it through the gateway.

## Chat with the source and read the citations

Type a question in the **Chat with Notebook** panel and press Ctrl+Enter. For example, ask which request path the gateway uses for Anthropic Messages, and ask for a citation.

The reply uses the source and ends with a numbered reference. The reference names the source, so you can find the file it came from. The **Context** line under the chat shows how many sources the reply used.

The chat uses the Chat Model, which is `claude-sonnet-5-5` in this guide.

## Run a transformation

Transformations are prompts that turn a source into a summary or another output. Open **Transformations** in the sidebar and click **Playground**. Choose **Simple Summary** as the transformation and `claude-sonnet-5-5` as the model. Paste the text of `gateway-notes.txt` into **Input Text**, then click **Run Transformation**.

The summary appears below the input text. Scroll down in the playground to read the full output.

## Call the REST API

Open Notebook's API runs on port 5055, and it uses the password from `.env` as a bearer token. This call lists your notebooks:

```bash filename="Terminal"
curl -s http://localhost:5055/api/notebooks \
  -H "Authorization: Bearer $(grep '^OPEN_NOTEBOOK_PASSWORD=' .env | cut -d= -f2)"
```

## Find where Open Notebook keeps its data

The database guide says that SurrealDB holds notebooks, sources, notes, transformations, and models, and that it stores provider keys encrypted. In this setup, the SurrealDB files are in the `surreal_data` folder next to `docker-compose.yml`.

Uploaded files go to `notebook_data/uploads`. Chat messages are in a SQLite checkpoint file at `notebook_data/sqlite-db/checkpoints.sqlite`, as the architecture guide describes. The Neon project holds no Open Notebook data in this setup.

## Usage limits

Each chat and transformation sends the text it needs, so a long chat or a large source can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. Add credits, then run the step again.

## Troubleshooting

<details>
<summary>Missing required models: Chat Model, Embedding Model. Open Notebook may not function properly without these.</summary>

The banner appears on **Models** until you set both defaults. Set **Chat Model** and **Embedding Model**, as described in [Set the default models](#set-the-default-models).

</details>

<details>
<summary>Authentication failed. Please check your API key in Manage -> Models.</summary>

A saved key is old or revoked. Rotate the credential, then paste the new token into both gateway configurations under **Manage > Models**, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). A provider 401 sends the UI to the sign-in page. The REST API returns this message:

```json
{"detail":"Authentication failed. Please check your API key in Manage -> Models."}
```

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use Open Notebook with Neon AI Gateway?">
No. Both providers use your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Can Open Notebook keep its data in Postgres on Neon?">
No. Open Notebook stores its data in SurrealDB, as described above. This guide uses the Neon project only for the gateway.
</FaqItem>

<FaqItem question="Does Open Notebook send my source text to the gateway?">
Yes. Open Notebook sends source text to the embeddings endpoint when you add a source. It also sends the text of a chat or transformation to the endpoint of the model that runs it. For how the gateway processes that data, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Why does each gateway provider need the token?">
Open Notebook stores one key per provider configuration, so each configuration needs its own copy of the token. When you rotate the token, update both configurations.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [embeddings](/docs/ai-gateway/embeddings) references.
- For Open Notebook's provider settings and environment variables, see the [Open Notebook documentation](https://github.com/lfnovo/open-notebook/tree/main/docs).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
