---
title: Use Cline with Neon AI Gateway
subtitle: Connect the Cline VS Code extension and CLI to Neon AI Gateway's Chat Completions endpoint, run Claude, GPT, Gemini, Kimi, GLM, and Qwen models with one Neon credential, and give Plan and Act modes their own models.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-15T15:40:00.000Z'
updatedOn: '2026-12-18T16:23:33.688Z'
---

[Cline](https://cline.bot) is an open-source coding agent for VS Code and, as the Cline CLI, for your terminal. Both can send model requests to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) of [Neon AI Gateway](/docs/ai-gateway/overview). The VS Code extension has a Neon provider that loads the gateway's model list. For models it knows, Cline fills in the context window and prices. One Neon credential gives Cline access to Claude, GPT, Gemini, and open-weight models like Kimi K3 and GLM-5.3. Cline usage is billed against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, with no Neon markup. Since it's a Neon credential, you can rotate or revoke it with the Neon CLI.

This guide shows how to create a Neon credential for Cline and set the extension and the CLI to use the gateway. Then you'll test tool calls, select models, use separate models for Plan and Act, and rotate and revoke the credential. Steps that differ between the two are in tabs labeled **VS Code** and **Cline CLI**.

## Demo

The following tabs show Cline using the gateway. The steps were tested with Cline 4.1.28 for VS Code and Cline CLI 3.0.76 on Linux:

<Tabs labels={["Session", "Provider", "Models", "Plan and Act", "CLI"]}>

<TabItem>

**Session** shows Cline in VS Code on Claude Sonnet 5.5. It writes `primes.mjs` and runs it with `node` after you approve the command, then reports the output. The task header shows the cost, which Cline calculates from the model's prices.

![Cline in VS Code creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/cline-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Provider** shows the Neon provider in Cline's settings, with the gateway's base URL. Cline filled in the context window and prices for Claude Sonnet 5.5.

![Cline settings with the Neon provider, the Neon AI Gateway base URL, and the Claude Sonnet 5.5 context window and prices](/docs/guides/cline-neon-ai-gateway-provider.png)

</TabItem>

<TabItem>

**Models** shows the **Model ID** list, which Cline loads from the gateway.

![Cline Model ID list with Claude models from Neon AI Gateway](/docs/guides/cline-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Plan and Act** shows a separate model for each mode, with Claude Opus 5.5 for Plan.

![Cline settings with separate Plan and Act models, using Claude Opus 5.5 for Plan mode](/docs/guides/cline-neon-ai-gateway-plan-act.png)

</TabItem>

<TabItem>

**CLI** shows a Cline CLI session that planned a change on Claude Opus 5.5, then made it on Claude Sonnet 5.5 in Act.

![Cline CLI session on Claude Sonnet 5.5 editing primes.mjs and running it through Neon AI Gateway](/docs/guides/cline-neon-ai-gateway-cli.png)

</TabItem>

</Tabs>

## How Cline uses the gateway

Cline sends each model request with its tool definitions to the gateway. When the model requests a tool, like a shell command or file edit, Cline runs it on your machine. Cline sends the result in the next request, so the gateway only sees model requests. The VS Code extension and the CLI read the base URL and token from the same settings file:

<InlineSvg src="/docs/guides/cline-neon-ai-gateway-flow.svg" title="Cline, in VS Code or the terminal, reads the gateway base URL and a Neon AI Gateway token from its provider settings file on your machine. It loads the model list from /v1/models and sends each model request with its tools to /v1/chat/completions, which routes Claude, GPT, Gemini, Kimi, GLM, and Qwen requests to the model and streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Cline runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Cline for VS Code](https://marketplace.visualstudio.com/items?itemName=saoudrizwan.claude-dev), installed from the Extensions view, or the [Cline CLI](https://docs.cline.bot/cli/installation), installed with `npm i -g cline` (Node.js 20 or later)
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir cline-neon && cd cline-neon
neon link --project-name cline --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file, and later commands use the project and branch from it. AI Gateway is enabled by default for new projects. To use an existing project instead, run `neon link` without any flags and select it.

## Create a credential for Cline

A Neon AI Gateway credential is a bearer token `nt_live_...` with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `cline` with the command below, which also saves the token so it doesn't appear in your terminal or shell history:

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name cline -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is saved to `~/.neon-ai-gateway-token`, which only your user can read. In VS Code, you paste the token into Cline's settings. In the CLI, you pass it to `cline auth`.

New projects also have a `Default AI gateway credential`. Creating a separate credential for Cline lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           cline (sparkling-truth-09798469)
Branch            main (br-mute-shape-bem7mvsk)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-mute-shape-bem7mvsk-api.ai.c-9.us-east-2.aws.neon.tech"
}
```

Cline's base URL is `base_url` with `/v1` added to the end. Cline adds `/chat/completions` and `/models` to this URL, so don't include them.

## Configure Cline to use the gateway

<Tabs labels={["VS Code", "Cline CLI"]}>

<TabItem>

On macOS, copy the token to your clipboard with:

```bash filename="Terminal"
pbcopy < ~/.neon-ai-gateway-token
```

On Linux, you can copy the token with `xclip -selection clipboard < ~/.neon-ai-gateway-token` instead.

Open Cline from the Activity Bar. On the first run, Cline asks how you'll use it. Select **Bring my own API key** and click **Continue**. After that, the same fields are under **API Configuration** in **Settings**, which opens from the gear icon at the top of the Cline panel. Set these fields:

- **API Provider**: `Neon`
- **Base URL**: your `base_url` with `/v1`, like `https://br-mute-shape-bem7mvsk-api.ai.c-9.us-east-2.aws.neon.tech/v1`
- **OpenAI Compatible API Key**: the token from your clipboard
- **Model ID**: `claude-sonnet-5-5`, from the list that Cline loads from the gateway once the base URL and key are set

From there, click **Continue**, or **Done** in Settings. For models in Cline's catalog, like Claude Sonnet 5.5, Cline fills in **Model Configuration** with the context window, maximum output tokens, and prices. You'll find those details in the Provider tab of the [demo](#demo). Cline saves the settings, including the token, to `~/.cline/data/settings/providers.json`, and only your user can read that file.

</TabItem>

<TabItem>

Set up Cline's OpenAI Compatible provider with your own `base_url`:

```bash filename="Terminal"
cline auth --provider openai-compatible --apikey "$(cat ~/.neon-ai-gateway-token)" \
  --baseurl https://br-mute-shape-bem7mvsk-api.ai.c-9.us-east-2.aws.neon.tech/v1 \
  --modelid claude-sonnet-5-5
```

```text
Provider configured: openai-compatible (claude-sonnet-5-5)
```

The CLI saves the same settings, including the token, to `~/.cline/data/settings/providers.json`, and only your user can read that file. The CLI also lists Neon as a provider. Even so, `cline auth` doesn't accept a base URL for it, so its requests fail with `Invalid URL`. OpenAI Compatible doesn't include the model prices, so the CLI shows a cost of `$0.00`. If you also set up the Neon provider in VS Code, `cline -P neon` uses its settings from the same file, prices included.

</TabItem>

</Tabs>

## Check the connection

<Tabs labels={["VS Code", "Cline CLI"]}>

<TabItem>

Open a project folder in VS Code first. Check that Cline shows `neon:claude-sonnet-5-5` with **Act** selected below the chat box, then give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Cline creates the file and asks before it runs `node primes.mjs`. Click **Run Command** and Cline replies with the first 10 primes, as in the Session tab of the [demo](#demo).

</TabItem>

<TabItem>

In a project directory, run the task as a one-shot prompt:

```bash filename="Terminal"
cline "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

A one-shot prompt runs without any approval prompts. Cline prints each tool call with a short result, and the `run_commands` line shows the primes from 2 to 29. Run `cline` without a prompt to start an interactive session.

</TabItem>

</Tabs>

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-01T10:14:52Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-01T10:14:52Z
nak_live_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d  cline                              user            ai_gateway:invoke            2026-12-15T15:40:00Z
```

## Choose a model

In VS Code, pick a model from **Model ID** in Settings. In the CLI, pass `-m`, like `cline -m kimi-k3 "..."`, which also saves it as the default. In an interactive session, you can run `/model` instead. These models work with Cline's tools through the gateway:

| Lab         | Models                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| Anthropic   | Claude Opus 5.5, Sonnet 5.5, Haiku 5.5, and Fable 5.2                                                         |
| OpenAI      | GPT-6 Sol, GPT-6 Luna, GPT-6.1 Terra, GPT-5.6 Sol, GPT-5.5, GPT-5.4, and GPT-5.4 mini                         |
| Google      | Gemini 3.1 Pro, Gemini 3.8 Flash, and Gemini 4 Argon                                                          |
| xAI         | Grok 4.7                                                                                                      |
| Open-weight | Kimi K3, Kimi K3.1 Pro, GLM-5.3, GLM-5.4, Qwen3.5 122B, Qwen3 Next 80B, gpt-oss-120b, and DeepSeek V4.1 Flash |

GPT-6 and GPT-5 models on the Chat Completions endpoint only accept tool calls with reasoning turned off. Set **Reasoning Effort** to **None** in VS Code, or pass `--thinking none` in the CLI. With **Default**, Cline doesn't send a reasoning effort, and the gateway returns `Function tools with reasoning_effort are not supported`. GPT-6.1 Sol and GPT-6 Astra don't accept `none`, so Cline can't use them on this endpoint. GPT-5.3 Codex only works on the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). Gemini 4 models reject any reasoning effort, including `none`. Keep **Reasoning Effort** on **Default** in VS Code and leave out `--thinking` in the CLI.

Some models aren't in Cline's catalog, like Claude Fable 5.2 and Kimi K3.1 Pro. VS Code shows a context window of 128K and prices of `Free` for them. Enter the values from the [gateway catalog](/docs/ai-gateway/models) under **Model Configuration** so that the task cost is right.

Cline doesn't add prompt caching markers to Claude requests on the Chat Completions endpoint, so they're billed at the full input price. GPT, Kimi, GLM, Qwen3.5, Grok, and DeepSeek requests read part of their input from the cache after the first request of a task. To cache Claude requests in VS Code, see [Cache Claude requests with the Anthropic provider](#cache-claude-requests-with-the-anthropic-provider).

Cline's `read_files` tool can also open images, and Claude, GPT, Gemini, and Kimi K3 models can read them through the gateway.

## Rotate and revoke the credential

When you rotate the credential, Neon generates a new token and keeps the same token ID, `nak_live_...`. For the `cline` credential, you can find it in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also includes credentials that were revoked. If more than one is named `cline`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Rotate the credential and write the new token to the token file. The `[ -n "$TOKEN" ]` condition keeps your saved token if rotation fails, for example because of an incorrect token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

Cline keeps sending the old token, and requests fail with `invalid or missing credential` until you update the token in Cline:

<Tabs labels={["VS Code", "Cline CLI"]}>

<TabItem>

Copy the new token with `pbcopy < ~/.neon-ai-gateway-token`, or `xclip` on Linux. Paste it into **OpenAI Compatible API Key** in Settings, click **Done**, and start a new task. If you click **Retry** in a task that failed, Cline sends the old token again. Cline keeps a separate key for each provider, so if you also use the Anthropic provider, paste the token there too.

</TabItem>

<TabItem>

Run `cline auth` with the new token, which keeps the base URL you set before but needs `--modelid`:

```bash filename="Terminal"
cline auth --provider openai-compatible --apikey "$(cat ~/.neon-ai-gateway-token)" --modelid claude-sonnet-5-5
```

An interactive session that's already open keeps the old token, so exit it and run `cline` again. To continue the same conversation, pass its session ID from `cline history --json` to `cline --id`.

</TabItem>

</Tabs>

To stop Cline from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next request fails right away with `invalid or missing credential`. To connect again, create a new credential as in [Create a credential for Cline](#create-a-credential-for-cline). Then update the token in Cline as in the rotation steps.

</Steps>

## Give Plan and Act their own models

In Plan mode, Cline reads and searches your code, runs commands that don't change files, and writes a plan. In Act mode, it edits files and runs commands. The conversation carries over when you switch. The model that planned a change can pass it to another model that writes the code.

<Tabs labels={["VS Code", "Cline CLI"]}>

<TabItem>

In Settings, check **Use different models for Plan and Act modes**. **API Configuration** then has **Plan Mode** and **Act Mode** tabs. Each tab has its own provider, model, and reasoning effort, as in the Plan and Act tab of the [demo](#demo). Use the **Plan** and **Act** toggle below the chat box to switch modes. Cline uses the model for the selected mode. After Cline writes a plan, switching to Act starts the change without another message.

</TabItem>

<TabItem>

The CLI uses one model for both modes. In an interactive session, run `/model` to change the model and press `Tab` to switch modes. You can see this in the CLI tab of the [demo](#demo). For a one-shot prompt in Plan mode, pass `--plan`.

</TabItem>

</Tabs>

### Plan

When the Plan model returns reasoning, Claude can't continue the conversation in Act mode. Kimi K3 returns reasoning with Reasoning Effort on **Default**. Switching to Claude then fails with `reasoning_content: Extra inputs are not permitted`. Set the Plan model's Reasoning Effort to **None**, or use Claude for both modes. For example, use Claude Opus 5.5 for Plan and Claude Sonnet 5.5 for Act.

### Act

In Act mode, Cline for VS Code approves reads and edits by default. It asks before running a command, as the **Auto-approve** bar above the chat box shows. The CLI approves every tool call by default, and its footer shows `Auto-approve all enabled (Shift+Tab)`.

### Subagents in the CLI

The CLI can start subagents with its `spawn_agent` tool. A subagent works on a task in its own conversation and returns the result to the session. A subagent uses the session's model, so you pick its model with `/model` or `-m`. [Cline's docs](https://docs.cline.bot/features/subagents) say the VS Code and JetBrains extensions don't use subagents.

## Cache Claude requests with the Anthropic provider

In VS Code, Cline's Anthropic provider adds prompt caching markers to its requests. With the same credential, it can send them to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). Open Settings and set:

- **API Provider**: `Anthropic`
- **Anthropic API Key**: your token
- **Use custom base URL**: checked, with your `base_url` and `/anthropic/v1`, like `https://br-mute-shape-bem7mvsk-api.ai.c-9.us-east-2.aws.neon.tech/anthropic/v1`
- **Model**: `claude-sonnet-5-5`

Starting with the second request of a task, Claude reads the repeated part of each request from the cache. The gateway catalog lists cache reads for Claude Sonnet 5.5 at $0.20 per million tokens, compared to $2 for uncached input. With separate Plan and Act models, you can keep Neon for Plan and use the Anthropic provider for Act. The CLI doesn't accept a base URL for the Anthropic provider.

## Run Cline in scripts and CI

On a CI runner, create a separate credential for each runner and store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`. Then configure the CLI and run a one-shot prompt:

```bash filename="Terminal"
cline auth --provider openai-compatible --apikey "$NEON_AI_GATEWAY_TOKEN" \
  --baseurl https://br-mute-shape-bem7mvsk-api.ai.c-9.us-east-2.aws.neon.tech/v1 \
  --modelid claude-sonnet-5-5
cline "Run node primes.mjs and tell me the output."
```

A one-shot prompt runs in yolo mode, which approves every tool call. Run it only on a runner you can discard. Pass `--json` to get the events as NDJSON, with the final answer in the last line, a `run_result` event.

## Usage limits

Each request includes Cline's system prompt, tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

## Troubleshooting

<details>
<summary>Invalid URL</summary>

You used the Neon provider in the CLI, and it has no base URL there. Set up the OpenAI Compatible provider as shown in [Configure Cline to use the gateway](#configure-cline-to-use-the-gateway). You can also set up the Neon provider in VS Code first.

</details>

<details>
<summary>base URL is only supported for OpenAI and OpenAI-compatible providers</summary>

`cline auth` accepts `--baseurl` only with `--provider openai-compatible`, so use that provider in the CLI.

</details>

<details>
<summary>Unauthorized: Please make sure you're using the latest version of Cline and re-authenticate your Cline account</summary>

No other provider is configured, so the CLI used its default provider, which needs a Cline account. Run the `cline auth` command from [Configure Cline to use the gateway](#configure-cline-to-use-the-gateway).

</details>

<details>
<summary>404 page not found</summary>

The base URL you configured doesn't match the provider. For the Neon and OpenAI Compatible providers, `base_url` needs `/v1` and must not include `/chat/completions`. For the Anthropic provider, `base_url` needs `/anthropic/v1`.

</details>

<details>
<summary>Provider "neon" rejected the configured credentials</summary>

The gateway didn't accept the token, and the CLI shows `invalid or missing credential` in the same case. Check that `cut -c1-8 ~/.neon-ai-gateway-token` prints `nt_live_`, and confirm you pasted the current token. Run `neon credentials list -o yaml` and look for a `revoked_at` field to see if the credential was revoked.

</details>

<details>
<summary>Function tools with reasoning_effort are not supported for gpt-6-sol in /v1/chat/completions</summary>

The GPT model got tools without a reasoning effort of `none`. Change the reasoning setting as described in [Choose a model](#choose-a-model). GPT-6.1 Sol and GPT-6 Astra return this error with every setting except **None**. With **None**, they return `'reasoning_effort' does not support 'none' with this model` instead. Either way, switch to another GPT model.

</details>

<details>
<summary>Unknown name "reasoning_effort" at 'generation_config'</summary>

A Gemini 4 model rejects a reasoning effort on the Chat Completions endpoint, even when it's `none`. See [Choose a model](#choose-a-model) for the setting that works.

</details>

<details>
<summary>model "gpt-5-3-codex" is not available on the chat_completions endpoint</summary>

The Neon and OpenAI Compatible providers in Cline send requests to Chat Completions, but GPT-5.3 Codex needs the OpenAI Responses endpoint. Pick one of the GPT models in [Choose a model](#choose-a-model) instead.

</details>

<details>
<summary>unknown model "claude-opus-9-9"</summary>

The gateway doesn't serve that model ID. Pick one from **Model ID** in VS Code, or from the [gateway catalog](/docs/ai-gateway/models).

</details>

<details>
<summary>messages.6.reasoning_content: Extra inputs are not permitted</summary>

A Claude model got a conversation with reasoning from another model, usually after a switch from Plan to Act. Start a new task, and see [Plan](#plan) for settings that avoid it.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI API key or a Cline account to use Cline with Neon AI Gateway?">
No. Cline connects to the gateway with a Neon credential that has the `ai_gateway:invoke` scope. Usage is charged against your Neon AI Gateway prepaid balance. You do need AI Gateway credits, which you can buy on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Can the Cline CLI use the Neon provider I set up in VS Code?">
Yes. The extension and the CLI both read `~/.cline/data/settings/providers.json`. After you run `cline -P neon` once, later `cline` sessions use the Neon provider with its base URL, model, and prices.
</FaqItem>

<FaqItem question="What happens to the code Cline sends to the gateway?">
Cline sends your prompts and the contents of any files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for details on what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about request options, streaming, and error codes, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To let Cline manage your Neon projects, see [Get started with Cline and Neon MCP Server](/guides/cline-mcp-neon).
- To use other coding agents with the gateway, see [Use Claude Code with Neon AI Gateway](/guides/claude-code-neon-ai-gateway), [Use OpenAI Codex CLI with Neon AI Gateway](/guides/codex-neon-ai-gateway), and [Use OpenCode V2 and V1 with Neon AI Gateway](/guides/opencode-neon-ai-gateway).

<NeedHelp/>
