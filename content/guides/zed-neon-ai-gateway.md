---
title: Use Zed with Neon AI Gateway
subtitle: Connect the Zed Agent Panel to Neon AI Gateway's Anthropic Messages, Responses, and Chat Completions endpoints, and run Claude, GPT, Gemini, and Kimi models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T13:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Zed](https://zed.dev/) is a code editor with an Agent Panel, where an AI agent reads your project, edits files, and runs terminal commands. The Zed Agent reads its models from the `language_models` section of `settings.json`.

Zed uses a different provider for each API. Claude goes to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) of [Neon AI Gateway](/docs/ai-gateway/overview), GPT models go to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and Gemini and Kimi go to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway to Zed's settings, read the key from an environment variable, and check the connection in the Agent Panel. You'll also choose models and manage the credential.

## Demo

The tabs below show Zed 1.33.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approval"]}>

<TabItem>

**Session** shows the Agent Panel creating `primes.mjs`, running it with `node` after you approve the command, and printing the output.

![Zed Agent Panel creating primes.mjs, running it with node, and printing the first 10 primes](https://cdn.neonapi.io/public/guides/zed-neon-ai-gateway/zed-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker with the Kimi K3 and Gemini 3.8 Flash models from the `neon-ai-gateway` provider.

![Zed model picker listing Kimi K3 and Gemini 3.8 Flash under the neon-ai-gateway provider](https://cdn.neonapi.io/public/guides/zed-neon-ai-gateway/zed-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approval** shows the confirmation card that Zed opens before it runs a terminal command, with **Allow**, **Deny**, and **Only this time**.

![Zed confirmation card asking to allow the node primes.mjs command, with Allow, Deny, and Only this time options](https://cdn.neonapi.io/public/guides/zed-neon-ai-gateway/zed-neon-ai-gateway-approval.png)

</TabItem>

</Tabs>

## How Zed uses the gateway

When Zed starts, it reads each provider's key from the environment variable that the provider names. Your shell sets those variables from your keychain or a token file. For each model request, Zed sends the request and its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a terminal command or a file edit, Zed runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/zed-neon-ai-gateway/zed-neon-ai-gateway-flow.svg" title="Zed on your machine reads the Neon AI Gateway key from an environment variable, which your shell sets from your keychain or a token file, and its settings.json names each provider. It sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini and Kimi models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a terminal command or a file edit, Zed runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Zed](https://zed.dev/download), installed from the download page.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir zed-neon && cd zed-neon
neon link --project-name zed --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Zed

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `zed` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name zed -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name zed -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Zed lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           zed (billowing-cake-15713349)
Branch            main (br-empty-waterfall-bnxjnx00)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-empty-waterfall-bnxjnx00-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Zed needs one base URL for each provider. Add the path of each endpoint to `base_url`:

| Provider in `settings.json` | `api_url`                 | Zed sends requests to    |
| --------------------------- | ------------------------- | ------------------------ |
| `anthropic`                 | `base_url` + `/anthropic` | `/anthropic/v1/messages` |
| `openai`                    | `base_url` + `/openai/v1` | `/openai/v1/responses`   |
| `openai_compatible`         | `base_url` + `/v1`        | `/v1/chat/completions`   |

## Configure Zed

According to [Zed's docs](https://zed.dev/docs/ai/external-agents), Zed's settings file is `~/.config/zed/settings.json` on macOS and Linux, unless `XDG_CONFIG_HOME` is set. Add the following keys, with your own `api_url` values in each provider. The file has three providers, one for each endpoint in the table above:

```json filename="settings.json"
{
  "agent": {
    "default_model": { "provider": "anthropic", "model": "claude-sonnet-5-5" }
  },
  "language_models": {
    "anthropic": {
      "api_url": "https://br-empty-waterfall-bnxjnx00-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
      "available_models": [
        { "name": "claude-sonnet-5-5", "display_name": "Claude Sonnet 5.5", "max_tokens": 1000000, "max_output_tokens": 128000 }
      ]
    },
    "openai": {
      "api_url": "https://br-empty-waterfall-bnxjnx00-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1",
      "available_models": [
        { "name": "gpt-5-5", "display_name": "GPT-5.5", "max_tokens": 1050000, "max_output_tokens": 128000,
          "capabilities": { "chat_completions": false, "images": true } }
      ]
    },
    "openai_compatible": {
      "neon-ai-gateway": {
        "api_url": "https://br-empty-waterfall-bnxjnx00-api.ai.c-10.us-east-2.aws.neon.tech/v1",
        "available_models": [
          { "name": "kimi-k3", "display_name": "Kimi K3", "max_tokens": 1048576, "max_output_tokens": 65536,
            "capabilities": { "tools": true, "images": true, "parallel_tool_calls": false, "prompt_cache_key": false, "chat_completions": true } },
          { "name": "gemini-3-8-flash", "display_name": "Gemini 3.8 Flash", "max_tokens": 1048576, "max_output_tokens": 65536,
            "capabilities": { "tools": true, "images": true, "parallel_tool_calls": false, "prompt_cache_key": false, "chat_completions": true } }
        ]
      }
    }
  }
}
```

In the file above:

- The `anthropic` provider is Zed's built-in Anthropic provider with a different `api_url`. Zed adds `/v1/messages` to the base URL. Zed sends prompt cache markers with Claude requests.
- The `openai` provider is Zed's built-in OpenAI provider. A model with `capabilities.chat_completions` set to `false` goes to the Responses endpoint, as the [Zed API access docs](https://zed.dev/docs/ai/use-api-access#openai-compatible) describe for OpenAI-compatible models.
- The `openai_compatible` provider takes a provider name, here `neon-ai-gateway`. According to [Zed's docs](https://zed.dev/docs/ai/use-api-access#openai-compatible), its models use Chat Completions by default.
- `max_tokens` is the context window, and `max_output_tokens` is the output limit. Take both values for each model from its `limit` fields in [`neon.com/models.json`](https://neon.com/models.json).

Keep keys out of `settings.json`, and set these variables for Zed to read:

| Provider                              | Environment variable      |
| ------------------------------------- | ------------------------- |
| `anthropic`                           | `ANTHROPIC_API_KEY`       |
| `openai`                              | `OPENAI_API_KEY`          |
| `openai_compatible` `neon-ai-gateway` | `NEON_AI_GATEWAY_API_KEY` |

According to [Zed's docs](https://zed.dev/docs/ai/use-api-access#api-keys), the variable for an OpenAI-compatible provider is its ID in upper snake case, followed by `_API_KEY`. A provider named `neon-ai-gateway` reads `NEON_AI_GATEWAY_API_KEY`.

Zed starts from the variables in the shell that launches it. Add a `zed` function to `~/.zshrc` or `~/.bashrc`. It sets the three variables from the token, and `command zed` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
zed() {
  local key
  key="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
  NEON_AI_GATEWAY_API_KEY="$key" ANTHROPIC_API_KEY="$key" OPENAI_API_KEY="$key" command zed "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
zed() {
  local key
  key="$(cat ~/.neon-ai-gateway-token)"
  NEON_AI_GATEWAY_API_KEY="$key" ANTHROPIC_API_KEY="$key" OPENAI_API_KEY="$key" command zed "$@"
}
```

</TabItem>

</Tabs>

Open a new terminal so the function loads, then start Zed from that terminal with `zed .`. A Zed window that was already open before you set the variables keeps the old values, so quit it first.

According to [Zed's docs](https://zed.dev/docs/ai/use-api-access#api-keys), you can enter a key in the provider settings from `agent: open settings`, and Zed stores it in the system keychain, not in `settings.json`.

## Check the connection

Open the Agent Panel with `agent: new thread` in the command palette. The model selector shows Claude Sonnet 5.5, the default model from `agent.default_model`. Give the agent this task in the message box:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

The agent writes `primes.mjs` and then asks before it runs `node primes.mjs`. Choose **Allow**, or **Only this time**, and the agent replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  zed                                user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Pick a model from the selector at the bottom of the Agent Panel.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models          | Provider in `settings.json` | Endpoint           |
| --------------- | --------------------------- | ------------------ |
| Claude          | `anthropic`                 | Anthropic Messages |
| GPT             | `openai`                    | OpenAI Responses   |
| Gemini and Kimi | `openai_compatible`         | Chat Completions   |

To add a model, add an entry with its ID as the `name` under the provider from the table.

Zed's picker also lists its own built-in models. Choose the entries whose names match your `available_models`, as the table shows.

According to [Zed's Inline Assistant docs](https://zed.dev/docs/ai/inline-assistant), `agent.inline_assistant_model` sets the model that the Inline Assistant uses, and if it isn't set, the Inline Assistant uses `agent.default_model`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `zed` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `zed`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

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

Zed reads the variables when it starts, so quit Zed and start it again after you rotate. A request that still uses the old token fails with the gateway's `401` response:

```json
{
  "error": {
    "message": "invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication",
    "recovery_url": "https://neon.com/docs/ai-gateway/authentication"
  }
}
```

To stop Zed from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential also returns a `401`. To connect again, create a new credential as in [Create a credential for Zed](#create-a-credential-for-zed).

</Steps>

## Run Zed in scripts and CI

The Zed Agent runs in the editor, so this guide doesn't set up a headless run. For a script or a CI job, call the gateway endpoints directly with a credential for that job. Store the token as a CI secret, and send requests to the endpoint from the [How Zed uses the gateway](#how-zed-uses-the-gateway) section. The [Anthropic Messages](/docs/ai-gateway/anthropic-messages) reference lists the request format.

## Usage limits

Each request includes the tool definitions and the conversation so far, and a long thread can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Zed compacts long Zed Agent threads before they reach the model's context window, as the [Agent Panel docs](https://zed.dev/docs/ai/agent-panel#token-usage) describe.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Couldn't create a sandbox: `bwrap` is installed but couldn't create a sandbox, likely because unprivileged user namespaces are disabled on this system.</summary>

On Linux, Zed runs agent terminal commands in a Bubblewrap (`bwrap`) sandbox. If your system doesn't allow the user namespaces that `bwrap` needs, choose **Run without sandbox once** on the confirmation card to run that command. To learn how Zed's sandbox works, see [Agent Sandboxing](https://zed.dev/docs/ai/sandboxing).

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the key because it's empty, revoked, or rotated after Zed started. Run `neon credentials list -o yaml` to check for a `revoked_at` field. If the credential is active, check that the `zed` function in your shell startup file sets the variable for the provider, then run `zed .` from a new terminal.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Zed account to use Zed with Neon AI Gateway?">
No. This guide doesn't sign in to Zed, and requests to the gateway use your Neon credential.
</FaqItem>

<FaqItem question="Why does Claude use a different provider than Gemini and Kimi?">
Claude uses the Anthropic Messages endpoint through Zed's built-in Anthropic provider, and Gemini and Kimi use the Chat Completions endpoint through the `openai_compatible` provider.
</FaqItem>

<FaqItem question="Can I store the key in settings.json instead of an environment variable?">
Zed's docs say not to put API keys in `settings.json`. Use the environment variables in [Configure Zed](#configure-zed), or paste the key in the Agent settings, where Zed saves it in the system keychain.
</FaqItem>

<FaqItem question="What happens to the code Zed sends to the gateway?">
Zed sends your prompts and the contents of the files the agent reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Zed's provider settings, see [Use API Access](https://zed.dev/docs/ai/use-api-access) and [Agent Settings](https://zed.dev/docs/ai/agent-settings).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
