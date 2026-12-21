---
title: Use GitHub Copilot CLI with Neon AI Gateway
subtitle: Add Neon AI Gateway to GitHub Copilot CLI as bring-your-own-key providers and run Claude, GPT, Kimi, GLM, and Qwen models with one Neon credential, without a GitHub sign-in.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-21T03:00:00.000Z'
updatedOn: '2026-12-21T08:08:45.649Z'
---

[GitHub Copilot CLI](https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-cli) is GitHub's coding agent for your terminal. Along with the models in a Copilot subscription, it can send requests to your own model providers, which GitHub calls bring your own key (BYOK).

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Copilot CLI can use all three, so one `providers.json` file can send Claude to Anthropic Messages, GPT to Responses, and the other models to Chat Completions.

One Neon credential covers all of them, and BYOK mode doesn't need a GitHub sign-in. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to save the credential in your keychain or a token file and add the gateway as a provider. You'll also run Copilot CLI headless, give a custom agent its own model, and check which features need a GitHub account.

## Demo

The tabs below show GitHub Copilot CLI 1.0.129-0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Subagents"]}>

<TabItem>

**Session** shows Copilot CLI on Claude Sonnet 5.5 creating `primes.mjs`, running it with `node`, and reporting the output.

![GitHub Copilot CLI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/github-copilot-cli-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the models from `providers.json` under **New models**, with the focus on GPT-6.1 Sol.

![GitHub Copilot CLI /model picker listing Claude Sonnet 5.5, GPT-6.1 Sol, and Kimi K3 from providers.json, with GPT-6.1 Sol selected](/docs/guides/github-copilot-cli-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Subagents** shows the Kimi reviewer custom agent running on `neon-chat/kimi-k3` in a headless run, with the model in the agent's header line. See [Use a different model for a custom agent](#use-a-different-model-for-a-custom-agent).

![GitHub Copilot CLI headless output showing the Kimi reviewer custom agent running with the model neon-chat/kimi-k3](/docs/guides/github-copilot-cli-neon-ai-gateway-subagent.png)

</TabItem>

</Tabs>

## How Copilot CLI uses the gateway

Before each model request, Copilot CLI runs the `apiKeyCommand` from `providers.json`. The command reads the token from your keychain or a token file, and Copilot CLI uses the output as the key. It then sends the request and its tool definitions to the endpoint that the model's provider points to. When the model asks for a tool, like a shell command or a file edit, Copilot CLI runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/github-copilot-cli-neon-ai-gateway-flow.svg" title="GitHub Copilot CLI on your machine runs the apiKeyCommand in providers.json before each provider request. The command reads your keychain or a token file. Copilot CLI sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models set to the Responses wire API to /openai/v1/responses, and other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Copilot CLI runs it on your machine and sends the output in the next request." />

## Prerequisites

- [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli), installed with `npm install -g @github/copilot` on Node.js 22 or later. Run `copilot --version` to check the version you have.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir copilot-cli-neon && cd copilot-cli-neon
neon link --project-name copilot-cli --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Copilot CLI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `copilot-cli` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name copilot-cli -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name copilot-cli -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

The credential can't access Object Storage or Neon Functions, and it's separate from the credentials your apps use.

## Get the gateway URL

Each branch has its own gateway host, so run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           copilot-cli (summer-silence-77470540)
Branch            main (br-broad-pine-bn6341vw)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Copilot CLI needs one base URL for each API family. Add the path to `base_url` for each one:

| API                | Base URL in `providers.json` | Copilot CLI sends requests to |
| ------------------ | ---------------------------- | ----------------------------- |
| Anthropic Messages | `base_url` + `/anthropic`    | `/anthropic/v1/messages`      |
| OpenAI Responses   | `base_url` + `/openai/v1`    | `/openai/v1/responses`        |
| Chat Completions   | `base_url` + `/v1`           | `/v1/chat/completions`        |

## Add the gateway as a provider

Copilot CLI reads your providers and models from `~/.copilot/providers.json`. Create the file with one provider for each API family. Each provider has its own `apiKeyCommand`, and the models refer to a provider by name. This file reads the token from `~/.neon-ai-gateway-token`, and replaces `br-broad-pine-bn6341vw` with your own branch host:

```json filename="~/.copilot/providers.json"
{
  "providers": [
    {
      "name": "neon-anthropic",
      "type": "anthropic",
      "baseUrl": "https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
      "apiKeyCommand": "cat ~/.neon-ai-gateway-token"
    },
    {
      "name": "neon-responses",
      "type": "openai",
      "wireApi": "responses",
      "baseUrl": "https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1",
      "apiKeyCommand": "cat ~/.neon-ai-gateway-token"
    },
    {
      "name": "neon-chat",
      "type": "openai",
      "wireApi": "completions",
      "baseUrl": "https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/v1",
      "apiKeyCommand": "cat ~/.neon-ai-gateway-token"
    }
  ],
  "models": [
    {
      "id": "claude-sonnet-5-5",
      "name": "Claude Sonnet 5.5",
      "provider": "neon-anthropic",
      "maxPromptTokens": 872000,
      "maxOutputTokens": 128000,
      "capabilities": { "supports": { "vision": true, "reasoning_effort": ["low", "medium", "high", "xhigh", "max"] } }
    },
    {
      "id": "gpt-6-1-sol",
      "name": "GPT-6.1 Sol",
      "provider": "neon-responses",
      "maxPromptTokens": 922000,
      "maxOutputTokens": 128000,
      "capabilities": { "supports": { "vision": true, "reasoning_effort": ["low", "medium", "high", "xhigh", "max"] } }
    },
    {
      "id": "kimi-k3",
      "name": "Kimi K3",
      "provider": "neon-chat",
      "maxPromptTokens": 983040,
      "maxOutputTokens": 65536,
      "capabilities": { "supports": { "vision": true, "reasoning_effort": ["none", "minimal", "low", "medium", "high", "max"] } }
    }
  ]
}
```

On macOS, where the token is in your keychain, use this `apiKeyCommand` in each provider instead:

```json
"apiKeyCommand": "security find-generic-password -a \"$USER\" -s neon-ai-gateway -w"
```

In the file above:

- `apiKeyCommand` runs your shell command before each request to that provider. According to [GitHub's docs](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference), the command must finish within 30 seconds. Copilot CLI uses its output, without the surrounding whitespace, as the key. The key isn't stored in the file.
- `type` is `anthropic` for Anthropic Messages, and `openai` for the other two. `wireApi: "responses"` selects the Responses API for the GPT provider. The default is `completions`, and Copilot CLI ignores `wireApi` for Anthropic.
- `maxOutputTokens` is the model's output limit from the [gateway catalog](/docs/ai-gateway/models). `maxPromptTokens` is the context window minus that output limit. Without these fields, Copilot CLI warns that the model isn't in its built-in catalog and uses its defaults.
- `capabilities.supports.vision` lets the model receive images, which Copilot CLI doesn't send to BYOK models by default. See [Images](#images).
- `reasoning_effort` lists the levels that the picker and `--effort` accept for the model.

Copilot CLI reads `providers.json` when it starts, so restart `copilot` after you edit it. For another model from the [gateway catalog](/docs/ai-gateway/models), copy its ID, choose the provider for its API family, and set the two token limits with the rule above.

## Check the connection

Start Copilot CLI in a project folder with a model from the file. Use the `provider/model` form, here `neon-anthropic/claude-sonnet-5-5`:

```bash filename="Terminal"
copilot --model neon-anthropic/claude-sonnet-5-5
```

Copilot CLI shows a folder trust prompt the first time. Choose **Yes**, and then give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Copilot CLI asks you to approve each tool call, unless you start it with `--allow-all-tools`. After the approvals, it replies with the list of primes, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_1a2b3c4d5e6f708192a3b4c5d6e7f809  Default AI gateway credential      user            ai_gateway:invoke            2026-12-20T08:00:00Z
nak_live_2b3c4d5e6f708192a3b4c5d6e7f80910  Default object storage credential  user            storage:read, storage:write  2026-12-20T08:00:00Z
nak_live_3c4d5e6f708192a3b4c5d6e7f8091021  copilot-cli                        user            ai_gateway:invoke            2026-12-20T08:02:14Z
```

## Choose a model

Pick a model with `/model` in a session, or start with `--model`. The `/model` picker lists every model in `providers.json`. Set the reasoning effort with `--effort` when you start Copilot CLI. Copilot CLI sends the effort to Claude as `output_config.effort`, and to GPT and the other models as `reasoning_effort`.

To make a model the default for future sessions, run `/model --global` in a session and pick it, or run `/config model`. You can also add a top-level `model` key to `~/.copilot/settings.json`:

```json filename="~/.copilot/settings.json"
{
  "model": "neon-responses/gpt-6-1-sol"
}
```

With that setting, `copilot` starts on GPT-6.1 Sol without a `--model` flag.

These models work with tool calls in Copilot CLI 1.0.129-0 through the endpoint shown:

| Endpoint in `providers.json` | Models                                                                 |
| ---------------------------- | ---------------------------------------------------------------------- |
| Anthropic Messages           | Claude Sonnet 5.5, Claude Opus 5.5, Claude Haiku 5.5, Claude Fable 5.2 |
| OpenAI Responses             | GPT-6.1 Sol, GPT-6 Sol, GPT-6 Luna, GPT-5.5, and GPT-5.3 Codex         |
| Chat Completions             | Kimi K3, GLM-5.3, Qwen3.5 122B, Grok 4.7, and gpt-oss-120b             |

Copilot CLI adds `cache_control` markers to every Claude request, so Claude models cache prompts with no setup. Later requests in a session then read most of their input from the cache. That's why this guide routes Claude models through the Anthropic Messages endpoint.

Copilot CLI sends a freeform `apply_patch` tool to GPT models, which requires the Responses endpoint. Use the `neon-responses` provider for GPT-5 and GPT-6 models.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `copilot-cli` token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `copilot-cli`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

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

Because `apiKeyCommand` runs before each request, an open session uses the rotated token on its next request, without a restart.

To stop Copilot CLI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next request in an open session fails with `Authentication failed with provider ... (HTTP 401)`. A new `copilot` process fails with the same message and exits with code `1`. To connect again, create a new credential as in [Create a credential for Copilot CLI](#create-a-credential-for-copilot-cli).

</Steps>

## Use one model from environment variables

To use one model without a `providers.json` file, set the connection in environment variables. Copilot CLI reads `COPILOT_PROVIDER_TYPE`, `COPILOT_PROVIDER_BASE_URL`, `COPILOT_PROVIDER_WIRE_API`, `COPILOT_PROVIDER_API_KEY_COMMAND`, and `COPILOT_MODEL`. This shell function picks the endpoint from the model name and sets those variables for one start. The key command runs before each request. Add it to `~/.zshrc` or `~/.bashrc`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
copilot-neon() (
  model="$1"; shift
  case "$model" in
    claude-*) export COPILOT_PROVIDER_TYPE=anthropic COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/anthropic ;;
    gpt-oss-*) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/v1 ;;
    gpt-*) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_WIRE_API=responses COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1 ;;
    *) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/v1 ;;
  esac
  export COPILOT_PROVIDER_API_KEY_COMMAND='security find-generic-password -a "$USER" -s neon-ai-gateway -w' COPILOT_MODEL="$model"
  command copilot "$@"
)
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
copilot-neon() (
  model="$1"; shift
  case "$model" in
    claude-*) export COPILOT_PROVIDER_TYPE=anthropic COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/anthropic ;;
    gpt-oss-*) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/v1 ;;
    gpt-*) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_WIRE_API=responses COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1 ;;
    *) export COPILOT_PROVIDER_TYPE=openai COPILOT_PROVIDER_BASE_URL=https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/v1 ;;
  esac
  export COPILOT_PROVIDER_API_KEY_COMMAND='cat ~/.neon-ai-gateway-token' COPILOT_MODEL="$model"
  command copilot "$@"
)
```

</TabItem>

</Tabs>

Replace `br-broad-pine-bn6341vw` with your branch host. Then run `copilot-neon claude-sonnet-5-5`. The parentheses run the function in a subshell, so the variables don't stay in your shell.

When `providers.json` and these variables are both set, the variables win in Copilot CLI 1.0.129-0, even for a model that `providers.json` declares. GitHub's configuration reference says the opposite, so don't set both.

Copilot CLI removes the `COPILOT_PROVIDER_*` variables, including an exported `COPILOT_PROVIDER_API_KEY`, from the commands it runs. A command can still read the token file, so keep the file outside your project folders.

## Use a different model for a custom agent

A custom agent is a Markdown file that starts with a YAML header. Put a personal agent in `~/.copilot/agents/` or a project agent in `.github/agents/`. Set `model` to a `provider/model` name from `providers.json`:

```markdown filename=".github/agents/kimi-reviewer.agent.md"
---
name: Kimi reviewer
description: Reads one file and reports in one sentence what it does
tools: ["view"]
model: neon-chat/kimi-k3
---

Read the file the user names and reply with one sentence about it. Do not edit files.
```

Copilot CLI loads agents when it starts, so start a new session after you add the file. Ask for the agent by name, as in `Use the custom agent named 'Kimi reviewer' to describe hello.mjs in one sentence.` The session keeps its own model, and the agent sends its requests to Kimi K3 on the Chat Completions endpoint.

According to the command reference, an explicit `--model` takes precedence over a custom agent's `model`, unless the agent sets `model-policy: required`.

## Run Copilot CLI in scripts and CI

Headless mode runs one prompt with `-p` and exits. Copilot CLI doesn't ask for approval in this mode, so a tool that needs permission is denied unless you allow it. Use `--allow-tool` and `--deny-tool` to list the tools:

```bash filename="Terminal"
copilot -p "Run node --version, then tell me the output." \
  --allow-tool="shell(node)" --deny-tool="shell(ls)" --model neon-anthropic/claude-sonnet-5-5
```

`--allow-all-tools` allows every tool without asking. According to the command reference, `--allow-all` turns on tools, paths, and URLs, and deny rules still take precedence.

On a CI runner, create a separate Neon credential for that runner and store its token as a secret named `NEON_AI_GATEWAY_TOKEN`. The job writes a `providers.json` that reads the token from that variable, and then runs one prompt:

```bash filename="Terminal"
mkdir -p ~/.copilot
cat > ~/.copilot/providers.json <<'EOF'
{
  "providers": [
    {
      "name": "neon-anthropic",
      "type": "anthropic",
      "baseUrl": "https://br-broad-pine-bn6341vw-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
      "apiKeyCommand": "printenv NEON_AI_GATEWAY_TOKEN"
    }
  ],
  "models": [
    {
      "id": "claude-sonnet-5-5",
      "provider": "neon-anthropic",
      "maxPromptTokens": 872000,
      "maxOutputTokens": 128000
    }
  ]
}
EOF
copilot -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --allow-tool="write" --allow-tool="shell(node)" --model neon-anthropic/claude-sonnet-5-5
```

Copilot CLI doesn't remove `NEON_AI_GATEWAY_TOKEN` from the commands it runs, so a command that the agent runs can read the token. Use a credential that only this runner holds, and revoke it when you retire the runner. Run `--allow-all-tools` only on a runner you can discard.

Headless exit codes:

- `0` when the run finishes, even if Copilot CLI denied a tool call.
- `1` when the provider rejects the request, like the 401 after revoke.

Use `--output-format=json` to get one JSON event per line. The last line has `"type":"result"` and an `exitCode` field. To continue the most recent session in the folder, add `--continue`. `--resume` takes a session ID. Both runs need the same `COPILOT_HOME` directory.

## Images

BYOK models are text-only unless you turn on vision, with `capabilities.supports.vision` in `providers.json` or `COPILOT_PROVIDER_VISION=true` with environment variables. Without it, an image in a tool result, like a file the agent views, is left out of the request. The model says it can't see the image. Turn on vision only for models whose entry in the [gateway catalog](/docs/ai-gateway/models) lists image input.

## Offline mode and telemetry

By default, Copilot CLI connects to `api.github.com` when it starts, to check the release list. According to the docs, `COPILOT_OFFLINE=true` turns off GitHub authentication, telemetry, web tools, the GitHub MCP server, and auto-update.

The setup in this guide works with `COPILOT_OFFLINE=true`, so set it for BYOK-only work. Offline mode doesn't isolate the network, so a provider on the internet still receives prompts.

## Features that need a GitHub account

BYOK mode doesn't need a GitHub account for model requests. These features do:

- `/delegate` fails with `You must be logged in to delegate. Use /login to authenticate.`
- The GitHub MCP server and GitHub code search.
- The models that GitHub hosts. In the `/model` picker, those models appear under **Unavailable models**.

You can sign in and keep BYOK for model requests. According to the docs, BYOK settings serve model requests whatever your GitHub sign-in status.

## Usage limits

Each request carries Copilot CLI's system prompt and its tool definitions, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When the gateway returns `429`, Copilot CLI waits for the time in the `Retry-After` header and retries. If the limit hasn't reset after its retries, Copilot CLI stops and prints:

```text
Failed to get response from the AI model; retried 5 times (total retry wait time: ...) Last error: 429 You've exceeded your AI Gateway input token limit for model "kimi-k3". Retry after the current minute resets.
```

The run exits with code `1`.

## Troubleshooting

<details>
<summary>Authentication failed with provider ... (HTTP 401)</summary>

The gateway rejected the token. Check that `neon credentials list -o yaml` shows no `revoked_at` field for the credential. Then run the key command from your terminal and check that it prints a token that starts with `nt_live_`.

</details>

<details>
<summary>Error: No authentication information found.</summary>

Copilot CLI found no `providers.json` and no `COPILOT_PROVIDER_*` variables, so it fell back to GitHub sign-in. Check that `providers.json` is in `~/.copilot/`, or that you started the function from [Use one model from environment variables](#use-one-model-from-environment-variables).

</details>

<details>
<summary>Error: Provider model 'neon-anthropic/claude-haiku-5-5' is not registered</summary>

The model isn't in `providers.json`. Add it to the `models` list with its provider, then restart `copilot`.

</details>

<details>
<summary>Model "claude-sonnet-5-5" is not in the built-in catalog. Using defaults for: prompt tokens</summary>

Copilot CLI doesn't have limits for this model. Set `maxPromptTokens` and `maxOutputTokens` on the model, as in [Add the gateway as a provider](#add-the-gateway-as-a-provider).

</details>

<details>
<summary>400 ... Missing 'function' in the tool specification.</summary>

A GPT model is on Chat Completions. Point the model's provider at the Responses endpoint, with `"type": "openai"` and `"wireApi": "responses"`, as in [Add the gateway as a provider](#add-the-gateway-as-a-provider).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a GitHub account to use Copilot CLI with Neon AI Gateway?">
No. Model requests use the providers in `providers.json` and your Neon credential, and Copilot CLI doesn't ask for a GitHub sign-in when a provider is configured. Features like `/delegate` and the GitHub MCP server still need a GitHub account. You can add one without turning off BYOK.
</FaqItem>

<FaqItem question="Which models can I use through the gateway?">
The models in the table in [Choose a model](#choose-a-model) work through the endpoints shown there. For another model, check that tool calls and streaming work before you rely on it.
</FaqItem>

<FaqItem question="Does Copilot CLI send my code to GitHub?">
Copilot CLI sends prompts, tool definitions, and tool results to the provider endpoint you set. With default settings, Copilot CLI also connects to `api.github.com` at startup for the release check. `COPILOT_OFFLINE=true` turns off GitHub authentication, telemetry, and auto-update, as described in [Offline mode and telemetry](#offline-mode-and-telemetry). For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about prompt caching and extended thinking for Claude, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about reasoning and the models that need Responses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- For the full list of BYOK settings, see GitHub's [Adding LLM models to GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models) page and the [configuration directory reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference).
- To use other coding agents with the gateway, see the guides for [Claude Code](/guides/claude-code-neon-ai-gateway), [Codex CLI](/guides/codex-neon-ai-gateway), [Cline](/guides/cline-neon-ai-gateway), [OpenCode](/guides/opencode-neon-ai-gateway), [Aider](/guides/aider-neon-ai-gateway), [Continue CLI](/guides/continue-neon-ai-gateway), [Command Code](/guides/command-code-neon-ai-gateway), [Pi](/guides/pi-neon-ai-gateway), [Kimi Code CLI](/guides/kimi-code-neon-ai-gateway), [Deep Agents Code](/guides/deep-agents-cli-neon-ai-gateway), and [Kilo Code](/guides/kilo-code-neon-ai-gateway).

<NeedHelp/>
