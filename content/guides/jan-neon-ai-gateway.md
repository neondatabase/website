---
title: Use Jan with Neon AI Gateway
subtitle: Add Neon AI Gateway to Jan as a custom OpenAI-compatible provider, chat with Kimi, GLM, Qwen, Grok, and gpt-oss models, and use MCP tools with kimi-k3, all through one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T11:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Jan](https://jan.ai/) is an open-source desktop chat app that runs models on your computer and connects to remote providers, and its [custom endpoint documentation](https://jan.ai/docs/desktop/remote-models/custom-endpoint) covers adding any OpenAI-compatible endpoint.

[Neon AI Gateway](/docs/ai-gateway/overview) has a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and a model list at `/v1/models`, so one custom provider covers the models the gateway lists. Jan's MCP support lets the model call tools from a local server.

One Neon credential covers the models. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a custom provider in Jan, check the connection with a chat reply, and turn on tool calls for a model. You'll also connect an MCP server and rotate the credential.

## Demo

The tabs below show Jan 0.8.8 running through the gateway on Linux.

<Tabs labels={["Session", "Provider", "Models", "Tool call"]}>

<TabItem>

**Session** shows Kimi K3 replying to a prompt with the first 10 prime numbers.

![Jan chat with kimi-k3 replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/jan-neon-ai-gateway/jan-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Provider** shows the Neon AI Gateway provider with its base URL and an API key that Jan masks.

![Jan provider settings for Neon AI Gateway with the base URL ending in /v1 and a masked API key](https://cdn.neonapi.io/public/guides/jan-neon-ai-gateway/jan-neon-ai-gateway-provider.png)

</TabItem>

<TabItem>

**Models** shows the model picker in a chat, filtered to `kimi`. Each model from the gateway appears under the Neon AI Gateway header, and the wrench icon marks a model with tool calls turned on.

![Jan model picker filtered to kimi, listing kimi-k3, kimi-k3-1-pro, and kimi-k3-1-pro-fast under Neon AI Gateway](https://cdn.neonapi.io/public/guides/jan-neon-ai-gateway/jan-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Tool call** shows kimi-k3 calling the echo tool from the MCP server and replying with its result.

![Jan chat with kimi-k3 calling the echo tool and replying with Echo: gateway tools work](https://cdn.neonapi.io/public/guides/jan-neon-ai-gateway/jan-neon-ai-gateway-tool-result.png)

</TabItem>

</Tabs>

## How Jan uses the gateway

Jan stores the base URL and the Neon token for the gateway in its provider settings. When you open a chat, Jan fetches the model list from the base URL and sends each chat request to the same base URL with the selected model. When the model asks for a tool, Jan runs it through the MCP server on your machine and returns the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/jan-neon-ai-gateway/jan-neon-ai-gateway-flow.svg" title="Jan on your computer reads the Neon AI Gateway base URL and a Neon token from its provider settings. Jan sends each chat request with its tool definitions to your branch's gateway host, which serves the Chat Completions endpoint. The gateway streams the reply back to Jan. When the model calls a tool, Jan runs the tool through a local MCP server and sends the result in the next request." />

## Prerequisites

- [Jan](https://jan.ai/download) for Linux. Jan's [Linux installation guide](https://jan.ai/docs/desktop/install/linux) recommends Flatpak, and it also documents a `.deb` package and an AppImage. Jan's Linux guide lists AVX2 CPU support and 8 GB of memory as minimums.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- [Node.js](https://nodejs.org/), for the MCP server in the last steps

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir jan-neon && cd jan-neon
neon link --project-name jan --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Jan

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `jan` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name jan -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name jan -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A `Default AI gateway credential` comes with each new project. A separate credential for Jan lets you rotate or revoke it without affecting the default one or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           jan (hidden-cherry-27865205)
Branch            main (br-green-unit-bolxyx3q)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-green-unit-bolxyx3q-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

## Add the gateway as a provider

Open **Settings** in the sidebar, then open **Model Providers** and click **Add Provider** in the top bar. Jan opens the **Add Custom Provider** dialog.

Enter `Neon AI Gateway` in the provider name field and keep **API format** set to **OpenAI-compatible**. In **Base URL**, enter the `base_url` value with `/v1` added, and in **API key**, paste the token. To print the token, run `security find-generic-password -s neon-ai-gateway -w` on macOS, or `cat ~/.neon-ai-gateway-token` on Linux and WSL.

Click **Create**. Jan opens the provider page with the base URL and the key masked, as in the [Provider](#demo) tab.

## Fetch the models

On the provider page, click the refresh icon at the top of the **Models** section. Jan loads the models from the gateway's `/v1/models` path and lists them under the provider.

## Check the connection

Open a new chat, click the model selector at the top, and search for `kimi-k3`. Pick `kimi-k3` under **Neon AI Gateway**, then send this prompt:

```text shouldWrap
Reply with the first 10 prime numbers, separated by commas. Only the list.
```

The reply is `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  jan                                user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

These model families work in Jan through the gateway with Jan's default request settings. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Provider        | Endpoint         |
| ---------------------------------- | --------------- | ---------------- |
| Kimi, GLM, Qwen, Grok, and gpt-oss | Neon AI Gateway | Chat Completions |

To use a model from the list, pick it in the model selector. Jan keeps one provider for all of them, so you don't add a second provider for each family. Per-model values, such as limits, prices, and reasoning levels, are in [`models.json`](https://neon.com/models.json).

## Turn on tool calls

Jan doesn't detect tool support on a custom provider, so turn it on per model. Open the provider page, click the pencil icon next to `kimi-k3` in the **Models** list, turn on **Tools** under **Capabilities**, and click **Save Changes**. The model shows a wrench icon in the list and in the picker, as in the [Models](#demo) tab.

Tool calls need a tool source, and the example below uses the MCP test server from the Model Context Protocol project. Install it with npm:

```bash filename="Terminal"
npm i -g @modelcontextprotocol/server-everything
```

In **Settings**, open **MCP Servers** and click **Add MCP Server**. Enter `Everything` as the server name, keep **Transport Type** set to **STDIO**, and enter `mcp-server-everything` as the command. Click **Save**. The server shows a green dot when Jan connects to it.

Open a new chat with `kimi-k3` and send this prompt:

```text shouldWrap
Use the echo tool to repeat the text: gateway tools work.
```

Jan asks you to approve the tool call before it runs, and the approval card shows the parameters. Click **Allow Once**. After the tool runs, the model's reply includes the echoed text, as in the [Tool call](#demo) tab.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `jan` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token where you keep it:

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

Then open the **Neon AI Gateway** provider in Jan and paste the new token into the API key field.

To stop Jan from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, a chat shows the error from the gateway, as described in [Troubleshooting](#troubleshooting). To connect again, create a new credential as in [Create a credential for Jan](#create-a-credential-for-jan), then paste it into the provider's API key.

</Steps>

## Usage limits

Each chat request includes the conversation so far, and tool results add to it. A long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the provider. The credential may be revoked or rotated, or the provider may still hold an old key. Run `neon credentials list -o yaml` to check the `jan` credential for a `revoked_at` field, then paste a current token into the provider's API key as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Jan account to use Neon AI Gateway?">
No. The gateway bills the requests to your AI Gateway prepaid balance. Jan only needs the base URL and your Neon token.
</FaqItem>

<FaqItem question="Why do I need to turn on Tools for each model?">
Jan can't detect a custom provider's capabilities on its own. Turn on **Tools** for each model that should call tools, as described in [Turn on tool calls](#turn-on-tool-calls).
</FaqItem>

<FaqItem question="Where does Jan show the models from the gateway?">
Jan lists the gateway's models under the **Neon AI Gateway** provider and in the model selector. Click the refresh icon in the **Models** section to load the list again.
</FaqItem>

<FaqItem question="Can I use one credential for Jan and my apps?">
You can, but a separate credential lets you rotate or revoke the Jan key without changing your apps. Create one as in [Create a credential for Jan](#create-a-credential-for-jan).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoint this guide uses, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- For Jan's provider and MCP settings, see the [Jan custom endpoint documentation](https://jan.ai/docs/desktop/remote-models/custom-endpoint) and the [MCP documentation](https://jan.ai/docs/desktop/mcp).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
