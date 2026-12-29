---
title: Use gptme with Neon AI Gateway
subtitle: Connect gptme to Neon AI Gateway's Chat Completions endpoint and run GPT, Gemini, Kimi, GLM, Qwen, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[gptme](https://gptme.org) is an open-source terminal agent that runs shell commands, edits files, and works on your code. You start it with the `gptme` command, and it reads its providers and models from `config.toml`.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). gptme sends GPT, Gemini, Kimi, GLM, Qwen, and Grok models to that endpoint through a custom provider. Claude models use the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) in a separate section, because the stable release of gptme doesn't read the base URL for Claude.

One Neon credential covers the model families in this guide. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a custom provider, keep the token in a shell function, and check the connection. You'll also choose models, switch models in a session, resume a conversation, and run gptme in scripts.

## Demo

The tabs below show gptme 0.39.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Resume"]}>

<TabItem>

**Session** shows gptme on GPT-5.5 at the approval prompt before it saves `primes.mjs`. The tool asks before each file write and shell command.

![gptme on GPT-5.5 through Neon AI Gateway, showing the save approval prompt with the generated primes.mjs code](https://cdn.neonapi.io/public/guides/gptme-neon-ai-gateway/gptme-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows `/model neon/kimi-k3` switching the session to Kimi K3, and `/model` printing the current model.

![gptme session with /model neon/kimi-k3 followed by /model, which reports Current model: neon/kimi-k3](https://cdn.neonapi.io/public/guides/gptme-neon-ai-gateway/gptme-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Resume** shows a conversation reopened with `gptme -r --name`, with the earlier messages above the prompt.

![gptme resumed conversation showing earlier messages and an empty prompt](https://cdn.neonapi.io/public/guides/gptme-neon-ai-gateway/gptme-neon-ai-gateway-resume.png)

</TabItem>

</Tabs>

## How gptme uses the gateway

gptme reads the token from the `NEON_AI_GATEWAY_TOKEN` environment variable that the provider names in `api_key_env`. A shell function sets that variable from your keychain or a token file each time you run `gptme`. For each model request, gptme sends the conversation and its tool definitions to the gateway. When the model asks for a tool, such as a shell command or a file edit, gptme runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/gptme-neon-ai-gateway/gptme-neon-ai-gateway-flow.svg" title="gptme on your machine gets the Neon AI Gateway token from a shell function, which reads your keychain or a token file. gptme reads its providers from config.toml. It sends each model request with its tools to your branch's gateway host. GPT, Gemini, Kimi, GLM, Qwen, and Grok models go to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, gptme runs it on your machine and sends the output in the next request." />

## Prerequisites

- [gptme](https://gptme.org/docs/getting-started.html), installed with `uv tool install gptme`. Run `gptme --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir gptme-neon && cd gptme-neon
neon link --project-name gptme --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for gptme

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `gptme` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name gptme -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name gptme -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for gptme lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           gptme (super-violet-29829387)
Branch            main (br-royal-boat-bncn01x9)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-royal-boat-bncn01x9-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

gptme needs the Chat Completions path added to `base_url`, which is `/v1`. The config below uses `base_url` with `/v1` at the end.

## Configure gptme

gptme reads `~/.config/gptme/config.toml`. Save the following as that file, with your own `base_url`:

```toml filename="~/.config/gptme/config.toml"
[env]
TOOL_FORMAT = "tool"

[models]
default = "neon/gpt-5-5"

[[providers]]
name = "neon"
base_url = "https://br-royal-boat-bncn01x9-api.ai.c-10.us-east-2.aws.neon.tech/v1"
api_key_env = "NEON_AI_GATEWAY_TOKEN"
default_model = "gpt-5-5"
```

In the config above:

- `name` is the provider name you use in model IDs, such as `neon/gpt-5-5`.
- `api_key_env` names the environment variable that holds the token. The config file doesn't store the token.
- `default_model` is the model that `-m neon` uses.
- `[models] default` sets the model for new sessions.
- `TOOL_FORMAT = "tool"` sends tool definitions with each request, so the model returns structured tool calls. gptme's default format, `markdown`, asks the model to write tool calls as fenced code blocks instead. The `--tool-format` flag sets the same value for one run.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `gptme` command, and `command gptme` runs the installed binary. It also sets `GPTME_FOLD_SYSTEM_MESSAGES=1`, because gptme reads that variable from the shell environment and not from `[env]`. Gemini and Qwen models need it:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
gptme() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" GPTME_FOLD_SYSTEM_MESSAGES=1 command gptme "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
gptme() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" GPTME_FOLD_SYSTEM_MESSAGES=1 command gptme "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The variable is set when the process starts, so a `gptme` session that's already running keeps the token it started with.

## Check the connection

Run `gptme` in a project folder, and give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

gptme asks before it saves the file and before it runs `node`. Press Enter to accept the default, `Y`, at each prompt, and it then prints the first 10 primes, from 2 to 29.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  gptme                              user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Pass a model with `-m`, or switch inside a session with `/model`. Use the `neon/` prefix followed by a model ID:

```bash filename="Terminal"
gptme -m neon/kimi-k3
```

```text
/model neon/kimi-k3
```

The `/models neon` command doesn't list the gateway's models, and you can see its output in [Troubleshooting](#troubleshooting).

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Provider | Endpoint         |
| ------------------------- | -------- | ---------------- |
| GPT                       | `neon`   | Chat Completions |
| Gemini                    | `neon`   | Chat Completions |
| Kimi, GLM, Qwen, and Grok | `neon`   | Chat Completions |

Only GPT-5 models work with tools in this setup, and of the Gemini models, only Gemini 3.1 Pro does.

To add a model, use its ID as the value after `neon/`. Output limits and cache prices for each model are in [`neon.com/models.json`](https://neon.com/models.json). `/model` shows `$0` prices for these models. Claude models are in the [Use Claude models](#use-claude-models) section.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `gptme` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `gptme`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

After a rotation, the old token stops working. A gptme run that starts with the old token fails with this error:

```text
· ERROR    Error code: 401 - {'error': {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.'}}
```

Start a new `gptme` session to pick up the new token. gptme stores conversations on disk, so `gptme -r` continues the same conversation with the new token.

To stop gptme from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `invalid or missing credential` error. To connect again, create a new credential as in [Create a credential for gptme](#create-a-credential-for-gptme).

</Steps>

## Use Claude models

The stable gptme release, 0.39.0, sends Claude requests to `api.anthropic.com` and ignores `ANTHROPIC_BASE_URL`, so the gateway doesn't receive them. According to gptme's source, the Anthropic provider in [`llm_anthropic.py`](https://github.com/gptme/gptme/blob/master/gptme/llm/llm_anthropic.py) reads `ANTHROPIC_BASE_URL`. That support is in a pre-release build, which can change before a stable release includes it. Install the pre-release build, pinned to version 0.39.1.dev20261217:

```bash filename="Terminal"
uv tool install --force --prerelease=allow "gptme==0.39.1.dev20261217"
```

Add the gateway's Anthropic endpoint to `[env]`, and keep the Chat Completions provider from the [Configure gptme](#configure-gptme) section for the other models. Claude's endpoint is the branch's `base_url` with `/anthropic` at the end:

```toml filename="~/.config/gptme/config.toml"
[env]
ANTHROPIC_BASE_URL = "https://br-royal-boat-bncn01x9-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
TOOL_FORMAT = "tool"
```

The shell function also sets `ANTHROPIC_API_KEY` to the same token, because gptme reads that variable for the `anthropic` provider. Replace the function with this version:

```bash filename="~/.bashrc"
gptme() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" ANTHROPIC_API_KEY="$(cat ~/.neon-ai-gateway-token)" GPTME_FOLD_SYSTEM_MESSAGES=1 command gptme "$@"
}
```

Then run a Claude model with `-m anthropic/claude-sonnet-5-5`. Claude Haiku 5.5 and Opus 5.5 use the same provider, so copy their IDs from the catalog. gptme sends Claude requests with prompt caching, so later requests in a session read most of their input from the cache.

## Run gptme in scripts and CI

`-n` (`--non-interactive`) runs one prompt without prompts and exits when the agent finishes. `-y` (`--no-confirm`) skips the approval prompts, so commands and file writes run without asking. Use `-y` only on a runner you can discard:

```bash filename="Terminal"
gptme -n -y -m neon/gpt-5-5 "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Pass `--output-format json` to print one JSON object per line on stdout, which a script can parse:

```bash filename="Terminal"
gptme -n -y --output-format json -m neon/gpt-5-5 "Reply with the single word ok."
```

gptme exits with `0` when the run finishes, and it exits with `76` when a request fails with an error such as the `401` above.

Conversations are stored in `~/.local/share/gptme/logs/<name>/`, with the messages in `conversation.jsonl` and the settings in `config.toml`. Pass `--name` to set the name, and `-r` to continue the most recent conversation in the workspace. Use `-r --name <name>` to pick a conversation:

```bash filename="Terminal"
gptme -r --name primes-run
```

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`. Skip the shell function, because the variable is already in the environment, and set `GPTME_FOLD_SYSTEM_MESSAGES=1` in the job as well.

## Usage limits

Each request includes gptme's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). According to gptme's docs, it retries a failed request with a backoff, and `GPTME_LLM_MAX_RETRIES` sets the number of attempts.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`Error code: 401 - {'error': {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.'}}`</summary>

The gateway rejected the token. The credential may be rotated or revoked, or `NEON_AI_GATEWAY_TOKEN` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and start a new `gptme` session so it reads the current token. See [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>`neon provider: unavailable (HTTP 401)`</summary>

This line comes from `/models neon`. gptme doesn't send the token when it lists a custom provider's models, so the gateway returns `401` for the list, while requests still work. Choose a model with `/model neon/<model-id>` or `-m neon/<model-id>`, and copy the model ID from the [model catalog](/docs/ai-gateway/overview#available-models).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI account?">
No. gptme authenticates to the gateway with a Neon credential, and the gateway bills your prepaid AI Gateway balance. Claude requests also use the Neon credential, through the pre-release build in [Use Claude models](#use-claude-models).
</FaqItem>

<FaqItem question="Why does the config set the tool format?">
The `tool` format makes gptme send tool definitions with each request, so the reply comes back as structured tool calls. Without it, gptme falls back to asking the model for tool calls inside fenced code blocks.
</FaqItem>

<FaqItem question="Can I keep the token in a .env file instead of a shell function?">
The config file only names the variable that holds the token. The shell function fills that variable from your keychain or token file each time you run `gptme`, so the token stays out of `config.toml` and your project folder.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- To learn about the endpoint this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) reference.
- For Claude models, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) reference.
- For gptme's configuration, providers, and tool formats, see the [gptme providers guide](https://gptme.org/docs/providers.html) and the [tool formats page](https://gptme.org/docs/tool-formats.html). According to gptme's docs, `gptme-server` runs a web UI on the same configuration.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
