---
title: Use OpenCode V2 and V1 with Neon AI Gateway
subtitle: Connect OpenCode V2 or V1 to Neon AI Gateway with its built-in Neon provider, run Claude, GPT, Gemini, Kimi, GLM, and Qwen models with one Neon credential, and give each OpenCode agent its own model.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-15T09:56:55.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

OpenCode is an open-source coding agent that works with many model providers. This guide covers both release lines: [OpenCode V2](https://opencode.ai/v2/docs/), the latest version, and [OpenCode V1](https://opencode.ai/v1/docs/), the 1.x line.

Both get their model catalog from [models.dev](https://models.dev), which includes a `neon` provider for [Neon AI Gateway](/docs/ai-gateway/overview). The provider routes Claude, Gemini, and open-weight models, like Kimi K3 and GLM-5.3, to the gateway's [Chat Completions endpoint](/docs/ai-gateway/chat-completions). GPT and Grok models go to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses).

All of them use a single Neon credential. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, without any Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to save the credential to a token file and configure OpenCode to use the gateway. You'll also test tool calls, select models, and use a different model for each OpenCode agent. V2 and V1 use different config formats, so the steps that differ are in tabs labeled **OpenCode V2** and **OpenCode V1**.

## Demo

The demos below show the same tasks in OpenCode 2.5.1 and 1.19.6, running through the gateway.

<details open>
<summary>OpenCode V2 demo</summary>

<Tabs labels={["Session", "Models", "Agents", "Subagent"]}>

<TabItem>

**Session** shows the Build agent on Claude Sonnet 5.5 writing `primes.mjs`. It runs the file with `node` and reports the output. The footer shows the session's tokens and cost, which OpenCode calculates from the catalog prices.

![OpenCode V2 creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v2-session.png)

</TabItem>

<TabItem>

**Models** shows the `/models` picker with models from the `neon` provider.

![OpenCode V2 /models picker listing Neon models such as Claude Sonnet 5.5, GPT-6.1 Sol, and Grok 4.7](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v2-models.png)

</TabItem>

<TabItem>

**Agents** shows a session that starts with the Plan agent on Claude Opus 5.5. It then switches to the Build agent, which changes the model to Claude Sonnet 5.5. Build starts an Explore subagent to search for code, and then edits the file.

![OpenCode V2 switching from the Plan agent on Claude Opus 5.5 to the Build agent on Claude Sonnet 5.5](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v2-agents.png)

</TabItem>

<TabItem>

**Subagent** shows the session for the Explore subagent, which ran on Claude Haiku 5.5.

![OpenCode V2 Explore subagent searching the code on Claude Haiku 5.5](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v2-subagent.png)

</TabItem>

</Tabs>

</details>

<details>
<summary>OpenCode V1 demo</summary>

<Tabs labels={["Session", "Models", "Agents", "Subagent"]}>

<TabItem>

**Session** shows the Build agent on Claude Sonnet 5.5 creating `primes.mjs`. It runs the file with `node` and reports the result. The footer shows the session's tokens and cost.

![OpenCode V1 creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v1-session.png)

</TabItem>

<TabItem>

**Models** shows the `/models` picker in OpenCode V1, with the same models from the `neon` provider.

![OpenCode V1 /models picker listing Neon models such as Claude Sonnet 5.5, GPT-6.1 Sol, and Grok 4.7](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v1-models.png)

</TabItem>

<TabItem>

**Agents** shows a session that starts with the Plan agent on GPT-6.1 Sol. It then switches to the Build agent on Claude Sonnet 5.5. Build starts an Explore subagent and edits the file.

![OpenCode V1 switching from the Plan agent on GPT-6.1 Sol to the Build agent on Claude Sonnet 5.5](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v1-agents.png)

</TabItem>

<TabItem>

**Subagent** shows the Explore subagent's session in OpenCode V1, which also ran on Claude Haiku 5.5.

![OpenCode V1 Explore subagent searching the code on Claude Haiku 5.5](https://cdn.neonapi.io/public/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-v1-subagent.png)

</TabItem>

</Tabs>

</details>

## How OpenCode uses the gateway

OpenCode sends each model request with its tool definitions. When the model requests a tool, like a shell command or file edit, OpenCode runs the tool on your machine. OpenCode sends the result back in the next request, so the gateway sees only the model requests. In OpenCode V2, a background service loads your provider configuration and makes these requests. OpenCode V1 makes them from the process you start:

<InlineSvg src="/docs/guides/opencode-neon-ai-gateway/opencode-neon-ai-gateway-flow.svg" title="OpenCode reads a Neon AI Gateway token from a token file on your machine. It sends each model request with its tools through its built-in neon provider to the gateway: Claude, Gemini, Kimi, GLM, and Qwen requests go to /v1/chat/completions, and GPT and Grok requests go to /openai/v1/responses. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, OpenCode runs it on your machine and sends the output in the next request." />

## Prerequisites

- [OpenCode V2](https://opencode.ai/v2/docs/), installed with `npm i -g @opencode/cli`, or [OpenCode V1](https://opencode.ai/v1/docs/), installed with `npm i -g opencode-ai`
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir opencode-neon && cd opencode-neon
neon link --project-name opencode --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file so the next commands can use the right project and branch. AI Gateway is enabled by default for new projects. If you want to use an existing project, run `neon link` without any flags and select it.

## Create a credential for OpenCode

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch, and works on that branch and any branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create a credential named `opencode` and save its token in the same command, so it won't be visible in your terminal or shell history:

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name opencode -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is saved to `~/.neon-ai-gateway-token`, which is only readable by your user. Both versions of OpenCode read the token from this file, so the process is the same on macOS and Linux.

New projects also come with a `Default AI gateway credential`. Creating a separate one for OpenCode lets you rotate or revoke it without affecting the default credential or the credentials your apps use.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           opencode (noisy-firefly-46726491)
Branch            main (br-silent-truth-bdrqiqdn)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech"
}
```

The `neon` provider in OpenCode appends the endpoint paths to `base_url`, so you can use it as-is, without `/v1`.

## Configure OpenCode to use the gateway

Save the following as your user config file, `~/.config/opencode/opencode.json`. If you already have one, add these keys to it. The provider also reads the `NEON_AI_GATEWAY_BASE_URL` environment variable to build the URL for each model's endpoint. It uses `/v1` for Chat Completions and `/openai/v1` for GPT and Grok models, so set it with your own `base_url`:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

```json filename="~/.config/opencode/opencode.json"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "neon/claude-sonnet-5-5",
  "providers": {
    "neon": {
      "settings": {
        "apiKey": "{file:~/.neon-ai-gateway-token}"
      },
      "models": {
        "claude-sonnet-5-5": {
          "compatibility": { "cacheFormat": "anthropic" }
        }
      }
    }
  }
}
```

In the [V2 config](https://opencode.ai/v2/docs/config/) above:

- `model` is the default model for new sessions, in the form `provider/model`.
- `settings.apiKey` reads the token from the file when OpenCode loads the config, and OpenCode sends it in the `Authorization: Bearer` header.
- `compatibility.cacheFormat` adds Anthropic prompt caching markers to requests for `claude-sonnet-5-5`, so requests read from the cache. Add the same entry for each Claude model you use, rather than once for the whole provider, because Qwen3.5 122B rejects the markers.

The background service doesn't inherit the environment from your shell, so set the base URL on the service:

```bash filename="Terminal"
opencode service set env NEON_AI_GATEWAY_BASE_URL https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech
```

This writes the value to `~/.config/opencode/service.json` and stops the service, which starts again with the variable set the next time you run `opencode`.

</TabItem>

<TabItem>

```json filename="~/.config/opencode/opencode.json"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "neon/claude-sonnet-5-5",
  "provider": {
    "neon": {
      "options": {
        "apiKey": "{file:~/.neon-ai-gateway-token}"
      }
    }
  }
}
```

In the [V1 config](https://opencode.ai/v1/docs/config/) above, `model` is the default model for new sessions, in the form `provider/model`. `options.apiKey` reads the token from the file when OpenCode starts, and OpenCode sends it in the `Authorization: Bearer` header. Without `apiKey`, OpenCode V1 doesn't send a token to the gateway, even if `NEON_AI_GATEWAY_TOKEN` is set.

OpenCode V1 reads the base URL from the shell that starts it, so export it in your shell profile. On macOS, where zsh is the default shell, run:

```bash filename="Terminal"
echo 'export NEON_AI_GATEWAY_BASE_URL="https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech"' >> ~/.zshrc
source ~/.zshrc
```

On Linux with bash, write it to `~/.bashrc` instead:

```bash filename="Terminal"
echo 'export NEON_AI_GATEWAY_BASE_URL="https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech"' >> ~/.bashrc
source ~/.bashrc
```

You can also store the token with OpenCode instead of setting `options.apiKey`. Run [`/connect`](https://opencode.ai/v1/docs/providers/) in OpenCode, select **Neon**, and paste the token, which you can copy on macOS using `pbcopy < ~/.neon-ai-gateway-token`. The **API key** field shows the token in plain text until you press `Enter`. OpenCode saves the token to `~/.local/share/opencode/auth.json`, which is only readable by your user, and the open session uses it right away. If the config also has `options.apiKey`, OpenCode sends that token instead.

</TabItem>

</Tabs>

## Check the connection

Run `opencode` in a project directory, check that the prompt box shows `Build · Claude Sonnet 5.5 Neon`, with `Neon` as the provider, and give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

OpenCode creates the file, runs `node primes.mjs`, and replies with `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as shown in the Session tab of each [demo](#demo).

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-01T10:14:52Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-01T10:14:52Z
nak_live_3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f  opencode                           user            ai_gateway:invoke            2026-12-14T21:30:12Z
```

## Choose a model

You can switch models with `/models` in a session, as in the Models tab of each [demo](#demo). You can also use the `-m` flag to `opencode run`, like `opencode run -m neon/kimi-k3 "..."`. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

| Models                      | Endpoint         |
| --------------------------- | ---------------- |
| Claude                      | Chat Completions |
| Gemini, Kimi, GLM, and Qwen | Chat Completions |
| GPT and Grok                | OpenAI Responses |

Some Qwen models don't accept the OpenCode V2 tool definitions, as described in [Troubleshooting](#troubleshooting).

</TabItem>

<TabItem>

| Models                                      | Endpoint         |
| ------------------------------------------- | ---------------- |
| Claude                                      | Chat Completions |
| Gemini, Kimi, GLM, Qwen, Llama, and gpt-oss | Chat Completions |
| GPT and Grok                                | OpenAI Responses |

OpenCode V1 adds Anthropic prompt caching markers to Claude requests without any config, but through the gateway those requests don't read from the cache, so they're billed at the full input price. To cache Claude requests, use OpenCode V2 with the `compatibility` entries from [Configure OpenCode to use the gateway](#configure-opencode-to-use-the-gateway).

</TabItem>

</Tabs>

The models.dev catalog doesn't list every model the gateway serves. If you want one that `/models` doesn't show, like Claude Fable 5.2 or GLM-5.4, add it to the `neon` provider's `models` in `opencode.json`. Add it alongside the settings from [Configure OpenCode to use the gateway](#configure-opencode-to-use-the-gateway), using its gateway ID as the key. You also need `cost` with the prices from the model's `cost` field in [`neon.com/models.json`](https://neon.com/models.json). Otherwise OpenCode reports a cost of 0 for it:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

```json filename="~/.config/opencode/opencode.json"
{
  "providers": {
    "neon": {
      "models": {
        "claude-fable-5-2": {
          "name": "Claude Fable 5.2",
          "cost": { "input": 8, "output": 40, "cache": { "read": 0.2, "write": 10 } },
          "compatibility": { "cacheFormat": "anthropic" }
        }
      }
    }
  }
}
```

</TabItem>

<TabItem>

```json filename="~/.config/opencode/opencode.json"
{
  "provider": {
    "neon": {
      "models": {
        "claude-fable-5-2": {
          "name": "Claude Fable 5.2",
          "cost": { "input": 8, "output": 40, "cache_read": 0.2, "cache_write": 10 }
        }
      }
    }
  }
}
```

</TabItem>

</Tabs>

DeepSeek V4.1 Flash also needs a similar entry, because the gateway serves it as `deepseek-v4-1-flash-1017`.

## Rotate and revoke the credential

Rotating the credential generates a new token and keeps the same token ID, `nak_live_...`. You can find it for the `opencode` credential in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also includes revoked credentials, so if there's more than one named `opencode`, run `neon credentials list -o yaml` and use the one that doesn't have a `revoked_at` field. Rotate the credential and write the new token to the token file. The `[ -n "$TOKEN" ]` condition keeps your saved token if rotation fails, for example because of an incorrect token ID:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
opencode service restart
```

OpenCode V2 reads the token file when it loads the config. Until you restart the service, it keeps sending the old token and gets `invalid or missing credential`. An open TUI reconnects after the restart, and the session continues.

</TabItem>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

OpenCode V1 reads the token file when it starts, so a running session keeps sending the old token and gets `invalid or missing credential`. Exit OpenCode and run `opencode -c` to continue the last session with the new token. If you saved the token with `/connect`, run `/connect` again with the new token instead, and the open session uses it without a restart.

</TabItem>

</Tabs>

To stop OpenCode from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next prompt fails right away with `invalid or missing credential`. It keeps failing until you create a new credential as shown in [Create a credential for OpenCode](#create-a-credential-for-opencode). Then run `opencode service restart` in V2, or restart OpenCode V1. If you saved the V1 token with `/connect`, restarting isn't enough. Run `/connect` again and paste the new token, because OpenCode keeps sending the revoked token from `~/.local/share/opencode/auth.json`.

</Steps>

## Give each agent its own model

OpenCode has two primary agents, Build and Plan, and subagents that a primary agent can start for parts of a task. You can use a different model from the gateway for each of them by adding an agents section to `opencode.json`:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

In [OpenCode V2](https://opencode.ai/v2/docs/agents/), you switch between Build and Plan with `Shift+Tab`, and the subagents are Explore and General, so add an `agents` section alongside `providers`:

```json filename="~/.config/opencode/opencode.json"
{
  "agents": {
    "plan": { "model": "neon/claude-opus-5-5" },
    "explore": { "model": "neon/claude-haiku-5-5" },
    "general": { "model": "neon/kimi-k3" }
  }
}
```

Also add `claude-opus-5-5` and `claude-haiku-5-5` to `providers.neon.models` with the same `compatibility` entry as Claude Sonnet 5.5, so their requests read from the cache too.

</TabItem>

<TabItem>

In [OpenCode V1](https://opencode.ai/v1/docs/agents/), you switch between Build and Plan with `Tab`, and its subagents are Explore, General, and Scout. Add an `agent` section alongside `provider`, and set `small_model` for the session titles described in [Title and compaction](#title-and-compaction):

```json filename="~/.config/opencode/opencode.json"
{
  "small_model": "neon/claude-haiku-5-5",
  "agent": {
    "plan": { "model": "neon/gpt-6-1-sol" },
    "explore": { "model": "neon/claude-haiku-5-5" },
    "general": { "model": "neon/kimi-k3" }
  }
}
```

</TabItem>

</Tabs>

### Build

Build is the default agent, and it can edit files and run commands with all tools enabled. It uses the top-level `model` unless you override it with `agents.build.model` in V2 or `agent.build.model` in V1.

### Plan

Plan analyzes code and plans changes without editing project files. Plan and Build share the same session, and when you switch between them, the other agent's model picks up the same conversation.

The two versions differ when a Claude agent continues a conversation from another model. OpenCode V2 adds the reasoning from other models to the conversation. Claude models on the Chat Completions endpoint don't accept that reasoning. If Plan is set to a model that returns reasoning, switching to a Claude-based Build agent fails with `reasoning_content: Extra inputs are not permitted`. Models that return reasoning include Kimi K3, GLM-5.3, and GPT-6.1 Sol with the `high` variant. Use Claude models for both agents, such as Claude Opus 5.5 for Plan and Claude Sonnet 5.5 for Build. In OpenCode V1, you can switch between Claude, GPT, Kimi, GLM, and Qwen models in one session.

### Explore

Explore can search and read code without making edits, so it can run on a fast, cheap model. For example, the [model catalog](/docs/ai-gateway/overview#available-models) lists a lower price per token for Claude Haiku 5.5 than for Claude Sonnet 5.5.

### General

General can run multi-step tasks with full access to tools, including file changes, in its own child session. Since a subagent starts with a fresh context, it can use any model, even in OpenCode V2, without the reasoning error from the [Plan](#plan) section. For example, General can run on Kimi K3 while Build stays on Claude Sonnet 5.5.

### Scout (OpenCode V1)

Scout is a V1 subagent that reads external docs and the source of your dependencies without changing your workspace. Its tool description tells the model to use it only when you ask, so mention `@scout` in your prompt. Without its own model, it uses the model of the agent that started it, and you can set one with `agent.scout.model`.

### Title and compaction

OpenCode also has hidden agents for maintenance tasks, such as the `title` agent, which names each session. In OpenCode V2, you can set its model with `agents.title.model`, for example to `neon/claude-haiku-5-5`, and OpenCode V1 uses `small_model` for titles. The `compaction` agent summarizes the session when you run `/compact`, and in both versions it uses the session's model.

## Attach images and PDFs

To attach a file in the TUI, type `@` and select it from the list, like `@order.png`, or pass it to `opencode run` with `-f`:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

```bash filename="Terminal"
opencode run -f order.png "What text is on the yellow box?"
```

OpenCode V2 resizes images wider or taller than 2,000 pixels before it sends them, which you can change using the `media.image` settings in the [V2 attachments docs](https://opencode.ai/v2/docs/attachments/). The `read` tool sends images the same way, so you can also ask the agent to open an image in your project.

</TabItem>

<TabItem>

```bash filename="Terminal"
opencode run "What text is on the yellow box?" -f order.png
```

In OpenCode V1, the `-f` flag accepts more than one file, so put the message before it, or OpenCode reads the message as a file name.

</TabItem>

</Tabs>

OpenCode sends images inside the request, and Claude, GPT, Gemini, and Kimi K3 models read them through the gateway in both versions. PDFs work with GPT and Gemini models, but not with Claude models. The Chat Completions endpoint doesn't accept PDFs in the format that OpenCode sends to Claude.

## Run OpenCode in scripts and CI

On a CI runner, create a separate credential for each runner, store the token as a CI secret called `NEON_AI_GATEWAY_TOKEN`, and run `opencode run`:

<Tabs labels={["OpenCode V2", "OpenCode V1"]}>

<TabItem>

OpenCode V2 doesn't need a config file on a runner. The `neon` provider reads the token from `NEON_AI_GATEWAY_TOKEN` and the base URL from `NEON_AI_GATEWAY_BASE_URL`:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech"
opencode run -m neon/claude-sonnet-5-5 "Reply with only the word: pong"
```

When there's no background service running, `opencode run` starts its own server, using the environment from your shell. To enable prompt caching for Claude models, also write the `models` block from [Configure OpenCode to use the gateway](#configure-opencode-to-use-the-gateway) to `~/.config/opencode/opencode.json`, without `settings.apiKey`.

</TabItem>

<TabItem>

OpenCode V1 doesn't send `NEON_AI_GATEWAY_TOKEN` without a config, so write one that reads it using `{env:...}`:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-silent-truth-bdrqiqdn-api.ai.c-8.us-east-2.aws.neon.tech"
mkdir -p ~/.config/opencode
cat > ~/.config/opencode/opencode.json <<'EOF'
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "neon": { "options": { "apiKey": "{env:NEON_AI_GATEWAY_TOKEN}" } }
  }
}
EOF
opencode run -m neon/claude-sonnet-5-5 "Reply with only the word: pong"
```

</TabItem>

</Tabs>

Both versions print `pong`, writing the result to stdout and the agent and model line to stderr. If stdin is piped, OpenCode appends it to the prompt and waits for the pipe to close. You should add `< /dev/null` when the pipe stays open.

## Usage limits

Each request to the gateway includes OpenCode's system prompt, tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). If a request exceeds a limit, OpenCode retries it, and the request goes through once the minute resets. In OpenCode V2, the retry shows as `retrying` with the attempt number and the error from the gateway.

## Troubleshooting

<details>
<summary>Cannot initialize neon/claude-sonnet-5-5: NEON_AI_GATEWAY_BASE_URL is required to resolve the provider endpoint</summary>

OpenCode V2 shows this when the server that ran the request doesn't have the variable. Set it on the background service, as in [Configure OpenCode to use the gateway](#configure-opencode-to-use-the-gateway). `opencode run` only uses the service when it's running. Start it with `opencode service start`, or export the variable in your shell.

</details>

<details>
<summary>Error: Invalid URL</summary>

OpenCode V1 shows this when `NEON_AI_GATEWAY_BASE_URL` isn't set in the shell that started it. Export it as in [Configure OpenCode to use the gateway](#configure-opencode-to-use-the-gateway), then open a new terminal.

</details>

<details>
<summary>Configuration is invalid: bad file reference</summary>

OpenCode V1 shows this when the token file in `{file:...}` doesn't exist. Create the credential as in [Create a credential for OpenCode](#create-a-credential-for-opencode), or fix the path in `opencode.json`. OpenCode V2 sends an empty key in the same case, and the gateway rejects it with `invalid or missing credential`.

</details>

<details>
<summary>invalid or missing credential</summary>

OpenCode sent no token, or one that isn't valid. First, you should make sure `cut -c1-8 ~/.neon-ai-gateway-token` prints `nt_live_`. Also confirm that the config sets `settings.apiKey` in V2 or `options.apiKey` in V1. If you used `/connect` in V1, check that `opencode auth list` shows **Neon**. If you rotated your credential, run `opencode service restart` in V2. In V1, restart OpenCode or run `/connect` again with the new token. To check whether the credential was revoked, run `neon credentials list -o yaml` and check for a `revoked_at` field.

</details>

<details>
<summary>404 page not found</summary>

This error means the endpoint path is wrong. V2 reports it as `Provider request failed with HTTP 404`, and V1 reports it as `Not Found`. Make sure `NEON_AI_GATEWAY_BASE_URL` is set to the `base_url` for your branch, without `/v1`. Make sure the `neon` provider doesn't set `settings.baseURL` in V2 or `options.baseURL` in V1. Either one replaces the endpoint for every model and sends GPT and Grok requests to `/v1/responses`.

</details>

<details>
<summary>Model unavailable: neon/claude-opus-9-9</summary>

OpenCode's catalog doesn't include that model ID, and V2 shows this error for it. V1 shows `UnknownError: Unexpected server error` instead, and its `--print-logs` output shows `Model not found: neon/claude-opus-9-9`. Choose a model from `/models`, or add the model ID from the gateway to the `neon` provider's `models`, as in [Choose a model](#choose-a-model).

</details>

<details>
<summary>reasoning_content: Extra inputs are not permitted</summary>

In OpenCode V2, a Claude model was given a conversation that contains reasoning from another model. Start a new session with `Ctrl+X N`, or see the [Plan](#plan) section for combinations that work.

</details>

<details>
<summary>Invalid JSON schema - the "pattern" keyword is not supported</summary>

The model doesn't accept the OpenCode V2 tool definitions. This happens with Qwen3 Next 80B and Llama 4 Maverick. Choose a model from the V2 table in [Choose a model](#choose-a-model).

</details>

<details>
<summary>Content type in user messages can only be 'text', 'image_url', or 'document'</summary>

A PDF was attached to a request for a Claude model. Read it with a GPT or Gemini model instead, as in [Attach images and PDFs](#attach-images-and-pdfs).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI API key or an OpenCode subscription to use OpenCode with Neon AI Gateway?">
No. OpenCode connects to the gateway using a Neon credential with the `ai_gateway:invoke` scope, and usage is charged against your Neon AI Gateway prepaid balance. You will need to have AI Gateway credits, which can be purchased on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Should I use OpenCode V2 or V1 with the gateway?">
Both work with the gateway, but V2 is the newer line. V1's last release was 1.19.6 on November 17, 2026. Running `opencode upgrade --major` replaces V1 with V2, and V2 still reads your V1 `provider` and `agent` config. The required step after upgrading is to set the base URL on the background service, as in the **OpenCode V2** tabs. Claude requests only read from the cache once you move to the V2 config format with its `compatibility` entries.
</FaqItem>

<FaqItem question="Can each OpenCode agent use a model from a different provider?">
Yes. All models in the `neon` provider share the same credential. You can run the Build agent on Claude and the General subagent on Kimi K3.
</FaqItem>

<FaqItem question="What happens to the code OpenCode sends to the gateway?">
OpenCode sends your prompts and the contents of any files it reads as part of the request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for details on what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about request options, streaming, and error codes, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To run OpenCode in GitHub Actions with its own Neon branch, see [Triaging pull requests with OpenCode and Neon branching](/guides/opencode-neon-github-actions).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
