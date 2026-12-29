---
title: Use ProxyAI with Neon AI Gateway
subtitle: Connect ProxyAI, a JetBrains plugin formerly called CodeGPT, to Neon AI Gateway's Chat Completions endpoint, run Claude, GPT, and other models in Chat and Agent tabs, and use one credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T06:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[ProxyAI](https://tryproxy.io), formerly CodeGPT, is an AI assistant plugin for JetBrains IDEs, such as IntelliJ IDEA. It includes a Chat tab, an Agent tab that edits files and runs commands, and a Custom OpenAI provider for endpoints that speak the OpenAI Chat Completions API.

ProxyAI reads its providers from the IDE settings. The Custom OpenAI provider sends each chat and agent request to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) of [Neon AI Gateway](/docs/ai-gateway/overview), which routes each model to its provider.

One Neon credential covers the models in this guide. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway to ProxyAI as a Custom OpenAI provider. You'll also choose a model, use the Chat and Agent tabs, and find the settings files.

## Demo

The tabs below show ProxyAI on IntelliJ IDEA 2026.1.3 and the ProxyAI 3.8.1 plugin using the gateway on Linux.

<Tabs labels={["Agent", "Agent with GPT", "Models", "Chat", "Settings"]}>

<TabItem>

**Agent** shows the Agent tab on Claude Sonnet 5.5. The agent writes `primes.mjs` after you accept the change, runs it with `node` after you approve the command, and reports the output.

![ProxyAI Agent tab writing and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Agent with GPT** shows the same task on GPT-5.5, which runs through the same endpoint with reasoning turned off.

![ProxyAI Agent tab writing and running gpt_primes.mjs on GPT-5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-agent-gpt.png)

</TabItem>

<TabItem>

**Models** shows the model menu under the input box, with the Neon service listed under **Custom OpenAI**.

![ProxyAI model menu with the Neon Custom OpenAI service listed as Neon (claude-sonnet-5-5)](https://cdn.neonapi.io/public/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Chat** shows the Chat tab replying to a plain prompt.

![ProxyAI Chat tab replying pong to a prompt through Neon AI Gateway](https://cdn.neonapi.io/public/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Settings** shows the Custom OpenAI provider with the gateway URL in **URL**. The API key field shows dots, and the **Headers** table sends the key in the `Authorization` header.

![ProxyAI Custom OpenAI settings with the Neon AI Gateway chat completions URL and the API key hidden](https://cdn.neonapi.io/public/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-settings.png)

</TabItem>

</Tabs>

## How ProxyAI uses the gateway

ProxyAI sends each Chat and Agent request to the gateway, with the tool definitions for the Agent tab. When the model asks for a tool, such as a file edit or a shell command, ProxyAI runs it on your machine after you approve it. It then sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/proxyai-neon-ai-gateway/proxyai-neon-ai-gateway-flow.svg" title="ProxyAI in a JetBrains IDE reads the gateway endpoint URL and a Neon AI Gateway token from its Custom OpenAI provider on your machine. It sends each Chat and Agent request, with the Agent tool definitions, to /v1/chat/completions, which routes each request to its model and streams the reply back. When the reply asks for a tool, such as a file edit or a shell command, ProxyAI runs it on your machine and sends the output in the next request." />

## Prerequisites

- [ProxyAI](https://plugins.jetbrains.com/plugin/21056-proxy-ai) version 3.8.1, installed from the JetBrains Marketplace in a JetBrains IDE that supports build 261 or later, such as IntelliJ IDEA 2026.1
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir proxyai-neon && cd proxyai-neon
neon link --project-name proxyai --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for ProxyAI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `proxyai` with the command below, which saves the token to a file so it doesn't appear in your terminal or shell history:

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name proxyai -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is saved to `~/.neon-ai-gateway-token`, which only your user can read. You paste the token into ProxyAI's API key field in the next steps.

A separate credential for ProxyAI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           proxyai (silent-wave-87121971)
Branch            main (br-green-cell-bn88zbkz)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-green-cell-bn88zbkz-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

ProxyAI's Custom OpenAI provider takes the full endpoint URL rather than a base URL. Add `/v1/chat/completions` to the end of `base_url`, which gives `https://br-green-cell-bn88zbkz-api.ai.c-10.us-east-2.aws.neon.tech/v1/chat/completions`.

## Add the gateway as a Custom OpenAI provider

In the IDE, open **File > Settings**, or **IntelliJ IDEA > Settings** on macOS, and go to **Tools > ProxyAI > Providers > Custom OpenAI**. Then set these fields:

- **Preset template**: `OpenAI (Chat Completions API)`
- **Custom provider name**: `Neon`
- **API key**: the token saved in `~/.neon-ai-gateway-token`.
- **URL**: the endpoint URL from the previous step, under **Chat Completions**

Open the **Body** tab and set `model` to `claude-sonnet-5-5`, which is one of the models in [the table below](#choose-a-model). The body also needs `stream: true`, which the preset sets. Click **Apply**, then **OK**.

## Check the connection

Open the ProxyAI tool window and select the **Agent** tab. In the model menu below the input box, choose **Custom OpenAI**, then **Neon**, and send a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

ProxyAI asks before it writes `primes.mjs` and before it runs `node primes.mjs`. After you accept both, the agent replies with the first 10 primes, as in the Agent tab of the [demo](#demo).

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-01T10:14:52Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-01T10:14:52Z
nak_live_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d  proxyai                            user            ai_gateway:invoke            2026-12-22T10:30:02Z
```

## Choose a model

Each tab has its own model menu, and you choose the Neon entry in the Chat tab and in the Agent tab. The Chat tab starts on **Auto**, which uses ProxyAI Cloud, so Chat requests sent from it don't reach the gateway.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Request body                                              | Endpoint               |
| ---------------------------------- | --------------------------------------------------------- | ---------------------- |
| Claude                             | `"model": "claude-sonnet-5-5"`                            | `/v1/chat/completions` |
| GPT                                | `"model": "gpt-5-5"` with `"reasoning_effort": "none"`    | `/v1/chat/completions` |
| Gemini                             | `"model": "gemini-3-8-flash"`                             | `/v1/chat/completions` |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `"model": "kimi-k3"`, or the matching ID from the catalog | `/v1/chat/completions` |

Some GPT versions don't accept tool calls on this endpoint, so test a new GPT version in the Agent tab before you rely on it.

Add `"reasoning_effort": "none"` to the body of the GPT service, as in the Agent with GPT tab of the [demo](#demo). Each Custom OpenAI service keeps its own URL, key, and body, so create a second service for GPT, or change the body of the existing one before you switch models. To add more models, copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models), and take its reasoning options and output limit from [models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `proxyai` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `proxyai`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

An open Chat session keeps the old token, so its next request fails with the `401` error in [Troubleshooting](#troubleshooting). Paste the new token into the API key field of each Custom OpenAI service, then send the request again.

To stop ProxyAI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After you revoke the credential, the next request fails with the `401` error in [Troubleshooting](#troubleshooting). To connect again, create a new credential as in [Create a credential for ProxyAI](#create-a-credential-for-proxyai), then paste the new token into the API key field.

</Steps>

## Use Chat and Agent modes

The **Chat** tab sends your prompt to the selected model and shows the reply.

The **Agent** tab lets the model read and search files, edit files, and run commands, and ProxyAI asks for approval before it writes a file or runs a command. The tool list includes `Read`, `Edit`, `Write`, `Bash`, and `IntelliJSearch`, as described in the [ProxyAI tools reference](https://docs.tryproxy.io/agent/tools).

## Autocomplete

ProxyAI's autocomplete calls the legacy `/v1/completions` endpoint, which Neon AI Gateway doesn't serve, so this guide covers only the Chat and Agent tabs.

## Settings files

ProxyAI stores its provider settings in the IDE's options folder, in a file named `CodeGPT_CustomServicesSettings.xml`, which holds each service's name, URL, headers, and body. It doesn't hold the API key, which the IDE stores in its password store.

Project settings are in `.proxyai/settings.json` in the project folder, and the file holds the permission rules, subagents, and hooks for the project, as described in the [permissions reference](https://docs.tryproxy.io/configuration/permissions). ProxyAI also reads skills from `.proxyai/skills/<name>/SKILL.md`.

## Usage limits

Each request includes the tool definitions and the conversation so far, so a long Agent session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error from client: OpenAILLMClient Error from client: OpenAILLMClient Status code: 401 Error body:</summary>

The message is followed by `{"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. ..."}}`. The API key in the Custom OpenAI service is missing, or it holds a token that was rotated or revoked. Copy the current token from `~/.neon-ai-gateway-token` and paste it into the API key field of each Custom OpenAI service.

</details>

<details>
<summary>Native keychain is not available</summary>

On Linux without a system keychain, the IDE stores the API key in memory, so you enter it again after each restart. The IDE shows this notice when it starts.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the Chat tab return an error from ProxyAI Cloud?">
The Chat tab starts on **Auto**, which uses ProxyAI Cloud and doesn't need your Neon key. Open the model menu in the Chat tab and choose the Neon entry under **Custom OpenAI**.
</FaqItem>

<FaqItem question="Why does the GPT service need a reasoning setting?">
The example GPT model in this guide uses `"reasoning_effort": "none"`, which lets tool calls run on Chat Completions. Keep that line in the GPT service's body.
</FaqItem>

<FaqItem question="Can I use the Anthropic or OpenAI provider with the gateway?">
ProxyAI's Anthropic and OpenAI providers are for their own services. For Neon AI Gateway, use the Custom OpenAI provider.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoint this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) reference.
- For ProxyAI's agent tools, permissions, and settings, see the [ProxyAI documentation](https://docs.tryproxy.io).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
