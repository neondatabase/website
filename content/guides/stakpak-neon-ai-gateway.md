---
title: Use Stakpak with Neon AI Gateway
subtitle: Connect Stakpak to the Anthropic and Chat Completions endpoints of Neon AI Gateway and run Claude, GPT, and open-weight models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T12:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Stakpak](https://github.com/stakpak/agent) is an open-source DevOps agent written in Rust. You start it with the `stakpak` command in a terminal, and it reads your code and infrastructure files, edits them, and runs shell commands after you approve them. Stakpak reads each provider from a profile in its config file, and its built-in Anthropic and OpenAI providers accept a custom base URL.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic endpoint](/docs/ai-gateway/anthropic-messages) for Claude models and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for the other model families. Stakpak sends Claude requests to the first endpoint and the other model families to the second.

One Neon credential covers those requests. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure a Stakpak profile, check the connection, and choose a model. You'll also use Stakpak's approvals, run it in scripts, connect it to editors through ACP, and add MCP servers.

## Demo

The tabs below show Stakpak 0.3.88 running through the gateway on Linux.

<Tabs labels={["Session", "Approvals"]}>

<TabItem>

**Session** shows Stakpak writing `primes.mjs` and running it with `node` after you approve each action, then reporting the output.

![Stakpak session creating and running primes.mjs on GPT-5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/stakpak-neon-ai-gateway/stakpak-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Approvals** shows the Approval Required prompt that Stakpak opens before it creates a file.

![Stakpak Approval Required prompt for creating tui-approval.txt, with options to toggle, navigate, submit, or reject all](https://cdn.neonapi.io/public/guides/stakpak-neon-ai-gateway/stakpak-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Stakpak uses the gateway

Stakpak reads each provider's base URL from `api_endpoint` in `~/.stakpak/config.toml`, and it reads the token from environment variables that a shell function sets each time you run `stakpak`. It then sends each model request, with its tool definitions, to your branch. When the model asks for a shell command or a file change, Stakpak runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/stakpak-neon-ai-gateway/stakpak-neon-ai-gateway-flow.svg" title="Stakpak on your machine reads provider base URLs from its profile in config.toml. A shell function passes the Neon AI Gateway token from your keychain or a token file in the ANTHROPIC_API_KEY and OPENAI_API_KEY variables. Claude requests go to your branch's Anthropic Messages endpoint, and the other models go to its Chat Completions endpoint. When the reply is a tool call, Stakpak runs the command or file change on your machine and sends the result in the next request." />

## Prerequisites

- [Stakpak](https://github.com/stakpak/agent), installed with `curl -sSL https://stakpak.dev/install.sh | sh` or with Homebrew, as in the [Stakpak README](https://github.com/stakpak/agent#installation). Run `stakpak version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir stakpak-neon && cd stakpak-neon
neon link --project-name stakpak --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Stakpak

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `stakpak` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name stakpak -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name stakpak -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Stakpak lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           stakpak (spring-paper-28105282)
Branch            main (br-little-frog-bnw9nbyj)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-little-frog-bnw9nbyj-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Stakpak needs two paths on that base URL. The Anthropic provider adds `/messages` to its endpoint, so its endpoint ends in `/anthropic/v1`. The OpenAI provider adds `/chat/completions`, so its endpoint ends in `/v1`.

## Configure Stakpak

Stakpak reads profiles from `~/.stakpak/config.toml`. Add a `neon` profile that has an `anthropic` provider and an `openai` provider, replacing the branch host with your own. If you create the file, include the empty `[settings]` table, because Stakpak doesn't load a file without it:

```toml filename="~/.stakpak/config.toml"
[profiles.neon]
provider = "local"
model = "anthropic/claude-sonnet-5-5"

[profiles.neon.providers.anthropic]
type = "anthropic"
api_endpoint = "https://br-little-frog-bnw9nbyj-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1"

[profiles.neon.providers.openai]
type = "openai"
api_endpoint = "https://br-little-frog-bnw9nbyj-api.ai.c-10.us-east-2.aws.neon.tech/v1"

[settings]
```

When Stakpak runs, it adds its own entries to the file, such as a `readonly` profile, while keeping the `neon` profile and its providers.

The file has no key in it, so add a shell function that sets `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` from your keychain or token file for each `stakpak` command. When the file doesn't set a key, Stakpak reads those variables for the `anthropic` and `openai` providers. The `command` keyword runs the installed binary, and `--profile neon` selects the profile:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
stakpak() {
  local token
  token="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
  ANTHROPIC_API_KEY="$token" OPENAI_API_KEY="$token" command stakpak --profile neon "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
stakpak() {
  local token
  token="$(cat ~/.neon-ai-gateway-token)"
  ANTHROPIC_API_KEY="$token" OPENAI_API_KEY="$token" command stakpak --profile neon "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. Approve only the shell commands you recognize, and revoke the credential if you think it leaked.

## Check the connection

Run `stakpak` in a project folder. The footer shows the profile, and the context panel shows the model and provider.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Stakpak asks before it creates `primes.mjs` and before it runs `node`. Press Enter to submit the approval, and Stakpak replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  stakpak                            user            ai_gateway:invoke            2026-12-22T00:10:01Z
```

## Choose a model

Set the model with `--model` for one run, as in `stakpak --model openai/gpt-5-5`, or with `model` in the profile. Stakpak's model names have a provider prefix. Use `anthropic/` for Claude models and `openai/` for the other models, followed by the model ID. Stakpak sends the part after the prefix to the gateway.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Example model name            | Endpoint           |
| ---------------------------------- | ----------------------------- | ------------------ |
| Claude                             | `anthropic/claude-sonnet-5-5` | Anthropic Messages |
| GPT                                | `openai/gpt-5-5`              | Chat Completions   |
| Gemini                             | `openai/gemini-3-1-pro`       | Chat Completions   |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `openai/kimi-k3`              | Chat Completions   |

Only some versions of GPT and Gemini work in this setup, so test a version with the primes task before you rely on it. Take per-model values, such as context windows and output limits, from [`neon.com/models.json`](https://neon.com/models.json).

Stakpak's model picker in the terminal, opened with `/model`, lists Stakpak's own catalog with its own prices. Set the model with `--model` or in the profile instead, with a model ID from the model catalog.

Stakpak generates session titles with a smaller model from a provider you configured. Those requests use the same gateway credential and appear in your gateway traffic.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `stakpak` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `stakpak`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `stakpak` session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
Ops! something went wrong: Bad Request: InvalidAgentInput("Provider error: Anthropic API error 401 Unauthorized: {\"error\":{\"message\":\"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication\",\"recovery_url\":\"https://neon.com/docs/ai-gateway/authentication\"}}\n")
```

With an `openai/` model, the message says `OpenAI API error` instead. Exit that session, then start `stakpak` again in the same folder, and the shell function reads the new token when it starts.

To stop Stakpak from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Stakpak](#create-a-credential-for-stakpak).

</Steps>

## Use approvals and tool settings

In the terminal interface, Stakpak opens an Approval Required prompt before it runs a tool that changes files or runs commands, such as `create` or `run_command`. Use the space key to toggle items, the arrow keys to move, and Enter to submit. Esc rejects all pending actions.

The profile controls which tools Stakpak can use and which ones it runs without asking. According to the [Stakpak CLI README](https://github.com/stakpak/agent/blob/main/cli/README.md), the profile keys `allowed_tools` and `auto_approve` take lists of tool names, while `system_prompt` and `max_turns` set the instructions and the turn limit.

Stakpak's `search_docs` tool sends its query to a Stakpak API, so this guide doesn't cover it.

## Run Stakpak in scripts and CI

Use `-a` with a prompt to run the agent until it stops calling tools. Add `-o json` to print the result as JSON, and `-m` to set the maximum number of steps:

```bash filename="Terminal"
stakpak --profile neon -a -m 15 -o json "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Without `--pause-on-approval`, Stakpak runs tool calls without asking, so run it that way only in a folder or container you trust. Add the flag when you want a person to decide. The run then stops with exit code `10` and prints a `pause_reason` object that lists each pending tool call with its ID. Approve the calls by resuming from the checkpoint:

```bash filename="Terminal"
stakpak --profile neon -a -m 15 -o json --pause-on-approval "Create approval-test.txt that contains the word hello."
stakpak --profile neon -a -m 15 -o json -c <checkpoint-id> --approve <tool-call-id>
```

Replace `<checkpoint-id>` and `<tool-call-id>` with the values from the paused output, and use `--reject <tool-call-id>` to decline a call instead. For a CI runner, store the token as a secret, expose it to the job as `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`, and write the `neon` profile above to `~/.stakpak/config.toml` before the run.

## Use Stakpak in editors through ACP

`stakpak acp` starts Stakpak as an [Agent Client Protocol](https://agentclientprotocol.com/) server that talks over standard input and output. An editor that supports ACP starts that process with its own environment, so start the editor from a shell where `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` are set. Set `STAKPAK_PROFILE=neon` in that environment too, so Stakpak uses the `neon` profile.

Stakpak's ACP server reports its own list of model IDs, and the editor's model picker shows that list. The session starts on a Stakpak default, so choose a Claude ID from the model catalog, such as `claude-haiku-5-5`, before you send a prompt.

## Add MCP servers

According to the [Stakpak CLI README](https://github.com/stakpak/agent/blob/main/cli/README.md), Stakpak reads external MCP servers from `mcp.json` or `mcp.toml` in the current folder, in `.stakpak/` in the current folder, or in `~/.stakpak`. Each server either runs as a local command or connects to a URL. This example starts a local stdio server:

```json filename="mcp.json"
{
  "mcpServers": {
    "add": {
      "command": "node",
      "args": ["/path/to/add-server.mjs"]
    }
  }
}
```

The tools from each server appear to the model with the server name as a prefix. The `add_numbers` tool of the `add` server appears as `add__add_numbers`.

## Usage limits

Each request includes the prompt, the tool results, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Failed to parse config file in new format: TOML parse error at line 1, column 1</summary>

The next lines name the missing `settings` field. Stakpak doesn't load a config file without a `[settings]` table. Add an empty `[settings]` table to `~/.stakpak/config.toml`, as in [Configure Stakpak](#configure-stakpak).

</details>

<details>
<summary>Provider error: OpenAI API error 404 Not Found: 404 page not found</summary>

The `openai` provider's `api_endpoint` points at a path the gateway doesn't serve for Chat Completions, such as `/openai/v1`. Set it to the branch host with `/v1` at the end, as in [Configure Stakpak](#configure-stakpak).

</details>

<details>
<summary>Provider error: Anthropic API error 401 Unauthorized</summary>

With an `openai/` model, the message says `OpenAI API error` instead. The token isn't an active credential. It may be revoked or rotated, or the shell function may have read an empty file. Run `neon credentials list -o yaml` and look for a `revoked_at` field on your `stakpak` credential. Start a new `stakpak` session after you fix the token.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Stakpak account to use Stakpak with Neon AI Gateway?">
No. This setup reads the provider keys from the environment, and the profile has no Stakpak API key. The Stakpak README describes this mode as running the agent with your own keys.
</FaqItem>

<FaqItem question="Why does Stakpak use Chat Completions for GPT models?">
According to Stakpak's source, the Responses API is used only for `api.openai.com`. For any other base URL, the `openai` provider uses Chat Completions.
</FaqItem>

<FaqItem question="Where does Stakpak read the provider key from?">
According to Stakpak's source, it checks the profile first, then the legacy `auth.toml` file, then the provider's environment variable. The shell function in this guide sets the environment variables, so the token stays out of the config file.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Stakpak's profiles, MCP setup, and CLI options, see the [Stakpak documentation](https://stakpak.gitbook.io/docs/) and the [CLI README](https://github.com/stakpak/agent/blob/main/cli/README.md).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
