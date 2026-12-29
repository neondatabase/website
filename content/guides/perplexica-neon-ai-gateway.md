---
title: Use Vane with Neon AI Gateway
subtitle: Connect Vane's OpenAI connection to Neon AI Gateway's Chat Completions and embeddings endpoints, and run search with GPT, Kimi, and Gemini models through one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:35:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Vane](https://github.com/ItzCrazyKns/Vane), formerly Perplexica, is a self-hosted AI answering engine. It searches the web, reads the results, and writes a short answer with numbered sources. You run it in Docker, and the image bundles a [SearxNG](https://github.com/searxng/searxng) instance for the search. The Docker image keeps the `itzcrazykns1337/vane` name.

Vane keeps its model providers in connections. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [embeddings endpoint](/docs/ai-gateway/embeddings). Vane sends its chat and search requests to Chat Completions, and it sends its ranking requests to the embeddings endpoint.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a connection in Vane's setup screen, pick a chat model and an embedding model, and run a search. You'll also use Vane's search API and check where its data is stored.

## Demo

The tabs below show Vane 1.12.2 running in Docker on Linux, with the gateway as its only connection.

<Tabs labels={["Search", "Models"]}>

<TabItem>

**Search** shows an Academic search with `gpt-5-5` as the chat model and `gte-large-en` as the embedding model. The answer lists the sources it used, and the research steps stay collapsed.

![Vane search page with sources from arXiv and GeeksforGeeks, a Research Progress panel, and an answer about retrieval-augmented generation](https://cdn.neonapi.io/public/guides/perplexica-neon-ai-gateway/perplexica-neon-ai-gateway-search.png)

</TabItem>

<TabItem>

**Models** shows the Models settings with the chat and embedding dropdowns set to `gpt-5-5` and `gte-large-en` from the Neon AI Gateway connection.

![Vane Models settings with the chat model dropdown set to Neon AI Gateway gpt-5-5 and the embedding model dropdown set to Neon AI Gateway gte-large-en](https://cdn.neonapi.io/public/guides/perplexica-neon-ai-gateway/perplexica-neon-ai-gateway-models.png)

</TabItem>

</Tabs>

## How Vane uses the gateway

For each question, Vane asks the chat model to classify the request. Then it runs search tools through SearxNG, ranks the results with the embedding model, and streams the answer back to the browser. The gateway receives the model calls, and SearxNG sends its own requests to search engines from inside the container:

<InlineSvg src="/docs/guides/perplexica-neon-ai-gateway/perplexica-neon-ai-gateway-flow.svg" title="Flow diagram of Vane sending search requests through Neon AI Gateway to the Chat Completions and embeddings endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/). Run `docker --version` to check that Docker is running.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.
- Outbound internet access from the machine that runs the container, so SearxNG can query search engines for sources.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir perplexica-neon && cd perplexica-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name perplexica --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for Vane

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `perplexica` and save its token, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name perplexica -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
unset CREDENTIAL TOKEN
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name perplexica -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Vane lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           perplexica (dawn-snow-14616801)
Branch            main (br-snowy-union-boap70bp)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-snowy-union-boap70bp-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Vane's connection takes the base URL with `/v1` added, so keep `<base_url>/v1` in mind for the setup screen.

## Start Vane

Run the image with a named volume for its data. The volume keeps the connection, the models, and the chat history when you restart the container:

```bash filename="Terminal"
docker run -d -p 3000:3000 -v perplexica-data:/home/vane/data --name perplexica itzcrazykns1337/vane:latest
```

Open `http://localhost:3000`. The first screen is a welcome message, and then the setup screen appears. The image starts SearxNG on port 8080 inside the container, so you don't need to run it yourself.

## Add the gateway as a connection

On the setup screen, click **Add Connection**, then fill in the form:

- **Select connection type:** choose **OpenAI**. This type takes a base URL, so you can point it at the gateway.
- **Connection Name:** enter a name, such as `Neon AI Gateway`.
- **Base URL:** enter `<base_url>/v1`, with the `base_url` from the previous step.
- **API Key:** paste the token from the keychain or the token file, as shown below.

To print the token, run `security find-generic-password -a "$USER" -s neon-ai-gateway -w` on macOS, or `cat ~/.neon-ai-gateway-token` on Linux and WSL. Copy the output into the **API Key** field.

Click **Add Connection**. The connection appears with two empty lists, **Chat Models** and **Embedding Models**.

Watch out for the default Base URL. Vane fills in `https://api.openai.com/v1` when you choose OpenAI, so replace it with the gateway URL before you click **Add Connection**.

## Add a chat model and an embedding model

Under **Chat Models**, click **Add**, enter `gpt-5-5` as both the model name and the model key, and click **Add Model**. Repeat the steps under **Embedding Models** with `gte-large-en`.

Vane sends the model key to the gateway as the `model` field, so the key must match an ID from the [model catalog](/docs/ai-gateway/overview#available-models). Click **Next**. Vane asks you to pick a chat model and an embedding model for the search. Choose `Neon AI Gateway - gpt-5-5` and `Neon AI Gateway - gte-large-en`, then click **Finish**.

Vane sets the defaults for new searches, and you can change them later in **Settings** > **Models**.

## Check the connection

Type a question in the search box, open the focus menu next to the model picker, and choose **Academic**. Send this question:

```text
What is retrieval-augmented generation?
```

Vane shows a **Sources** row with links, a **Research Progress** panel, and an **Answer** with numbered citations, as in the [Search](#demo) tab. The research panel lists each search step.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               perplexica                         user            ai_gateway:invoke            2026-12-28T14:36:01Z
```

The `perplexica` row is the credential Vane uses.

</Steps>

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Connection type  | Endpoint               |
| ------------------------- | ---------------- | ---------------------- |
| GPT                       | Chat Completions | `/v1/chat/completions` |
| Kimi and Gemini           | Chat Completions | `/v1/chat/completions` |
| gte-large-en (embeddings) | Embeddings       | `/v1/embeddings`       |

To add a model, open **Settings** > **Models**, click the pencil icon on the connection, and add the ID under **Chat Models** or **Embedding Models**. Per-model values, such as the context window and prices, are in [`models.json`](https://neon.com/models.json).

Vane's default embedding model is a local Transformers model that runs inside the container and doesn't use the gateway. Choose a Neon AI Gateway embedding model in **Settings** > **Models** to send the ranking requests to the gateway.

Claude models aren't in this table. Vane's **Anthropic** connection type asks only for an API key and has no base URL field, so it calls Anthropic's API directly.

## Search with focus modes

The focus menu offers three modes: **Web**, **Academic**, and **Social**. Each mode sends its queries to a different set of SearxNG engines, such as arXiv and PubMed for **Academic** and Reddit for **Social**.

The mode selector in the search bar sets the balance between speed and accuracy. **Speed** gives the quickest answer, and **Balanced** sits in between. **Quality** gives the most thorough answer, and it is still in beta.

Search depends on SearxNG's engines reaching the web. On a network that blocks or rate-limits those engines, a search can return no sources.

## Use the Vane API

Vane has a search API at `/api/search`. First, list the connections and their model keys, and copy the connection `id`:

```bash filename="Terminal"
curl -s http://localhost:3000/api/providers
```

Then send a search with the connection ID as `providerId`. Replace `<provider-id>` with the ID that the previous command returned:

```bash filename="Terminal" shouldWrap
curl -N -X POST http://localhost:3000/api/search \
  -H "Content-Type: application/json" \
  -d '{
    "chatModel": { "providerId": "<provider-id>", "key": "gpt-5-5" },
    "embeddingModel": { "providerId": "<provider-id>", "key": "gte-large-en" },
    "optimizationMode": "balanced",
    "sources": ["academic"],
    "query": "What is retrieval-augmented generation?",
    "stream": true
  }'
```

The response is a stream of JSON lines. Each line has a `type`. The `init` line confirms the connection, a `sources` line lists the pages the answer uses, `response` lines carry the answer in pieces, and a `done` line marks the end. Keep `stream` set to `true`. If `stream` is `false`, the response has an empty `sources` list.

The API reads the same connections and models as the browser, so you don't send the gateway token with each request.

## Check where Vane stores its data

Vane keeps its data in the `perplexica-data` volume, mounted at `/home/vane/data` in the container. The `config.json` file holds the connections and the settings. The `db.sqlite` file holds the chats.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `perplexica` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
unset CREDENTIAL TOKEN
```

</TabItem>

<TabItem>

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

</TabItem>

</Tabs>

Vane saves the key in the connection, so requests keep using the old token until you replace it. Open **Settings** > **Models**, click the pencil icon on the connection, paste the new token into **API Key**, and save.

To stop Vane from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

## Usage limits

A busy session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When that happens, the search fails, and you can run it again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Hmm, sorry I could not find any relevant information on this topic.</summary>

The search ran, but no sources showed up. Check the container log with `docker logs perplexica`. SearxNG logs `unresponsive_engines` when an engine blocks or rate-limits the request. If your network blocks the engines, you can change which engines SearxNG uses in its [settings](https://docs.searxng.org/admin/settings/index.html).

</details>

<details>
<summary>Brainstorming... stays on screen with no answer.</summary>

The connection holds a key that the gateway no longer accepts, and Vane shows no error. Create a new credential, as in [Create a credential for Vane](#create-a-credential-for-vane), and paste it into the connection under **Settings** > **Models**.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The gateway returns this error when a request uses a rotated or revoked token. The steps for the current token are in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use Vane with Neon AI Gateway?">
No. The connection uses your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance. Vane only needs the gateway's base URL and your token.
</FaqItem>

<FaqItem question="Why does a new browser show a Transformers embedding model?">
Vane's built-in local embedding model runs in its container, and a new browser starts with it selected. Switch the embedding model to a Neon AI Gateway model under **Settings** > **Models** when you want the gateway to manage ranking.
</FaqItem>

<FaqItem question="Can Vane store its data in Postgres on Neon?">
No. Vane keeps its chats in a SQLite file and its settings in `config.json`, both in its data volume, so this guide doesn't set up a database on Neon.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) and [embeddings](/docs/ai-gateway/embeddings) references.
- For Vane's search settings and setup, see the [Vane README](https://github.com/ItzCrazyKns/Vane) and the [SearxNG documentation](https://docs.searxng.org/).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
