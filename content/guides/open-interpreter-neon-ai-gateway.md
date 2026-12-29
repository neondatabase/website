---
title: Use Open Interpreter with Neon AI Gateway
subtitle: Connect Open Interpreter to Neon AI Gateway's Responses, Anthropic Messages, and Chat Completions endpoints, and run GPT, Claude, Gemini, Kimi, GLM, Qwen, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T13:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Open Interpreter](https://www.openinterpreter.com/docs/terminal) is a terminal coding agent and a Rust fork of OpenAI's Codex CLI. It reads providers from a config file, and each provider speaks one of three wire protocols: OpenAI Responses, Anthropic Messages, or OpenAI-compatible Chat Completions.

[Neon AI Gateway](/docs/ai-gateway/overview) serves each of these protocols for each branch of your project. GPT models go to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), Claude models go to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), and the other model families go to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as three providers in its config, choose a harness for each model family, and run the agent in a session or headless. You'll also set the sandbox and approval modes and rotate the credential.

## Demo

The tabs below show Open Interpreter 0.0.71 running through the gateway on Linux.

<Tabs labels={["Session", "Harness", "Sandbox"]}>

<TabItem>

**Session** shows Open Interpreter on GPT-5.5 creating `primes.mjs` with a shell command, running it with `node`, and reporting the output. Each step is a tool call that the model streamed through the gateway, and Open Interpreter ran the command on your machine.

![Open Interpreter creating and running primes.mjs on GPT-5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/open-interpreter-neon-ai-gateway/open-interpreter-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Harness** shows the `/harness` picker for a GPT-5.5 session, where Native is the only harness listed.

![Open Interpreter harness picker in a GPT-5.5 session, listing Native as the default harness](https://cdn.neonapi.io/public/guides/open-interpreter-neon-ai-gateway/open-interpreter-neon-ai-gateway-harness.png)

</TabItem>

<TabItem>

**Sandbox** shows a session in `read-only` mode. The agent proposes a new file, and Open Interpreter asks for approval before it applies the edit.

![Open Interpreter in read-only sandbox mode asking for approval before it writes note.txt](https://cdn.neonapi.io/public/guides/open-interpreter-neon-ai-gateway/open-interpreter-neon-ai-gateway-sandbox.png)

</TabItem>

</Tabs>

## How Open Interpreter uses the gateway

Open Interpreter reads the provider you select, sends each model request to the endpoint that the provider's `wire_api` names, and streams the reply back. When the reply asks for a tool, like a shell command or file edit, Open Interpreter runs it in its sandbox on your machine and sends the output back. The gateway only receives model requests:

<InlineSvg src="/docs/guides/open-interpreter-neon-ai-gateway/open-interpreter-neon-ai-gateway-flow.svg" title="Open Interpreter reads a Neon AI Gateway token from the macOS keychain or a token file through its auth command. Open Interpreter on your machine sends each model request with its tools to one of three Neon AI Gateway endpoints, which are OpenAI Responses, Anthropic Messages, and Chat Completions, and the gateway forwards it to the model and streams the events back. When the reply asks for a tool, Open Interpreter runs it in its sandbox on your machine and sends the output in the next request." />

## Prerequisites

- Open Interpreter, installed with `curl -fsSL https://www.openinterpreter.com/install | sh`. Restart your shell afterward, then run `interpreter --version`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir open-interpreter-neon && cd open-interpreter-neon
neon link --project-name open-interpreter --region-id aws-us-east-2
```

`neon link` writes a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Open Interpreter

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on the branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `open-interpreter` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name open-interpreter -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name open-interpreter -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, readable only by your user.

</TabItem>

</Tabs>

The credential can't access Object Storage or Neon Functions, and it's separate from the credentials your apps use. You can rotate or revoke it without affecting them.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           open-interpreter (weathered-field-12339279)
Branch            main (br-polished-rain-bnein3u2)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each endpoint path adds to this `base_url`. The Responses endpoint is `/openai/v1`, the Messages endpoint is `/anthropic`, and the Chat Completions endpoint is `/v1`.

## Configure the providers

Open Interpreter reads user settings from `~/.openinterpreter/config.toml`. Add three providers to that file, one per endpoint, with your own `base_url` in place of the example. Each provider's `auth` table runs a command that prints the token from your keychain or token file, and Open Interpreter sends it as a bearer token:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```toml filename="~/.openinterpreter/config.toml"
model = "gpt-5-5"
model_provider = "neon"
check_for_update_on_startup = false

[model_providers.neon]
name = "Neon AI Gateway (Responses)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
wire_api = "responses"

[model_providers.neon.auth]
command = "security"
args = ["find-generic-password", "-s", "neon-ai-gateway", "-w"]

[model_providers.neon-anthropic]
name = "Neon AI Gateway (Anthropic Messages)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
wire_api = "messages"

[model_providers.neon-anthropic.auth]
command = "security"
args = ["find-generic-password", "-s", "neon-ai-gateway", "-w"]

[model_providers.neon-chat]
name = "Neon AI Gateway (Chat Completions)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/v1"
wire_api = "chat"

[model_providers.neon-chat.auth]
command = "security"
args = ["find-generic-password", "-s", "neon-ai-gateway", "-w"]
```

</TabItem>

<TabItem>

```toml filename="~/.openinterpreter/config.toml"
model = "gpt-5-5"
model_provider = "neon"
check_for_update_on_startup = false

[model_providers.neon]
name = "Neon AI Gateway (Responses)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
wire_api = "responses"

[model_providers.neon.auth]
command = "sh"
args = ["-c", "cat ~/.neon-ai-gateway-token"]

[model_providers.neon-anthropic]
name = "Neon AI Gateway (Anthropic Messages)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
wire_api = "messages"

[model_providers.neon-anthropic.auth]
command = "sh"
args = ["-c", "cat ~/.neon-ai-gateway-token"]

[model_providers.neon-chat]
name = "Neon AI Gateway (Chat Completions)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/v1"
wire_api = "chat"

[model_providers.neon-chat.auth]
command = "sh"
args = ["-c", "cat ~/.neon-ai-gateway-token"]
```

</TabItem>

</Tabs>

The `wire_api` value picks the request shape for each provider. The token comes from the `auth` command, so it stays out of the config file, and a rotated token is read on the next run. The `sh -c` form on Linux lets `~` expand in the path.

Open Interpreter also reads an environment variable if you set `env_key` in place of the `auth` table. That works the same way, but each shell that starts Open Interpreter then needs the variable set.

## Choose a model and harness

A harness shapes the prompt and the tool list for a model family. Open Interpreter picks a default harness from the provider and model, and `harness = "..."` in config overrides it.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Provider         | Endpoint           | Harness   |
| ------------------------- | ---------------- | ------------------ | --------- |
| GPT                       | `neon`           | OpenAI Responses   | Default   |
| Claude                    | `neon-anthropic` | Anthropic Messages | `zcode`   |
| Gemini                    | `neon-chat`      | Chat Completions   | `minimal` |
| Kimi, GLM, Qwen, and Grok | `neon-chat`      | Chat Completions   | Default   |

The configs above use `claude-sonnet-5-5` for Claude, `gpt-5-5` for GPT, and `kimi-k3` for Kimi. To use another model in a family, copy its ID from the model catalog into `model`. The catalog also lists each model's context window and prices, and [`models.json`](https://neon.com/models.json) has the output limits and reasoning levels.

Open Interpreter doesn't change the endpoint for a provider with no `wire_api` when you pass `--chat-completions`. Set `wire_api = "chat"` in the provider instead, as shown above.

You can keep one profile file per family, so you can switch between them with a flag. Open Interpreter reads `~/.openinterpreter/<name>.config.toml` when you pass `-p <name>`:

```toml filename="~/.openinterpreter/claude.config.toml"
model = "claude-sonnet-5-5"
model_provider = "neon-anthropic"
harness = "zcode"
```

```toml filename="~/.openinterpreter/gemini.config.toml"
model = "gemini-3-8-flash"
model_provider = "neon-chat"
harness = "minimal"
```

Start a session with `interpreter -p claude`, or run `/harness` inside a session to switch harnesses.

## Check the connection

Run a short task from a project directory:

```bash filename="Terminal"
mkdir -p ~/open-interpreter-check && cd ~/open-interpreter-check
interpreter exec --skip-git-repo-check -s workspace-write "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Open Interpreter writes `primes.mjs`, runs it with `node`, and prints the output, which is the first 10 prime numbers:

```text
2 3 5 7 11 13 17 19 23 29
```

Open an interactive session with `interpreter` to see the same task in the terminal UI, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name             Principal Type  Scopes             Created At
nak_live_2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e  open-interpreter user            ai_gateway:invoke  2026-12-23T10:58:27Z
```

## Set the sandbox and approval modes

Open Interpreter has two controls. The sandbox mode limits what the commands it runs can write, and the approval policy sets when the agent stops and asks you. Set them in config with `sandbox_mode` and `approval_policy`. The sandbox modes are `read-only`, `workspace-write`, and `danger-full-access`. The approval policies are `untrusted`, `on-request`, and `never`, as described in the [sandbox and approvals](https://www.openinterpreter.com/docs/terminal/sandbox) documentation.

Pass a sandbox mode for one run with `-s`:

```bash filename="Terminal"
interpreter exec -s read-only --skip-git-repo-check "Create a file named note.txt that contains the word hello."
```

With approvals off, as `exec` runs by default, the write fails with `Read-only file system`, and the workspace stays empty. In an interactive session, the same request stops at an approval prompt for the edit instead. Use `-s workspace-write` for a task that edits the project. Don't turn off the approval prompts or the sandbox outside an isolated environment, because that removes both controls.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `open-interpreter` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials. If more than one is named `open-interpreter`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

To stop Open Interpreter from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the next request fails with this error:

```text
unexpected status 401 Unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

To reconnect, create a new credential as in [Create a credential for Open Interpreter](#create-a-credential-for-open-interpreter).

</Steps>

## Run Open Interpreter in scripts and CI

On a machine without a keychain, such as a CI runner, read the token from an environment variable. Store it as a CI secret named `NEON_AI_GATEWAY_TOKEN`, and replace the `auth` table in the provider with `env_key`:

```toml filename="~/.openinterpreter/config.toml"
model = "gpt-5-5"
model_provider = "neon"
check_for_update_on_startup = false

[model_providers.neon]
name = "Neon AI Gateway (Responses)"
base_url = "https://br-polished-rain-bnein3u2-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
env_key = "NEON_AI_GATEWAY_TOKEN"
wire_api = "responses"
```

Then run the task headless with `exec`, which prints the final reply and exits:

```bash filename="Terminal"
interpreter exec --skip-git-repo-check -s workspace-write "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

## Usage limits

Each request includes the instructions, the tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request exceeds a limit, the gateway returns `429 Too Many Requests`. Start a new session or split the task to stay within the limits. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>unexpected status 401 Unauthorized: invalid or missing credential</summary>

The credential was revoked, or the `auth` command printed something other than an AI Gateway token. Run `neon credentials list -o yaml` and check for a `revoked_at` field on the credential. Then run the auth command in a terminal and check that it prints an `nt_live_` token.

</details>

<details>
<summary>unexpected status 404 Not Found: 404 page not found, url: .../v1/responses</summary>

The provider's `wire_api` doesn't match its `base_url`. Open Interpreter sends a Responses request to `/responses` under the `base_url`, which the Chat Completions base `/v1` doesn't serve. Set `wire_api = "chat"` for a provider whose `base_url` ends in `/v1`, or use the `base_url` from [Get the gateway URL](#get-the-gateway-url) for the Responses provider.

</details>

<details>
<summary>unsupported operation: non-Responses wire APIs require the compatibility transport</summary>

The provider uses a Chat Completions or Messages wire API, which the harness in use doesn't support. Use the harness for that model family from [Choose a model and harness](#choose-a-model-and-harness).

</details>

<details>
<summary>"thinking.type.enabled" is not supported for this model</summary>

Set the harness for Claude models on the Anthropic Messages endpoint to `zcode`, as described in [Choose a model and harness](#choose-a-model-and-harness).

</details>

<details>
<summary>Parameter 'store' is not supported</summary>

Set `harness = "minimal"` on that provider or profile.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Claude, OpenAI, or Gemini API key to use Open Interpreter with Neon AI Gateway?">
No. Open Interpreter sends a Neon credential with the `ai_gateway:invoke` scope to the gateway, and the gateway bills usage to your Neon AI Gateway prepaid balance at each provider's list price. You need prepaid credits, which you can add on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Which endpoint should I use for each model family?">
Use the Responses endpoint for GPT models, the Anthropic Messages endpoint for Claude models, and the Chat Completions endpoint for the other families. The [Choose a model and harness](#choose-a-model-and-harness) section lists the harness for each family.
</FaqItem>

<FaqItem question="Does the gateway run the commands that Open Interpreter writes?">
No. The gateway only receives model requests. Open Interpreter runs shell commands and file edits on your machine, inside the sandbox that you set with `sandbox_mode`.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [chat completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) references.
- To read more about Open Interpreter's configuration, see its [configuration](https://www.openinterpreter.com/docs/terminal/config) and [model provider](https://www.openinterpreter.com/docs/terminal/providers) docs.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
