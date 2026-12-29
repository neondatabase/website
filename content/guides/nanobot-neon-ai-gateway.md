---
title: Use nanobot with Neon AI Gateway
subtitle: Connect nanobot to Neon AI Gateway's Chat Completions and OpenAI Responses endpoints and run GPT, Kimi, Gemini, GLM, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T15:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[nanobot](https://github.com/HKUDS/nanobot) is a self-hosted personal AI assistant written in Python. It runs an agent with tools and memory, and you start it with the `nanobot` command in a terminal.

nanobot reads its providers and models from `~/.nanobot/config.json`. Each provider sets an `apiBase` for one endpoint and the API that endpoint speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). This guide sends GPT models to Responses and the other models to Chat Completions.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from a shell function, so the token stays out of `config.json`. You'll also add the gateway as two providers, choose models, and run nanobot from scripts, through its WebSocket server, and through a client that speaks ACP.

## Demo

The tabs below show nanobot 0.5.1 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Memory"]}>

<TabItem>

**Session** shows nanobot on GPT 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![nanobot creating and running primes.mjs on GPT 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/nanobot-neon-ai-gateway/nanobot-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` command listing the presets from `config.json`, with `gpt` as the current preset.

![nanobot /model output listing the default, gpt, and kimi presets with gpt-5-5 as the current model](https://cdn.neonapi.io/public/guides/nanobot-neon-ai-gateway/nanobot-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Memory** shows nanobot saving a release notes preference to `USER.md` after a request in the chat.

![nanobot saving a release notes preference to USER.md through Neon AI Gateway](https://cdn.neonapi.io/public/guides/nanobot-neon-ai-gateway/nanobot-neon-ai-gateway-memory.png)

</TabItem>

</Tabs>

## How nanobot uses the gateway

nanobot sends each model request with its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, nanobot runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/nanobot-neon-ai-gateway/nanobot-neon-ai-gateway-flow.svg" title="nanobot on your machine reads its providers from config.json. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. nanobot sends GPT models to your branch's /openai/v1/responses endpoint, and Gemini, Kimi, GLM, and the other models to /v1/chat/completions. The gateway streams each reply back. When the reply asks for a tool, such as a shell command or a file edit, nanobot runs it on your machine and sends the output in the next request." />

## Prerequisites

- [nanobot](https://github.com/HKUDS/nanobot), installed with `python -m pip install nanobot-ai` inside a virtual environment, as the [nanobot README](https://github.com/HKUDS/nanobot#install) describes. nanobot requires Python 3.11 or later. Run `nanobot --version` to check the installed version.
- Node.js, for the primes task that the examples use.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir nanobot-neon && cd nanobot-neon
neon link --project-name nanobot --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for nanobot

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `nanobot` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name nanobot -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name nanobot -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for nanobot lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           nanobot (noisy-king-53529455)
Branch            main (br-odd-queen-bo4wj3bg)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-odd-queen-bo4wj3bg-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

nanobot needs one base URL for each endpoint. Add the path of each endpoint to `base_url`:

| API              | Base URL in `config.json` | nanobot sends requests to |
| ---------------- | ------------------------- | ------------------------- |
| Chat Completions | `base_url` + `/v1`        | `/v1/chat/completions`    |
| OpenAI Responses | `base_url` + `/openai/v1` | `/openai/v1/responses`    |

## Configure nanobot

Run `nanobot onboard` once to create `~/.nanobot/config.json` and the `~/.nanobot/workspace/` folder, then open `config.json` and add the following keys. Replace the two `apiBase` values with your own base URL, and keep the `${NEON_AI_GATEWAY_TOKEN}` placeholder:

```json filename="~/.nanobot/config.json"
{
  "providers": {
    "neonChat": {
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "apiBase": "https://br-odd-queen-bo4wj3bg-api.ai.c-11.us-east-2.aws.neon.tech/v1",
      "api": { "supportedApis": ["chat_completions"], "preferredApi": "chat_completions" }
    },
    "neonResponses": {
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "apiBase": "https://br-odd-queen-bo4wj3bg-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1",
      "api": { "supportedApis": ["responses"], "preferredApi": "responses" }
    }
  },
  "modelPresets": {
    "gpt": {
      "provider": "neonResponses",
      "model": "gpt-5-5",
      "maxTokens": 8192,
      "contextWindowTokens": 1050000
    },
    "kimi": {
      "provider": "neonChat",
      "model": "kimi-k3",
      "maxTokens": 8192,
      "contextWindowTokens": 1048576
    }
  },
  "agents": {
    "defaults": {
      "modelPreset": "gpt"
    }
  }
}
```

Each provider names one endpoint and the single API it accepts under `api`, and a preset picks a provider and a model ID. `agents.defaults.modelPreset` picks the preset that new sessions use. According to the nanobot configuration docs, each `${VAR_NAME}` placeholder resolves once, at startup, in memory only, so the token stays out of the file.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `nanobot` command, and `command nanobot` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
nanobot() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command nanobot "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
nanobot() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command nanobot "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads.

## Check the connection

Run nanobot with one message. The `-m` flag sends the message and then exits:

```bash filename="Terminal"
nanobot -m "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

nanobot prints each tool step as it runs, then the reply, which lists the first 10 primes from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  nanobot                            user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a chat session to list the presets from `config.json`, and run `/model <preset>` to switch to another one, which applies to the current session.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Connection (`provider`) | Endpoint         |
| ------------------------------------------------- | ----------------------- | ---------------- |
| GPT                                               | `neonResponses`         | OpenAI Responses |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `neonChat`              | Chat Completions |

For Gemini, use a Pro model such as `gemini-3-1-pro`, because nanobot sends a `temperature` setting that Gemini Flash models don't accept.

To add a model, add an entry under `modelPresets` with the model ID from the catalog, the connection for its family, and a `contextWindowTokens` value. The `limit` field for each model in [neon.com/models.json](https://neon.com/models.json) gives that value.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `nanobot` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

nanobot reads the token once, at startup, so a running gateway or chat session keeps the old token. After a rotation, the old token gets this message on its next request:

```text
The model request failed. Check the provider configuration or service status and try again.
```

Stop the running nanobot process and start it again to use the new token.

To stop nanobot from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same message. To connect again, create a new credential as in [Create a credential for nanobot](#create-a-credential-for-nanobot).

</Steps>

## Run nanobot in scripts and CI

`nanobot -m` runs one message in a session and prints the reply. The `-s` flag names the session, and the `-w` flag sets the workspace folder for that run. Use `-c` to point at a different config file. For a CI job, save this script as `ci/run-primes.sh`:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
nanobot -c ci/nanobot-config.json -s ci-primes -w "$(mktemp -d)" \
  -m "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit a `ci/nanobot-config.json` with the same `providers` and `modelPresets` as [Configure nanobot](#configure-nanobot), without the token. The job's environment then supplies the placeholder value.

## Run nanobot as a server

`nanobot gateway` runs the gateway in the foreground, and it serves the WebSocket channel and the browser interface on port `8765`, with a health endpoint on port `18790`. Both listen on `127.0.0.1` by default:

```bash filename="Terminal"
nanobot gateway
```

Check the health endpoint from another terminal:

```bash filename="Terminal"
curl http://127.0.0.1:18790/health
```

A client that sends its own messages needs a token. Set `tokenIssueSecret` under `channels.websocket` in `config.json`, then request a single-use token from `/webui/bootstrap` with that secret as a bearer token:

```bash filename="Terminal"
curl -H "Authorization: Bearer <secret>" http://127.0.0.1:8765/webui/bootstrap
```

The response includes a `token` field. Open `ws://127.0.0.1:8765/?client_id=<name>&token=<token>` with it, then send `{"content": "..."}` after the `ready` event. According to the WebSocket channel docs, each token works only once. Keep the secret private, and see [the full message format](https://github.com/HKUDS/nanobot/blob/main/docs/websocket.md) in the same docs.

## Use nanobot from Python

The Python SDK runs the same agent with the providers from `~/.nanobot/config.json`:

```python filename="run_primes.py"
import asyncio

from nanobot import Nanobot


async def main() -> None:
    async with Nanobot.from_config() as bot:
        result = await bot.run("Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.")
    print(result.content)


asyncio.run(main())
```

Install the package in the same environment with `python -m pip install nanobot-ai`. The result object also lists the tools the run used. Pass a `session_key` to keep history across calls, as the [Python SDK docs](https://github.com/HKUDS/nanobot/blob/main/docs/python-sdk.md) describe.

## Use nanobot in an editor over ACP

nanobot speaks the [Agent Client Protocol](https://agentclientprotocol.com/) over standard input and output. An ACP client starts nanobot with three arguments: `acp`, `--workspace`, and the absolute path to the project, each as a separate argument. The client then sends prompts over that connection, and nanobot streams its replies and tool steps back. No port is needed.

## Tools nanobot runs

nanobot sends the tool definitions with each request, and it runs the tools that the model calls on your machine:

- **Shell commands.** The `exec` tool runs a command in the workspace, as in `node primes.mjs` above.
- **File tools.** The model reads, writes, and edits files with `read`, `write_file`, and `apply_patch`. `tools.restrictToWorkspace` is `true` by default, so file tools resolve paths inside the workspace.
- **Web search.** The default search provider is DuckDuckGo, which needs no key. Set `tools.web.search.provider` in `config.json` to change it.

## Memory

nanobot keeps long-term memory in files in the agent workspace, which is `~/.nanobot/workspace/` by default:

- `USER.md` holds your preferences and facts about you.
- `memory/MEMORY.md` holds core facts.
- `memory/history.jsonl` holds summaries of older conversation turns.

When you ask nanobot to remember something, it can update the relevant file right away. Run `/dream` in a chat to consolidate the summaries into the memory files, and nanobot also runs Dream on a schedule. Each Dream update is a Git commit in the workspace, so you can read the change with `git -C ~/.nanobot/workspace log` and roll it back if needed.

## Usage limits

Each request includes nanobot's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Environment variable 'NEON_AI_GATEWAY_TOKEN' is not set.</summary>

nanobot found a `${NEON_AI_GATEWAY_TOKEN}` placeholder in `config.json`, but the variable is empty in the environment that started nanobot. Open a new shell so the `nanobot` function loads, or start nanobot from the environment that sets the variable. Run `nanobot status` to check the configuration after you change it.

</details>

<details>
<summary>The model request failed. Check the provider configuration or service status and try again.</summary>

Run `neon credentials list` to confirm the `nanobot` credential still exists, and start nanobot again so it reads the current token. See [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an account with OpenAI or Moonshot to use nanobot with Neon AI Gateway?">
No. The config above sends requests to the gateway with your Neon credential, and the gateway bills them to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why does this guide use Responses for GPT and Chat Completions for the other models?">
GPT models work with nanobot's tool calls through the OpenAI Responses endpoint, and the other families in the table work through Chat Completions.
</FaqItem>

<FaqItem question="Should I use one credential for nanobot and another for my app?">
Yes. A separate credential lets you rotate or revoke nanobot's token without affecting your app. The Neon CLI creates each one with `neon credentials create`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions) and [OpenAI Responses](/docs/ai-gateway/openai-responses) endpoint references.
- Read the [nanobot documentation](https://github.com/HKUDS/nanobot/tree/main/docs) for the rest of its settings.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
