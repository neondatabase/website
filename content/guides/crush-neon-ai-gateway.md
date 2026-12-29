---
title: Use Crush with Neon AI Gateway
subtitle: Connect Crush to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T11:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Crush](https://github.com/charmbracelet/crush) is Charm's coding agent that runs in the terminal. You start it with the `crush` command, and it reads your code, edits files, and runs commands.

Crush reads its providers from a Bash file named `crushrc`, where each provider sets a `type` for the API it speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Crush sends Claude to Anthropic Messages, GPT to Responses, and the other models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from a shell command, so the token stays out of `crushrc`. You'll also add the gateway as three providers, choose models, and run Crush in scripts and CI.

## Demo

The tabs below show Crush 1.1.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Crush on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and the output of that run.

![Crush writing primes.mjs and running it with node on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/crush-neon-ai-gateway/crush-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `ctrl+l` model picker with the Neon providers from `crushrc`, grouped by provider.

![Crush model picker listing GPT-5.5 under Neon GPT, Claude Sonnet 5.5 under Neon Claude, and Kimi K3 under Neon Chat](https://cdn.neonapi.io/public/guides/crush-neon-ai-gateway/crush-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the permission prompt that Crush opens before it runs a shell command, with the options Allow, Allow for Session, and Deny.

![Crush permission prompt asking to allow the node primes.mjs command, with Allow, Allow for Session, and Deny buttons](https://cdn.neonapi.io/public/guides/crush-neon-ai-gateway/crush-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Crush uses the gateway

When Crush starts, it runs the `$(...)` command in each provider's `--api-key` value, which reads the token from your keychain or a token file. For each model request, Crush sends the request and its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, Crush runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/crush-neon-ai-gateway/crush-neon-ai-gateway-flow.svg" title="Crush on your machine reads a Neon AI Gateway token from a command in crushrc when it starts. The token comes from your keychain or a token file. Crush sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and the other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Crush runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Crush](https://github.com/charmbracelet/crush), installed with `npm install -g @charmland/crush`. The [Crush installation guide](https://github.com/charmbracelet/crush/blob/main/docs/01-installation.md) lists other install methods. Run `crush --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir crush-neon && cd crush-neon
neon link --project-name crush --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Crush

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `crush` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name crush -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name crush -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Crush lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           crush (curly-dust-97598117)
Branch            main (br-wispy-dream-bna6fp94)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-wispy-dream-bna6fp94-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Crush needs one base URL for each endpoint. Add the path of each endpoint to `base_url`:

| API                | Base URL in `crushrc`     | Crush sends requests to  |
| ------------------ | ------------------------- | ------------------------ |
| Anthropic Messages | `base_url` + `/anthropic` | `/anthropic/v1/messages` |
| OpenAI Responses   | `base_url` + `/openai/v1` | `/openai/v1/responses`   |
| Chat Completions   | `base_url` + `/v1`        | `/v1/chat/completions`   |

## Add the gateway as providers

Crush reads `~/.config/crush/crushrc` when it starts. Save the following file there, with your own `base_url` in each provider. It defines one provider for each endpoint, and one example model for each:

```bash filename="~/.config/crush/crushrc"
# Claude, through Anthropic Messages
provider add neon-anthropic --type messages --name "Neon Claude" \
  --base-url "https://br-wispy-dream-bna6fp94-api.ai.c-10.us-east-2.aws.neon.tech/anthropic" \
  --api-key "$(cat ~/.neon-ai-gateway-token)"
model add neon-anthropic/claude-sonnet-5-5 --name "Claude Sonnet 5.5" \
  --context-window 1000000 --default-max-tokens 16000 --supports-images true
model large neon-anthropic/claude-sonnet-5-5

# GPT, through OpenAI Responses
provider add neon-openai --type responses --name "Neon GPT" \
  --base-url "https://br-wispy-dream-bna6fp94-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1" \
  --api-key "$(cat ~/.neon-ai-gateway-token)"
model add neon-openai/gpt-5-5 --name "GPT-5.5" \
  --context-window 1050000 --default-max-tokens 16000 --supports-images true

# Other models, through Chat Completions
provider add neon-chat --type completions --name "Neon Chat" \
  --base-url "https://br-wispy-dream-bna6fp94-api.ai.c-10.us-east-2.aws.neon.tech/v1" \
  --api-key "$(cat ~/.neon-ai-gateway-token)"
model add neon-chat/kimi-k3 --name "Kimi K3" \
  --context-window 1048576 --default-max-tokens 16000 --supports-images true

option provider-auto-update false
option default-providers false
```

In the file above:

- `--type` sets the API format. `messages` is Anthropic Messages, `responses` is OpenAI Responses, and `completions` is Chat Completions.
- `--api-key` runs `cat` when Crush loads the file, and Crush doesn't write the token to its state folder.
- `model large` sets the model for the main work. `model add` takes the model ID from the [model catalog](/docs/ai-gateway/overview#available-models) as `<provider>/<model>`, and the context window from the same catalog.
- `option default-providers false` hides Crush's built-in providers, so the model picker lists only the Neon models.

On macOS, replace the `--api-key` line in each `provider add` with the keychain command. Crush runs it the same way:

```bash filename="~/.config/crush/crushrc"
  --api-key "$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

## Check the connection

Run `crush` in a project folder. The first time you open a folder, Crush asks whether to create an `AGENTS.md` file for the project. Choose **Nope** to skip it. Then give Crush a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Crush asks before it writes `primes.mjs`, and again before it runs `node primes.mjs`. Select **Allow** each time. It then prints the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  crush                              user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Press `ctrl+l` in a session to open the model picker, which lists the models from `crushrc` under their provider names. Press `tab` to switch between **Large Task** and **Small Task**, then choose a model. Crush uses the large model for the main work and the small model for lighter tasks, such as naming a session. To start one run on another model, pass `--model` to `crush run`, as in `crush run -m neon-openai/gpt-5-5 "..."`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | `type`        | Endpoint           |
| ------------------------------------------ | ------------- | ------------------ |
| Claude                                     | `messages`    | Anthropic Messages |
| GPT                                        | `responses`   | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `completions` | Chat Completions   |

To add a model, add a `model add` line under the provider for its family, using the model ID as `<provider>/<model>` and the context window from the catalog. Find output limits in [`https://neon.com/models.json`](https://neon.com/models.json), under `limit.output`.

To use a smaller model for the small task, add it and select it with `model small`. This example uses Claude Haiku 5.5 on the same provider:

```bash filename="~/.config/crush/crushrc"
model add neon-anthropic/claude-haiku-5-5 --name "Claude Haiku 5.5" \
  --context-window 200000 --default-max-tokens 16000 --supports-images true
model small neon-anthropic/claude-haiku-5-5
```

Reasoning effort needs two things on the model entry. The model must declare `--thinking toggleable`, and the levels it accepts go in `--reasoning-level`. Replace the `model add neon-openai/gpt-5-5` line in `crushrc` with this one, then `--reasoning-effort` works in `crush run`:

```bash filename="~/.config/crush/crushrc"
model add neon-openai/gpt-5-5 --name "GPT-5.5" \
  --context-window 1050000 --default-max-tokens 16000 --supports-images true \
  --thinking toggleable --reasoning-effort medium \
  --reasoning-level low --reasoning-level medium --reasoning-level high
```

```bash filename="Terminal"
crush run -m neon-openai/gpt-5-5 --reasoning-effort high "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

See the levels that a model accepts in `reasoning_options` in [`https://neon.com/models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `crush` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `crush`, use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A Crush session that's already open keeps the token it started with, so its next request fails with an `Unauthorized` error:

```text
ERROR  Unauthorized
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

Exit the session, then start Crush again, so it reads the new token.

To stop Crush from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `Unauthorized` error. To connect again, create a new credential as in [Create a credential for Crush](#create-a-credential-for-crush).

</Steps>

## Use a project config

Crush also reads a hidden `.crushrc` in the project folder, or in a parent folder up to the Git repository root. Settings there override the global file. This project config makes GPT-5.5 the large model for one repository, and the global file keeps the providers:

```bash filename=".crushrc"
model large neon-openai/gpt-5-5
```

A project `.crushrc` can also hold provider settings, but it may be committed to Git. Keep the `$(...)` token commands in the global file, and commit only the model choices.

Crush still loads the legacy `crush.json` format from the same folders.

## Approve tool calls

By default, Crush asks before it writes a file or runs a shell command. The prompt has three choices: **Allow**, **Allow for Session**, and **Deny**. The [Approvals](#demo) tab shows the prompt.

Start Crush with `--yolo`, or `-y`, to skip the prompts. According to Crush's permissions docs, it still refuses commands on its list of dangerous commands, such as `curl` and `sudo`. Add `-yy`, or `--sysadmin`, to allow those too. Crush prints a warning when sysadmin mode is active:

```bash filename="Terminal"
crush --yolo
```

Use `--yolo` only in a folder you can discard.

## Run Crush in scripts and CI

`crush run` runs one prompt, prints the reply, and exits. It doesn't ask for approval, so tool calls in that run go through without a prompt. Run it only in a folder or job you can discard:

```bash filename="Terminal"
crush run "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

For a CI job, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit a `crushrc` that reads it from the environment. The file below goes in `ci/crush/crushrc`. It defines the Claude provider from the setup above, with `$NEON_AI_GATEWAY_TOKEN` in place of the `$(cat ...)` command. The script points Crush at that folder and at a temporary data folder, so Crush doesn't use the state of a developer's machine:

```bash filename="ci/crush/crushrc"
provider add neon-anthropic --type messages --name "Neon Claude" \
  --base-url "https://br-wispy-dream-bna6fp94-api.ai.c-10.us-east-2.aws.neon.tech/anthropic" \
  --api-key "$NEON_AI_GATEWAY_TOKEN"
model add neon-anthropic/claude-sonnet-5-5 --name "Claude Sonnet 5.5" \
  --context-window 1000000 --default-max-tokens 16000
model large neon-anthropic/claude-sonnet-5-5
option provider-auto-update false
```

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export CRUSH_GLOBAL_CONFIG="$PWD/ci/crush"
export CRUSH_GLOBAL_DATA="$(mktemp -d)"
crush run "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Crush exits with these codes:

| Code | Meaning                                                                                      |
| ---- | -------------------------------------------------------------------------------------------- |
| `0`  | The run finished and printed the reply.                                                      |
| `1`  | The run failed, for example with a rejected token, an unknown `--model`, or an empty prompt. |

Check the code in your CI step. A failed run prints the error to standard error, which your CI log shows. To read the project log, run `crush logs`.

## Usage limits

Each request includes Crush's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Crush waits for the time in the `retry-after` header and sends the request again.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Agent processing failed: failed to start agent processing stream: unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication.</summary>

The gateway rejected the token. The credential may be revoked, or the `$(...)` command in `crushrc` may print nothing. Run `neon credentials list -o yaml` to check for a `revoked_at` field, then check the token file or the keychain item and start Crush again. A rotated token also needs a new session, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Failed to override models: large model "neon-chat/no-such-model" not found.</summary>

The `--model` value doesn't match a provider and model ID in `crushrc`. Check the `model add` lines, then run `crush models` to list the IDs that Crush can use.

</details>

<details>
<summary>Model "gpt-5-5" does not support reasoning effort.</summary>

The model entry doesn't declare reasoning levels. Add `--thinking toggleable` and the `--reasoning-level` values to its `model add` line, as in [Choose a model](#choose-a-model).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Charm account to use Crush with Neon AI Gateway?">
No. The providers in `crushrc` use the Neon token, and `option default-providers false` hides the built-in providers that Crush would otherwise offer.
</FaqItem>

<FaqItem question="Is the token written to a file that Crush keeps?">
No. Crush runs the `$(...)` command in `--api-key` when it starts, and the token doesn't end up in `~/.local/share/crush` or in the project's `.crush` folder.
</FaqItem>

<FaqItem question="Why does crush run not ask me before it runs a command?">
`crush run` approves the tool calls of its own run because no one is there to answer a prompt. The token from this guide only has the `ai_gateway:invoke` scope, so it can't manage your Neon project.
</FaqItem>

<FaqItem question="Which Crush config file should I edit?">
Edit `~/.config/crush/crushrc` for the providers and models that you use everywhere, and a `.crushrc` in a project folder for choices that only one repository needs.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Crush's configuration, permissions, and provider reference, see the [Crush documentation](https://github.com/charmbracelet/crush/tree/main/docs).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
