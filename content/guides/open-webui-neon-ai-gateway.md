---
title: Use Open WebUI with Neon AI Gateway
subtitle: Connect Open WebUI's OpenAI connections to Neon AI Gateway's Chat Completions, OpenAI Responses, and embeddings endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T17:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Open WebUI](https://github.com/open-webui/open-webui) is a self-hosted chat interface for models. You run it in Docker and open it in your browser, and it keeps your chats, files, and tools on your server.

Open WebUI reads its model providers from OpenAI-compatible connections. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). Open WebUI sends Claude, Gemini, Kimi, and the other chat models to Chat Completions and GPT models to Responses. It also uses the gateway's [embeddings endpoint](/docs/ai-gateway/embeddings) for document search.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to start Open WebUI with the gateway as its OpenAI connection, limit the model list, and add a tool. You'll also add document search and call Open WebUI's API.

## Demo

The tabs below show Open WebUI 0.14.3 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Tools", "Search"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 replying to a chat prompt with the first 10 prime numbers.

![Open WebUI chat showing Claude Sonnet 5.5 replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/open-webui-neon-ai-gateway/open-webui-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model selector filtered to `5-5`, with `gpt-5-5` from the Responses connection and the Claude models from the Chat Completions connection.

![Open WebUI model selector filtered to 5-5, listing gpt-5-5, claude-opus-5-5, claude-haiku-5-5, and claude-sonnet-5-5 from Neon AI Gateway](https://cdn.neonapi.io/public/guides/open-webui-neon-ai-gateway/open-webui-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Tools** shows Claude Sonnet 5.5 calling a Prime Check tool with native function calling. The chat shows the tool result before the reply.

![Open WebUI chat with a View Result from is_prime block above Claude Sonnet 5.5's answer about whether 91 is prime](https://cdn.neonapi.io/public/guides/open-webui-neon-ai-gateway/open-webui-neon-ai-gateway-tools.png)

</TabItem>

<TabItem>

**Search** shows a chat with a sample file attached. Open WebUI embeds the file with `qwen3-embedding-0-6b` through the gateway, and the answer uses the file's text.

![Open WebUI chat with rag-sample.txt attached, a Searched chat files step, and the answer BLUE-HERON-7](https://cdn.neonapi.io/public/guides/open-webui-neon-ai-gateway/open-webui-neon-ai-gateway-rag.png)

</TabItem>

</Tabs>

## How Open WebUI uses the gateway

Open WebUI keeps the Neon token from the `OPENAI_API_KEYS` environment variable in its saved connection settings. For each chat, it sends the request and its tool definitions to the endpoint of the connection that the model belongs to. When the model asks for a tool, Open WebUI runs it inside the container and sends the result in the next request. Uploaded files are embedded through the gateway's embeddings endpoint:

<InlineSvg src="/docs/guides/open-webui-neon-ai-gateway/open-webui-neon-ai-gateway-flow.svg" title="Open WebUI runs in a Docker container. Its OpenAI connection reads the Neon AI Gateway token from an environment variable set at first start. Open WebUI sends chat requests, with its tools, to your branch's gateway host: Claude, Gemini, Kimi, and other chat models to /v1/chat/completions, GPT models to /openai/v1/responses, and RAG embeddings to /v1/embeddings. The gateway streams the reply back. When the reply is a tool call, Open WebUI runs the tool in its own process and sends the result in the next request." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), with the Open WebUI image from [GitHub Container Registry](https://github.com/open-webui/open-webui/pkgs/container/open-webui). The steps below use `ghcr.io/open-webui/open-webui:v0.14.3`. Run `docker --version` to check the Docker version you have.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir open-webui-neon && cd open-webui-neon
neon link --project-name open-webui --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Open WebUI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `open-webui` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name open-webui -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name open-webui -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Open WebUI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           open-webui (square-queen-26402038)
Branch            main (br-summer-block-boo83epl)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-summer-block-boo83epl-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Open WebUI needs two connections, one for Chat Completions and one for Responses. Each connection takes the base URL with the path of its endpoint:

| API              | Connection URL            | Used for                                        |
| ---------------- | ------------------------- | ----------------------------------------------- |
| Chat Completions | `base_url` + `/v1`        | Claude, Gemini, Kimi, and the other chat models |
| OpenAI Responses | `base_url` + `/openai/v1` | GPT models                                      |

## Start Open WebUI

The script below reads the token from your keychain on macOS, or from `~/.neon-ai-gateway-token` on Linux and WSL. It writes the settings to a temporary env file and starts the container with a named volume for Open WebUI's data. Save it as `run-open-webui.sh`, with your own `base_url`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="run-open-webui.sh" showLineNumbers
#!/bin/sh
set -eu
TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
BASE="https://br-summer-block-boo83epl-api.ai.c-11.us-east-2.aws.neon.tech"
ENV_FILE="$(mktemp)"
trap 'rm -f "$ENV_FILE"' EXIT
(umask 077; cat > "$ENV_FILE" <<EOF
OPENAI_API_BASE_URLS=$BASE/v1;$BASE/openai/v1
OPENAI_API_KEYS=$TOKEN;$TOKEN
OPENAI_API_CONFIGS={"0":{"enable":true,"model_ids":["claude-sonnet-5-5","claude-haiku-5-5","claude-opus-5-5","gemini-3-8-flash","gemini-3-1-pro","kimi-k3","glm-5-3","qwen35-122b-a10b","grok-4-7","llama-4-maverick","gpt-oss-120b"]},"1":{"enable":true,"api_type":"responses","model_ids":["gpt-5-5","gpt-6-1-sol"]}}
ENABLE_OLLAMA_API=false
ENABLE_API_KEYS=true
WEBUI_SECRET_KEY=$(openssl rand -hex 32)
EOF
)
docker run -d --name open-webui -p 3000:8080 -v open-webui:/app/backend/data --env-file "$ENV_FILE" \
  ghcr.io/open-webui/open-webui:v0.14.3
```

</TabItem>

<TabItem>

```bash filename="run-open-webui.sh" showLineNumbers
#!/bin/sh
set -eu
TOKEN="$(cat ~/.neon-ai-gateway-token)"
BASE="https://br-summer-block-boo83epl-api.ai.c-11.us-east-2.aws.neon.tech"
ENV_FILE="$(mktemp)"
trap 'rm -f "$ENV_FILE"' EXIT
(umask 077; cat > "$ENV_FILE" <<EOF
OPENAI_API_BASE_URLS=$BASE/v1;$BASE/openai/v1
OPENAI_API_KEYS=$TOKEN;$TOKEN
OPENAI_API_CONFIGS={"0":{"enable":true,"model_ids":["claude-sonnet-5-5","claude-haiku-5-5","claude-opus-5-5","gemini-3-8-flash","gemini-3-1-pro","kimi-k3","glm-5-3","qwen35-122b-a10b","grok-4-7","llama-4-maverick","gpt-oss-120b"]},"1":{"enable":true,"api_type":"responses","model_ids":["gpt-5-5","gpt-6-1-sol"]}}
ENABLE_OLLAMA_API=false
ENABLE_API_KEYS=true
WEBUI_SECRET_KEY=$(openssl rand -hex 32)
EOF
)
docker run -d --name open-webui -p 3000:8080 -v open-webui:/app/backend/data --env-file "$ENV_FILE" \
  ghcr.io/open-webui/open-webui:v0.14.3
```

</TabItem>

</Tabs>

Run it with `sh run-open-webui.sh`, then open `http://localhost:3000`.

In the script:

- `OPENAI_API_BASE_URLS` and `OPENAI_API_KEYS` pair each URL with a key by position. Index `0` is the Chat Completions connection, and index `1` is the Responses connection.
- `OPENAI_API_CONFIGS` sets each connection's allowlist with `model_ids`. Without it, the model selector lists all the models the gateway reports, including embedding and image models. The `api_type` of `responses` sends the GPT connection to `/openai/v1/responses`.
- `ENABLE_OLLAMA_API=false` hides the default Ollama connection, which Open WebUI adds for `localhost:11434`.
- `ENABLE_API_KEYS=true` lets you create Open WebUI API keys for the [API section](#call-the-open-webui-api) below.
- `WEBUI_SECRET_KEY` signs Open WebUI's login tokens. According to Open WebUI's [environment variable reference](https://docs.openwebui.com/reference/env-configuration), a changed key signs out all users.

Open WebUI has no separate Anthropic connection, so you add Claude through an OpenAI-compatible connection, as [its Anthropic guide](https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-anthropic) describes.

Open `http://localhost:3000` and create the first account, which becomes the administrator. An administrator can change the connections, so use an account that only you control.

## Choose the models

Open WebUI reads the allowlist you set in `OPENAI_API_CONFIGS` when it starts. To change the list later, open **Admin Settings** > **Connections**, click the gear icon on a connection, and expand **Advanced** to edit **Model IDs**.

These model families work for chat through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Connection type  | Endpoint               |
| ------------------------------------------------- | ---------------- | ---------------------- |
| Claude                                            | Chat Completions | `/v1/chat/completions` |
| GPT                                               | Responses        | `/openai/v1/responses` |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | Chat Completions | `/v1/chat/completions` |

To add a model, add its ID to the `model_ids` list of the matching connection in `OPENAI_API_CONFIGS`, or add it under **Model IDs** in the admin connection. Per-model values such as context window and prices are in the [model catalog](/docs/ai-gateway/overview#available-models) and in [`models.json`](https://neon.com/models.json), which also lists the output limits and reasoning levels.

## Check the connection

Open a new chat, pick `claude-sonnet-5-5` in the model selector, and send this prompt:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  open-webui                         user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

</Steps>

## Add a tool with native function calling

Open WebUI runs tools as Python code inside its container. Create a small tool that checks whether a number is prime. Open **Workspace** > **Tools**, click the menu button next to **Create**, and choose **Create**. Paste the code below into the editor. The form fills **Tool Name** and **Tool ID** from the docstring. Click **Save & Create**, then click **Confirm** in the warning dialog:

```python filename="Prime Check tool" showLineNumbers
"""
title: Prime Check
description: Checks whether a whole number is prime.
"""


class Tools:
    def __init__(self):
        pass

    def is_prime(self, n: int) -> str:
        """
        Check whether a whole number is prime.
        :param n: The whole number to check.
        :return: A sentence that says whether n is prime, and its smallest divisor if it is not.
        """
        if n < 2:
            return f"{n} is not prime."
        i = 2
        while i * i <= n:
            if n % i == 0:
                return f"{n} is not prime. It divides by {i}."
            i += 1
        return f"{n} is prime."
```

Then create a model based on `claude-sonnet-5-5` that uses the tool and native function calling. Open **Workspace** > **Models**, create the model the same way, enter a **Model Name** and a **Model ID**, then pick `claude-sonnet-5-5` under **Base Model (From)**. Expand **Advanced Params** and set **Function Calling** to **Native**. Under **Tools**, select **Prime Check** and click **Done**, then click **Save & Create**.

Start a chat with that model and ask it to check a number, and the chat shows a **View Result from is_prime** block above the reply. Open WebUI sends the tool definitions with each request, which lets the model call the tool when it needs to.

## Search documents with Neon embeddings

Open WebUI can embed uploaded files with an OpenAI-compatible embeddings endpoint. Add these lines to the heredoc in `run-open-webui.sh`, after `WEBUI_SECRET_KEY`. The script already sets `$BASE` and `$TOKEN`:

```text filename="Extra env lines"
RAG_EMBEDDING_ENGINE=openai
RAG_OPENAI_API_BASE_URL=$BASE/v1
RAG_OPENAI_API_KEY=$TOKEN
RAG_EMBEDDING_MODEL=qwen3-embedding-0-6b
```

The gateway returns 1024-dimensional vectors for `qwen3-embedding-0-6b`, as the [embeddings reference](/docs/ai-gateway/embeddings) describes. To use another embedding model, change `RAG_EMBEDDING_MODEL` to an ID from the same page.

To try it, open a chat and attach a text file with the paperclip control, then ask a question that the file answers. The reply uses the file, and the chat shows **Searched chat files** above it.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `open-webui` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token where your script reads it:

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

Open WebUI saves the connection's key in its database on the first start. Changing `OPENAI_API_KEYS` and restarting the container doesn't change the saved key, so the old token keeps failing after the restart. To use the new token, open **Admin Settings** > **Connections**, click the gear icon on each gateway connection, paste the new token into **API Key**, and save. The next chat uses the new token without a restart.

A chat that still uses the old token shows this error:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop Open WebUI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same error. To connect again, create a new credential as in [Create a credential for Open WebUI](#create-a-credential-for-open-webui), then paste it into the admin connections.

## Call the Open WebUI API

Open WebUI runs its own chat API at `/api/chat/completions`, so scripts can use the same models and connections as the browser. Create an API key in **Settings** > **Profile**. Scroll to **API keys**, click **Show** next to **Secrets**, open the **More** menu on the **API Key** row, and choose **Create new key**. Open WebUI confirms with an **API Key created.** message, and the copy icon on the row copies the key. The key only works while API keys are on, which `ENABLE_API_KEYS=true` sets at the first start.

Save the key in `OPEN_WEBUI_API_KEY`, then send a request with it as a bearer token, using a model ID from the allowlist:

```bash filename="Terminal" shouldWrap
curl -X POST http://localhost:3000/api/chat/completions \
  -H "Authorization: Bearer $OPEN_WEBUI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-5-5",
    "messages": [{"role": "user", "content": "List the first 10 prime numbers. Reply with the list only."}],
    "stream": false
  }'
```

The Neon credential stays in the Open WebUI container, which sends each request to the gateway.

## Usage limits

Each chat sends the conversation so far and the tool definitions, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Open WebUI shows a failed request as an error in the chat, and you can send the message again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the connection. The credential may be revoked or rotated, or the saved key may be older than your env file. Check `neon credentials list -o yaml` for a `revoked_at` field, then paste the current token into **Admin Settings** > **Connections**, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Model not found</summary>

Open WebUI rejects a model ID that isn't in the connection's **Model IDs** list. Add the ID to the connection, copy it from the [model catalog](/docs/ai-gateway/overview#available-models), and save.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use Open WebUI with Neon AI Gateway?">
No. The gateway connection uses your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance. Open WebUI only needs the gateway's base URL and your Neon token.
</FaqItem>

<FaqItem question="Why does the model list show embedding models?">
The gateway's `/v1/models` response includes embedding, image, and other models, and Open WebUI lists all of them unless a connection has a **Model IDs** allowlist. Set `model_ids` in `OPENAI_API_CONFIGS`, or add the IDs under **Model IDs** in the admin connection.
</FaqItem>

<FaqItem question="Can I change the token without restarting the container?">
Yes. Paste the new token into the connection under **Admin Settings** > **Connections**. Changing the env file alone doesn't update a connection that Open WebUI has already saved.
</FaqItem>

<FaqItem question="Can Open WebUI store its data in Postgres?">
This guide uses Open WebUI's default SQLite database in the container volume. According to Open WebUI's [environment variable reference](https://docs.openwebui.com/reference/env-configuration), setting `DATABASE_URL` to a Postgres URL stores the data in Postgres instead.
</FaqItem>

<FaqItem question="Does Open WebUI send my chats to the gateway?">
Open WebUI sends each chat request, with the conversation so far and the tool definitions, to the gateway endpoint of the model. It also sends uploaded file text to the embeddings endpoint when you use document search. For how the gateway handles that data, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [embeddings](/docs/ai-gateway/embeddings) references.
- For Open WebUI's connection settings and environment variables, see the [Open WebUI documentation](https://docs.openwebui.com/).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
