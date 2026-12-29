---
title: Use Mistral Vibe with Neon AI Gateway
subtitle: Connect Mistral Vibe to Neon AI Gateway's Chat Completions and OpenAI Responses endpoints and run Claude, GPT, Gemini, Kimi, GLM, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T20:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Mistral Vibe](https://github.com/mistralai/mistral-vibe) is Mistral AI's open-source coding agent that runs in the terminal. You start it with the `vibe` command, and it reads your code, edits files, and runs commands.

Vibe reads its providers and models from `config.toml`. Each provider sets an `api_style` for the API it speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). Vibe sends Claude, Gemini, Kimi, GLM, and the other models to Chat Completions, and GPT models to Responses.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from a shell function, so the token stays out of `config.toml`. You'll also add the gateway as two providers, choose models, and run Vibe in scripts, agents, and editors.

## Demo

The tabs below show Mistral Vibe 3.2.7 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Vibe on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve the command, and reporting the output.

![Mistral Vibe creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/mistral-vibe-neon-ai-gateway/mistral-vibe-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the Neon models from `config.toml`, followed by Mistral Large 4, which Vibe includes by default.

![Mistral Vibe /model picker listing claude-sonnet-5-5, gpt-5-5, and claude-haiku-5-5 above Mistral Large 4](https://cdn.neonapi.io/public/guides/mistral-vibe-neon-ai-gateway/mistral-vibe-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the permission prompt that Vibe opens before it runs a shell command.

![Mistral Vibe permission prompt asking to allow the node command once, with options to allow for the session, always allow, or deny](https://cdn.neonapi.io/public/guides/mistral-vibe-neon-ai-gateway/mistral-vibe-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Mistral Vibe uses the gateway

Vibe reads the token from the environment variable that each provider names in `api_key_env_var`. A shell function sets that variable from your keychain or a token file each time you run `vibe`. Vibe sends each model request with its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, Vibe runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/mistral-vibe-neon-ai-gateway/mistral-vibe-neon-ai-gateway-flow.svg" title="Mistral Vibe on your machine reads its providers from config.toml. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. Vibe sends each model request with its tools to your branch's gateway host: Claude, Kimi, GLM, and other chat models to /v1/chat/completions, and GPT models to /openai/v1/responses. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Vibe runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Mistral Vibe](https://github.com/mistralai/mistral-vibe), installed with `uv tool install --python 3.14 mistral-vibe`, or with the install script from the README, `curl -LsSf https://mistral.ai/vibe/install.sh | bash`. Run `vibe --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir mistral-vibe-neon && cd mistral-vibe-neon
neon link --project-name mistral-vibe --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Vibe

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `mistral-vibe` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name mistral-vibe -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name mistral-vibe -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Vibe lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           mistral-vibe (aged-cake-59042483)
Branch            main (br-falling-glitter-bn5feoxj)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-falling-glitter-bn5feoxj-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Vibe needs one base URL for each endpoint. Add the path of each endpoint to `base_url`:

| API              | Base URL in `config.toml` | Vibe sends requests to |
| ---------------- | ------------------------- | ---------------------- |
| Chat Completions | `base_url` + `/v1`        | `/v1/chat/completions` |
| OpenAI Responses | `base_url` + `/openai/v1` | `/openai/v1/responses` |

## Configure Vibe

Vibe reads `~/.vibe/config.toml`. Set `VIBE_HOME` to use another folder. Save the following as that file, with your own `base_url` in each provider:

```toml filename="~/.vibe/config.toml"
active_model = "claude-sonnet-5-5"
enable_telemetry = false

[[providers]]
name = "neon-chat"
api_base = "https://br-falling-glitter-bn5feoxj-api.ai.c-10.us-east-2.aws.neon.tech/v1"
api_key_env_var = "NEON_AI_GATEWAY_TOKEN"
api_style = "openai"
backend = "generic"

[[providers]]
name = "neon-gpt"
api_base = "https://br-falling-glitter-bn5feoxj-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
api_key_env_var = "NEON_AI_GATEWAY_TOKEN"
api_style = "openai-responses"
backend = "generic"

[[models]]
name = "claude-sonnet-5-5"
provider = "neon-chat"
input_price = 2
output_price = 10

[[models]]
name = "gpt-5-5"
provider = "neon-gpt"
input_price = 5
output_price = 30
```

In the config above:

- `api_style = "openai"` sends Chat Completions requests, and `api_style = "openai-responses"` sends OpenAI Responses requests. According to Vibe's source, the other values are `anthropic`, `reasoning`, `vertex-anthropic`, and `bedrock-anthropic`, which this guide doesn't use.
- `api_key_env_var` names the environment variable that holds the token. The variable is read from the process environment, so `vibe` needs the shell function from the next step.
- `backend = "generic"` marks the provider as an OpenAI-compatible endpoint rather than Mistral's own API.
- Each `[[models]]` entry takes its `name` from the model ID in the [model catalog](/docs/ai-gateway/overview#available-models), and its `provider` from a `name` under `[[providers]]`.
- `input_price` and `output_price` are in dollars per million tokens. Vibe uses them for the `--max-price` limit in [Run Vibe in scripts and CI](#run-vibe-in-scripts-and-ci). The values above are the list prices from the catalog.
- `active_model` names the model that new sessions start on.
- `enable_telemetry = false` turns off usage telemetry, as the [Vibe README](https://github.com/mistralai/mistral-vibe#data-collection-and-usage) describes.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `vibe` command, and `command vibe` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
vibe() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command vibe "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
vibe() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command vibe "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The variable is set when the process starts, so a `vibe` session that's already running keeps the token it started with.

Commands that Vibe runs from its shell tool can also read `NEON_AI_GATEWAY_TOKEN`, so approve only commands you recognize, and revoke the credential if you think it leaked.

## Check the connection

Run `vibe` in a project folder. With the variable set, Vibe opens the session right away. Without it, Vibe starts a setup screen that asks you to sign in to Mistral or paste a Mistral API key.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Vibe asks before it runs `node`. Select **Allow once**. It then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  mistral-vibe                       user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to pick another model. Vibe lists the models from `config.toml` by their `name`. Press `/` in the picker to search it. Vibe keeps the choice for the session. To start on a model, pass it with `--model`, as in `vibe --model gpt-5-5`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | `api_style`        | Endpoint         |
| ------------------------------------------ | ------------------ | ---------------- |
| Claude                                     | `openai`           | Chat Completions |
| GPT                                        | `openai-responses` | OpenAI Responses |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `openai`           | Chat Completions |

To add a model, add a `[[models]]` entry with its ID as the `name`, `provider = "neon-gpt"` for GPT or `provider = "neon-chat"` for the other families, and its prices from the catalog.

The picker header shows the model and its thinking level, `low` for Claude Sonnet 5.5 by default. Pass `--thinking` with a level to set it for one run, as in `vibe --thinking high --model claude-sonnet-5-5`.

Vibe's `/model` picker also lists Mistral Large 4, which Vibe includes by default. Picking it without a Mistral sign-in or API key fails with a sign-in error. To remove it from the list, add `enable_builtin_models = false` at the top of `config.toml`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `mistral-vibe` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `mistral-vibe`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `vibe` session that's already open keeps the old token, and its next request fails with this error:

```text
✕ Error: Invalid API key (from env var NEON_AI_GATEWAY_TOKEN). Please check your API key and try again.
```

Exit that session, then run `vibe -c` in the same folder to continue the conversation with the new token. The `-c` flag continues the most recent session in that folder.

To stop Vibe from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `Invalid API key` error. To connect again, create a new credential as in [Create a credential for Vibe](#create-a-credential-for-vibe).

</Steps>

## Run Vibe in scripts and CI

`vibe -p` runs one prompt, prints the reply, and exits. Pass the prompt after `-p`, and add `--auto-approve` so shell commands and file edits run without a prompt:

```bash filename="Terminal"
vibe -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." --model claude-sonnet-5-5 --auto-approve
```

Use `--auto-approve` only on a runner you can discard. Without it, Vibe denies a tool call that needs approval and tells the model so. For example, Vibe prints `Tool call denied: file_system.bash (needs approval, which a headless run cannot give)` when a shell command needs approval.

The output format is set with `--output`. `text` prints the reply. `streaming` prints one JSON object per message as it arrives. According to Vibe's docs, `json` prints every message at the end of the run. The run exits with these codes:

| Code | Meaning                                                                                                                |
| ---- | ---------------------------------------------------------------------------------------------------------------------- |
| `0`  | The agent finished.                                                                                                    |
| `1`  | The run couldn't start, for example with an unknown `--model` or an invalid token.                                     |
| `2`  | The model API failed after retries, or the runtime failed.                                                             |
| `3`  | The agent stopped before it finished. The limits are `--max-turns`, `--max-price`, `--max-tokens`, and `--time-limit`. |
| `4`  | The experimental `--agent-socket` server aborted the run (per Vibe's docs).                                            |

A run that hits `--max-turns` prints `Stopped: turn_limit` and exits with `3`. A run that reaches `--max-price` counts cost from the `input_price` and `output_price` values in `config.toml`. It stops with `price_limit` and exit `3`.

For a CI runner, store a token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit the `config.toml` from [Configure Vibe](#configure-vibe) as `ci/vibe-config.toml`. The script copies that file into a temporary `VIBE_HOME`, so Vibe doesn't write to your repository:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export VIBE_HOME="$(mktemp -d)/vibe"
mkdir -p "$VIBE_HOME"
cp ci/vibe-config.toml "$VIBE_HOME/config.toml"
vibe -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --model claude-sonnet-5-5 --auto-approve --max-turns 10 --max-price 1 --output text
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The runner doesn't need the shell function from [Configure Vibe](#configure-vibe), because the secret is already in the environment.

## Use Vibe agents with their own model

An agent profile is a TOML file in `~/.vibe/agents/`, and each one can set its own model with `active_model`. This profile pins Claude Haiku 5.5 for read-only questions:

```toml filename="~/.vibe/agents/reviewer.toml"
display_name = "Reviewer"
description = "Reads code and answers questions, on Claude Haiku 5.5"
active_model = "claude-haiku-5-5"
```

Start a session on that profile with `vibe --agent reviewer`. The agent's model replaces `active_model` from `config.toml` for that session. The agent can only pick a model that has an entry under `[[models]]`, so add one for `claude-haiku-5-5` with `provider = "neon-chat"`.

## Use Vibe in editors with ACP

`vibe-acp` runs Vibe as an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output. An editor that supports ACP starts it and sends requests to it. Its sessions list the models from `config.toml`, with the Neon models first.

## Usage limits

Each request includes Vibe's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Vibe retries it. According to Vibe's source, it waits for the time in the `retry-after` header when the gateway sends one.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error: Invalid API key (from env var NEON_AI_GATEWAY_TOKEN). Please check your API key and try again.</summary>

The gateway rejected the token. The credential may be revoked, or `NEON_AI_GATEWAY_TOKEN` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and start a new `vibe` session so it reads the current token. A rotated token also needs a new session, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Error: Missing MISTRAL_API_KEY environment variable for mistral provider</summary>

Vibe found no `config.toml` with a provider that uses a key from the environment, so it fell back to Mistral's own provider. Check that `~/.vibe/config.toml` exists, or that `VIBE_HOME` points to the folder that holds it.

</details>

<details>
<summary>Error: Unknown model: &lt;name&gt;. Available: ...</summary>

The `--model` value doesn't match a `name` in `[[models]]`. The message lists the names that Vibe can use, which doesn't include `mistral-large-4-0` when `enable_builtin_models = false` is set.

</details>

<details>
<summary>Tool call denied: file_system.bash (needs approval, which a headless run cannot give)</summary>

A headless run can't approve a shell command, so it denies the call and continues. Add `--auto-approve` to the command if the runner can run the command without a prompt.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Mistral account to use Vibe with Neon AI Gateway?">
No. When the variable named in `api_key_env_var` is set, Vibe opens a session without the Mistral sign-in screen. The gateway bills the requests to your AI Gateway prepaid balance, not to a Mistral account.
</FaqItem>

<FaqItem question="Can I keep the token in .env instead of a shell function?">
Vibe reads `$VIBE_HOME/.env`, so a `NEON_AI_GATEWAY_TOKEN=` line there works. The shell function keeps the token out of a file in your Vibe folder, and it reads the token from the keychain or the token file each time you run `vibe`.
</FaqItem>

<FaqItem question="Can I use Vibe in Zed or JetBrains IDEs?">
According to [Vibe's ACP setup guide](https://github.com/mistralai/mistral-vibe/blob/main/docs/acp-setup.md), Zed reads an `agent_servers` entry in `~/.config/zed/settings.json` with `"type": "custom"` and `"command": "vibe-acp"`, and JetBrains AI Assistant has a Mistral Vibe agent. The editor starts `vibe-acp` with its own environment, so start the editor from a shell where `NEON_AI_GATEWAY_TOKEN` is set.
</FaqItem>

<FaqItem question="What happens to the code Vibe sends to the gateway?">
Vibe sends your prompts and the contents of the files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) and [OpenAI Responses](/docs/ai-gateway/openai-responses) references.
- For Vibe's configuration, headless mode, and ACP setup, see the [Vibe configuration reference](https://github.com/mistralai/mistral-vibe/blob/main/docs/reference/configuration.md) and the [programmatic mode docs](https://github.com/mistralai/mistral-vibe/blob/main/docs/programmatic-mode.md).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
