---
title: Use Qwen Code with Neon AI Gateway
subtitle: Connect Qwen Code to Neon AI Gateway's Anthropic Messages, OpenAI Responses, Chat Completions, and Gemini endpoints and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T08:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Qwen Code](https://github.com/QwenLM/qwen-code) is an open-source coding agent from the Qwen team at Alibaba, and it runs in the terminal. You start it with the `qwen` command, and it reads your code, edits files, and runs commands. Its README says it started from Google's Gemini CLI.

Qwen Code reads its providers from `modelProviders` in `~/.qwen/settings.json`, and each provider uses one of three protocols: `anthropic`, `openai`, or `gemini`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), and a [Gemini endpoint](/docs/ai-gateway/gemini). This guide sends Claude to Anthropic Messages, GPT to Responses, Gemini to its native endpoint, and the other models to Chat Completions.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure Qwen Code, check the connection, and switch models. You'll also run Qwen Code in scripts, give a subagent its own model, and use Qwen Code in editors through ACP.

## Demo

The tabs below show Qwen Code 0.30.6 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Qwen Code on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve each action, and reporting the output.

![Qwen Code creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/qwen-code-neon-ai-gateway/qwen-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker. Each entry carries the protocol in brackets, such as `[anthropic]` and `[openai-responses]`, and the picker shows the base URL of the selected entry.

![Qwen Code /model picker listing Kimi K3, GPT-5.5, Claude Sonnet 5.5, and Gemini 3.8 Flash with their protocols](https://cdn.neonapi.io/public/guides/qwen-code-neon-ai-gateway/qwen-code-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the permission prompt that Qwen Code opens before it writes a file in the default approval mode.

![Qwen Code permission prompt asking to apply a WriteFile change to primes.mjs, with options to allow once, allow always, or suggest changes](https://cdn.neonapi.io/public/guides/qwen-code-neon-ai-gateway/qwen-code-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Qwen Code uses the gateway

Qwen Code reads the token from the environment variable that each provider names in `envKey`. A shell function sets that variable from your keychain or a token file each time you run `qwen`. Qwen Code sends each model request with its tool definitions to the endpoint of that model's provider. When the model asks for a tool, such as a shell command or a file edit, Qwen Code runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/qwen-code-neon-ai-gateway/qwen-code-neon-ai-gateway-flow.svg" title="Qwen Code on your machine reads its providers from settings.json. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. Qwen Code sends each model request with its tools to your branch's gateway host: Claude to /anthropic, GPT to /openai/v1 Responses, Gemini to /gemini, and Kimi and other chat models to /v1 Chat Completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Qwen Code runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Qwen Code](https://github.com/QwenLM/qwen-code), installed with `npm install -g @qwen-code/qwen-code@latest`. It needs Node.js 22 or later. Run `qwen --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir qwen-code-neon && cd qwen-code-neon
neon link --project-name qwen-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Qwen Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `qwen-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name qwen-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name qwen-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Qwen Code lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           qwen-code (fancy-bar-53081149)
Branch            main (br-young-pine-bnlisuig)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each provider needs the base URL for its endpoint. Add the path in the table to `base_url`:

| API              | `baseUrl` in `settings.json` | Qwen Code sends requests to                           |
| ---------------- | ---------------------------- | ----------------------------------------------------- |
| Anthropic        | `base_url` + `/anthropic`    | `/anthropic/v1/messages`                              |
| OpenAI Responses | `base_url` + `/openai/v1`    | `/openai/v1/responses`                                |
| Chat Completions | `base_url` + `/v1`           | `/v1/chat/completions`                                |
| Gemini           | `base_url` + `/gemini`       | `/gemini/v1beta/models/<model>:streamGenerateContent` |

The Anthropic and Gemini values are SDK base URLs. Qwen Code's SDKs add `/v1/messages` and `/v1beta` themselves, so leave those segments out of `baseUrl`.

## Configure Qwen Code

Qwen Code reads `~/.qwen/settings.json`. Create the file with one provider for each protocol. Replace `br-young-pine-bnlisuig` with your own branch host:

```json filename="~/.qwen/settings.json"
{
  "modelProviders": {
    "anthropic": [
      {
        "id": "claude-sonnet-5-5",
        "name": "Claude Sonnet 5.5",
        "envKey": "NEON_AI_GATEWAY_TOKEN",
        "baseUrl": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
      }
    ],
    "openai": [
      {
        "id": "gpt-5-5",
        "name": "GPT-5.5",
        "wireApi": "responses",
        "envKey": "NEON_AI_GATEWAY_TOKEN",
        "baseUrl": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
      },
      {
        "id": "kimi-k3",
        "name": "Kimi K3",
        "envKey": "NEON_AI_GATEWAY_TOKEN",
        "baseUrl": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech/v1"
      }
    ],
    "gemini": [
      {
        "id": "gemini-3-8-flash",
        "name": "Gemini 3.8 Flash",
        "envKey": "NEON_AI_GATEWAY_TOKEN",
        "baseUrl": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech/gemini"
      }
    ]
  },
  "security": {
    "auth": {
      "selectedType": "anthropic"
    }
  },
  "model": {
    "name": "claude-sonnet-5-5"
  }
}
```

In the file above:

- The keys under `modelProviders` name the protocol. `anthropic` sends Anthropic Messages requests, `gemini` sends Gemini requests, and `openai` sends Chat Completions requests.
- `wireApi: "responses"` on an `openai` entry sends that model to the OpenAI Responses endpoint. According to the [Qwen Code model providers reference](https://github.com/QwenLM/qwen-code/blob/main/docs/users/configuration/model-providers.md), the other valid value is `chat-completions`, which is the default.
- `envKey` names the environment variable that holds the token. Qwen Code reads it from the process environment, so the shell function in the next step sets it.
- `id` is the model ID from the [model catalog](/docs/ai-gateway/overview#available-models), and `name` is the label in the `/model` picker.
- `security.auth.selectedType` picks the protocol when Qwen Code starts, so it doesn't open a sign-in screen. `model.name` sets the model for new sessions.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `qwen` command, and `command qwen` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
qwen() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command qwen "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
qwen() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command qwen "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The variable is set when the process starts, so a `qwen` session that's already running keeps the token it started with. Commands that Qwen Code runs from its shell tool can also read `NEON_AI_GATEWAY_TOKEN`, so approve only commands you recognize, and revoke the credential if you think it leaked.

To add another model, copy its ID from the [model catalog](/docs/ai-gateway/overview#available-models) into an entry under the provider for its family, as the table in [Choose a model](#choose-a-model) shows.

## Check the connection

Run `qwen` in a project folder, and Qwen Code opens a session on Claude Sonnet 5.5 with the banner showing `API Key | Claude Sonnet 5.5`.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Qwen Code asks before it writes `primes.mjs` and before it runs `node`. Select **Yes, allow once** for each prompt, and Qwen Code then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  qwen-code                          user            ai_gateway:invoke            2026-12-22T00:10:01Z
```

## Choose a model

Run `/model` in a session to open the picker, where Qwen Code lists each entry with its protocol in brackets. Pick an entry to switch the model for the session, or pass a model ID with `--model` to start on it, as in `qwen --model gpt-5-5`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | `modelProviders` key                 | Endpoint           |
| ---------------------------------- | ------------------------------------ | ------------------ |
| Claude                             | `anthropic`                          | Anthropic Messages |
| GPT                                | `openai` with `wireApi: "responses"` | OpenAI Responses   |
| Gemini                             | `gemini`                             | Gemini             |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `openai`                             | Chat Completions   |

Of the Qwen models in the catalog, use Qwen3 Next Instruct with Qwen Code.

Qwen Code sends a default output limit with each request. If a model's output limit in [`neon.com/models.json`](https://neon.com/models.json) is lower, set `generationConfig.samplingParams.max_tokens` on that entry to the limit. For example, add this entry under `openai` for Qwen3 Next Instruct, which has a 10000-token output limit:

```json
{
  "id": "qwen3-next-80b-a3b-instruct",
  "name": "Qwen3 Next Instruct",
  "envKey": "NEON_AI_GATEWAY_TOKEN",
  "baseUrl": "https://br-young-pine-bnlisuig-api.ai.c-10.us-east-2.aws.neon.tech/v1",
  "generationConfig": {
    "samplingParams": {
      "max_tokens": 10000
    }
  }
}
```

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `qwen-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `qwen-code`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `qwen` session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
[API Error: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication]
```

Exit that session, then start `qwen` again in the same folder, and the shell function reads the new token when it starts.

To stop Qwen Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Qwen Code](#create-a-credential-for-qwen-code).

</Steps>

## Use a subagent on another model

A subagent is a Markdown file with a YAML header in `~/.qwen/agents/`, or in `.qwen/agents/` for one project. Its `model` field accepts `inherit`, a model ID, or an `authType:modelId` selector, according to the [subagents reference](https://github.com/QwenLM/qwen-code/blob/main/docs/users/features/sub-agents.md). This agent uses `anthropic:claude-haiku-5-5`:

```markdown filename="~/.qwen/agents/haiku-reader.md"
---
name: haiku-reader
description: Reads one file and reports in one sentence what it does
model: anthropic:claude-haiku-5-5
tools:
  - read_file
---

Read the file the user names and reply with one sentence about it. Do not edit files.
```

Add an entry for `claude-haiku-5-5` under `anthropic` in `settings.json`, giving it the same `envKey` and the `/anthropic` base URL so Qwen Code can route the subagent's requests. Ask the main session to run the agent by name, as in `Use the agent tool to run the haiku-reader subagent on primes.mjs, and summarize it in one sentence.` The main session keeps its own model, and the subagent sends its requests to Claude Haiku 5.5.

## Set the approval mode

Qwen Code starts each session in the mode from `tools.approvalMode` or the `--approval-mode` flag. These modes change what it runs without asking:

| Mode        | File edits            | Shell commands           |
| ----------- | --------------------- | ------------------------ |
| `default`   | Asks before each edit | Asks before each command |
| `auto-edit` | Runs without asking   | Asks before each command |
| `auto`      | A classifier decides  | A classifier decides     |
| `yolo`      | Runs without asking   | Runs without asking      |

Pass the mode with `--approval-mode`, as in `qwen --approval-mode auto-edit`, and inside a session `/approval-mode` changes it while Shift+Tab cycles through the modes. `yolo` doesn't use a sandbox, so the shell commands run with your user's permissions.

## Run Qwen Code in scripts and CI

Use `qwen -p` with a prompt to run one task without the interface. Add `--approval-mode yolo` so commands and edits run without a prompt, and `--output-format json` to get the result as JSON:

```bash filename="Terminal"
qwen -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --approval-mode yolo --output-format json --model claude-sonnet-5-5
```

`--output-format` accepts three values. `text` prints the final reply, and `json` prints an array of messages whose last one has `type` set to `result` and holds the reply in `result`. `stream-json` prints one JSON object per line as each message arrives.

The run exits with these codes:

| Code | Meaning                                                             |
| ---- | ------------------------------------------------------------------- |
| `0`  | The run finished.                                                   |
| `53` | The run reached the `--max-session-turns` limit.                    |
| `55` | The run reached the `--max-tool-calls` or `--max-wall-time` budget. |

For a CI runner, store a token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit the settings file from [Configure Qwen Code](#configure-qwen-code) as `ci/qwen-settings.json`. `QWEN_HOME` sets the folder that Qwen Code reads its settings from, so the script copies that file into a temporary `QWEN_HOME` and Qwen Code doesn't write to your home folder. The script sets `--max-session-turns` and `--max-wall-time` so a stuck run stops:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export QWEN_HOME="$(mktemp -d)/qwen"
mkdir -p "$QWEN_HOME"
cp ci/qwen-settings.json "$QWEN_HOME/settings.json"
qwen -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --approval-mode yolo --output-format json --model claude-sonnet-5-5 \
  --max-session-turns 10 --max-wall-time 5m
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The runner doesn't need the shell function from [Configure Qwen Code](#configure-qwen-code), because the secret is already in the environment.

## Use Qwen Code in Zed with ACP

`qwen --acp` starts Qwen Code as an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output. The session it opens lists the models from `modelProviders`, so the editor can switch between them.

According to the [Zed integration guide](https://github.com/QwenLM/qwen-code/blob/main/docs/users/integration-zed.md), you add a custom agent to the `agent_servers` object in Zed's settings. The entry runs the `qwen` command with `--acp`:

```json filename="Zed settings.json"
{
  "agent_servers": {
    "Qwen Code (local)": {
      "type": "custom",
      "command": "qwen",
      "args": ["--acp"]
    }
  }
}
```

Zed starts `qwen` with its own environment, so start Zed from a shell where `NEON_AI_GATEWAY_TOKEN` is set, as in [Configure Qwen Code](#configure-qwen-code), or the agent can't reach the gateway.

## Usage limits

Each request includes Qwen Code's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

According to the headless mode reference, setting `QWEN_CODE_UNATTENDED_RETRY=1` keeps a headless run going through transient `429` and `529` responses. Pair it with `--max-wall-time`, so a provider that keeps failing can't extend the run.

## Troubleshooting

<details>
<summary>[API Error: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token. The credential may be revoked or rotated, or `NEON_AI_GATEWAY_TOKEN` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field, then start a new `qwen` session. See [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Missing API key for OpenAI-compatible auth. Set the 'NEON_AI_GATEWAY_TOKEN' environment variable.</summary>

Qwen Code found no value in the variable named by `envKey`. Open a new shell so the shell function loads, and run `type qwen` to check that `qwen` is the function. If it is, check that the `neon-ai-gateway` keychain item or the `~/.neon-ai-gateway-token` file has the token.

</details>

<details>
<summary>[API Error: 400 status code (no body)]</summary>

The gateway rejected a request, and Qwen Code doesn't show the reason. One cause is a request that asks for more output tokens than the model allows. Set `generationConfig.samplingParams.max_tokens` on the model's entry to its output limit, as described in [Choose a model](#choose-a-model).

</details>

<details>
<summary>No auth type is selected. Please configure an auth type (e.g. via settings or `--auth-type`) before running in non-interactive mode.</summary>

Qwen Code reads `security.auth.selectedType` from `settings.json` in headless runs, so it can't open a sign-in screen. Check that `~/.qwen/settings.json` has a `security.auth.selectedType` value, or pass `--auth-type` with one of the protocol names, such as `anthropic`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Qwen account to use Qwen Code with Neon AI Gateway?">
No. The `security.auth.selectedType` setting picks a protocol at startup, and each provider reads its token from `envKey`. Qwen Code doesn't open a Qwen sign-in screen for these entries.
</FaqItem>

<FaqItem question="Can I keep the token in a .qwen/.env file instead of a shell function?">
According to the [Qwen Code authentication reference](https://github.com/QwenLM/qwen-code/blob/main/docs/users/configuration/auth.md), Qwen Code loads the first `.env` file it finds, starting with `.qwen/.env` in the current folder and then `~/.qwen/.env`. A variable already set in the shell takes precedence over the file. The shell function keeps the token out of a file in your Qwen Code folder.
</FaqItem>

<FaqItem question="Does Qwen Code send my code to the gateway?">
Qwen Code sends your prompts, the tool results, and the contents of the files it reads in each model request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Chat Completions](/docs/ai-gateway/chat-completions), and [Gemini](/docs/ai-gateway/gemini) references.
- For Qwen Code's providers, headless mode, and approval modes, see the [model providers](https://github.com/QwenLM/qwen-code/blob/main/docs/users/configuration/model-providers.md), [headless mode](https://github.com/QwenLM/qwen-code/blob/main/docs/users/features/headless.md), and [approval mode](https://github.com/QwenLM/qwen-code/blob/main/docs/users/features/approval-mode.md) references.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
