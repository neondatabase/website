---
title: Use Grok Build TUI with Neon AI Gateway
subtitle: Connect Grok Build TUI to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Gemini, Kimi, Grok, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T15:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Grok Build TUI](https://docs.x.ai/build/overview) is xAI's terminal coding agent. You start it with the `grok` command, and it reads your code, edits files, and runs commands.

Grok reads its models from `config.toml`, and each `[model.<id>]` entry sets the `base_url` and `api_backend` for one model. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Grok sends Claude models to Messages, GPT models to Responses, and the other models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to keep the token in your shell instead of `config.toml`. You'll also add models, choose one per session, and run Grok in scripts and CI.

## Demo

The tabs below show Grok Build TUI 2.0.25 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Grok on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![Grok Build TUI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/grok-build-neon-ai-gateway/grok-build-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker. It lists the models from the `[model.<id>]` entries in `config.toml`, and marks the active model as current.

![Grok Build TUI /model picker listing Claude Sonnet 5.5 as current, followed by Claude Haiku 5.5, Claude Opus 5.5, GPT-5.5, and other models from config.toml](https://cdn.neonapi.io/public/guides/grok-build-neon-ai-gateway/grok-build-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the prompt that Grok opens in Ask mode before it runs a shell command. You can allow the command once, always allow it, or turn on always-approve mode.

![Grok Build TUI approval prompt asking to run node --version, with options to allow once, always allow, never allow, or turn on always-approve mode](https://cdn.neonapi.io/public/guides/grok-build-neon-ai-gateway/grok-build-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Grok Build TUI uses the gateway

Grok reads the token from the environment variable that each model names in `env_key`. A shell function sets those variables from your keychain or a token file each time you run `grok`. Grok sends each model request with its tool definitions to the endpoint set for that model. When the model asks for a tool, such as a shell command or a file edit, Grok runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/grok-build-neon-ai-gateway/grok-build-neon-ai-gateway-flow.svg" title="Grok Build TUI on your machine reads its models from config.toml. A shell function passes the Neon AI Gateway token from your keychain or a token file as environment variables. Grok sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, GLM, and other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Grok Build TUI runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Grok Build TUI](https://docs.x.ai/build/overview), installed with `curl -fsSL https://x.ai/cli/unified/install.sh | bash`. Run `grok --version` to check the installed version. The docs list macOS, Linux, and WSL, and the PowerShell installer for Windows.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir grok-build-neon && cd grok-build-neon
neon link --project-name grok-build --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Grok Build TUI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `grok-build` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name grok-build -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name grok-build -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Grok Build TUI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           grok-build (rapid-rain-18359650)
Branch            main (br-bitter-tree-bnritaq8)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-bitter-tree-bnritaq8-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each model needs the base URL with the path of its endpoint added:

| API                | Base URL in `config.toml`    | Grok sends requests to   |
| ------------------ | ---------------------------- | ------------------------ |
| Anthropic Messages | `base_url` + `/anthropic/v1` | `/anthropic/v1/messages` |
| OpenAI Responses   | `base_url` + `/openai/v1`    | `/openai/v1/responses`   |
| Chat Completions   | `base_url` + `/v1`           | `/v1/chat/completions`   |

## Configure Grok Build TUI

Grok reads `~/.grok/config.toml`, and you can set `GROK_HOME` to use another folder. Save the following as that file, with your own `base_url` in each model:

```toml filename="~/.grok/config.toml"
[models]
default = "claude-sonnet-5-5"

[model.claude-sonnet-5-5]
model = "claude-sonnet-5-5"
name = "Claude Sonnet 5.5"
base_url = "https://br-bitter-tree-bnritaq8-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1"
env_key = "ANTHROPIC_API_KEY"
api_backend = "messages"
context_window = 1000000

[model.gpt-5-5]
model = "gpt-5-5"
name = "GPT-5.5"
base_url = "https://br-bitter-tree-bnritaq8-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
env_key = "NEON_AI_GATEWAY_TOKEN"
api_backend = "responses"
context_window = 1050000

[model.kimi-k3]
model = "kimi-k3"
name = "Kimi K3"
base_url = "https://br-bitter-tree-bnritaq8-api.ai.c-10.us-east-2.aws.neon.tech/v1"
env_key = "NEON_AI_GATEWAY_TOKEN"
api_backend = "chat_completions"
context_window = 1048576
```

In the config above:

- `model` is the ID that Grok sends to the gateway. Each `[model.<id>]` table name is the name you pass to `-m` and pick in `/model`.
- `base_url` is the endpoint for that model. The Messages entry ends in `/anthropic/v1` because Grok adds `/messages` to it.
- `api_backend` picks the protocol: `messages` for Anthropic Messages, `responses` for OpenAI Responses, and `chat_completions` for Chat Completions.
- `env_key` names the environment variable that holds the token. Claude's Messages entry reads `ANTHROPIC_API_KEY`, and the other entries read `NEON_AI_GATEWAY_TOKEN`. The shell function below sets both.
- `context_window` is the model's context window in tokens. Grok uses it to decide when to compact a long session. Take the value from the `limit.context` field of the model's entry in [models.json](https://neon.com/models.json).
- `default` names the model that new sessions start on.

Grok lists the models in these entries in its picker. It doesn't read a model list from the gateway, so the entries decide what the picker shows.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets both variables for each `grok` command, and `command grok` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
grok() {
  local token
  token="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" || return
  NEON_AI_GATEWAY_TOKEN="$token" ANTHROPIC_API_KEY="$token" command grok "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
grok() {
  local token
  token="$(cat ~/.neon-ai-gateway-token)" || return
  NEON_AI_GATEWAY_TOKEN="$token" ANTHROPIC_API_KEY="$token" command grok "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads.

Commands that Grok runs from its shell tool inherit these variables, so approve only commands you recognize. Revoke the credential if you think it leaked.

## Check the connection

Run `grok` in a project folder. Grok opens the session on the default model, `claude-sonnet-5-5`, without a sign-in screen.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

If Grok asks before it creates the file or runs `node`, select **Yes, proceed** for each prompt. Grok then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  grok-build                         user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Type `/model` in a session to open the picker, and pick a model from the list. To start a session on a model, pass its name with `-m`, as in `grok -m gpt-5-5`. Pass `--effort` to set the reasoning effort for one run, as in `grok -m claude-sonnet-5-5 --effort high`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | `api_backend`      | Endpoint           |
| ------------------------------------------------- | ------------------ | ------------------ |
| Claude                                            | `messages`         | Anthropic Messages |
| GPT                                               | `responses`        | OpenAI Responses   |
| Gemini, Llama, Kimi, GLM, Qwen, Grok, and gpt-oss | `chat_completions` | Chat Completions   |

Claude goes to Messages so Grok can send prompt cache markers with the requests. Grok doesn't send those markers on Chat Completions.

To add a model, add a `[model.<id>]` table with its ID from the catalog as `model`, the base URL and `api_backend` from the table above, and `context_window` from the [models.json](https://neon.com/models.json) file. Use `env_key = "ANTHROPIC_API_KEY"` for Claude models on Messages, and `env_key = "NEON_AI_GATEWAY_TOKEN"` for the others.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `grok-build` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `grok-build`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it from the project folder and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `grok` session that's already open keeps the old token. Its next request fails with the error in [Troubleshooting](#troubleshooting). Quit that session and start `grok` again, so the shell function reads the new token.

To stop Grok from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Grok Build TUI](#create-a-credential-for-grok-build-tui).

</Steps>

## Use subagents

Grok starts subagents for larger tasks. Each subagent runs in its own session with its own context, and it returns a summary to the main session. The built-in types are `general-purpose`, `explore` (read, list, and search only), and `plan` (drafts a plan without shell access or edits), according to the [subagents docs](https://docs.x.ai/build/features/subagents).

Each subagent type can use a different model. This entry sends the `explore` subagent to Kimi K3, and the main session stays on Claude Sonnet 5.5:

```toml filename="~/.grok/config.toml"
[subagents.models]
explore = "kimi-k3"
```

The model must have an entry under `[model.<id>]`.

## Choose an approval mode

Grok has three modes for tool approvals. Press `Shift+Tab` to cycle through them in a session:

| Mode           | Behavior                                                                                                       |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| Ask            | Prompts for each tool call that isn't already allowed.                                                         |
| Auto           | A classifier approves safe tools, and dangerous ones can still prompt. This is the default in the terminal UI. |
| Always-approve | Approves tool calls without a prompt. `deny` rules still apply.                                                |

To set the starting mode, add a `[ui]` table to `~/.grok/config.toml`, where the value is `permission_mode = "ask"`, `"auto"`, or `"always-approve"`. Allow and deny rules go in a `[permission]` table, as in the [permissions docs](https://docs.x.ai/build/features/permissions).

## Use Grok in editors with ACP

`grok agent stdio` runs Grok as an [Agent Client Protocol](https://agentclientprotocol.com/) agent over standard input and output. Editors that support ACP start this command and send requests to it. A client starts a session with `session/new`, sends a prompt with `session/prompt`, and reads the reply from `session/update` messages. The client doesn't need to call `authenticate` when the model entries set `env_key`.

## Run Grok in scripts and CI

`grok -p` runs one prompt, prints the result, and exits. Pass the model with `-m`, and set the permission rules with `--permission-mode` and `--allow`. This example allows file writes and `node` commands, and denies everything else without a prompt:

```bash filename="Terminal"
grok --no-auto-update -m claude-sonnet-5-5 --permission-mode dontAsk \
  --allow 'Write' --allow 'Bash(node *)' --max-turns 10 \
  -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --output-format json
```

`--no-auto-update` skips the update check that Grok runs at startup, and `--output-format` takes `plain`, `json`, or `streaming-json`. The `json` format prints one object at the end of the run, while `streaming-json` prints one event per line as it arrives.

Grok exits with `1` when the run fails. Examples are an invalid token and a run that reaches `--max-turns`. A tool call that needs approval is denied in a headless run, and Grok prints `permission required` in the output and still exits with `0`. Check the output and the files that the run should create, not only the exit code.

For a CI runner, store a token as a secret, and commit the `config.toml` from [Configure Grok Build TUI](#configure-grok-build-tui) as `ci/grok-config.toml`. The script copies that file into a temporary `GROK_HOME`, so Grok doesn't write to your repository:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export GROK_HOME="$(mktemp -d)/grok"
mkdir -p "$GROK_HOME"
cp ci/grok-config.toml "$GROK_HOME/config.toml"
export ANTHROPIC_API_KEY="$NEON_AI_GATEWAY_TOKEN"
grok --no-auto-update -m claude-sonnet-5-5 --permission-mode dontAsk \
  --allow 'Write' --allow 'Bash(node *)' --max-turns 10 --output-format json \
  -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Set `NEON_AI_GATEWAY_TOKEN` in the job's environment. The script sets `ANTHROPIC_API_KEY` from it, so the runner doesn't need the shell function from [Configure Grok Build TUI](#configure-grok-build-tui).

## Usage limits

Each request includes Grok's system prompt, its tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Grok retries it after a short wait.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Unauthorized (401) from &lt;gateway URL&gt;: invalid or missing credential</summary>

The gateway rejected the token. The credential may be revoked or rotated, or the variable named in `env_key` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field on the `grok-build` credential. A headless run prints `Error: Internal error` followed by the message, and exits with `1`.

</details>

<details>
<summary>Authentication required: your session has expired or your credentials were rejected. Run /login to re-authenticate</summary>

An open session shows this message after the gateway rejects its token. Quit the session and start `grok` again, instead of running `/login`. The shell function sets the token again each time you start Grok.

</details>

<details>
<summary>permission required: Write `primes.mjs` was not run, as a headless run cannot ask for approval</summary>

A headless run can't ask for approval, so it denies the tool call and keeps going. Add the tool to the run with `--allow`, as in [Run Grok in scripts and CI](#run-grok-in-scripts-and-ci), and use `--always-approve` only on a runner you can discard.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Grok account to use Grok Build TUI with Neon AI Gateway?">
No. When each model entry sets `env_key`, Grok reads the token from that variable and doesn't start a sign-in. The gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why does the shell function set two variables?">
Grok sends Claude models to Anthropic Messages, and it reads that endpoint's token from `ANTHROPIC_API_KEY`. The other endpoints read `NEON_AI_GATEWAY_TOKEN`. Both hold the same token, so one credential covers all the models in this guide.
</FaqItem>

<FaqItem question="Do I need the GROK_MODELS_BASE_URL variable?">
No. This guide doesn't set it, because Grok lists the models in `config.toml`. The settings reference describes `GROK_MODELS_BASE_URL` for reading a model list from a base URL, and it's optional for this setup.
</FaqItem>

<FaqItem question="Does this guide cover the Grok Build desktop app?">
No. This guide covers the `grok` terminal command only.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Grok's own docs, see the [Terminal UI overview](https://docs.x.ai/build/overview), the [settings reference](https://docs.x.ai/build/settings/reference), and [headless and scripting](https://docs.x.ai/build/cli/headless-scripting).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
