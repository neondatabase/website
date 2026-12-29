---
title: Use Kimchi with Neon AI Gateway
subtitle: Connect Kimchi to the Anthropic, Responses, Gemini, and Chat Completions endpoints of Neon AI Gateway and run Claude, GPT, Gemini, Kimi, GLM, Qwen, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T15:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Kimchi](https://kimchi.dev) is a terminal coding agent. You start it with the `kimchi` command, and it reads your code, edits files, and runs commands. Kimchi reads custom model providers from a `models.json` file, so you can point it at a gateway that speaks one of its API styles.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project four endpoints, and Kimchi can use them for different model families. Claude uses the Anthropic Messages endpoint, GPT uses the Responses endpoint, Gemini uses its own endpoint, and the Kimi, GLM, Qwen, and Grok families use Chat Completions.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure Kimchi, check the connection, and choose a model. You'll also use Kimchi's subagents, run it in scripts and CI, and use it in editors through ACP.

## Demo

The tabs below show Kimchi 1.70.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals", "Subagents"]}>

<TabItem>

**Session** shows Kimchi writing `primes.mjs` on Claude Sonnet 5.5, running it with `node`, and reporting the output.

![Kimchi finishing the primes task on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/kimchi-neon-ai-gateway/kimchi-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the models from the `models.json` providers. Each row names the provider that serves it.

![Kimchi model picker listing Neon AI Gateway models with their provider names](https://cdn.neonapi.io/public/guides/kimchi-neon-ai-gateway/kimchi-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the prompt that Kimchi opens before it writes a file in the default permission mode.

![Kimchi asking to allow a write to primes.mjs, with options to allow the call once, allow for the session, or tell the assistant what to do differently](https://cdn.neonapi.io/public/guides/kimchi-neon-ai-gateway/kimchi-neon-ai-gateway-approvals.png)

</TabItem>

<TabItem>

**Subagents** shows the agents menu. Two custom agents each list the model they run on, and the built-in agents inherit the session model.

![Kimchi agent types menu with two custom agents that show claude-opus-5-5 and gemini-3-8-flash](https://cdn.neonapi.io/public/guides/kimchi-neon-ai-gateway/kimchi-neon-ai-gateway-agents.png)

</TabItem>

</Tabs>

## How Kimchi uses the gateway

Kimchi reads its providers from `models.json` in its harness folder, and each provider has a base URL, an API style, and an API key from the `NEON_AI_GATEWAY_TOKEN` environment variable. When you pick a model, Kimchi sends the request and its tool definitions to that provider's base URL. When the reply asks for a shell command or a file edit, Kimchi runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/kimchi-neon-ai-gateway/kimchi-neon-ai-gateway-flow.svg" title="Kimchi on your machine reads its providers from models.json and gets the Neon AI Gateway token from the NEON_AI_GATEWAY_TOKEN variable, which a shell function sets from your keychain or a token file. Kimchi sends model requests with their tools to the Anthropic, Responses, Gemini, or Chat Completions endpoint of your branch, depending on the model family. When a reply is a tool call, Kimchi runs the command or edit on your machine and sends the output back in the next request." />

## Prerequisites

- [Kimchi](https://github.com/getkimchi/kimchi), installed with the install script from its README: `curl -fsSL https://github.com/getkimchi/kimchi/releases/latest/download/install.sh | bash`. Run `kimchi --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir kimchi-neon && cd kimchi-neon
neon link --project-name kimchi --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Kimchi

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `kimchi` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name kimchi -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name kimchi -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Kimchi lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           kimchi (morning-hat-15490576)
Branch            main (br-calm-resonance-bo4j8r4u)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-calm-resonance-bo4j8r4u-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Each provider in `models.json` uses `base_url` with the path of its endpoint added, such as `/anthropic` for Claude.

## Configure Kimchi

Kimchi keeps its configuration in `~/.config/kimchi/harness/`. Create `models.json` in that folder with one provider for each API style. Each provider sets its base URL, its API style, and an API key that Kimchi reads from `NEON_AI_GATEWAY_TOKEN`:

```json filename="~/.config/kimchi/harness/models.json"
{
  "providers": {
    "neon-claude": {
      "name": "Neon AI Gateway (Claude)",
      "baseUrl": "https://br-calm-resonance-bo4j8r4u-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
      "api": "anthropic-messages",
      "apiKey": "$NEON_AI_GATEWAY_TOKEN",
      "compat": { "forceAdaptiveThinking": true },
      "models": [
        { "id": "claude-sonnet-5-5", "name": "Claude Sonnet 5.5", "reasoning": true, "input": ["text", "image"], "contextWindow": 1000000, "maxTokens": 128000 }
      ]
    },
    "neon-gpt": {
      "name": "Neon AI Gateway (GPT)",
      "baseUrl": "https://br-calm-resonance-bo4j8r4u-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1",
      "api": "openai-responses",
      "apiKey": "$NEON_AI_GATEWAY_TOKEN",
      "models": [
        { "id": "gpt-5-5", "name": "GPT-5.5", "reasoning": true, "input": ["text", "image"], "contextWindow": 1050000, "maxTokens": 128000 }
      ]
    },
    "neon-gemini": {
      "name": "Neon AI Gateway (Gemini)",
      "baseUrl": "https://br-calm-resonance-bo4j8r4u-api.ai.c-11.us-east-2.aws.neon.tech/gemini/v1beta",
      "api": "google-generative-ai",
      "apiKey": "$NEON_AI_GATEWAY_TOKEN",
      "headers": { "Authorization": "Bearer $NEON_AI_GATEWAY_TOKEN" },
      "models": [
        { "id": "gemini-3-8-flash", "name": "Gemini 3.8 Flash", "reasoning": true, "input": ["text", "image"], "contextWindow": 1048576, "maxTokens": 65536 }
      ]
    },
    "neon-chat": {
      "name": "Neon AI Gateway (Chat Completions)",
      "baseUrl": "https://br-calm-resonance-bo4j8r4u-api.ai.c-11.us-east-2.aws.neon.tech/v1",
      "api": "openai-completions",
      "apiKey": "$NEON_AI_GATEWAY_TOKEN",
      "compat": { "supportsStore": false, "promptCacheKeyMode": "disabled" },
      "models": [
        { "id": "kimi-k3", "name": "Kimi K3", "reasoning": true, "input": ["text", "image"], "contextWindow": 1048576, "maxTokens": 65536 }
      ]
    }
  }
}
```

Replace the branch host with your own. Each provider's `models` list holds one example model. To add another model, copy its ID from the [model catalog](/docs/ai-gateway/overview#available-models) and take its context window and output limit from [the catalog file](https://neon.com/models.json). Put the new entry in the provider for its family, as the table in [Choose a model](#choose-a-model) shows.

The `forceAdaptiveThinking` setting makes Kimchi send adaptive thinking to the Claude models, which the Anthropic endpoint accepts. The `neon-chat` provider sets `supportsStore` to `false` and `promptCacheKeyMode` to `disabled`, which leave the `store` and `prompt_cache_key` fields out of its requests.

Add a shell function to your shell profile that reads the token from the keychain or the token file and sets `NEON_AI_GATEWAY_TOKEN` for each `kimchi` run:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
kimchi() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command kimchi "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
kimchi() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command kimchi "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. Leave `KIMCHI_API_KEY` unset for this setup. Commands that Kimchi's bash tool starts inherit the variable, so approve only commands you recognize.

## Check the connection

Run `kimchi` in a project folder and set the model with `--model`, as in `kimchi --model neon-claude/claude-sonnet-5-5`. Kimchi starts with the model in the footer.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Kimchi asks before it writes `primes.mjs` and before it runs `node`. Select the first option, **1. Yes**, for each prompt, and Kimchi replies with the first 10 primes, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  kimchi                             user            ai_gateway:invoke            2026-12-22T15:10:01Z
```

## Choose a model

Set the model at startup with `--model`, or switch in a session with `/model` or `ctrl+p`. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Provider      | Endpoint                                 |
| ------------------------- | ------------- | ---------------------------------------- |
| Claude                    | `neon-claude` | Anthropic Messages, `/anthropic`         |
| GPT                       | `neon-gpt`    | Responses, `/openai/v1`                  |
| Gemini                    | `neon-gemini` | Gemini generateContent, `/gemini/v1beta` |
| Kimi, GLM, Qwen, and Grok | `neon-chat`   | Chat Completions, `/v1`                  |

Use the provider name in front of the model ID, as in `neon-gpt/gpt-5-5`. Claude requests use the Anthropic endpoint, which supports prompt caching, so later requests in a session can read earlier input from the cache.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `kimchi` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `kimchi`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `kimchi` session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
401 {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

Exit that session, then start `kimchi` again in the same folder, and the shell function reads the new token when it starts.

To stop Kimchi from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Kimchi](#create-a-credential-for-kimchi).

</Steps>

## Use subagents with different models

Kimchi runs delegated work in subagents, and each subagent type is a Markdown file with a `models` list in its YAML header. The built-in agents, such as Explore, Reviewer, and Builder, inherit the session model.

Put a custom agent in `~/.config/kimchi/harness/agents/`. This file runs its work on Gemini 3.8 Flash and reads files only:

```markdown filename="~/.config/kimchi/harness/agents/gemini-explorer.md"
---
description: Finds files and reads code quickly. Read-only.
models: ["neon-gemini/gemini-3-8-flash"]
tools: read, grep, find, ls
thinking: low
---

You are a fast code locator. Find the files and lines the task asks for, and reply with a short list of paths.
```

Give each role its own file and list the model for that role. Open `/agents` to see each type and its model, as in the [Subagents](#demo) tab, where the reviewer is pinned to `claude-opus-5-5` and the explorer to `gemini-3-8-flash`.

## Run Kimchi in scripts and CI

Use `--print` with a prompt to run one task without the interface. Add `--yolo` to let tools run without a prompt, and add `--mode json` to get one JSON event per line:

```bash filename="Terminal"
kimchi --print --yolo --mode json --model neon-gpt/gpt-5-5 \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

With `--yolo` mode enabled, Kimchi runs tool calls without asking. Use it only in a folder where you're comfortable with commands running without a prompt.

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and copy `models.json` into a folder that the job controls. The script below points `KIMCHI_CODING_AGENT_DIR` at that folder, keeping Kimchi from writing to the runner's home folder:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export KIMCHI_TELEMETRY_ENABLED=0
export KIMCHI_CODING_AGENT_DIR="$(mktemp -d)"
cp ci/models.json "$KIMCHI_CODING_AGENT_DIR/models.json"
kimchi --print --yolo --mode json --model neon-gpt/gpt-5-5 \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

The `ci/models.json` file in the repository holds the same provider blocks as the config above, with the `$NEON_AI_GATEWAY_TOKEN` references kept as they are.

## Use Kimchi in editors through ACP

`kimchi --mode acp` starts Kimchi as an [Agent Client Protocol](https://agentclientprotocol.com/) server that talks over standard input and output. An editor starts the process with its own environment, so start the editor from a shell where `NEON_AI_GATEWAY_TOKEN` is set. The agent sends a permission request to the editor before it runs a shell command or a file edit.

## Add MCP servers

To use MCP tools, add a server to `mcp.json` in the Kimchi harness folder. Each entry names a `command` and its `args`, and Kimchi starts the server over standard input and output and calls its tools during a session.

```json filename="~/.config/kimchi/harness/mcp.json"
{
  "mcpServers": {
    "clock": {
      "command": "node",
      "args": ["/path/to/clock-server.mjs"]
    }
  }
}
```

The example points at a small stdio server that returns the current time. Replace the `command` and `args` with the server you want to use.

## Usage limits

Each request includes the prompt, the tool results, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Warning: Permissions classifier unavailable. Calls requiring classification need confirmation or are blocked without a UI.</summary>

The `auto` permission mode is on, and its classifier isn't available without a Kimchi account. Switch to the `default` mode with `shift+tab`, which prompts for each call without this warning.

</details>

<details>
<summary>`401 {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}`</summary>

The token isn't an active credential. It may be revoked or rotated, or the shell function may have read an empty file. Run `neon credentials list -o yaml` and look for a `revoked_at` field on your `kimchi` credential. Start a new `kimchi` session after you fix the token.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Kimchi account to use Kimchi with Neon AI Gateway?">
No. Kimchi reads its providers from `models.json`, and the setup in this guide doesn't use a Kimchi API key or sign-in. The Neon token is the only credential the setup needs.
</FaqItem>

<FaqItem question="Why does Kimchi ask me to approve each tool call?">
Kimchi's default permission mode asks before it writes a file or runs a command. The `auto` permission mode needs a Kimchi account for its classifier, so this setup doesn't use it. Use `--yolo` only where you accept that tools run without a prompt.
</FaqItem>

<FaqItem question="Can I use Kimchi's own model list with Neon?">
No. The `/model` picker shows only the models from the providers in `models.json`, so the Kimchi catalog isn't part of this setup. Each Neon model comes from a provider block that you write.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [Responses](/docs/ai-gateway/openai-responses), [Gemini](/docs/ai-gateway/gemini), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- To learn about Kimchi's own settings, subagents, and headless mode, see [the Kimchi repository](https://github.com/getkimchi/kimchi).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
