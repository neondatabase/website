---
title: Use SillyTavern with Neon AI Gateway
subtitle: Connect SillyTavern's Custom, Claude, and OpenAI sources to Neon AI Gateway's Chat Completions and Anthropic Messages endpoints, and chat with Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:45:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[SillyTavern](https://docs.sillytavern.app) is a self-hosted chat front end for characters and roleplay. You run it in Docker and open it in your browser, and it keeps your characters, chats, and API keys on your server.

SillyTavern reads its models from chat completion sources. Its Custom (OpenAI-compatible) source sends requests to any server that speaks the Chat Completions API. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). SillyTavern sends Claude to Anthropic Messages when you choose the Claude source. The other chat models in this guide go through Chat Completions.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run SillyTavern in Docker, connect it to the gateway, and chat with a character. You'll also set sampler settings for each model family, turn on function calling, and route Claude through the Anthropic endpoint.

## Demo

The tabs below show SillyTavern 1.20.1 running through the gateway on Linux.

<Tabs labels={["Chat", "Connection", "Models"]}>

<TabItem>

**Chat** shows Seraphina, the sample character, answering a prompt with the first 10 prime numbers. The reply comes from Claude Sonnet 5.5 through the Custom source.

![SillyTavern chat with the sample character Seraphina replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/sillytavern-neon-ai-gateway/sillytavern-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Connection** shows the API Connections panel with the Custom (OpenAI-compatible) source, the gateway endpoint, and the saved key. The endpoint is blurred in this screenshot.

![SillyTavern API Connections panel with Chat Completion set to Custom (OpenAI-compatible), a blurred endpoint, and a saved API key](https://cdn.neonapi.io/public/guides/sillytavern-neon-ai-gateway/sillytavern-neon-ai-gateway-api-connections.png)

</TabItem>

<TabItem>

**Models** shows the Available Models list, which SillyTavern fills from the gateway's `/v1/models` response.

![SillyTavern Available Models list showing model IDs from Neon AI Gateway, including Claude models and the bge-large-en embedding model](https://cdn.neonapi.io/public/guides/sillytavern-neon-ai-gateway/sillytavern-neon-ai-gateway-model-picker.png)

</TabItem>

</Tabs>

## How SillyTavern uses the gateway

SillyTavern keeps the gateway URL and the token in its connection settings. For each message, SillyTavern builds the prompt from the character card, the chat history, and your preset, then sends it to the gateway endpoint of the chosen source. The gateway streams the reply back into the chat. The gateway only receives model requests:

<InlineSvg src="/docs/guides/sillytavern-neon-ai-gateway/sillytavern-neon-ai-gateway-flow.svg" title="Flow diagram of SillyTavern sending requests through Neon AI Gateway to the Anthropic Messages and Chat Completions endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), with the SillyTavern image from [GitHub Container Registry](https://github.com/SillyTavern/SillyTavern/pkgs/container/sillytavern). The steps below use `ghcr.io/sillytavern/sillytavern:latest`, which is version 1.20.1 at the time of writing.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a folder for this setup, and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir sillytavern-neon && cd sillytavern-neon
neon link --project-name sillytavern --region-id aws-us-east-2
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
```

`neon link` writes a `.neon` file, so later commands know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for SillyTavern

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `sillytavern` and write its token to a file that only your user can read, so the token doesn't appear in your terminal:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name sillytavern -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

SillyTavern has no environment variable for this token, so you paste it into the app in the step below. A separate credential for SillyTavern lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get.

## Get the gateway URL

Write your branch's gateway host to `.env` with the Neon CLI:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
```

Open `.env` and copy the value of `NEON_AI_GATEWAY_BASE_URL`. It looks like this, with your own branch host:

```text
NEON_AI_GATEWAY_BASE_URL=https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech
```

SillyTavern needs the base URL with `/v1` added at the end, so the Custom endpoint is `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech/v1`.

## Run SillyTavern in Docker

Create two folders for SillyTavern's configuration and data, then start the container. The data folder holds your characters, chats, and the `secrets.json` file with the API key:

```bash filename="Terminal"
mkdir -p config data
docker run -d --name sillytavern -p 8000:8000 \
  -v "$PWD/config:/home/node/app/config:rw" \
  -v "$PWD/data:/home/node/app/data:rw" \
  ghcr.io/sillytavern/sillytavern:latest
```

The container listens on port 8000 inside, and `-p 8000:8000` publishes it on the same port on your machine. Wait a few seconds, then open `http://localhost:8000`. The first start copies the default content into the data folder, which can take a moment.

On the welcome screen, keep the default persona name and click **Save**.

## Connect SillyTavern to the gateway

Click the plug icon at the top of the page to open **API Connections**, then set these fields:

1. Set **API** to **Chat Completion**.
2. Set **Chat Completion Source** to **Custom (OpenAI-compatible)**.
3. Paste the Custom endpoint from the previous step into **Custom Endpoint (Base URL)**.
4. Paste the token from `~/.neon-ai-gateway-token` into **Custom API Key**. Open the file with `cat` and copy the value, or paste it from your clipboard.
5. Click **Connect**.

After you click **Connect**, the key field shows **Key saved**, and the status below the buttons turns to **Valid**. SillyTavern then loads the **Available Models** list.

SillyTavern calls `GET /v1/models` on your endpoint with the token, so the list comes from the gateway. The list also includes embedding models, such as `bge-large-en`. Pick a chat model from the list, and check its ID against the [model catalog](/docs/ai-gateway/overview#available-models) before you use it.

Turn on **Auto-connect to Last Server** to connect when the page opens.

## Check the connection

Pick `claude-sonnet-5-5` in **Available Models**, then open **Character Management**, click **Seraphina**, and send this message:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29, as in the [Chat](#demo) tab. To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-28T13:00:00Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-28T13:00:00Z
nak_live_...                               sillytavern                        user            ai_gateway:invoke            2026-12-28T13:10:00Z
```

## Choose a model

These model families work for chat through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models) and pick it in **Available Models**:

| Models                                            | SillyTavern source                                         | Endpoint                                            |
| ------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------- |
| Claude                                            | Custom (OpenAI-compatible), or Claude with a reverse proxy | `/v1/chat/completions`, or `/anthropic/v1/messages` |
| GPT                                               | Custom (OpenAI-compatible), or OpenAI with a reverse proxy | `/v1/chat/completions`                              |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | Custom (OpenAI-compatible)                                 | `/v1/chat/completions`                              |

To use a model that isn't in the list, type its ID into **Enter a Model ID** above **Available Models**. Per-model values, such as the context window and prices, are in the [model catalog](/docs/ai-gateway/overview#available-models). Output limits and reasoning levels are in [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `sillytavern` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to the same file:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

SillyTavern keeps the key it saved, so the old token keeps failing until you update the key. Open **API Connections**, paste the new token into **Custom API Key**, and click **Connect**. Until then, the Custom source fails with this error from the gateway:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop SillyTavern from calling models, revoke the credential. If your account has more than one organization, add `--project-id <project-id>`:

```bash filename="Terminal"
neon credentials revoke <token-id> --project-id <project-id>
```

A revoked token returns the same error. The **Available Models** list stays empty until you create a new credential and paste it into the key field.

</Steps>

## Chat with a character

SillyTavern's chats are built around characters. Each character card holds a description, a greeting, and optional lorebooks. The sample character Seraphina comes with SillyTavern. To add your own, open **Character Management** and import a character card file. The character's description and greeting go into the prompt with each message, so a long card adds to the tokens each request sends.

A long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits) sooner, so start a new chat with **Options** > **Start new chat** when a conversation gets long.

## Set presets and sampler settings

SillyTavern's **AI Response Configuration** panel sets the response length, the temperature, the top-p and top-k samplers, and the penalties. Some models reject sampler fields, so set these per family:

| Models       | Settings in AI Response Configuration                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude       | None. For Claude IDs such as `claude-sonnet-5-5`, SillyTavern sends only the messages, the model ID, the response length, and the stream flag. |
| GPT-5.5      | Keep Temperature at 1, keep Top P at its default, keep both penalties at 0, and don't set Top K.                                               |
| Kimi K3      | Keep both penalties at 0.                                                                                                                      |
| Qwen3.5 122B | Don't set Seed.                                                                                                                                |

Gemini models accept one system message per request. Set **Prompt Post-Processing** to **Merge consecutive roles (no tools)**, or to **Merge consecutive roles (with tools)** when you use function calling. Without a merge option, the request fails.

## Call a tool with function calling

SillyTavern can register tools that the model calls during a reply. Turn on **Enable function calling** in the **AI Response Configuration** panel, and set **Prompt Post-Processing** to **Merge consecutive roles (with tools)**.

Register a tool with the `/tools-register` slash command. The command takes a JSON schema for the arguments and a closure that runs when the model calls the tool. This example registers a tool that returns a fixed build code. Paste it into the chat box and press **Enter**. The `/let` line stores the schema, and the `||` separator runs the registration after it:

```text filename="Chat box" shouldWrap
/let key=schema {"type":"object","properties":{},"required":[]}
||
/tools-register name=get_build_code displayName="Build code" description="Returns the build code for this chat session. Call it when the user asks for the build code." parameters={{var::schema}} {: /echo BLUE-HERON-7 :}
```

Then ask for the code:

```text shouldWrap
Use the get_build_code tool and reply with the build code it returns.
```

The reply states the code, and SillyTavern saves the call with the message. SillyTavern sends the tool definition with the request, and the model returns the call. SillyTavern runs the closure and sends the result in the next request.

Tool calls worked through the gateway for Claude Sonnet 5.5, GPT-5.5, Gemini 3.1 Pro, and Kimi K3.

## Connect Claude through the Anthropic endpoint

The Custom source works for Claude through Chat Completions. The Claude source uses the Anthropic Messages format instead. To use it, open **API Connections**, set **Chat Completion Source** to **Claude**, and open the **Reverse Proxy** section. Set the proxy URL to your gateway host with `/anthropic/v1` at the end, and paste the token into **Proxy Password**:

```text
https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech/anthropic/v1
```

SillyTavern shows a **Connecting To Proxy** dialog the first time you use a new proxy URL. Check the URL, then click **Yes**. The Claude source sends each request to the URL plus `/messages`, and it sends the token in the `x-api-key` header, which the gateway accepts.

## Connect GPT through the OpenAI source

In this setup, the OpenAI source sends GPT requests to `/v1/chat/completions`.

Set **Chat Completion Source** to **OpenAI**, open **Reverse Proxy**, paste the gateway URL with `/v1` at the end into **Proxy Server URL**, and paste the token into **Proxy Password**. Leave **OpenAI API key** empty.

The OpenAI model list uses OpenAI's own names, such as `gpt-5.5`, with a dot. The gateway uses names with hyphens, such as `gpt-5-5`, so a dotted name returns `unknown model`. Turn on **Show "External" models (provided by API)** under the model list to add the gateway's IDs under an **External** group, then pick `gpt-5-5` or `gpt-6-sol` from that group.

## Usage limits

A request that hits an AI Gateway usage limit fails, and SillyTavern shows the failed request as an error. The gateway also returns a `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the connection. The token may be rotated or revoked. Check the token ID with `neon credentials list`, then paste the current token into **API Connections** and click **Connect**. See [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>ai gateway upstream model rejected the request: Gemini models only support one system prompt.</summary>

Set **Prompt Post-Processing** to a merge option, as described in [Set presets and sampler settings](#set-presets-and-sampler-settings).

</details>

<details>
<summary>unknown model "gpt-5.5"</summary>

The OpenAI source sent the dotted name from its own list. Turn on **Show "External" models (provided by API)** and pick the hyphenated ID, such as `gpt-5-5`, from the External group.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use SillyTavern with Neon AI Gateway?">
No. The Custom source sends requests with your Neon token, and the gateway bills them to your AI Gateway prepaid balance. The Claude and OpenAI sources use the same token through the reverse proxy fields.
</FaqItem>

<FaqItem question="Where does SillyTavern store the gateway token?">
SillyTavern saves the key in plain text in `data/default-user/secrets.json`, inside the data folder you mounted at `/home/node/app/data`. Anyone who can read that folder, or a copy of it, can read the token. On a shared machine, limit access to that folder, and rotate or revoke the credential if the file is exposed.
</FaqItem>

<FaqItem question="Why does the model list show embedding models?">
The gateway's `/v1/models` response includes embedding models, and SillyTavern lists the models in that response. An embedding model doesn't answer chat messages.
</FaqItem>

<FaqItem question="Does SillyTavern send my chats to the gateway?">
Yes. SillyTavern sends each chat request, with the character card and the chat history, to the gateway endpoint of the model you chose. For how the gateway processes that data, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) references.
- For SillyTavern's connection settings and features, see the [SillyTavern documentation](https://docs.sillytavern.app).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
