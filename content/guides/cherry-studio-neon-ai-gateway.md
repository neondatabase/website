---
title: Use Cherry Studio with Neon AI Gateway
subtitle: Add Neon AI Gateway to Cherry Studio as a custom provider, route Claude, GPT, and other model families to their endpoints, and use one Neon credential for all of them.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T04:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Cherry Studio](https://github.com/CherryHQ/cherry-studio) is a desktop AI client for Windows, macOS, and Linux that sends each chat request to the endpoint of the model provider you configure.

[Neon AI Gateway](/docs/ai-gateway/overview) provides a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). Cherry Studio picks the endpoint for each model, so Claude models use Anthropic Messages, GPT models use Responses, and the other model families use Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a custom provider, fetch the model list, and set the endpoint for each model. You'll also check the connection, and learn how to rotate or revoke the credential.

## Demo

The tabs below show Cherry Studio 2.2.10 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Endpoints", "Chat protocol"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 replying with the first 10 prime numbers through Neon AI Gateway.

![Cherry Studio chat reply from Claude Sonnet 5.5 through Neon AI Gateway, listing the first 10 prime numbers](https://cdn.neonapi.io/public/guides/cherry-studio-neon-ai-gateway/cherry-studio-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker in the chat composer. The Neon AI Gateway section lists the models that you added to the provider.

![Cherry Studio model picker under Neon AI Gateway, listing Claude Sonnet 5.5, GPT-5.5, and Kimi K3 among other models, with capability badges](https://cdn.neonapi.io/public/guides/cherry-studio-neon-ai-gateway/cherry-studio-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Endpoints** shows the provider form with the OpenAI, Anthropic, and OpenAI Responses base URLs for the branch.

![Cherry Studio Neon AI Gateway provider form with the OpenAI, Anthropic, and OpenAI Responses base URLs](https://cdn.neonapi.io/public/guides/cherry-studio-neon-ai-gateway/cherry-studio-neon-ai-gateway-endpoints.png)

</TabItem>

<TabItem>

**Chat protocol** shows the Edit Model panel for Claude Sonnet 5.5, with the chat protocol set to Anthropic.

![Cherry Studio Edit Model panel for Claude Sonnet 5.5 with the Chat protocol set to Anthropic](https://cdn.neonapi.io/public/guides/cherry-studio-neon-ai-gateway/cherry-studio-neon-ai-gateway-protocol.png)

</TabItem>

</Tabs>

## How Cherry Studio uses the gateway

Cherry Studio keeps the gateway host and the API key in its provider settings. It loads the model list from the gateway's `/v1/models` path. For each chat, it sends the messages and tool definitions to the endpoint that the model's chat protocol selects, and the gateway streams the reply back:

<InlineSvg src="/docs/guides/cherry-studio-neon-ai-gateway/cherry-studio-neon-ai-gateway-flow.svg" title="Cherry Studio on your machine reads the Neon AI Gateway host and a Neon token from its provider settings. Cherry Studio sends each chat request with its tool definitions to your branch's gateway host. Claude models go to /anthropic/v1/messages, GPT models go to /openai/v1/responses, and Kimi, GLM, Qwen, Grok, gpt-oss, and Gemini go to /v1/chat/completions. The gateway streams the reply back to Cherry Studio." />

## Prerequisites

- [Cherry Studio](https://github.com/CherryHQ/cherry-studio/releases), installed from its releases page
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir cherry-studio-neon && cd cherry-studio-neon
neon link --project-name cherry-studio --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Cherry Studio

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `cherry-studio` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name cherry-studio -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name cherry-studio -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Cherry Studio lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           cherry-studio (fancy-unit-06904000)
Branch            main (br-old-hall-boz8h87e)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-old-hall-boz8h87e-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Cherry Studio takes a base URL for each endpoint. Enter these values in the provider settings:

| Chat protocol    | Cherry Studio field                          | Value                     | Request path             |
| ---------------- | -------------------------------------------- | ------------------------- | ------------------------ |
| OpenAI           | **OpenAI**                                   | `base_url` + `/v1`        | `/v1/chat/completions`   |
| Anthropic        | **Anthropic**                                | `base_url` + `/anthropic` | `/anthropic/v1/messages` |
| OpenAI Responses | **OpenAI Responses**, under **More options** | `base_url` + `/openai/v1` | `/openai/v1/responses`   |

Each field shows the request path, so you can check it against this table.

## Add the gateway as a provider

Open **Settings** and select **Model Provider**, then click **Add Provider** at the bottom of the list. Choose **Add Custom Provider**, then enter `Neon AI Gateway` as the **Provider Name**.

Paste the token into **API Key**. To print the token, run `security find-generic-password -s neon-ai-gateway -w` on macOS, or `cat ~/.neon-ai-gateway-token` on Linux and WSL. Enter the **OpenAI** and **Anthropic** base URLs from the table, then expand **More options** and enter the **OpenAI Responses** base URL. Click **Add**.

## Fetch the models

On the provider page, click **Sync models**, and Cherry Studio opens **Choose models**, which lists the models from the gateway's `/v1/models` path. Search for a model, tick its checkbox, and click **Add selected models**.

## Set the chat protocol for each model

Each model has its own endpoint. Click the gear icon next to a model on the provider page, and set **Chat protocol** in the Edit Model panel to the endpoint for that model's family.

These model families work in Cherry Studio through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | Chat protocol    | Endpoint                 |
| ------------------------------------------ | ---------------- | ------------------------ |
| Claude                                     | Anthropic        | `/anthropic/v1/messages` |
| GPT                                        | OpenAI Responses | `/openai/v1/responses`   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | OpenAI           | `/v1/chat/completions`   |

Set the protocol to **OpenAI** for any other model that you add. Per-model values, such as limits, prices, and reasoning levels, are in [`models.json`](https://neon.com/models.json).

## Check the connection

Open a new chat with the **Cherie** assistant, select `Claude Sonnet 5.5` in the model picker at the bottom of the window, and send this prompt:

```text shouldWrap
Reply with the first 10 prime numbers, separated by commas. Only the list.
```

The reply is the list `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  cherry-studio                      user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `cherry-studio` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and print the new token:

```bash filename="Terminal"
neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}'
```

Paste the new token into **API Key** on the Neon AI Gateway provider page.

To stop Cherry Studio from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, chat requests fail with a `401` from the gateway. To connect again, create a new credential as in [Create a credential for Cherry Studio](#create-a-credential-for-cherry-studio), and paste its token into **API Key**.

</Steps>

## Tool calls and approvals

A Claude model can ask to run a shell command during a reply. When it does, Cherry Studio shows an **Approval required** panel, and you choose whether to allow the call.

## Where Cherry Studio keeps the key

On Linux, Cherry Studio stores provider API keys in plain text in `Data/cherrystudio.sqlite`, inside its data folder at `~/.config/CherryStudio`. Protect that folder the same way you protect your keychain or token file.

## Usage limits

Each chat request includes the conversation so far, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Cherry Studio account to use Neon AI Gateway?">
No. On the welcome screen, choose **Set up another provider**. Signing in with a CherryIN account is optional.
</FaqItem>

<FaqItem question="Do I need to set the chat protocol for each model I add?">
Yes, for the models you add. Cherry Studio uses the **OpenAI** protocol when none is set, so set **Anthropic** for Claude models and **OpenAI Responses** for GPT models. The other families in the table work with the default.
</FaqItem>

<FaqItem question="Where does Cherry Studio keep my conversations?">
Cherry Studio's [README](https://github.com/CherryHQ/cherry-studio) says it keeps conversation history and knowledge bases on your device.
</FaqItem>

<FaqItem question="Can I use one credential for Cherry Studio and my apps?">
You can, but a separate credential lets you rotate or revoke the Cherry Studio key without changing your apps. Create one as in [Create a credential for Cherry Studio](#create-a-credential-for-cherry-studio).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) references.
- For Cherry Studio's providers, assistants, and settings, see the [Cherry Studio repository](https://github.com/CherryHQ/cherry-studio).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
