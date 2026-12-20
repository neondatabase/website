---
title: Use Command Code with Neon AI Gateway
subtitle: Add Neon AI Gateway to Command Code as a BYOK provider and run Claude, GPT, Gemini, Kimi, and GLM models with one Neon credential, with Claude on Anthropic Messages and GPT on OpenAI Responses.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-20T06:00:00.000Z'
updatedOn: '2026-12-20T20:33:15.320Z'
---

[Command Code](https://commandcode.ai) is a coding agent for your terminal that you start with `cmd`. Besides the models in its own plans, it can send requests to any provider you add to `~/.commandcode/providers.json`, which it calls BYOK (bring your own key) providers. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project the three APIs that Command Code supports: [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions). With one provider entry and one Neon credential, you can send Claude models to Anthropic Messages, GPT models to Responses, and Gemini, Kimi, and GLM models to Chat Completions. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. Interactive sessions work without a Command Code account. Because the key is a Neon credential, you can also rotate or revoke it with the Neon CLI.

This guide shows how to create a Neon credential for Command Code and save it in your keychain or a token file. You'll add the gateway as a provider, check the connection, choose models and reasoning efforts, turn on prompt caching for Claude, and rotate and revoke the credential.

## Demo

The tabs below show Command Code 1.100.1 running through the gateway. The steps work on Linux and macOS 15:

<Tabs labels={["Session", "Models", "Implement"]}>

<TabItem>

**Session** shows Command Code on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve each step, and reporting the output.

![Command Code creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/command-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the models from `providers.json` under **Neon AI Gateway (byok)**.

![Command Code /model picker listing Claude, GPT, Gemini, Kimi, and GLM models under Neon AI Gateway](/docs/guides/command-code-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Implement** shows Kimi K3 making a change that Claude Opus 5.5 planned, with `implementing: neon/kimi-k3` in the status row. See [Plan with one model and implement with another](#plan-with-one-model-and-implement-with-another).

![Command Code implementing an approved plan on Kimi K3 through Neon AI Gateway](/docs/guides/command-code-neon-ai-gateway-implement.png)

</TabItem>

</Tabs>

## How Command Code uses the gateway

Before each model request, Command Code runs the key command from `providers.json`, which reads the token from your keychain or a token file. It then sends the request and its tool definitions to the endpoint set for that model. When the model asks for a tool, like a shell command or a file edit, Command Code runs it on your machine and sends the result in the next request. Your commands never reach the gateway, which only receives model requests:

<InlineSvg src="/docs/guides/command-code-neon-ai-gateway-flow.svg" title="Command Code on your machine gets a Neon AI Gateway token by running the key command from providers.json, which reads your keychain or a token file, before each request. It sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, and GLM models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Command Code runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Command Code](https://commandcode.ai/docs/quickstart), installed with `npm i -g command-code@latest` on Node.js 22 or later. Run `command-code --version` to check the version you have. This guide starts it with `cmd`, the shorter command for the same CLI.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash
neon login
mkdir command-code-neon && cd command-code-neon
neon link --project-name command-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Command Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `command-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name command-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash
(umask 077; neon credentials create --scope ai_gateway:invoke --name command-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

The credential can't access Object Storage or Neon Functions, and it's separate from the credentials your apps use, so you can rotate or revoke it without affecting them.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash
neon status
```

```text
Project           command-code (tiny-tree-76712399)
Branch            main (br-sweet-snow-boqvz7y1)
```

Then look up the branch's gateway URL with `neon api`:

```bash
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Command Code needs three URLs built from `base_url`, one for each API, and it adds the request path to each one:

| API                | Base URL in `providers.json` | Command Code sends requests to |
| ------------------ | ---------------------------- | ------------------------------ |
| Chat Completions   | `base_url` + `/v1`           | `/v1/chat/completions`         |
| OpenAI Responses   | `base_url` + `/openai/v1`    | `/openai/v1/responses`         |
| Anthropic Messages | `base_url` + `/anthropic`    | `/anthropic/v1/messages`       |

## Add the gateway as a provider

Create `~/.commandcode/providers.json` with your own `base_url` in each URL. If the file already exists, add the `neon` entry to its `provider` object. This config reads the token from `~/.neon-ai-gateway-token`:

```json filename="~/.commandcode/providers.json"
{
  "provider": {
    "neon": {
      "name": "Neon AI Gateway",
      "baseURL": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech/v1",
      "apiKey": "!cat ~/.neon-ai-gateway-token",
      "models": {
        "claude-opus-5-5": {
          "name": "Claude Opus 5.5",
          "api": "anthropic-messages",
          "baseURL": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
          "contextWindow": 1000000,
          "reasoningEfforts": ["low", "medium", "high", "xhigh", "max"],
          "options": { "cache_control": { "type": "ephemeral" } }
        },
        "claude-sonnet-5-5": {
          "name": "Claude Sonnet 5.5",
          "api": "anthropic-messages",
          "baseURL": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
          "contextWindow": 1000000,
          "reasoningEfforts": ["low", "medium", "high", "xhigh", "max"],
          "options": { "cache_control": { "type": "ephemeral" } }
        },
        "gpt-6-1-sol": {
          "name": "GPT-6.1 Sol",
          "api": "openai-responses",
          "baseURL": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1",
          "contextWindow": 1050000,
          "reasoningEfforts": ["low", "medium", "high", "xhigh", "max"]
        },
        "gemini-3-1-pro": {
          "name": "Gemini 3.1 Pro",
          "contextWindow": 1048576,
          "reasoningEfforts": ["low", "medium", "high"]
        },
        "kimi-k3": {
          "name": "Kimi K3",
          "contextWindow": 1048576,
          "reasoningEfforts": ["low", "medium", "high", "max"]
        },
        "glm-5-3": {
          "name": "GLM-5.3",
          "contextWindow": 1048576,
          "reasoningEfforts": ["low", "high", "max"]
        }
      }
    }
  }
}
```

On macOS, where you saved the token in your keychain, use this `apiKey` line instead:

```json
"apiKey": "!security find-generic-password -a \"$USER\" -s neon-ai-gateway -w",
```

In the config above:

- `baseURL` on the provider is the Chat Completions URL, which models without their own `api` use, like Gemini, Kimi, and GLM here.
- `apiKey` starts with `!`, so Command Code runs the rest as a shell command before every request and sends its output as the key. Command Code refuses a raw token in this file, and a key saved for the provider in `/connect` takes precedence over `apiKey`.
- `api` and `baseURL` on a model override the provider's. Claude models use `anthropic-messages` with the `/anthropic` URL, and GPT models use `openai-responses` with the `/openai/v1` URL.
- `contextWindow` is the model's context length from the [gateway catalog](/docs/ai-gateway/models), which Command Code uses to decide when to compact the conversation. Without it, Command Code assumes 200,000 tokens.
- `reasoningEfforts` lists the efforts you can pick for a model, and Command Code only sends an effort from this list.
- `options` are fields that Command Code adds to the body of every request for that model. Here, `cache_control` turns on prompt caching for Claude, as described in [Choose a model](#choose-a-model).

Command Code reloads `providers.json` when you reopen `/model` or `/connect`.

## Start Command Code without an account

When you run `cmd` in a project directory without a Command Code login, it opens its login screen. Press `Ctrl+O` there to use your own provider without an account. Command Code then opens `/connect`, which lists **Neon AI Gateway** with `6 models`, and you can press `Esc` to close it. It also saves `"withoutAccount": true` to `~/.commandcode/config.json`, so later sessions start without the login screen.

If you're already logged in to Command Code, skip this step. Your Neon models show up in `/model` next to Command Code's own models.

## Check the connection

Run `/model`, type `neon` to filter the list, and select **Claude Sonnet 5.5** under **Neon AI Gateway (byok)**, as shown in the [Models](#demo) tab. When Command Code asks for a reasoning effort, select **Default**, and the header changes to `models: neon/claude-sonnet-5-5 · neon (byok)`.

Then give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Command Code asks before it creates `primes.mjs` and again before it runs `node primes.mjs`, so select **Yes** both times. It then runs the file and replies with `2 3 5 7 11 13 17 19 23 29`, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  command-code                       user            ai_gateway:invoke            2026-12-19T06:36:37Z
```

## Choose a model

Pick a model with `/model` during a session, or start a session on one with `cmd -m neon/kimi-k3`. To change the reasoning effort, use `/effort`, or pass `--effort high` for a single session. The header then shows the effort, like `neon/glm-5-3 with high effort`.

To add a model, copy its ID from the [gateway catalog](/docs/ai-gateway/models) into `models`, and set `api` and `baseURL` based on its lab:

| Models                                        | `api`                | `baseURL`                        |
| --------------------------------------------- | -------------------- | -------------------------------- |
| Claude                                        | `anthropic-messages` | `base_url` + `/anthropic`        |
| GPT, including GPT-5.3 Codex and GPT-5.5 Pro  | `openai-responses`   | `base_url` + `/openai/v1`        |
| Gemini, Kimi, GLM, Grok, Qwen, Llama, gpt-oss | leave out            | leave out, to use the provider's |

GPT models need the Responses endpoint because Command Code sends tools with every request, and on Chat Completions, some GPT models, like GPT-6 Sol, reject tools while reasoning is on.

For `reasoningEfforts`, use the efforts that the gateway catalog lists for the model, out of the levels Command Code accepts: `low`, `medium`, `high`, `xhigh`, and `max`.

Command Code asks for up to 32,000 output tokens per request, which is more than some models allow. For those, set `maxOutput` to the model's maximum output from the catalog: `25000` for Qwen3.5 122B and gpt-oss-120b, and `8192` for Llama 4 Maverick. Without it, their requests fail with `Error: 400 Bad Request`.

The gateway caches requests to GPT, Gemini, Kimi, and GLM models without any setup. Command Code doesn't add cache markers to Claude requests, so the gateway caches them only when the model sets `options.cache_control`. Without it, you pay the full input price for every Claude request. With it, each request after the first one in a task reads the repeated part from the cache, which costs less than uncached input.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `command-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `command-code`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
```

</TabItem>

<TabItem>

```bash
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

Running sessions keep working, because Command Code runs the key command for each request and picks up the new token on the next one.

To stop Command Code from calling models, revoke the credential:

```bash
neon credentials revoke <token-id>
```

The next request fails right away with `Error: 'neon' rejected your API key (401)`. To connect again, create a new credential as in [Create a credential for Command Code](#create-a-credential-for-command-code).

</Steps>

## Plan with one model and implement with another

In plan mode, which you start with `Shift+Tab`, `/plan`, or `cmd --plan`, Command Code reads your code and writes a plan without changing files. When you approve the plan with `Ctrl+A`, it starts making the changes. You can give each phase its own model in `~/.commandcode/settings.json`:

```json filename="~/.commandcode/settings.json"
{
  "featureModels": {
    "planning": "neon/claude-opus-5-5",
    "implementation": "neon/kimi-k3"
  }
}
```

With these settings, Command Code sends plan mode requests to the planning model and switches to the implementation model after you approve. The status row shows the phase and its model, like `implementing: neon/kimi-k3`, as in the [Implement](#demo) tab. Outside a planning round, Command Code uses the session model, including for subagents and session titles.

## Run Command Code in scripts and CI

Headless mode, `cmd -p`, needs a Command Code login, even when the model comes from the `neon` provider. Without one, it exits with code `3` and `Error: Not authenticated. Please run "cmd login" first.` before it sends a request. On a CI runner, set `COMMAND_CODE_API_KEY` to a Command Code API key, as described in Command Code's [headless authentication](https://commandcode.ai/docs/headless#authentication) docs.

For the model requests, create a separate Neon credential for each runner, store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`, and reference that variable in `providers.json`:

```bash
mkdir -p ~/.commandcode
cat > ~/.commandcode/providers.json <<'EOF'
{
  "provider": {
    "neon": {
      "name": "Neon AI Gateway",
      "baseURL": "https://br-sweet-snow-boqvz7y1-api.ai.c-11.us-east-2.aws.neon.tech/v1",
      "apiKey": "$NEON_AI_GATEWAY_TOKEN",
      "models": {
        "kimi-k3": { "name": "Kimi K3", "contextWindow": 1048576 }
      }
    }
  }
}
EOF
cmd -p "Run node primes.mjs and tell me the output." -m neon/kimi-k3 --yolo
```

Headless mode blocks file edits and shell commands unless you pass `--yolo`, which allows every tool call without asking. Run it only on a runner you can discard.

## Usage limits

Each request includes Command Code's system prompt, its tool definitions, and the conversation so far, so even the first request of a task sends more than 15,000 input tokens. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When a request gets a `429`, Command Code retries for a while with longer waits between attempts, then stops with `Error: 429 Too Many Requests`. Type `continue` to try again once the minute resets.

## Troubleshooting

<details>
<summary>Error: 'neon' rejected your API key (401)</summary>

The gateway rejected the token, either because you revoked the credential or because the key command printed something other than an AI Gateway token. Run `neon credentials list -o yaml` to see whether the credential has a `revoked_at` field, then run the key command from your terminal, without the `!`, and check that it prints an `nt_live_` token. If you pasted a key in `/connect`, Command Code uses it instead of `apiKey`, so open the provider's card in `/connect` and press `c` to clear it.

</details>

<details>
<summary>Error: API key command failed (exit 1): cat ~/.neon-ai-gateway-token</summary>

The key command failed, usually because the token file or keychain item doesn't exist yet. Create it as in [Create a credential for Command Code](#create-a-credential-for-command-code).

</details>

<details>
<summary>Error: Something went wrong. Please try again or contact support if the issue persists.</summary>

If `apiKey` is `$NEON_AI_GATEWAY_TOKEN`, the variable isn't set in the shell that started Command Code. Export it and start a new session, or use a `!` command as in [Add the gateway as a provider](#add-the-gateway-as-a-provider).

</details>

<details>
<summary>Error: Provider 'neon' has no API key</summary>

`apiKey` is missing, or it holds a raw token, which Command Code ignores. Set it to a `!` command or a `$` variable reference instead. For a raw token, `cmd --list-models` also prints `raw secrets don't belong in providers.json`.

</details>

<details>
<summary>Error: 404 Not Found</summary>

A base URL doesn't match its `api`. The provider's `baseURL` needs `/v1`, `openai-responses` models need `/openai/v1`, and `anthropic-messages` models need `/anthropic`, as shown in [Get the gateway URL](#get-the-gateway-url).

</details>

<details>
<summary>Error: 400 Bad Request</summary>

Command Code doesn't show the gateway's message for this error, so check for one of these causes:

- The model's output limit is lower than the 32,000 tokens that Command Code asks for, so set `maxOutput` as in [Choose a model](#choose-a-model).
- A GPT model is on Chat Completions, so set its `api` to `openai-responses`.
- A model that only accepts text got an image. Command Code sends images to every BYOK model, and text-only models like GLM-5.3 reject them, so use Claude, GPT, Gemini, or Kimi K3 for images.

</details>

<details>
<summary>Error: 400 unknown model "claude-opus-9-9"</summary>

The gateway doesn't serve that model ID, so use an ID from the [gateway catalog](/docs/ai-gateway/models).

</details>

<details>
<summary>Error: Authentication failed. Your API key may be invalid or expired.</summary>

The request went to Command Code instead of the gateway, which happens when the model ID doesn't start with `neon/` or when `providers.json` didn't load. Run `cmd --list-models` to check, because a file that didn't load makes it print `providers.json needs attention` with the reason, like `invalid JSON`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Command Code account to use Command Code with Neon AI Gateway?">
Not for interactive sessions, where you press `Ctrl+O` on the login screen and Command Code runs with only your BYOK providers. Scripts that use `cmd -p` exit with code `3` until you log in or set a Command Code API key. Either way, the gateway requests use your Neon credential and draw from your AI Gateway prepaid balance, which you can top up on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Do my requests go through Command Code's servers?">
According to Command Code's [BYOK docs](https://commandcode.ai/docs/byok), requests for BYOK models go from your machine to the provider's endpoint, and the key never leaves your machine. The CLI still sends usage telemetry, which `DO_NOT_TRACK=1` or `cmd --local-only` turns off.
</FaqItem>

<FaqItem question="What happens to the code Command Code sends to the gateway?">
Command Code sends your prompts and the contents of the files it reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about prompt caching and extended thinking for Claude, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about reasoning and the models that need Responses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- For more provider settings, like request headers, see Command Code's [BYOK docs](https://commandcode.ai/docs/byok).
- To use other coding agents with the gateway, see [Use Claude Code with Neon AI Gateway](/guides/claude-code-neon-ai-gateway), [Use OpenAI Codex CLI with Neon AI Gateway](/guides/codex-neon-ai-gateway), [Use Cline with Neon AI Gateway](/guides/cline-neon-ai-gateway), and [Use OpenCode V2 and V1 with Neon AI Gateway](/guides/opencode-neon-ai-gateway).

<NeedHelp/>
