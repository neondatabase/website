---
title: Use Hermes Agent with Neon AI Gateway
subtitle: Connect Hermes Agent to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Gemini, Kimi, GLM, and Grok with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T01:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Hermes Agent](https://github.com/NousResearch/hermes-agent) is Nous Research's open-source agent that runs in the terminal. You start it with the `hermes` command, and it reads your code, edits files, and runs commands.

Hermes reads its providers from `~/.hermes/config.yaml`, and each provider sets a `transport` for the API it speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Hermes sends Claude models to Anthropic Messages, GPT models to Responses, and the other models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from your keychain or a token file, so the token stays out of `config.yaml`. You'll also add the gateway as three providers, choose models, set a fallback model, and route subagents to another model.

## Demo

The tabs below show Hermes Agent v1.0.8 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session.** Hermes writes `primes.mjs` with Claude Sonnet 5.5, runs it with Node, and reports the output.

![Hermes Agent session that writes and runs primes.mjs on Claude Sonnet 5.5](https://cdn.neonapi.io/public/guides/hermes-agent-neon-ai-gateway/hermes-agent-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models.** The `/model` picker lists the providers from `config.yaml`.

![The Hermes Agent /model picker listing the neon-anthropic, neon-responses, and neon-chat providers](https://cdn.neonapi.io/public/guides/hermes-agent-neon-ai-gateway/hermes-agent-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals.** With `approvals.mode: manual`, Hermes asks before it runs a command that it flags as dangerous.

![The Hermes Agent approval prompt for an rm -rf command, with the choices Allow once, Allow for this session, Add to permanent allowlist, Deny, and Show full command](https://cdn.neonapi.io/public/guides/hermes-agent-neon-ai-gateway/hermes-agent-neon-ai-gateway-approval.png)

</TabItem>

</Tabs>

<Admonition type="warning" title="Smart mode can run dangerous commands without a prompt">

The default approval mode is `smart`. In that mode, Hermes can run a command such as `rm -rf` without asking. Set `approvals.mode: manual` in `~/.hermes/config.yaml` to get a prompt before each flagged command.

</Admonition>

## How Hermes Agent uses the gateway

Hermes reads each provider's key from the environment variable named in `key_env`. A shell function sets that variable from your keychain or a token file each time you start `hermes`. Hermes sends each model request with its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, Hermes runs it on your machine and sends the output in the next request. The gateway only receives model requests.

<InlineSvg src="/docs/guides/hermes-agent-neon-ai-gateway/hermes-agent-neon-ai-gateway-flow.svg" title="Hermes Agent on your machine reads its providers from config.yaml. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. Hermes sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, GLM, and Grok models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Hermes runs it on your machine and sends the output in the next request."/>

## Prerequisites

- [Hermes Agent](https://github.com/NousResearch/hermes-agent), installed with the script from its docs, `curl -fsSL https://hermesagent.com/install.sh | bash`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir hermes-agent-neon && cd hermes-agent-neon
neon link --project-name hermes-agent --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Hermes

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `hermes-agent` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name hermes-agent -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name hermes-agent -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Hermes lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           hermes-agent (odd-wildflower-49233477)
Branch            main (br-divine-cake-bo89gz7r)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-divine-cake-bo89gz7r-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Hermes needs one base URL for each endpoint. Add the path of each endpoint to `base_url`:

| API                | Base URL in `config.yaml` | Hermes sends requests to |
| ------------------ | ------------------------- | ------------------------ |
| Anthropic Messages | `base_url` + `/anthropic` | `/anthropic/v1/messages` |
| OpenAI Responses   | `base_url` + `/openai/v1` | `/openai/v1/responses`   |
| Chat Completions   | `base_url` + `/v1`        | `/v1/chat/completions`   |

## Configure Hermes

Add three providers and a default model to `~/.hermes/config.yaml`. Each provider sets `transport`, which selects the API that Hermes speaks, and `key_env`, which names the environment variable that holds the token. Replace the host in each `api` value with your branch's `base_url`:

```yaml filename="~/.hermes/config.yaml"
model:
  provider: neon-anthropic
  default: claude-sonnet-5-5

providers:
  neon-anthropic:
    api: https://br-divine-cake-bo89gz7r-api.ai.c-11.us-east-2.aws.neon.tech/anthropic
    transport: anthropic_messages
    key_env: NEON_AI_GATEWAY_TOKEN
    discover_models: false
    models:
      claude-sonnet-5-5: {}
      claude-haiku-5-5: {}

  neon-responses:
    api: https://br-divine-cake-bo89gz7r-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1
    transport: codex_responses
    key_env: NEON_AI_GATEWAY_TOKEN
    discover_models: false
    models:
      gpt-5-5: {}

  neon-chat:
    api: https://br-divine-cake-bo89gz7r-api.ai.c-11.us-east-2.aws.neon.tech/v1
    transport: chat_completions
    key_env: NEON_AI_GATEWAY_TOKEN
    discover_models: false
    models:
      kimi-k3: {}
```

In the config above:

- `transport: anthropic_messages` sends Anthropic Messages requests. `transport: codex_responses` sends OpenAI Responses requests, and `transport: chat_completions` sends Chat Completions requests. Hermes accepts these three values for custom providers.
- `key_env` names the environment variable that holds the token. Hermes reads it from the process environment, so `hermes` needs the shell function from the next step.
- `discover_models: false` limits the model picker to the models listed under `models`.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `hermes` command, and `command hermes` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
hermes() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command hermes "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
hermes() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command hermes "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads.

## Check the connection

Run `hermes` in a project folder and give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Hermes runs the file with `node` and replies with the first 10 primes, from 2 to 29.

To check the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  hermes-agent                       user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to open the model picker, which lists the providers from `config.yaml` first. Pick a provider, then a model from its `models` list. The `--provider` and `-m` options in `hermes --help` choose a provider and model when Hermes starts.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                      | `transport`          | Endpoint           |
| --------------------------- | -------------------- | ------------------ |
| Claude                      | `anthropic_messages` | Anthropic Messages |
| GPT                         | `codex_responses`    | OpenAI Responses   |
| Gemini, Kimi, GLM, and Grok | `chat_completions`   | Chat Completions   |

To add a model, copy its ID from the model catalog and add an entry under the `models` list of its provider, with `{}` as the value. The reasoning levels and output limits are in `https://neon.com/models.json`.

## Rotate and revoke the credential

Rotating replaces the secret and keeps the token ID. Find the `hermes-agent` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `hermes-agent`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before:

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

After a rotation, the old token stops working. A `hermes` session that's already open keeps the old token in its environment, so its next model request fails with the error in [Troubleshooting](#troubleshooting). Exit that session and start `hermes` again.

To stop Hermes from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Requests with a revoked token fail with the same `401` error as a rotated token, and `hermes -z` exits with status `2`.

</Steps>

## Set a fallback model

Hermes can switch to another model when the primary model fails, for example after repeated `429` responses. Add a `fallback_providers` list to `config.yaml`:

```yaml filename="~/.hermes/config.yaml"
fallback_providers:
  - provider: neon-chat
    model: kimi-k3
```

When requests to the primary model keep returning `429`, Hermes continues the conversation on the fallback model. Run `hermes fallback --help` to see the `add`, `list`, and `check` subcommands.

## Route subagents to another model

Hermes runs subagents with the `delegate_task` tool. To run them on another model, set `delegation.provider` and `delegation.model` in `config.yaml`:

```yaml filename="~/.hermes/config.yaml"
delegation:
  provider: neon-chat
  model: kimi-k3
```

Subagent requests go to the Chat Completions endpoint, and the main model's requests stay on Anthropic Messages.

## Use Hermes over ACP

`hermes acp` runs Hermes as an Agent Client Protocol agent over stdin and stdout, so a client starts it as a subprocess. The client sends these JSON-RPC messages, one per line:

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":1,"clientCapabilities":{}}}
{"jsonrpc":"2.0","id":2,"method":"session/new","params":{"cwd":"/path/to/project","mcpServers":[]}}
{"jsonrpc":"2.0","id":3,"method":"session/prompt","params":{"sessionId":"<session ID from session/new>","prompt":[{"type":"text","text":"Reply with the word ok."}]}}
```

Hermes answers each request, and the `session/prompt` response ends with `stopReason` set to `end_turn`.

## Run Hermes in scripts and CI

`hermes -z` runs one prompt, prints the final reply, and exits. Pass the provider and model with `--provider` and `-m`:

```bash filename="Terminal"
hermes -z "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." --provider neon-anthropic -m claude-sonnet-5-5
```

The `approvals.single_query_mode` key sets what a one-shot run does with a command that needs approval, and its default is `deny`.

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit a `ci/hermes-config.yaml` with the providers from [Configure Hermes](#configure-hermes). The script copies the file to `~/.hermes/config.yaml` on the runner. Don't set `HERMES_HOME` to a new directory for the run, or Hermes fails with `ModuleNotFoundError: No module named 'ruamel'`.

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
mkdir -p ~/.hermes
cp ci/hermes-config.yaml ~/.hermes/config.yaml
hermes -z "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --provider neon-anthropic -m claude-sonnet-5-5
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The runner doesn't need the shell function from [Configure Hermes](#configure-hermes), because the secret is already in the environment.

## Usage limits

Each request includes Hermes' system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Hermes retries it. To continue on another model, set a fallback model as described in [Set a fallback model](#set-a-fallback-model).

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>HTTP 401: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token in the environment is no longer valid because the credential was rotated or revoked. After a rotation, save the new token and start `hermes` again, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). After a revoke, create a new credential as in [Create a credential for Hermes](#create-a-credential-for-hermes).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Nous Research account to use Hermes with Neon AI Gateway?">
No. The `neon-anthropic`, `neon-responses`, and `neon-chat` providers send requests to the gateway with the Neon token. The first run asks whether to share metrics with Nous Research.
</FaqItem>

<FaqItem question="Why use key_env instead of key_cmd for the token?">
Hermes also supports `key_cmd`, which runs a command that prints the token. With Hermes v1.0.8, switching models with `/model` failed for a `key_cmd` provider, so this guide uses `key_env`. Hermes still reads the token from your keychain or token file each time you start `hermes`.
</FaqItem>

<FaqItem question="Does the token go in config.yaml?">
No. `config.yaml` names the environment variable, and the shell function sets it when `hermes` starts.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Hermes' provider configuration, fallback chains, and delegation, see the [providers docs](https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/integrations/providers.md) and the [fallback providers guide](https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/features/fallback-providers.md).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
