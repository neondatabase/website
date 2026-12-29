---
title: Use fx with Neon AI Gateway
subtitle: Connect fx to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Kimi, GLM, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T09:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[fx](https://fx.sh/) is an open-source coding agent for the terminal. You start it with the `fx` command, and it reads your code, edits files, and runs commands.

fx reads its model connections from `~/.fx/settings.json`, and each connection sets a `protocol` for the API it speaks.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch three endpoints: [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions). fx sends Claude to Anthropic Messages and GPT models to Responses, and it sends the other models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from a shell function, so the token stays out of `settings.json`. You'll also add the gateway as three connections, choose models and reasoning effort, and run fx in scripts and editors.

## Demo

The tabs below show fx 0.0.21 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Effort"]}>

<TabItem>

**Session** shows fx on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![fx creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/fx-neon-ai-gateway/fx-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker for the `neon-anthropic` connection, with Claude Haiku 5.5 and Claude Opus 5.5 added under `model_metadata`.

![fx /model picker listing claude-sonnet-5-5, claude-haiku-5-5, and claude-opus-5-5 with their context and output sizes](https://cdn.neonapi.io/public/guides/fx-neon-ai-gateway/fx-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Effort** shows the `/effort` picker with the levels that the `reasoning_efforts` entry for Claude Sonnet 5.5 declares.

![fx /effort picker listing default, low, medium, high, xhigh, and max for claude-sonnet-5-5](https://cdn.neonapi.io/public/guides/fx-neon-ai-gateway/fx-neon-ai-gateway-effort.png)

</TabItem>

</Tabs>

## How fx uses the gateway

fx reads the token from the environment variable that each connection names, and a shell function sets that variable from your keychain or a token file for each run. fx sends each model request with its tool definitions to the endpoint of the connection that the model uses. When the model asks for a tool, such as a shell command or a file edit, fx runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/fx-neon-ai-gateway/fx-neon-ai-gateway-flow.svg" title="fx on your machine reads its connections from settings.json. A shell function passes the Neon AI Gateway token from your keychain or a token file as an environment variable. fx sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Kimi, GLM, Grok, Llama, and gpt-oss models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, fx runs it on your machine and sends the output in the next request." />

## Prerequisites

- [fx](https://fx.sh/), installed with `curl -fsSL https://fx.sh/setup.sh | bash`. The installer puts `fx` in `~/.local/bin`. Run `fx --version` to check the installed version. fx runs on macOS and Linux, on x86_64 and arm64.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir fx-neon && cd fx-neon
neon link --project-name fx --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for fx

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `fx` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name fx -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name fx -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for fx lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           fx (still-sunset-20337089)
Branch            main (br-proud-glitter-bowahlmm)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

fx adds a path to the `base_url` of each connection, depending on the protocol:

| Protocol                  | `base_url` in `settings.json`                                                        | fx sends requests to     |
| ------------------------- | ------------------------------------------------------------------------------------ | ------------------------ |
| `anthropic-messages`      | `https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1` | `/anthropic/v1/messages` |
| `openai-responses`        | `https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1`    | `/openai/v1/responses`   |
| `openai-chat-completions` | `https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/v1`           | `/v1/chat/completions`   |

## Configure fx

fx reads connections from the `providers` object in `~/.fx/settings.json`. Save the following as that file, with your own `base_url` values:

```json filename="~/.fx/settings.json"
{
  "provider": "neon-anthropic",
  "providers": {
    "neon-anthropic": {
      "protocol": "anthropic-messages",
      "base_url": "https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1",
      "auth": { "type": "bearer", "env": "NEON_AI_GATEWAY_TOKEN" },
      "model_metadata": {
        "claude-sonnet-5-5": {
          "context_window": 1000000,
          "max_output_tokens": 128000,
          "supports_tool_use": true,
          "reasoning_efforts": {
            "low": { "thinking": { "type": "adaptive" }, "output_config": { "effort": "low" } },
            "medium": { "thinking": { "type": "adaptive" }, "output_config": { "effort": "medium" } },
            "high": { "thinking": { "type": "adaptive" }, "output_config": { "effort": "high" } },
            "xhigh": { "thinking": { "type": "adaptive" }, "output_config": { "effort": "xhigh" } },
            "max": { "thinking": { "type": "adaptive" }, "output_config": { "effort": "max" } }
          }
        }
      }
    },
    "neon-responses": {
      "protocol": "openai-responses",
      "base_url": "https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1",
      "auth": { "type": "bearer", "env": "NEON_AI_GATEWAY_TOKEN" },
      "model_metadata": {
        "gpt-5-5": {
          "context_window": 1050000,
          "max_output_tokens": 128000,
          "supports_tool_use": true,
          "reasoning_efforts": {
            "none": { "reasoning": { "effort": "none" } },
            "low": { "reasoning": { "effort": "low" } },
            "medium": { "reasoning": { "effort": "medium" } },
            "high": { "reasoning": { "effort": "high" } },
            "xhigh": { "reasoning": { "effort": "xhigh" } }
          }
        }
      }
    },
    "neon-chat": {
      "protocol": "openai-chat-completions",
      "base_url": "https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/v1",
      "auth": { "type": "bearer", "env": "NEON_AI_GATEWAY_TOKEN" },
      "model_metadata": {
        "kimi-k3": {
          "context_window": 1048576,
          "max_output_tokens": 65536,
          "supports_tool_use": true
        }
      }
    }
  },
  "models": {
    "neon-anthropic": "claude-sonnet-5-5",
    "neon-responses": "gpt-5-5",
    "neon-chat": "kimi-k3"
  }
}
```

In the config above:

- Each connection name is one you choose. `protocol` selects the API, and `base_url` is the prefix that fx extends as the table above shows.
- `auth` with `"type": "bearer"` sends the token from the environment variable that `env` names. fx reads it when the process starts.
- `model_metadata` holds the settings for each model ID on the connection. `context_window` sets the limit that fx uses for automatic compaction, and `max_output_tokens` sets the response limit. Take both from [`neon.com/models.json`](https://neon.com/models.json).
- `reasoning_efforts` lists the effort levels that the `/effort` picker offers. Each level adds the request fields that the provider expects, here `thinking` and `output_config` for Claude, and `reasoning` for GPT.
- `models` sets the model that each connection starts with.

The shell function from the next step sets `NEON_AI_GATEWAY_TOKEN`. If you'd rather not use a shell function, set `auth` to a helper command that prints the token as JSON. fx runs the command without a shell, so wrap a shell call in `sh -c`:

```json
"auth": {
  "type": "command",
  "command": ["sh", "-c", "printf '{\"token\":\"%s\"}' \"$(cat ~/.neon-ai-gateway-token)\""]
}
```

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It sets `NEON_AI_GATEWAY_TOKEN` for each `fx` command, and `command fx` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
fx() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command fx "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
fx() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command fx "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The variable is set when the process starts, so an fx session that's already running keeps the token it started with.

## Check the connection

Run `fx` in a project folder, and type this task at the prompt:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

fx writes `primes.mjs`, runs it with `node`, and replies with the first 10 primes, as in the [Session](#demo) tab.

To check the active connection from the command line, run `fx status`:

```bash filename="Terminal"
fx status
```

```text
[status] model=claude-sonnet-5-5
[status] model_source=neon-anthropic
[status] provider_endpoint=https://br-proud-glitter-bowahlmm-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1
[status] auth=configured provider
```

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  fx                                 user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                              | `protocol`                | Endpoint           |
| ----------------------------------- | ------------------------- | ------------------ |
| Claude                              | `anthropic-messages`      | Anthropic Messages |
| GPT                                 | `openai-responses`        | OpenAI Responses   |
| Kimi, GLM, Grok, Llama, and gpt-oss | `openai-chat-completions` | Chat Completions   |

To use another model in a connection, add an entry under `model_metadata` with the model's ID. Take its context window and output limit from [models.json](https://neon.com/models.json). The same file lists the reasoning levels for each model.

Run `/model` in a session to pick a model from the active connection. To switch connections, run `fx provider neon-responses` to save the choice. To set the connection and model for one run, pass `--provider` and `--model`, as in `fx --provider neon-responses --model gpt-5-5`.

Run `/effort` to pick a reasoning level for the current model, and pass `--effort` with a level to set it for one run. A level that the model doesn't declare fails with an error that lists the levels it accepts.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `fx` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `fx`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

An fx session that's already open keeps the old token, and its next request fails with this error:

```text
⚠ configured provider authentication failed · HTTP 401 · Check the connection's auth in ~/.fx/settings.json.
```

Exit that session, then run `fx -c` in the same folder to continue the most recent conversation with the new token.

To stop fx from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns an `HTTP 401` error, and in `fx ask`, the message starts with `fx ask:`, as in `fx ask: configured provider authentication failed · HTTP 401`. To connect again, create a new credential as in [Create a credential for fx](#create-a-credential-for-fx).

</Steps>

## Run fx in scripts and CI

`fx ask` runs one prompt, prints the answer, and exits. Pass the flags after `ask`, as in `fx ask --provider neon-anthropic --model claude-sonnet-5-5`. Add `--json` when a script needs to read the result. The final answer is in `final_output`:

```bash filename="Terminal"
fx ask --json --provider neon-anthropic --model claude-sonnet-5-5 "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." | jq -r .final_output
```

`fx ask` uses the permission mode that you saved, which is `auto` by default. Pass `--full-access` only when you need it, because it turns off fx's permission checks.

The command exits with these codes:

| Code | Meaning                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------- |
| `0`  | The request finished.                                                                                                      |
| `1`  | The gateway or the model returned an error, for example an unknown model or a revoked token.                               |
| `2`  | fx couldn't use the settings or the flags, for example an unknown connection or an effort level the model doesn't declare. |

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and commit the settings from [Configure fx](#configure-fx) as `ci/fx-settings.json`. The script copies that file into a temporary home folder, so fx doesn't write to your repository or the runner's home folder:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export HOME="$(mktemp -d)"
mkdir -p "$HOME/.fx"
cp ci/fx-settings.json "$HOME/.fx/settings.json"
fx ask --json --provider neon-anthropic --model claude-sonnet-5-5 \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment. The runner doesn't need the shell function from [Configure fx](#configure-fx), because the secret is already in the environment.

## Use fx in editors with ACP

`fx acp` starts an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output. An editor that supports ACP starts it and sends it requests, and the server answers `initialize`, `session/new`, and `session/prompt`. Each session lists the connections from `settings.json` as provider options, so the editor can switch between Claude, GPT, and the other models.

The process that runs `fx acp` needs `NEON_AI_GATEWAY_TOKEN` in its environment, so start the editor from a shell where the variable is set.

## Usage limits

Each request includes fx's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, fx waits and retries it, using the gateway's `retry-after` header when there is one and its own backoff otherwise.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>⚠ configured provider authentication failed · HTTP 401 · Check the connection's auth in ~/.fx/settings.json.</summary>

The gateway rejected the token. The credential may be revoked, or `NEON_AI_GATEWAY_TOKEN` may be empty in the shell. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and start a new fx session so it reads the current token. A rotated token also needs a new session, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>fx ask: API request failed · HTTP 400 · unknown model "&lt;model&gt;"</summary>

The model ID in `--model` or in `models` isn't in the gateway's catalog. Check the spelling against the [model catalog](/docs/ai-gateway/overview#available-models).

</details>

<details>
<summary>fx ask: Reasoning effort "&lt;level&gt;" is not available for model "gpt-5-5" (available: none, low, medium, high, xhigh)</summary>

The level isn't in the `reasoning_efforts` entry for that model. Pass one of the levels listed in the message, or add the level to the entry.

</details>

<details>
<summary>fx ask: unknown provider &lt;name&gt;; expected gateway, google, codex, grok, or a name under "providers" in ~/.fx/settings.json</summary>

The `--provider` value or the `provider` key doesn't match a connection name under `providers`. Check the spelling against the names in `settings.json`.

</details>

<details>
<summary>fx: no model is selected for this connection; save one under "models" in ~/.fx/settings.json, or set a model for this run with --model or FX_MODEL</summary>

The connection has no entry under `models`. Add one, as the [Configure fx](#configure-fx) config does, or pass `--model` for the run.

</details>

<details>
<summary>fx: put agent-run flags after the command, as in fx ask --provider &lt;name&gt;</summary>

For `fx ask`, flags such as `--provider`, `--model`, and `--effort` go after `ask`, so move them to the right of the command name.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an fx account to use Neon AI Gateway?">
No. When the active connection uses a bearer token from an environment variable, `fx status` reports `auth=configured provider`, and fx doesn't ask you to sign in. The gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why does the session show a served model notice?">
The gateway returns the model ID with a `system.ai.` prefix, for example `system.ai.claude-sonnet-5-5`, and fx prints a notice when the returned ID differs from the ID it sent. The model that answers is the one you chose.
</FaqItem>

<FaqItem question="What happens to the code that fx sends to the gateway?">
fx sends your prompts and the contents of the files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For fx's custom connection fields and the authentication options, see [custom model connections](https://fx.sh/docs/configure-fx/custom-model-connections) and [authentication](https://fx.sh/docs/getting-started/authentication) in the fx docs.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
