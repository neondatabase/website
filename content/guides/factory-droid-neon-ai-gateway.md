---
title: Use Factory Droid with Neon AI Gateway
subtitle: Point Factory Droid's custom models at Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T07:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Factory Droid](https://factory.ai/) is Factory's coding agent for the terminal. You start it with the `droid` command, and it reads your code, edits files, and runs commands. Its headless command, `droid exec`, runs one prompt and exits.

Droid reads custom models from the `customModels` array in `~/.factory/settings.json`, and each entry sets a `provider`, which picks the API format, and a `baseUrl`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). With the configuration in this guide, Droid sends Claude models to Anthropic Messages, GPT models to Responses, and the other models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

`droid exec` runs custom models without signing in to a Factory account. The interactive `droid` session stops at a screen that reads `Please login with your Factory account to continue.` According to Factory's docs, after you sign in, saved custom models appear under **Custom Models** in that session's `/model` picker. This guide covers `droid exec` only.

This guide shows how to point `droid exec` at the gateway and run one task on several models. You'll also choose an autonomy level and output format for each run, and run Droid in a CI job.

## Demo

The tabs below show Factory Droid 1.38.1 running through the gateway on Linux.

<Tabs labels={["Session", "Output", "Models"]}>

<TabItem>

**Session** shows `droid exec` on Claude Sonnet 5.5 creating `primes.mjs`, running it with `node` at `--auto low`, and printing the output.

![Factory Droid exec creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/factory-droid-neon-ai-gateway/factory-droid-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Output** shows a `droid exec` run with `-o json`, filtered with `jq`, and the exit code of the run.

![Factory Droid exec JSON output on GPT-5.5 through Neon AI Gateway, with the result field set to hello and exit code 0](https://cdn.neonapi.io/public/guides/factory-droid-neon-ai-gateway/factory-droid-neon-ai-gateway-output.png)

</TabItem>

<TabItem>

**Models** shows the custom model IDs that `droid exec --help` lists under Custom Models, one for each entry in `customModels`.

![Output of droid exec --help listing the custom model IDs under Custom Models](https://cdn.neonapi.io/public/guides/factory-droid-neon-ai-gateway/factory-droid-neon-ai-gateway-models.png)

</TabItem>

</Tabs>

## How Factory Droid uses the gateway

Each custom model's `apiKey` names an environment variable, `${NEON_AI_GATEWAY_TOKEN}`, and Droid reads its value when a run starts. Droid sends each model request with its tools to the endpoint of that model's `provider`. When the model asks for a tool, such as a shell command or a file edit, Droid runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/factory-droid-neon-ai-gateway/factory-droid-neon-ai-gateway-flow.svg" title="Factory Droid on your machine reads custom models from settings.json. Each entry takes its key from the NEON_AI_GATEWAY_TOKEN environment variable, which a shell or CI job sets from a token file or secret. Droid sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and the other families to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Droid runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Factory Droid](https://docs.factory.ai/cli/getting-started/quickstart), installed with the documented installer, `curl -fsSL https://app.factory.ai/cli | sh`. Run `droid --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir factory-droid-neon && cd factory-droid-neon
neon link --project-name factory-droid --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Droid

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `factory-droid` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name factory-droid -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name factory-droid -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Droid lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           factory-droid (hidden-pine-29029240)
Branch            main (br-rapid-sound-bna0l39c)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-rapid-sound-bna0l39c-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each provider in Droid needs its own base URL. Add the path of each endpoint to `base_url`:

| Droid `provider`              | `baseUrl`                 | Droid sends requests to  |
| ----------------------------- | ------------------------- | ------------------------ |
| `anthropic`                   | `base_url` + `/anthropic` | `/anthropic/v1/messages` |
| `openai`                      | `base_url` + `/openai/v1` | `/openai/v1/responses`   |
| `generic-chat-completion-api` | `base_url` + `/v1`        | `/v1/chat/completions`   |

## Configure Droid

Droid reads `~/.factory/settings.json`. If the file exists, add the three entries below to its `customModels` array. Otherwise, create the file with the following content, using your own `baseUrl` values:

```json filename="~/.factory/settings.json"
{
  "customModels": [
    {
      "id": "custom:claude-sonnet-5-5",
      "model": "claude-sonnet-5-5",
      "displayName": "Claude Sonnet 5.5",
      "baseUrl": "https://br-rapid-sound-bna0l39c-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "provider": "anthropic",
      "maxOutputTokens": 16384
    },
    {
      "id": "custom:gpt-5-5",
      "model": "gpt-5-5",
      "displayName": "GPT-5.5",
      "baseUrl": "https://br-rapid-sound-bna0l39c-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1",
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "provider": "openai",
      "maxOutputTokens": 16384
    },
    {
      "id": "custom:kimi-k3",
      "model": "kimi-k3",
      "displayName": "Kimi K3",
      "baseUrl": "https://br-rapid-sound-bna0l39c-api.ai.c-10.us-east-2.aws.neon.tech/v1",
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "provider": "generic-chat-completion-api",
      "maxOutputTokens": 16384
    }
  ]
}
```

In the file above:

- `model` is sent to the gateway as written.
- `id` sets the name that follows `custom:` on the command line. Without `id`, Droid derives one from `displayName`.
- `provider` picks the API format. `anthropic` sends Anthropic Messages requests, `openai` sends Responses requests, and `generic-chat-completion-api` sends Chat Completions requests.
- `maxOutputTokens` caps the reply length. Set it to a value up to `limit.output` for the model in [neon.com/models.json](https://neon.com/models.json).
- `apiKey` holds `${NEON_AI_GATEWAY_TOKEN}`, not the token, so the token stays out of the file.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `droid` command, and `command droid` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
droid() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command droid "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
droid() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command droid "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads.

## Check the connection

Run `droid exec` with one of the model IDs, prefixed with `custom:`. This command uses `--auto low`, so Droid can create files and run `node`:

```bash filename="Terminal"
droid exec -m custom:claude-sonnet-5-5 --auto low \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Droid writes `primes.mjs`, runs it, and prints the reply, which ends with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab. The command exits with `0`.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  factory-droid                      user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `droid exec --help` to list the custom model IDs under **Custom Models**, and pass one with `-m`, as in `droid exec -m custom:gpt-5-5`. Each ID starts with `custom:`, followed by the `id` from `settings.json`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | `provider`                    | Endpoint           |
| ------------------------------------------ | ----------------------------- | ------------------ |
| Claude                                     | `anthropic`                   | Anthropic Messages |
| GPT                                        | `openai`                      | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `generic-chat-completion-api` | Chat Completions   |

To add a model, add an entry to `customModels` with its ID as `model`, `provider` from the table above, and a `baseUrl` that matches the endpoint. Take `maxOutputTokens` from `limit.output` in [neon.com/models.json](https://neon.com/models.json).

According to Factory's docs, `-r` doesn't apply to custom models, and the model and provider you configure control reasoning instead.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `factory-droid` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `factory-droid`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before:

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

The shell function reads the token for each run, so runs that start after the rotation use the new token. A run that still uses the old token fails with the `401` error in [Troubleshooting](#troubleshooting).

To stop Droid from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Droid](#create-a-credential-for-droid).

</Steps>

## Set autonomy and output

`droid exec` runs read-only by default, and adding `--auto` allows edits and commands. According to Factory's `droid exec --help` output, each level allows the following:

| Flag                        | What Droid can do                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| No flag                     | Read files and run read-only commands. File edits and other commands stop the run.                          |
| `--auto low`                | Create and edit project files, and run commands such as `node`.                                             |
| `--auto medium`             | Also install packages from trusted sources, run builds and tests, and make local Git commits and checkouts. |
| `--auto high`               | Also push to remotes, deploy, and run commands that can reach sensitive data.                               |
| `--skip-permissions-unsafe` | Skip all permission prompts. Command blocks still apply. Use it only on a runner you can discard.           |

If Droid tries an action above the current level, the run stops at that action, and edits made before that point stay in the working folder. Check `git status` before you run again at a higher level.

Pick the output with `-o`:

| Format        | Output                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------- |
| `text`        | The final reply. This is the default.                                                         |
| `json`        | One JSON object with `result`, `is_error`, `subtype`, and `completion_reason` fields.         |
| `stream-json` | One JSON event per line as the run progresses. The last event has `type` set to `completion`. |

The [Output](#demo) tab shows `-o json` with `jq`. According to Factory's docs, `stream-jsonrpc` keeps a session open for custom integrations.

`droid exec` exits with `0` when the run completes and with `1` when it stops early. The failures in [Troubleshooting](#troubleshooting) all exit with `1`. Exit `0` means Droid finished, so check the result with your own tests or a linter.

## Run Droid in scripts and CI

For a CI runner, store a token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit a settings file that doesn't include the token. Save the file below as `ci/droid-settings.json`. It holds the Claude entry from [Configure Droid](#configure-droid), and the script uses only that model. The `--settings` flag reads the file for one process only, so the job doesn't need a `~/.factory` folder:

```json filename="ci/droid-settings.json"
{
  "customModels": [
    {
      "id": "custom:claude-sonnet-5-5",
      "model": "claude-sonnet-5-5",
      "displayName": "Claude Sonnet 5.5",
      "baseUrl": "https://br-rapid-sound-bna0l39c-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
      "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
      "provider": "anthropic",
      "maxOutputTokens": 16384
    }
  ]
}
```

The script below runs one task and passes its exit code to the job:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
droid exec --settings "$DIR/droid-settings.json" --auto low -m custom:claude-sonnet-5-5 -o text \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The job doesn't need the shell function from [Configure Droid](#configure-droid), because the secret is already in the environment.

Keep the `FACTORY_API_KEY` variable out of the job. Droid checks it before it sends a request, so a placeholder value stops the run, as described in [Troubleshooting](#troubleshooting).

## Usage limits

Each request includes Droid's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`Invalid model: custom:<id>`</summary>

When the `-m` value doesn't match an `id` in `customModels`, the command exits with `1` and lists the custom model IDs that Droid can see. Run `droid exec --help` and copy an ID from **Custom Models**.

</details>

<details>
<summary>`Custom model "Claude Sonnet 5.5" apiKey references the environment variable "NEON_AI_GATEWAY_TOKEN", which is not set on this machine.`</summary>

If the shell doesn't have `NEON_AI_GATEWAY_TOKEN` set, the run exits with `1` before it sends a request. Open a new shell so the function from [Configure Droid](#configure-droid) loads, or export the variable in the CI job.

</details>

<details>
<summary>`Error during droid execution: BYOK Error: 401` with `invalid or missing credential`</summary>

The gateway rejected the token because the run started with a token that was rotated or revoked. Start a new run, or check the credential with `neon credentials list -o yaml` for a `revoked_at` field. See [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>`Error during droid execution: Authentication failed. FACTORY_API_KEY is set but appears to be invalid. Unset it or replace it with a valid key.`</summary>

`FACTORY_API_KEY` is set in the shell or the job, and Droid rejects it before it sends a request. The run exits with `1` and sends no request to the gateway. Unset the variable for the runs that use the gateway.

</details>

<details>
<summary>`Error during droid execution: Exec ended early: insufficient permission to proceed.`</summary>

If the run tried an action above its autonomy level, add `--auto low` for file edits and commands, or `--auto medium` for Git commits and package installs. See [Set autonomy and output](#set-autonomy-and-output).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Factory account to use Droid with Neon AI Gateway?">
No, for `droid exec` with a custom model. The command reads your `customModels` entries and sends the request to the gateway. The interactive `droid` session asks you to sign in to a Factory account before its prompt opens.
</FaqItem>

<FaqItem question="What happens to the code Droid sends to the gateway?">
Droid sends your prompts and the contents of the files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

<FaqItem question="What runs when I leave out `-m`?">
According to Factory's docs, `droid exec` uses a Factory-hosted model when you don't pass `-m`. Pass a `custom:` ID to run on the gateway.
</FaqItem>

<FaqItem question="How does Droid decide which endpoint a model uses?">
It uses the `provider` in the model's entry, and the entry's `baseUrl` sets the host and path. The [Choose a model](#choose-a-model) table lists the provider for each family.
</FaqItem>

</Faq>

## Next steps

- [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) describe the endpoints this guide uses.
- [Authentication](/docs/ai-gateway/authentication) explains how the gateway checks each token.
- [Factory's Custom Models (BYOK) docs](https://docs.factory.ai/model-independence/byok) cover the rest of the `customModels` fields.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
