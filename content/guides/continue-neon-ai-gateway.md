---
title: Use Continue CLI with Neon AI Gateway
subtitle: Connect the Continue CLI to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Gemini, Kimi, and GLM models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-20T04:00:00.000Z'
updatedOn: '2026-12-20T20:33:15.320Z'
---

[Continue](https://continue.dev) is an open-source coding agent, and the Continue CLI (`cn`) runs it in your terminal. `cn` reads its models from `~/.continue/config.yaml`, where each model has its own provider and base URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). With all three in the config, one Neon credential gives `cn` access to Claude, GPT, Gemini, and open-weight models like Kimi K3 and GLM-5.3. Usage is billed to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. Since it's a Neon credential, you can rotate or revoke it with the Neon CLI.

This guide shows how to create a Neon credential for Continue and save it as a Continue secret. You'll then point each model in `config.yaml` at its gateway endpoint, test tool calls, choose and switch models, run `cn` in CI, and rotate and revoke the credential.

## Demo

The tabs below show `cn` running through the gateway. The steps were tested with Continue CLI 1.5.47 on Linux, the latest release on npm. The [Continue repository](https://github.com/continuedev/continue) is read-only and no longer actively maintained.

<Tabs labels={["Session", "Models", "Model switch"]}>

<TabItem>

**Session** shows `cn` on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![Continue CLI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/continue-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the models from `config.yaml`.

![Continue CLI model picker listing Claude Sonnet 5.5, Claude Opus 5.5, GPT-5.5, GPT-6 Sol, Gemini 3.1 Pro, and Kimi K3](/docs/guides/continue-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Model switch** shows the same session after a switch to GPT-6 Sol, which edits `primes.mjs` to print 20 primes and runs it.

![Continue CLI on GPT-6 Sol editing primes.mjs after a model switch](/docs/guides/continue-neon-ai-gateway-switch.png)

</TabItem>

</Tabs>

## How Continue uses the gateway

`cn` sends each model request, with its tool definitions, to the gateway endpoint set for that model in `config.yaml`. When the model asks for a tool, like a shell command or a file edit, `cn` runs it on your machine and sends the result in the next request, so the gateway only sees model requests. The token comes from a Continue secret in `~/.continue/.env`:

<InlineSvg src="/docs/guides/continue-neon-ai-gateway-flow.svg" title="Continue CLI reads the gateway base URLs from config.yaml and a Neon AI Gateway token from the .env file in ~/.continue. It sends Claude requests through its anthropic provider to /anthropic/v1/messages, GPT-5 requests through its openai provider to /openai/v1/responses, and GPT-6, Gemini, and open-weight requests through its azure provider to /v1/chat/completions. The gateway streams each reply back. When the reply is a tool call, such as a shell command or a file edit, Continue runs it on your machine and sends the output in the next request." />

## Prerequisites

- The [Continue CLI](https://docs.continue.dev/cli/quickstart), installed with `npm i -g @continuedev/cli` (Node.js 22 or later)
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir continue-neon && cd continue-neon
neon link --project-name continue --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file, and later commands use the project and branch from it. AI Gateway is enabled by default for new projects. To use an existing project instead, run `neon link` without any flags and select it.

## Create a credential for Continue

A Neon AI Gateway credential is a bearer token `nt_live_...` with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `continue` and add its token to `~/.continue/.env`, the file where Continue looks for secrets, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal"
mkdir -p ~/.continue
(umask 077; neon credentials create --scope ai_gateway:invoke --name continue -o yaml \
  | awk '/^api_token:/ {print "CONTINUE_NEON_AI_GATEWAY_TOKEN=" $2}' \
  >> ~/.continue/.env)
chmod 600 ~/.continue/.env
```

The file now has a `CONTINUE_NEON_AI_GATEWAY_TOKEN=nt_live_...` line, and only your user can read it. The name is different from `NEON_AI_GATEWAY_TOKEN`, which your app may set in its own `.env` file. `cn` loads the `.env` file of the directory you start it in, and a value from there takes precedence over `~/.continue/.env`.

New projects also have a `Default AI gateway credential`, and a separate credential for Continue lets you rotate or revoke it without affecting that default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           continue (sweet-salad-05814271)
Branch            main (br-autumn-meadow-bno0cqg4)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-autumn-meadow-bno0cqg4-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

In Continue, each model's `apiBase` is `base_url` followed by the path of its endpoint: `/anthropic/v1`, `/openai/v1`, or `/v1`. Continue adds `/messages`, `/responses`, or `/chat/completions` to it, so don't include those.

## Configure Continue to use the gateway

Save the following as `~/.continue/config.yaml`, with your own `base_url` in the three `apiBase` lines:

```yaml filename="~/.continue/config.yaml"
%YAML 1.1
---
name: Neon AI Gateway
version: 1.0.0
schema: v1
anthropic_messages: &anthropic_messages
  provider: anthropic
  apiBase: https://br-autumn-meadow-bno0cqg4-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1
  apiKey: ${{ secrets.CONTINUE_NEON_AI_GATEWAY_TOKEN }}
openai_responses: &openai_responses
  provider: openai
  apiBase: https://br-autumn-meadow-bno0cqg4-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1
  apiKey: ${{ secrets.CONTINUE_NEON_AI_GATEWAY_TOKEN }}
chat_completions: &chat_completions
  provider: azure
  apiBase: https://br-autumn-meadow-bno0cqg4-api.ai.c-10.us-east-2.aws.neon.tech/v1
  apiKey: ${{ secrets.CONTINUE_NEON_AI_GATEWAY_TOKEN }}
  env:
    apiType: azure-foundry
models:
  - name: Claude Sonnet 5.5
    <<: *anthropic_messages
    model: claude-sonnet-5-5
  - name: Claude Opus 5.5
    <<: *anthropic_messages
    model: claude-opus-5-5
  - name: GPT-5.5
    <<: *openai_responses
    model: gpt-5-5
  - name: GPT-6 Sol
    <<: *chat_completions
    model: gpt-6-sol
    requestOptions:
      extraBodyProperties:
        reasoning_effort: none
  - name: Gemini 3.1 Pro
    <<: *chat_completions
    model: gemini-3-1-pro
  - name: Kimi K3
    <<: *chat_completions
    model: kimi-k3
```

The `%YAML 1.1` header turns the three blocks at the top into [YAML anchors](https://docs.continue.dev/reference), and each model pulls in the settings for its gateway endpoint with `<<:`. If you already have a `config.yaml`, add the three blocks and the models to it, and keep the header as its first line. A model's `name` is what `/model` shows, its `model` is the ID from the [gateway catalog](/docs/ai-gateway/models), and `cn` fills in `${{ secrets.CONTINUE_NEON_AI_GATEWAY_TOKEN }}` from an environment variable or a `.env` file when it loads the config.

Each block sends its models to one gateway endpoint through a different Continue provider:

| Models                                | Provider    | Gateway endpoint         |
| ------------------------------------- | ----------- | ------------------------ |
| Claude                                | `anthropic` | `/anthropic/v1/messages` |
| GPT-5.x                               | `openai`    | `/openai/v1/responses`   |
| GPT-6, Gemini, and open-weight models | `azure`     | `/v1/chat/completions`   |

Claude goes through the `anthropic` provider because it marks requests for prompt caching, so after the first request of a session, most of the input comes from the cache at a lower price. GPT-5.x goes through `/openai/v1` because `cn` sends any model ID that starts with `gpt-5` to the Responses API, while GPT-6 models use Chat Completions and only accept tool calls there with `reasoning_effort: none`.

Continue's `openai` provider drops the text of a streamed reply when every chunk carries token usage, which is how the gateway streams Claude, Gemini, and open-weight models on Chat Completions. The `azure` provider with `apiType: azure-foundry` sends the same OpenAI-compatible requests to `apiBase` and keeps every chunk, so the `chat_completions` block uses it.

On the first interactive run, `cn` asks for an Anthropic API key, even when `config.yaml` exists. Create the file that marks onboarding as complete so `cn` starts with your config:

```bash filename="Terminal"
touch ~/.continue/.onboarding_complete
```

## Check the connection

Start `cn` in a project directory, and check that the header shows `Config: Neon AI Gateway` and `Model: Claude Sonnet 5.5`, the first model in the list. Then give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

`cn` asks before it writes the file and again before it runs `node primes.mjs`, and you approve each step with `Tab`. Once both steps finish, it replies with the first 10 primes, from 2 to 29.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d  continue                           user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to pick another model from `config.yaml`. `cn` saves your choice and starts with it the next time. To add a model, add an entry under `models` with the block for its endpoint and its ID from the gateway catalog. These models work with `cn` and its tools through the gateway:

| Block                | Models                                                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anthropic_messages` | Claude Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2, and Opus 4.8                                                                                                 |
| `openai_responses`   | GPT-5.6 Sol, GPT-5.5, GPT-5.4 mini, and GPT-5.3 Codex                                                                                                           |
| `chat_completions`   | GPT-6 Sol, GPT-6 Luna, and GPT-6.1 Terra, with `reasoning_effort: none`                                                                                         |
| `chat_completions`   | Gemini 3.1 Pro, Gemini 3.8 Flash, Gemini 4 Argon, Gemini 4 Neon, Kimi K3, Kimi K3.1 Pro, GLM-5.3, Qwen3.5 122B, DeepSeek V4.1 Flash, gpt-oss-120b, and Grok 4.7 |

GPT-6 Astra, GPT-6.1 Sol, GPT-6.2 Sol, and GPT-6.3 Astra don't accept `reasoning_effort: none`, and without it the gateway rejects their tool calls on Chat Completions, so `cn` can't use them.

When you switch models with `/model`, `cn` adds a `Switched to model` system message to the conversation. Claude, GPT, and Kimi models continue the session, as in the Model switch tab of the [demo](#demo). Gemini models accept only one system message, so after a switch their requests fail with `400 status code (no body)`. To use a Gemini model, select it with `/model`, run `/exit`, and start `cn` again.

## Rotate and revoke the credential

When you rotate the credential, Neon generates a new token and keeps the same token ID, `nak_live_...`. To find it for the `continue` credential, look at the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also includes revoked credentials, so if more than one is named `continue`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Rotate the credential, then replace the token in `~/.continue/.env`. The `[ -n "$TOKEN" ]` condition keeps your saved token if rotation fails, for example because of an incorrect token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && sed -i.bak \
  "s/^CONTINUE_NEON_AI_GATEWAY_TOKEN=.*/CONTINUE_NEON_AI_GATEWAY_TOKEN=$TOKEN/" \
  ~/.continue/.env && rm ~/.continue/.env.bak
```

The `sed` command works on macOS and Linux and keeps the other lines in the file. A `cn` session that's already open keeps the old token, so its next request fails with a `401` error and `invalid or missing credential`. Run `/exit`, then `cn --resume` to continue the same conversation with the new token.

To stop Continue from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

From then on, requests fail with `invalid or missing credential` until you connect again by running the rotation commands with `neon credentials create --scope ai_gateway:invoke --name continue` in place of `neon credentials rotate <token-id>`.

</Steps>

## Run Continue in scripts and CI

On a CI runner, create a separate credential for each runner and store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`. Commit the config from [Configure Continue to use the gateway](#configure-continue-to-use-the-gateway) to your repository as `continue.yaml`. On a new runner, `cn` starts with the first model in the file, so put the one you want for CI at the top. Since `cn` reads secrets from environment variables, pass the token as `CONTINUE_NEON_AI_GATEWAY_TOKEN` and run a prompt with `-p`:

```bash filename="Terminal" shouldWrap
export CONTINUE_NEON_AI_GATEWAY_TOKEN="$NEON_AI_GATEWAY_TOKEN"
cn --config ./continue.yaml -p --auto \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

`-p` prints the final reply to stdout and exits. With `--config`, `cn` doesn't check for the onboarding file, so the runner doesn't need a `~/.continue` directory. In `-p` mode, `cn` runs shell commands without asking, so run it only on a runner you can discard. It also leaves out the tools that ask for approval in a session, like `Write` and `MultiEdit`, and `--auto` adds them back. Add `--format json` to get the reply as `{"response": "..."}`, and check the exit code, which is `1` when a request fails.

## Usage limits

Each request includes `cn`'s system prompt, tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway then returns `429`, as it does when your prepaid balance drops below $2. For models on the `openai_responses` and `chat_completions` blocks, `cn` retries the request on its own. On the `anthropic_messages` block, it shows the error, so send your message again after the limit resets or you add credits. You can check your remaining credits on the **AI gateway credits** card under **Billing** in the Neon Console.

## Troubleshooting

<details>
<summary>The reply is empty, or cn -p prints nothing</summary>

The model uses the `openai` provider with an `apiBase` that ends in `/v1`, which loses the text of Claude, Gemini, and open-weight replies, as described in [Configure Continue to use the gateway](#configure-continue-to-use-the-gateway). Move the model to the `chat_completions` block, or a Claude model to the `anthropic_messages` block.

With `cn -p` and no `--auto`, the model can also call a tool that `-p` leaves out, and the run ends without a reply. Qwen3.5 122B does this with `Write`, and adding `--auto` to the command fixes it.

</details>

<details>
<summary>400 status code (no body)</summary>

The gateway rejected the request, but `cn` doesn't show the gateway's message. You'll get it when a GPT-6 model is missing `reasoning_effort: none`, when a GPT-6 model doesn't accept `none`, or when a Gemini model follows a `/model` switch, as described in [Choose a model](#choose-a-model).

</details>

<details>
<summary>404 404 page not found</summary>

The `apiBase` doesn't match the endpoint that `cn` calls. A model ID that starts with `gpt-5` needs the `openai_responses` block. A GPT-6 model on that block gets this error too, because the gateway doesn't serve Chat Completions under `/openai/v1`.

</details>

<details>
<summary>invalid or missing credential</summary>

The gateway didn't accept the token that `cn` sent. If `cn` can't find the secret, it sends `${{ secrets.CONTINUE_NEON_AI_GATEWAY_TOKEN }}` as the key, so check that `grep -c '^CONTINUE_NEON_AI_GATEWAY_TOKEN=nt_live_' ~/.continue/.env` prints `1`. You also get this error in a session that was open during a rotation, or after the credential is revoked, which shows as a `revoked_at` field in `neon credentials list -o yaml`.

</details>

<details>
<summary>To get started, enter your Anthropic API key.</summary>

`cn` starts its onboarding when it can't find `~/.continue/.onboarding_complete`, so don't answer the prompt. Press `Ctrl+C`, run `touch ~/.continue/.onboarding_complete`, and start `cn` again.

</details>

<details>
<summary>API key not valid. Please pass a valid API key.</summary>

The model uses Continue's `gemini` provider, which ignores `apiBase` and sends the request, with your token, to Google's API instead of the gateway. Move the model to the `chat_completions` block, and [rotate the credential](#rotate-and-revoke-the-credential), since Google received the token.

</details>

<details>
<summary>unknown model "claude-opus-9-9"</summary>

The gateway doesn't serve that model ID, so pick one from the [gateway catalog](/docs/ai-gateway/models).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI API key or a Continue account to use the Continue CLI with Neon AI Gateway?">
No. `cn` connects to the gateway with a Neon credential that has the `ai_gateway:invoke` scope, and usage is charged against your Neon AI Gateway prepaid balance. The first-run prompt for an Anthropic API key doesn't appear once `~/.continue/.onboarding_complete` exists. You do need AI Gateway credits, which you can buy on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Which models can the Continue CLI use through the gateway?">
Claude through the Anthropic Messages endpoint, GPT-5.x through the OpenAI Responses endpoint, and GPT-6 Sol, GPT-6 Luna, GPT-6.1 Terra, Gemini, Kimi, GLM, Qwen, DeepSeek, gpt-oss, and Grok through Chat Completions. The GPT-6 models that don't accept `reasoning_effort: none`, like GPT-6.1 Sol, don't work with `cn`.
</FaqItem>

<FaqItem question="What happens to the code Continue sends to the gateway?">
`cn` sends your prompts and the contents of any files it reads as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for details on what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about request options and errors for each endpoint, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- To use other coding agents with the gateway, see [Use Claude Code with Neon AI Gateway](/guides/claude-code-neon-ai-gateway), [Use OpenAI Codex CLI with Neon AI Gateway](/guides/codex-neon-ai-gateway), [Use Cline with Neon AI Gateway](/guides/cline-neon-ai-gateway), and [Use OpenCode V2 and V1 with Neon AI Gateway](/guides/opencode-neon-ai-gateway).

<NeedHelp/>
