---
title: Use Kimi Code CLI with Neon AI Gateway
subtitle: Connect Kimi Code CLI to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Kimi K3, Claude, GPT, GLM, Qwen, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-20T21:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Kimi Code CLI](https://github.com/MoonshotAI/kimi-code) is a terminal coding agent from Moonshot AI that you start with the `kimi` command. According to its README, it replaces the archived Python Kimi CLI.

Kimi Code reads its providers and models from `~/.kimi-code/config.toml`, and each provider has a type that sets the API it speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). With all three, Kimi Code can run Kimi K3, Claude, GPT, and open-weight models like GLM-5.3 and Qwen3.5.

One Neon credential covers all of them. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to pass the credential to Kimi Code through an environment variable, so the token stays out of `config.toml`. You'll also add the gateway as providers, choose models, and use Kimi Code in scripts and editors.

## Demo

The tabs below show Kimi Code CLI 2.10.1 running through the gateway on Linux:

<Tabs labels={["Session", "Models", "Switch"]}>

<TabItem>

**Session** shows Kimi K3 writing `primes.mjs`, running it with `node` after you approve each step, and reporting the output.

![Kimi Code creating and running primes.mjs on Kimi K3 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/kimi-code-neon-ai-gateway/kimi-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the providers from `config.toml`, and the **Thinking** switch below the list.

![Kimi Code /model picker listing Kimi K3, Claude Sonnet 5.5, GPT-5.5, and GLM 5.3 under the Neon providers](https://cdn.neonapi.io/public/guides/kimi-code-neon-ai-gateway/kimi-code-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Switch** shows Kimi K3 writing and running `primes.mjs`, then `/model` switching the same session to Claude Sonnet 5.5, which answers a question about the output.

![Kimi Code session that switches from Kimi K3 to Claude Sonnet 5.5 and answers a follow-up question through Neon AI Gateway](https://cdn.neonapi.io/public/guides/kimi-code-neon-ai-gateway/kimi-code-neon-ai-gateway-switch.png)

</TabItem>

</Tabs>

## How Kimi Code uses the gateway

Before each model request, Kimi Code reads the provider's `api_key_env` setting and takes the token from that environment variable. A shell function sets the variable from your keychain or a token file for each `kimi` command. Kimi Code sends each request with its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, like a shell command or a file edit, Kimi Code runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/kimi-code-neon-ai-gateway/kimi-code-neon-ai-gateway-flow.svg" title="Kimi Code on your machine reads its providers from config.toml. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. Kimi Code sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Kimi K3, GLM, and other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Kimi Code runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code), installed with `npm install -g @moonshot-ai/kimi-code`. The npm package asks for Node.js 24.15.0 or later, and the install docs list Node.js 22.19.0 or later. Run `kimi --version` to check the installed version. The README also lists a Homebrew formula, `kimi-code`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir kimi-code-neon && cd kimi-code-neon
neon link --project-name kimi-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Kimi Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `kimi-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name kimi-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name kimi-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`, and a separate credential for Kimi Code lets you rotate or revoke it without affecting that default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           kimi-code (steep-waterfall-08257741)
Branch            main (br-flat-dawn-bozv61bf)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-flat-dawn-bozv61bf-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Kimi Code needs a base URL for each API, built from `base_url`. Each provider adds the path of its own endpoint:

| API                | Base URL in `config.toml` | Kimi Code sends requests to |
| ------------------ | ------------------------- | --------------------------- |
| Chat Completions   | `base_url` + `/v1`        | `/v1/chat/completions`      |
| OpenAI Responses   | `base_url` + `/openai/v1` | `/openai/v1/responses`      |
| Anthropic Messages | `base_url` + `/anthropic` | `/anthropic/v1/messages`    |

## Configure Kimi Code

Kimi Code creates `~/.kimi-code/config.toml` the first time it runs. Save the following as that file, with your own `base_url` in each provider. This config has one provider for each API and one model per provider:

```toml filename="~/.kimi-code/config.toml"
default_model = "kimi-k3"

[providers.neon-kimi]
type = "kimi"
base_url = "https://br-flat-dawn-bozv61bf-api.ai.c-11.us-east-2.aws.neon.tech/v1"
api_key_env = "NEON_AI_GATEWAY_TOKEN"

[providers.neon-claude]
type = "anthropic"
base_url = "https://br-flat-dawn-bozv61bf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
api_key_env = "NEON_AI_GATEWAY_TOKEN"

[providers.neon-gpt]
type = "openai_responses"
base_url = "https://br-flat-dawn-bozv61bf-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1"
api_key_env = "NEON_AI_GATEWAY_TOKEN"

[providers.neon-chat]
type = "openai"
base_url = "https://br-flat-dawn-bozv61bf-api.ai.c-11.us-east-2.aws.neon.tech/v1"
api_key_env = "NEON_AI_GATEWAY_TOKEN"

[models.kimi-k3]
provider = "neon-kimi"
model = "kimi-k3"
max_context_size = 1048576
display_name = "Kimi K3"
capabilities = ["thinking", "image_in"]

[models.claude-sonnet-5-5]
provider = "neon-claude"
model = "claude-sonnet-5-5"
max_context_size = 1000000
display_name = "Claude Sonnet 5.5"
capabilities = ["thinking", "image_in"]

[models.gpt-5-5]
provider = "neon-gpt"
model = "gpt-5-5"
max_context_size = 1050000
display_name = "GPT-5.5"
capabilities = ["thinking", "image_in"]

[models.glm-5-3]
provider = "neon-chat"
model = "glm-5-3"
max_context_size = 1048576
display_name = "GLM 5.3"
```

In the config above:

- `type` sets the protocol. `kimi` sends Kimi's Chat Completions requests, `anthropic` sends Anthropic Messages requests, `openai_responses` sends OpenAI Responses requests, and `openai` sends Chat Completions requests for any other model.
- `api_key_env` names the environment variable that holds the token. Kimi Code reads it from its own process environment, not from your shell profile. Set the variable with the shell function in the next step.
- `max_context_size` is the context length from the [model catalog](/docs/ai-gateway/overview#available-models). Kimi Code uses it to decide when to compact the conversation.
- `capabilities` declares thinking and image input for a model. The GLM model leaves out `image_in`, because GLM-5.3 rejects images.
- Models under `[models]` appear in `/model` under the `display_name`, and `default_model` must name one of them.

According to Kimi Code's docs, `api_key` takes a literal key in the file. `api_key_env` reads the key from an environment variable instead, so the token stays out of the file.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `kimi` command, and `command kimi` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
kimi() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command kimi "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
kimi() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command kimi "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The variable is set when the process starts, so a `kimi` session that's already running keeps the token it started with.

Commands that Kimi Code runs, from its shell tool and from `!` shell mode, can also read `NEON_AI_GATEWAY_TOKEN`, so approve only commands you recognize, and revoke the credential if you think it leaked.

## Check the connection

Run `kimi` in a project directory. The first time you open a folder, Kimi Code asks whether to trust it. Select **Trust and continue**. The welcome panel then shows `Model: Kimi K3`.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Kimi Code asks before it writes the file and again before it runs `node primes.mjs`. Select **Approve once** each time by pressing `1`. It then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  kimi-code                          user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to pick another provider's model. Kimi Code saves your choice and starts with it the next time. The picker warns that switching models invalidates the prompt cache, and it suggests `/new` to avoid the extra token cost. To start on a model, pass its key from `config.toml` with `-m`, as in `kimi -m claude-sonnet-5-5`.

These model families work with tool calls through the gateway with the provider type in the Type column. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                       | Type               | Notes                                                                              |
| ---------------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| Kimi                         | `kimi`             | Thinking is on by default. The `openai` type also works.                           |
| Claude                       | `anthropic`        | Caching works without extra settings.                                              |
| GPT                          | `openai_responses` | OpenAI Responses.                                                                  |
| GLM, Qwen, Grok, and gpt-oss | `openai`           | Chat Completions. Check the catalog's **Inputs** column before you add `image_in`. |

To add another model, add a `[models.<name>]` entry under the provider with the matching type, and set `max_context_size` to the model's context window from the catalog.

Thinking is on by default for new sessions. Turn it off or change its level from the **Thinking** switch in `/model`, or set `[thinking]` in `config.toml`. The `[thinking]` table applies to every model in the file.

Kimi Code's `/login` command lists only Kimi platforms, so this guide sets up the gateway in `config.toml` instead.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `kimi-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `kimi-code`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

A session that's already open keeps the old token, and its next request fails with this error:

```text
Error: [provider.auth_error] invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

Exit that session, then run `kimi -c` in the same directory to continue the conversation with the new token.

To stop Kimi Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Revoking the credential produces the same `provider.auth_error` message. To connect again, create a new credential as in [Create a credential for Kimi Code](#create-a-credential-for-kimi-code).

</Steps>

## Use Kimi Code in scripts and CI

Print mode runs one prompt, prints the reply, and exits. Pass the prompt with `-p`:

```bash filename="Terminal"
kimi -m kimi-k3 -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

In print mode, file writes and shell commands run without an approval prompt, so run it only on a runner you can discard. Add `--output-format stream-json` to get one JSON object per line on standard output, with the reply in the object that has `"role":"assistant"`. The run exits with `0` on success and `1` when a request fails. To continue a session, run `kimi -r <session-id> -p "<prompt>"`.

For a CI runner, store a separate credential's token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit the `config.toml` from [Configure Kimi Code](#configure-kimi-code) as `ci/kimi-config.toml`. The runner needs Node.js 24.15 or later and `npm install -g @moonshot-ai/kimi-code`. The script runs from the repository root and copies that file into a temporary `KIMI_CODE_HOME`, so Kimi Code doesn't write to your repository:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export KIMI_CODE_HOME="$(mktemp -d)/kimi-code"
mkdir -p "$KIMI_CODE_HOME"
cp ci/kimi-config.toml "$KIMI_CODE_HOME/config.toml"
kimi -m kimi-k3 -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The runner doesn't need the shell function from [Configure Kimi Code](#configure-kimi-code), because the secret is already in the environment.

## Use Kimi Code in editors with ACP

`kimi acp` runs Kimi Code as an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output. An editor that supports ACP can use it as its agent. The provider's `api_key_env` supplies the token, so the editor doesn't need a login. If the token is invalid, prompts fail with `Authentication required: invalid or missing credential`.

According to Kimi Code's docs, Zed reads an `agent_servers` entry in `~/.config/zed/settings.json` with `"type": "custom"`, `"command": "kimi"`, and `"args": ["acp"]`. JetBrains' AI Chat reads a similar entry, and it needs the full path to `kimi`, which `which kimi` prints. Editors that start `kimi` don't set `NEON_AI_GATEWAY_TOKEN`, so start the editor from a shell where the function has set it.

According to the README of Kimi Code's VS Code extension, the extension reads the same `config.toml` as the CLI when both use the same `KIMI_CODE_HOME`.

## Usage limits

Each request includes Kimi Code's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Kimi Code waits and retries it. If the limit hasn't reset after its retries, Kimi Code exits with code `1`. According to Kimi Code's environment variable reference, `KIMI_CODE_INFINITE_RETRY=1` keeps it retrying.

The gateway also returns `429` when your prepaid balance drops below $2. Add credits on the **AI gateway credits** card under **Billing** in the Neon Console.

## Troubleshooting

<details>
<summary>Error: [provider.auth_error] invalid or missing credential</summary>

The gateway rejected the token. The session may be open during a rotation, the credential may be revoked, or `NEON_AI_GATEWAY_TOKEN` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and start a new `kimi` session so it reads the current token. A revoked credential returns the same message, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Provider "neon-kimi" declares api_key_env ... but the environment variable is not set or is empty</summary>

The full message is `error: failed to run prompt: Provider "neon-kimi" declares api_key_env = "NEON_AI_GATEWAY_TOKEN" in config.toml, but the environment variable is not set or is empty.` Check that the shell function is loaded in this shell, and that `~/.neon-ai-gateway-token` or the keychain item exists. Kimi Code doesn't read `KIMI_API_KEY` as a fallback, so exporting that variable doesn't help.

</details>

<details>
<summary>Prompt turn ended with reason: failed</summary>

Print mode shows only `error: failed to run prompt: Prompt turn ended with reason: failed`, without the gateway's reason, which is in `~/.kimi-code/logs/kimi-code.log`. Common causes are an invalid token and `429` responses that didn't clear after the retries.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Is Kimi Code the same as the Kimi CLI that Moonshot archived?">
No. According to the README of the archived [Kimi CLI](https://github.com/MoonshotAI/kimi-cli), Kimi Code CLI replaces it, and the README says existing installations are no longer supported and will stop working. According to the README's migration notes, on first launch Kimi Code offers to migrate config, MCP servers, input history, and sessions from `~/.kimi/`, and login credentials, MCP authorizations, and Kimi CLI plugins aren't migrated.
</FaqItem>

<FaqItem question="Do I need a Kimi account to use Kimi Code with Neon AI Gateway?">
No. The providers in this guide use the Neon credential from `api_key_env`, so you don't run `/login`. Kimi Code's `/login` command only signs in to Kimi platforms. The gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="What happens to the code Kimi Code sends to the gateway?">
Kimi Code sends your prompts and the contents of the files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For the provider types, environment variables, and ACP setup, see the [Kimi Code providers reference](https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/configuration/providers.md) and the [ACP reference](https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/reference/kimi-acp.md).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
