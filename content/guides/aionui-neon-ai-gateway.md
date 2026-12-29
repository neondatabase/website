---
title: Use AionUi with Neon AI Gateway
subtitle: Connect AionUi's custom providers to Neon AI Gateway's Chat Completions, Anthropic Messages, and OpenAI Responses endpoints, and run Claude, GPT, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T12:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[AionUi](https://github.com/iOfficeAI/AionUi) is a free, open-source desktop app for working with AI agents. It runs a built-in agent and can also drive CLI agents such as Claude Code through the Agent Client Protocol (ACP). It also runs as a WebUI server that you open in a browser.

AionUi reads its models from providers. A custom provider takes a base URL and an API key, and AionUi calls `GET /v1/models` to list the models. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). This guide sends Gemini, Kimi, and the other chat models to Chat Completions, Claude to Anthropic Messages, and GPT to Responses.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as three AionUi providers and check them with a chat reply. You'll also use the features that send model requests, such as tool calls, file tasks, MCP servers, scheduled tasks, and ACP agents. You'll also run the WebUI for use from a browser.

## Demo

The tabs below show AionUi 2.2.2 with the built-in agent running through the gateway on Linux, in the AionUi WebUI.

<Tabs labels={["Session", "Settings"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 creating `primes.mjs` with a file tool, running it with a shell tool, and reporting the output.

![AionUi chat showing Claude Sonnet 5.5 creating primes.mjs and reporting the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/aionui-neon-ai-gateway/aionui-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Settings** shows the Model page with the three Neon providers: Chat Completions, Anthropic Messages, and Responses.

![AionUi Model settings page listing Neon AI Gateway, Neon Anthropic, and Neon Responses providers](https://cdn.neonapi.io/public/guides/aionui-neon-ai-gateway/aionui-neon-ai-gateway-settings.png)

</TabItem>

</Tabs>

## How AionUi uses the gateway

For each message, the built-in agent sends the conversation and its tool definitions to the endpoint of the provider that the model belongs to. When the model asks for a tool, AionUi asks you to approve it, runs the tool on your machine, and sends the result in the next request. Claude Code over ACP works the same way, except that it reads the gateway settings from its own `settings.json` file. The gateway only receives model requests:

<InlineSvg src="/docs/guides/aionui-neon-ai-gateway/aionui-neon-ai-gateway-flow.svg" title="AionUi runs on your machine. Its providers hold the Neon AI Gateway token. AionUi sends chat requests, with tool definitions, to your branch's gateway host: Gemini, Kimi, GLM, and other chat models to /v1/chat/completions, Claude to /anthropic/v1/messages, and GPT to /openai/v1/responses. The gateway streams the reply back. When the reply is a tool call, AionUi asks for approval and runs the tool on your machine." />

## Prerequisites

- [AionUi](https://www.aionui.com/download), installed from the download page for macOS, Windows, or Linux. On macOS, you can also run `brew install aionui`. For the WebUI on a Linux server, follow [AionUi's WebUI guide](https://github.com/iOfficeAI/AionUi/blob/main/docs/guides/webui.md).
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir aionui-neon && cd aionui-neon
neon link --project-name aionui --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for AionUi

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `aionui` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name aionui -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name aionui -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for AionUi lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-autumn-wind-bo300ute-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

AionUi needs three providers, one for each endpoint:

| Provider type               | Base URL                  | Used for                                     |
| --------------------------- | ------------------------- | -------------------------------------------- |
| Custom (OpenAI-compatible)  | `base_url` + `/v1`        | Gemini, Kimi, GLM, and the other chat models |
| Anthropic                   | `base_url` + `/anthropic` | Claude                                       |
| Custom, with Responses mode | `base_url` + `/openai/v1` | GPT models                                   |

## Start AionUi

Open AionUi, then go to **Settings** > **Model** and click **Add Model** to add each provider. In the WebUI, sign in with the admin account first.

### Add the chat provider

In the **Add Model** form, choose **Custom**, then set:

- **Name:** `Neon AI Gateway`
- **API Endpoint:** your `base_url` with `/v1` at the end
- **API Key:** the Neon token from the credential step

AionUi calls `GET /v1/models` with the token and lists the models. Choose `gemini-3-8-flash`, `kimi-k3`, and the other chat models you want, then save.

### Add the Anthropic provider

Click **Add Model** again, choose **Anthropic**, and set the **API Endpoint** to your `base_url` with `/anthropic` at the end, using the same token. Choose `claude-sonnet-5-5` and `claude-haiku-5-5`, then save.

### Add the Responses provider

Add a third **Custom** provider named `Neon Responses`, with the **API Endpoint** set to your `base_url` with `/openai/v1` at the end. Choose `gpt-5-5`, and in that model's settings set **OpenAI request API** to **Responses**.

## Check the connection

Open a new chat, pick `claude-haiku-5-5` in the model selector, and send this prompt:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  aionui                             user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Pick the model in the selector at the top of a chat, or set a default when you create a conversation. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                              | Provider type              | Endpoint                 |
| --------------------------------------------------- | -------------------------- | ------------------------ |
| Claude                                              | Anthropic                  | `/anthropic/v1/messages` |
| GPT                                                 | Custom, Responses mode     | `/openai/v1/responses`   |
| Gemini Flash, Kimi, GLM, Qwen, Grok, Llama, gpt-oss | Custom (OpenAI-compatible) | `/v1/chat/completions`   |

In AionUi, Gemini 3.1 Pro replies without making a tool call, so the table lists the Gemini Flash models. To add a model, add its ID to the provider's model list. Per-model values such as context window, output limits, and reasoning levels are in [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `aionui` token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token:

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

After you rotate, paste the new token into the **API Key** field of each Neon provider and save. A provider that still holds a revoked token fails with this error:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop AionUi from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for AionUi](#create-a-credential-for-aionui), then paste it into each provider.

</Steps>

## Use tool calls and file tasks

The built-in agent asks for approval before it writes a file or runs a command. The approval choices are allow once, allow always, or cancel. The steps appear under **View Steps** in the reply, and the files the agent creates show in the **Files** panel on the right.

Ask for a file task, for example `Create primes.mjs in the current workspace that prints the first 10 prime numbers, run it with node, and tell me the output.` The agent writes the file with a file tool, runs it with the shell tool, and reports the output, as the [Session](#demo) tab shows.

## Connect an MCP server

AionUi can connect MCP servers, and this guide uses the MCP reference server, `@modelcontextprotocol/server-everything`, which exposes an `echo` tool over stdio. Add it as a stdio server with the command and arguments from the server's own docs, and turn it on. Then ask the agent to use the `echo` tool with a message, and it calls the tool and returns the message.

## Schedule a task

A scheduled task runs a prompt on a schedule, with the model you pick for it. According to [AionUi's README](https://github.com/iOfficeAI/AionUi), a task can use a cron expression, a fixed interval, or a one-time trigger. It can continue an existing conversation or open a new one each time.

## Use Claude Code over ACP

AionUi can also drive Claude Code as an ACP agent. Claude Code runs as its own process and reads the gateway settings from its own `settings.json` file, so configure it as the [Claude Code guide](/guides/claude-code-neon-ai-gateway) describes. Claude Code refuses `--dangerously-skip-permissions` when it runs as root, so start AionUi as a regular user.

## Run AionUi WebUI on a server

According to [AionUi's WebUI guide](https://github.com/iOfficeAI/AionUi/blob/main/docs/guides/webui.md), the `--webui` flag starts AionUi as a web server that you open in a browser, and `--remote` lets other machines on your network connect. The provider steps above work the same way in the browser.

## Usage limits

Each request sends the conversation so far and the tool definitions, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the provider. The credential may be revoked or rotated, or AionUi may still hold the old key. Check `neon credentials list -o yaml` for a `revoked_at` field, then paste the current token into the provider, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons</summary>

Claude Code stops when AionUi runs as root. Start AionUi as a regular user.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI account to use AionUi with Neon AI Gateway?">
No. Each provider uses your Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why do I need three providers?">
The gateway serves each model family on a different path. Claude uses Anthropic Messages, GPT uses Responses, and the other chat models use Chat Completions. AionUi sends each provider's requests to one base URL, so each path gets its own provider.
</FaqItem>

<FaqItem question="Does AionUi ask before it runs a command?">
Yes. Each file write and shell command waits for your choice. You can allow a step once or allow it always.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [OpenAI Responses](/docs/ai-gateway/openai-responses) references.
- For AionUi's features and settings, see the [AionUi repository](https://github.com/iOfficeAI/AionUi).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
