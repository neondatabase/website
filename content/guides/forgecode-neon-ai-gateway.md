---
title: Use ForgeCode with Neon AI Gateway
subtitle: Connect ForgeCode's forge agent to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Kimi, GLM, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T16:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[ForgeCode](https://forgecode.dev) is a terminal coding agent that you start with the `forge` command. Its source code is in the [ForgeCode repository](https://github.com/tailcallhq/forgecode).

Forge reads its providers from a TOML file. Each provider has a response type that sets the API it speaks.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project three endpoints: an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Forge sends Claude to Anthropic Messages, GPT to Responses, and Kimi, GLM, and Grok to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to put the credential in a Forge config directory of its own, add the gateway as providers, and choose models. You'll also run Forge in scripts and per agent.

## Demo

The tabs below show Forge 2.13.21, installed from npm, running on Linux through the gateway:

<Tabs labels={["Session", "Models", "Agents"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![ForgeCode creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/forgecode-neon-ai-gateway/forgecode-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `:config-model` picker with the models from each Neon provider, and the tool and image support that the gateway reports.

![ForgeCode model picker listing Claude, GPT, Kimi, GLM, and Grok models under the Neon providers](https://cdn.neonapi.io/public/guides/forgecode-neon-ai-gateway/forgecode-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Agents** shows the `:agent` picker. Each agent takes the session model unless its own file sets a provider and model, so `claude-reviewer` stays on Claude Sonnet 5.5 while the built-in agents use Kimi K3.

![ForgeCode agent picker showing a custom agent with its own Neon provider and model next to the built-in agents](https://cdn.neonapi.io/public/guides/forgecode-neon-ai-gateway/forgecode-neon-ai-gateway-agents.png)

</TabItem>

</Tabs>

## How ForgeCode uses the gateway

When you start `forge`, the shell function in the steps below writes the token from your keychain or a token file to a credentials file. Forge reads the key from that file for each model request. Forge sends each request with its tool definitions to the endpoint of the provider that owns the model. When the model asks for a tool, like a shell command or a file edit, Forge runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/forgecode-neon-ai-gateway/forgecode-neon-ai-gateway-flow.svg" title="Forge on your machine reads its providers from .forge.toml. A shell function writes the Neon AI Gateway token from your keychain or a token file into .credentials.json for each run. Forge sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Kimi, GLM, and Grok models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Forge runs it on your machine and sends the output in the next request." />

## Prerequisites

- [ForgeCode](https://forgecode.dev), installed with `npm install -g forgecode`. Run `forge --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir forgecode-neon && cd forgecode-neon
neon link --project-name forgecode --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for ForgeCode

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `forgecode` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name forgecode -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name forgecode -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`. A separate credential for Forge lets you rotate or revoke it without affecting that default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           forgecode (damp-block-14100471)
Branch            main (br-falling-pine-bol9l3y2)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-falling-pine-bol9l3y2-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Each provider in the Forge config needs the full URL of its endpoint, built from `base_url`:

| API                | Provider `url`                        | Response type     |
| ------------------ | ------------------------------------- | ----------------- |
| Anthropic Messages | `base_url` + `/anthropic/v1/messages` | `Anthropic`       |
| OpenAI Responses   | `base_url` + `/openai/v1/responses`   | `OpenAIResponses` |
| Chat Completions   | `base_url` + `/v1/chat/completions`   | `OpenAI`          |

## Configure ForgeCode

Forge reads `.forge.toml` from its config directory. This guide uses `~/.forge-neon`, so the Neon providers don't mix with any other Forge configuration you have in `~/.forge`. Create `~/.forge-neon/.forge.toml` with your own `base_url` in each `url`:

```toml filename="~/.forge-neon/.forge.toml"
[[providers]]
id = "neon_claude"
url = "https://br-falling-pine-bol9l3y2-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1/messages"
response_type = "Anthropic"
auth_methods = ["api_key"]

[[providers.models]]
id = "claude-sonnet-5-5"
name = "Claude Sonnet 5.5"
context_length = 1000000
tools_supported = true
input_modalities = ["text", "image"]

[[providers]]
id = "openai_responses_compatible"
url = "https://br-falling-pine-bol9l3y2-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1/responses"
response_type = "OpenAIResponses"
auth_methods = ["api_key"]

[[providers.models]]
id = "gpt-6-1-sol"
name = "GPT-6.1 Sol"
context_length = 1050000
tools_supported = true
input_modalities = ["text", "image"]

[[providers]]
id = "neon_chat"
url = "https://br-falling-pine-bol9l3y2-api.ai.c-11.us-east-2.aws.neon.tech/v1/chat/completions"
response_type = "OpenAI"
auth_methods = ["api_key"]

[[providers.models]]
id = "kimi-k3"
name = "Kimi K3"
context_length = 1048576
tools_supported = true
input_modalities = ["text", "image"]
```

In the config above:

- `response_type` sets the wire format. `Anthropic` sends Anthropic Messages requests, `OpenAIResponses` sends Responses requests, and `OpenAI` sends Chat Completions requests. Forge posts to the `url` as written.
- The provider id `openai_responses_compatible` is a built-in Forge id. For other custom ids, Forge sends Responses requests to `/v1/responses` on the host instead of the `url`, so keep this id for the GPT provider.
- Each `[[providers.models]]` table is a model in the picker. Set its `input_modalities` to `["text"]` or `["text", "image"]`, to match the Inputs column in the model catalog.
- To add a model, copy a `[[providers.models]]` table under the provider for its family in [Choose a model](#choose-a-model). Set `id` to the model ID from the [model catalog](/docs/ai-gateway/overview#available-models), and `context_length` to its context window.
- Forge caches each provider's model list for seven days under `cache/model_cache` in the config directory. After you change the models, delete that folder so the picker reads the new list.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. For each `forge` command, it writes the token to `~/.forge-neon/.credentials.json` with `umask 077`, runs Forge, and deletes the file when Forge exits:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```zsh filename="~/.zshrc" shouldWrap
forge() {
  (
    umask 077
    export FORGE_CONFIG="$HOME/.forge-neon"
    mkdir -p "$FORGE_CONFIG"
    TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
    printf '[{"id":"neon_claude","auth_details":{"api_key":"%s"}},{"id":"neon_chat","auth_details":{"api_key":"%s"}},{"id":"openai_responses_compatible","auth_details":{"api_key":"%s"}}]\n' "$TOKEN" "$TOKEN" "$TOKEN" > "$FORGE_CONFIG/.credentials.json"
    unset TOKEN
    trap 'rm -f "$FORGE_CONFIG/.credentials.json"' EXIT
    command forge "$@"
  )
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc" shouldWrap
forge() {
  (
    umask 077
    export FORGE_CONFIG="$HOME/.forge-neon"
    mkdir -p "$FORGE_CONFIG"
    TOKEN="$(cat ~/.neon-ai-gateway-token)"
    printf '[{"id":"neon_claude","auth_details":{"api_key":"%s"}},{"id":"neon_chat","auth_details":{"api_key":"%s"}},{"id":"openai_responses_compatible","auth_details":{"api_key":"%s"}}]\n' "$TOKEN" "$TOKEN" "$TOKEN" > "$FORGE_CONFIG/.credentials.json"
    unset TOKEN
    trap 'rm -f "$FORGE_CONFIG/.credentials.json"' EXIT
    command forge "$@"
  )
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads. The token is stored in plain text in `.credentials.json` only while a `forge` process runs. Forge reads the key from that file on each request, so commands that Forge runs can read it during the session. The shell function doesn't export the token as an environment variable.

Two runs of `forge` at the same time share the file. The first run to exit deletes it, so the other run's next request fails with the `401` error in [Troubleshooting](#troubleshooting).

You can also enter each key at a prompt with `forge provider login`, once for each provider id: `neon_claude`, `neon_chat`, and `openai_responses_compatible`. The last id also asks for an `OPENAI_URL` value, which you can set to `<base_url>/openai/v1`. Forge keeps each key in `.credentials.json` after the command exits.

## Check the connection

Run `forge` in a project directory, or pass a prompt with `-p`. Use the function from the previous step:

```bash filename="Terminal"
forge -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Forge creates `primes.mjs` in the current directory, runs it, and prints the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  forgecode                          user            ai_gateway:invoke            2026-12-21T16:00:12Z
```

## Choose a model

Run `:config-model` in a session to open the model picker. Forge lists the models from the providers in the config. Each model shows its provider, context window, tool support, and image support. Select a model to make it the default. Forge saves it in the `[session]` table of `.forge.toml`, so the next session starts with it. The picker also takes a model name typed in the search box.

To set the default from the shell, run `forge config set model`:

```bash filename="Terminal"
forge config set model neon_claude claude-sonnet-5-5
```

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models              | Provider                      | Endpoint           |
| ------------------- | ----------------------------- | ------------------ |
| Claude              | `neon_claude`                 | Anthropic Messages |
| GPT                 | `openai_responses_compatible` | OpenAI Responses   |
| Kimi, GLM, and Grok | `neon_chat`                   | Chat Completions   |

Claude caches prompts, so later requests in a session read most of their input from the cache.

Each provider lists only the models on its endpoint. The gateway returns an error when a model reaches an endpoint that doesn't serve it, for example a GPT model on `/anthropic/v1/messages`.

To list the whole catalog instead, set `models` on one provider to `https://<your-base-url>/v1/models`. Forge fetches the list from that URL. The picker then includes embedding models and other models without tool support. It shows the same model under each provider that uses the URL. Keep the hardcoded lists above when you use more than one provider.

According to the [ForgeCode README](https://github.com/tailcallhq/forgecode), `:model` changes the model for the current session only, and `:config-model` saves the choice to the config.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `forgecode` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `forgecode`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

The shell function writes the credentials file when a `forge` command starts, so a new command uses the rotated token. A session that's already running reads the file the previous command wrote, and its next request fails with this error:

```text
ERROR: POST https://br-falling-pine-bol9l3y2-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1/messages
    Caused by: 401 Unauthorized
```

Exit that session and start a new one. Revoking the credential produces the same `401` error:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for ForgeCode](#create-a-credential-for-forgecode).

</Steps>

## Per-agent models

Forge has three built-in agents: `forge` for implementation, `muse` for planning, and `sage` for research. Each agent takes the session model unless its definition sets a `provider` and a `model`. Add a Markdown file with a metadata header to `~/.forge-neon/agents/` to define an agent that uses a different Neon provider:

```markdown filename="~/.forge-neon/agents/claude-reviewer.md"
---
id: "claude-reviewer"
title: "Claude reviewer"
description: "Reviews changes on Claude Sonnet 5.5 through the Anthropic endpoint."
provider: neon_claude
model: claude-sonnet-5-5
tools:
  - read
---

Review the change and list the problems you find, with file and line.
```

Run it with `forge --agent claude-reviewer -p "<prompt>"`, or pick it with `:agent`. The `:agent` picker lists each agent with its provider and model, as in the [Agents](#demo) tab.

## Run ForgeCode in scripts and CI

Headless mode runs one prompt, prints the reply, and exits. Pass the prompt with `-p`:

```bash filename="Terminal"
forge -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Headless runs execute shell commands and file edits without a prompt by default. With `restricted = true` in `.forge.toml`, the first tool call creates a `permissions.yaml` file in the config directory. The default file allows reads, writes, shell commands, and URL fetches, so headless runs still don't stop for approval.

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`. A step writes it to a credentials file in a temporary config directory with `umask 077`, then runs `forge -p`. The runner doesn't need the shell function, because the step writes the file:

```bash filename="ci/run-primes.sh" shouldWrap
#!/bin/sh
set -eu
export FORGE_CONFIG="$(mktemp -d)/forge-neon"
mkdir -p "$FORGE_CONFIG"
cp ci/forge.toml "$FORGE_CONFIG/.forge.toml"
(umask 077; printf '[{"id":"neon_claude","auth_details":{"api_key":"%s"}},{"id":"neon_chat","auth_details":{"api_key":"%s"}},{"id":"openai_responses_compatible","auth_details":{"api_key":"%s"}}]\n' "$NEON_AI_GATEWAY_TOKEN" "$NEON_AI_GATEWAY_TOKEN" "$NEON_AI_GATEWAY_TOKEN" > "$FORGE_CONFIG/.credentials.json")
forge config set model neon_claude claude-sonnet-5-5 >/dev/null
forge -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

The script sets Claude Sonnet 5.5 as the model. Commit the `forge.toml` from [Configure ForgeCode](#configure-forgecode) as `ci/forge.toml`, with your own `base_url`. Run the script in a job that has the secret, and run it only on a runner you can discard, because headless tools don't ask before they run.

## Usage limits

Each request includes Forge's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Forge retries a request that gets a `429` response, waiting longer after each attempt. The `[retry]` table in `.forge.toml` sets the number of attempts and the status codes that Forge retries.

The gateway also returns `429` when your prepaid balance is under $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>ERROR: POST .../v1/responses</summary>

The error line is followed by `Caused by: 404 Not Found Reason: 404 page not found`. Forge posted the Responses request to `/v1/responses` instead of `/openai/v1/responses`. Forge rewrites the path for the Responses type unless the provider id is `openai_responses_compatible`. Rename the GPT provider in `.forge.toml` to that id, and copy its credential to that id too, as the shell function in [Configure ForgeCode](#configure-forgecode) does.

</details>

<details>
<summary>ERROR: POST .../anthropic/v1/messages Caused by: 401 Unauthorized</summary>

The gateway rejected the token. The session may be running during a rotation, the credential may be revoked, or the token file may be empty. Run `neon credentials list -o yaml` to check for a `revoked_at` field, then start a new `forge` command so the shell function writes the current token. The full response body reads `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.`

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does ForgeCode read the token from an environment variable?">
Not in each request. Forge reads the key from `.credentials.json` in its config directory. The interactive app copies the value of the environment variable named by `api_key_var` in the provider config into that file the first time it starts, when the file doesn't exist. Headless runs don't do this copy. The shell function in this guide writes the file each time you run `forge`, so it doesn't need the environment variable.
</FaqItem>

<FaqItem question="Why does the picker still show a model I removed from the config?">
Forge keeps each provider's model list in `cache/model_cache` in the config directory for seven days. Delete that folder, or the provider's entries in it, and the next `forge` command reads the config again.
</FaqItem>

<FaqItem question="What happens to the code ForgeCode sends to the gateway?">
ForgeCode sends your prompts and the contents of the files it reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Can I use an MCP server with the gateway?">
According to the [ForgeCode README](https://github.com/tailcallhq/forgecode), `forge mcp import` adds an MCP server from a JSON definition. MCP servers add tools for Forge to call, and the model providers in this guide stay the same.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For provider and agent settings, see the [ForgeCode README](https://github.com/tailcallhq/forgecode).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
