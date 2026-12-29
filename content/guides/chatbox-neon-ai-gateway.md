---
title: Use Chatbox with Neon AI Gateway
subtitle: Add Neon AI Gateway to Chatbox as a custom provider, chat with Claude, GPT, Kimi, Gemini, and GLM through its Chat Completions, OpenAI Responses, and Anthropic Messages endpoints, and use one Neon credential for all of them.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T19:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Chatbox](https://chatboxai.app/) is a desktop chat client that sends each chat request to the endpoint of the model provider you add in its settings.

[Neon AI Gateway](/docs/ai-gateway/overview) has a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), and you set the API format for each model. Claude models can use Anthropic Messages, GPT models can use Responses, and the other models can use Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a provider, check the connection, and choose a model for each API format. You'll also learn where Chatbox keeps the key, and how to rotate or revoke the credential.

## Demo

The tabs below show Chatbox 1.25.1 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Endpoints", "Model settings"]}>

<TabItem>

**Session** shows Chatbox replying to a prompt from Claude Sonnet 5.5 through Neon AI Gateway.

![Chatbox chat reply from Claude Sonnet 5.5 through Neon AI Gateway, listing the first 10 prime numbers](https://cdn.neonapi.io/public/guides/chatbox-neon-ai-gateway/chatbox-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the Models dialog after you click **Fetch** and search for `embedding`. Qwen3 Embedding 0.6B has the EMBEDDING badge.

![Chatbox Models dialog searched for embedding, showing Qwen3 Embedding 0.6B with the EMBEDDING badge](https://cdn.neonapi.io/public/guides/chatbox-neon-ai-gateway/chatbox-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Endpoints** shows the Neon AI Gateway provider with the Claude and OpenAI Responses endpoints added next to the default Chat Completions host.

![Chatbox Neon AI Gateway provider settings with an OpenAI Responses endpoint and a Claude endpoint, each with its own host](https://cdn.neonapi.io/public/guides/chatbox-neon-ai-gateway/chatbox-neon-ai-gateway-endpoints.png)

</TabItem>

<TabItem>

**Model settings** shows the Edit Model dialog for Claude Haiku 5.5, with the API Mode set to Claude and the Vision and Tool use capabilities turned on.

![Chatbox Edit Model dialog for claude-haiku-5-5 with API Mode set to Claude, Vision checked, and Tool use checked](https://cdn.neonapi.io/public/guides/chatbox-neon-ai-gateway/chatbox-neon-ai-gateway-model-edit.png)

</TabItem>

</Tabs>

## How Chatbox uses the gateway

Chatbox stores the gateway host and the API key in its provider settings. It loads the model list from the gateway's `/v1/models` path, and it sends each chat request to the endpoint that the model's API mode selects. The gateway only receives model requests, and Chatbox sends its built-in memory tools with them:

<InlineSvg src="/docs/guides/chatbox-neon-ai-gateway/chatbox-neon-ai-gateway-flow.svg" title="Chatbox on your machine reads the Neon AI Gateway host and a Neon token from its provider settings. Chatbox sends each chat request with its tool definitions to your branch's gateway host. Claude models go to /anthropic/v1/messages, GPT models go to /openai/v1/responses, and Kimi, GLM, and Gemini go to /v1/chat/completions. The gateway streams the reply back to Chatbox." />

## Prerequisites

- [Chatbox](https://chatboxai.app/download), installed from the download page
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir chatbox-neon && cd chatbox-neon
neon link --project-name chatbox --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Chatbox

A Neon AI Gateway credential is a bearer token `nt_live_...` with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `chatbox` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name chatbox -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name chatbox -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A `Default AI gateway credential` comes with each new project. A separate credential for Chatbox lets you rotate or revoke it without affecting the default one or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           chatbox (gentle-frost-03160980)
Branch            main (br-flat-credit-bot2e6wq)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-flat-credit-bot2e6wq-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Chatbox needs a host for each API format. Use these values in the provider settings:

| API format         | Chatbox field                                            | Value                                        |
| ------------------ | -------------------------------------------------------- | -------------------------------------------- |
| Chat Completions   | **API Host**, with **API Path** left empty               | `base_url` + `/v1`                           |
| OpenAI Responses   | **Endpoints for other API formats**, **API Host**        | `base_url` + `/openai/v1`, path `/responses` |
| Anthropic Messages | **Endpoints for other API formats**, **Claude endpoint** | `base_url` + `/anthropic/v1`                 |

## Add the gateway as a provider

Open **Settings**, select **Model Provider**, and click **+ Add**. Search for **Add Custom Provider**, enter a name such as `Neon AI Gateway`, and keep **API Mode** set to **OpenAI API Compatible**. Click **Add**.

In the provider settings, paste the token into **API Key**. To print the token, run `security find-generic-password -s neon-ai-gateway -w` on macOS, or `cat ~/.neon-ai-gateway-token` on Linux and WSL. Set **API Host** to the Chat Completions value from the table above, and leave **API Path** empty. Chatbox adds `/chat/completions` to the host for you.

Click **Fetch** to load the models from the gateway. Chatbox opens a list of them, and you click the plus icon next to each model you want to add. The list also includes embedding models, which the [Models](#demo) tab shows with an EMBEDDING badge.

## Add the Claude and OpenAI Responses endpoints

Add the other two endpoints to the same provider. Open **Endpoints for other API formats**, select **OpenAI Responses**, and set its host to the OpenAI Responses value from the table and its path to `/responses`. Then select **Claude** and set its host to the Anthropic value from the table.

## Check the connection

Open a new chat, select a model from the Neon AI Gateway section of the model picker, and send this prompt:

```text shouldWrap
Reply with the first 10 prime numbers, separated by commas. Only the list.
```

The reply is the list `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Session](#demo) tab, and the reply footer names the provider and the model, for example `Neon AI Gateway (claude-sonnet-5-5)`.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  chatbox                            user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

These model families work in Chatbox through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                | API Mode         | Endpoint           |
| --------------------- | ---------------- | ------------------ |
| Claude                | Claude           | Anthropic Messages |
| GPT                   | OpenAI Responses | OpenAI Responses   |
| Kimi, GLM, and Gemini | OpenAI           | Chat Completions   |

Each model has its own settings. Click the gear icon next to a model in the provider settings to open the Edit Model dialog. Set **API Mode** for the endpoint, and turn on the capabilities the model supports, such as **Vision** or **Tool use**, as in the [Model settings](#demo) tab. A model set to **OpenAI** uses the main host, and a model set to **Claude** uses the Claude endpoint.

To add a model without fetching the list, click **New** under **Model**, enter the model ID from the catalog, and save it.

Chatbox's model search matches model names, not IDs, so search for `Sonnet 5.5` rather than `claude-sonnet-5-5`. A search with no match shows `No models found matching your search`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `chatbox` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and print the new token:

```bash filename="Terminal"
neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}'
```

Paste the new token into **API Key** in the Neon AI Gateway provider settings, and Chatbox saves the key in its settings, so later chat requests use the new token.

To stop Chatbox from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, a chat shows this error:

```text
HTTP error: Unauthorized (401). The API key for your configured Neon AI Gateway API may be invalid, expired, or entered incorrectly. Please check it and configure it again.
```

To connect again, create a new credential as in [Create a credential for Chatbox](#create-a-credential-for-chatbox), and paste its token into **API Key**.

</Steps>

## Where Chatbox keeps the key

On Linux, Chatbox stores its provider settings, including the API key, in `~/.config/xyz.chatboxapp.app/config.json` as plain text, so protect that file the same way you protect your keychain or token file.

## Usage limits

Each chat request includes the messages so far, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>HTTP error: Unauthorized (401). The API key for your configured Neon AI Gateway API may be invalid, expired, or entered incorrectly. Please check it and configure it again.</summary>

The gateway rejected the key. The credential may be revoked, or the **API Key** field may hold an old token. Run `neon credentials list -o yaml` to check for a `revoked_at` field on the `chatbox` credential, and paste a current token into **API Key**, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>No models found matching your search</summary>

Search for part of the model's display name, as described in [Choose a model](#choose-a-model).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Chatbox account to use Neon AI Gateway?">
No. On first launch, choose **Skip guide**, then add the gateway as a custom provider.
</FaqItem>

<FaqItem question="Which endpoint does each model use?">
The API Mode on each model decides the endpoint. Claude models use Anthropic Messages, GPT models use OpenAI Responses, and Kimi, GLM, and Gemini use Chat Completions. The [model table](#choose-a-model) lists the model families that work.
</FaqItem>

<FaqItem question="Why does the model list include embedding models?">
The gateway's `/v1/models` path lists the models that it serves, and Chatbox marks models whose IDs contain `embed` with the EMBEDDING badge. Add the other models for chat.
</FaqItem>

<FaqItem question="Can I use one credential for Chatbox and my apps?">
You can, but a separate credential lets you rotate or revoke the Chatbox key without changing your apps. Create one as in [Create a credential for Chatbox](#create-a-credential-for-chatbox).
</FaqItem>

</Faq>

## Next steps

- [AI Gateway overview](/docs/ai-gateway/overview)
- [Chat Completions endpoint](/docs/ai-gateway/chat-completions)
- [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses)
- [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages)
- [Models reference](/docs/ai-gateway/models)
- [Chatbox](https://chatboxai.app/)
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
