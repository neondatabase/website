---
title: Use Goose with Neon AI Gateway
subtitle: Connect Goose to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Gemini, Kimi, GLM, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T12:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Goose](https://github.com/aaif-goose/goose) is an open-source AI agent from the Agentic AI Foundation that runs in the terminal as `goose` and reads files, edits code, and runs commands on your machine.

Goose reads its providers from JSON files in `~/.config/goose/custom_providers/`. Each provider names an `engine`, which sets the API it speaks. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). Goose sends Claude to Anthropic Messages, GPT models to Responses, and the other families to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from an auth command, so the token stays out of Goose's config files and environment variables. You'll also add the gateway as a custom provider, choose models, use the same providers in Goose Desktop, and run Goose in scripts and in ACP-compatible editors.

## Demo

The tabs below show Goose 1.64.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Desktop", "ACP"]}>

<TabItem>

**Session** shows Goose on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![Goose session creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` command in a session. It prints the current model and the provider that serves it.

![Goose /model output showing claude-sonnet-5-5 on the custom Neon AI Gateway Anthropic provider](https://cdn.neonapi.io/public/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Desktop** shows the same task in Goose Desktop, with the file write and the `node` command as tool cards above the reply.

![Goose Desktop creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-desktop.png)

</TabItem>

<TabItem>

**ACP** shows a client that starts `goose acp`, opens a session, and sends a prompt over standard input and output.

![ACP client output: initialize, session/new, a write tool call, and the session/prompt reply from goose acp](https://cdn.neonapi.io/public/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-acp.png)

</TabItem>

</Tabs>

## How Goose uses the gateway

Goose runs the auth command from the provider's file to get the token. It sends each request with its tool definitions to the endpoint of that provider. When the model asks for a tool, such as a shell command or a file edit, Goose runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-flow.svg" title="Goose on your machine reads its custom provider files from ~/.config/goose/custom_providers. Goose gets the Neon AI Gateway token from an auth command, which reads your keychain or a token file. It sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, GLM, and other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Goose runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Goose](https://github.com/aaif-goose/goose), installed with the CLI install script from the [installation guide](https://goose-docs.ai/docs/getting-started/installation):

  ```bash filename="Terminal"
  curl -fsSL https://raw.githubusercontent.com/aaif-goose/goose/main/download_cli.sh | CONFIGURE=false bash
  ```

  The `CONFIGURE=false` setting skips the setup prompts, so you can run `goose configure` yourself. Run `goose --version` to check the installed version.

- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir goose-neon && cd goose-neon
neon link --project-name goose --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Goose

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `goose` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name goose -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name goose -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Goose lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           goose (square-hill-75565287)
Branch            main (br-noisy-silence-boharxdy)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Each Goose provider needs the path of one endpoint added to `base_url`:

| API                | `base_url` in the provider file     |
| ------------------ | ----------------------------------- |
| Anthropic Messages | `base_url` + `/anthropic`           |
| OpenAI Responses   | `base_url` + `/openai/v1/responses` |
| Chat Completions   | `base_url` + `/v1/chat/completions` |

## Configure Goose

Claude goes to Anthropic Messages, because Claude requests can cache their prompt on that endpoint. Each endpoint gets its own provider file. Create the folder, then save the three files below, with your own `base_url` in each.

Goose runs the `auth.command` without a shell, so `~` doesn't expand in its arguments. Write the full path to the token file, as the Linux tab shows. The macOS tab reads the keychain item instead, and it needs your macOS user name in `-a`, which you can get by running `whoami`.

```bash filename="Terminal"
mkdir -p ~/.config/goose/custom_providers
```

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway_anthropic.json"
{
  "name": "custom_neon_ai_gateway_anthropic",
  "engine": "anthropic",
  "display_name": "Neon AI Gateway Anthropic",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
  "models": [
    { "name": "claude-sonnet-5-5", "context_limit": 1000000 },
    { "name": "claude-haiku-5-5", "context_limit": 200000 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "security",
    "args": ["find-generic-password", "-a", "your-macos-user", "-s", "neon-ai-gateway", "-w"],
    "refresh_interval": 3600
  },
  "dynamic_models": false
}
```

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway_responses.json"
{
  "name": "custom_neon_ai_gateway_responses",
  "engine": "openai",
  "display_name": "Neon AI Gateway Responses",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1/responses",
  "models": [
    { "name": "gpt-5-5", "context_limit": 1050000 },
    { "name": "gpt-6-1-sol", "context_limit": 1050000 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "security",
    "args": ["find-generic-password", "-a", "your-macos-user", "-s", "neon-ai-gateway", "-w"],
    "refresh_interval": 3600
  },
  "dynamic_models": false
}
```

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway.json"
{
  "name": "custom_neon_ai_gateway",
  "engine": "openai",
  "display_name": "Neon AI Gateway",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/v1/chat/completions",
  "models": [
    { "name": "claude-sonnet-5-5", "context_limit": 1000000 },
    { "name": "kimi-k3", "context_limit": 1048576 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "security",
    "args": ["find-generic-password", "-a", "your-macos-user", "-s", "neon-ai-gateway", "-w"],
    "refresh_interval": 3600
  },
  "dynamic_models": true
}
```

</TabItem>

<TabItem>

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway_anthropic.json"
{
  "name": "custom_neon_ai_gateway_anthropic",
  "engine": "anthropic",
  "display_name": "Neon AI Gateway Anthropic",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
  "models": [
    { "name": "claude-sonnet-5-5", "context_limit": 1000000 },
    { "name": "claude-haiku-5-5", "context_limit": 200000 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "cat",
    "args": ["/home/you/.neon-ai-gateway-token"],
    "refresh_interval": 3600
  },
  "dynamic_models": false
}
```

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway_responses.json"
{
  "name": "custom_neon_ai_gateway_responses",
  "engine": "openai",
  "display_name": "Neon AI Gateway Responses",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1/responses",
  "models": [
    { "name": "gpt-5-5", "context_limit": 1050000 },
    { "name": "gpt-6-1-sol", "context_limit": 1050000 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "cat",
    "args": ["/home/you/.neon-ai-gateway-token"],
    "refresh_interval": 3600
  },
  "dynamic_models": false
}
```

```json filename="~/.config/goose/custom_providers/custom_neon_ai_gateway.json"
{
  "name": "custom_neon_ai_gateway",
  "engine": "openai",
  "display_name": "Neon AI Gateway",
  "base_url": "https://br-noisy-silence-boharxdy-api.ai.c-11.us-east-2.aws.neon.tech/v1/chat/completions",
  "models": [
    { "name": "claude-sonnet-5-5", "context_limit": 1000000 },
    { "name": "kimi-k3", "context_limit": 1048576 }
  ],
  "supports_streaming": true,
  "requires_auth": true,
  "auth": {
    "command": "cat",
    "args": ["/home/you/.neon-ai-gateway-token"],
    "refresh_interval": 3600
  },
  "dynamic_models": true
}
```

</TabItem>

</Tabs>

In the files above:

- `anthropic` sends Anthropic Messages requests. `openai` sends Chat Completions requests, and Responses requests for GPT models.
- `auth` runs the command and uses its trimmed output as the token. `refresh_interval` sets how long, in seconds, Goose keeps the token before it reruns the command.
- `models` lists the models that appear in the picker, and each `name` is the model ID. Take `context_limit` from the `limit.context` value for that model in [`neon.com/models.json`](https://neon.com/models.json).
- `dynamic_models: true` makes **Search all models** list the models that the gateway's `/v1/models` endpoint returns. [Choose a model](#choose-a-model) explains the picker.

Then run `goose configure` to set the default provider and model. Choose **Configure Providers**, then search for `Neon AI Gateway`, and pick the model. Goose writes the choice to `~/.config/goose/config.yaml`:

```yaml filename="~/.config/goose/config.yaml"
active_provider: custom_neon_ai_gateway_anthropic
providers:
  custom_neon_ai_gateway_anthropic:
    model: claude-sonnet-5-5
    configured: true
```

Goose reads `GOOSE_PROVIDER` and `GOOSE_MODEL` from the environment and overrides the config file for that process. Run `goose info -v` to see the active settings.

### Add a custom provider with the wizard

Instead of writing a file, you can add a provider in `goose configure`. Choose **Custom Providers**, then **Add A Custom Provider**. Enter the API type, name, URL, and the model list, and answer **Yes** to authentication. Then choose **Command (refreshable)**, enter `security` or `cat`, and put the arguments in the next prompt. Separate the arguments with commas.

![goose configure custom provider prompts for Neon AI Gateway, with the credential set to the cat command and the token file path](https://cdn.neonapi.io/public/guides/goose-neon-ai-gateway/goose-neon-ai-gateway-wizard.png)

The wizard writes the same JSON file under `~/.config/goose/custom_providers/`, with a generated name such as `custom_neon_ai_gateway.json`, but it doesn't set `dynamic_models`.

### Use an environment variable instead

To read the token from an environment variable, replace the `auth` block in a provider file with `"api_key_env": "NEON_AI_GATEWAY_TOKEN"`. Goose reads that variable first, then its secret store. Add a shell function that sets the variable each time you run `goose`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
goose() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command goose "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
goose() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command goose "$@"
}
```

</TabItem>

</Tabs>

### Where Goose stores the key from the wizard

If you enter a **Static API key** in the wizard with `GOOSE_DISABLE_KEYRING` set, Goose writes it to `~/.config/goose/secrets.yaml` in plain text, and only your user can read the file. According to the [configuration files guide](https://goose-docs.ai/docs/guides/config-files#security-considerations), Goose uses the system keyring when one is available. A key stored in `secrets.yaml` doesn't change when you rotate the Neon credential, so use the auth command for this provider.

## Check the connection

Start a session in a project folder:

```bash filename="Terminal"
goose
```

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

In the default `auto` mode, Goose runs `node primes.mjs` without asking, and it replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  goose                              user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to see the current model and its provider, as the [Models](#demo) tab shows.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Provider `engine` | Endpoint           |
| ------------------------------------------------- | ----------------- | ------------------ |
| Claude                                            | `anthropic`       | Anthropic Messages |
| GPT                                               | `openai`          | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `openai`          | Chat Completions   |

To add a model to a provider, add an entry under `models` with its ID as the `name`, and take `context_limit` from [`neon.com/models.json`](https://neon.com/models.json).

With `dynamic_models: true`, the picker's short list shows the configured models. **Search all models** lists everything that `/v1/models` returns, including embedding and image models such as `qwen3-embedding-0-6b` and `gemini-3-pro-image`. Pick a chat model from that list.

According to the [providers guide](https://goose-docs.ai/docs/getting-started/providers), `GOOSE_THINKING_EFFORT` accepts `off`, `low`, `medium`, `high`, and `max`. For one run, set it as an environment variable, as in `GOOSE_THINKING_EFFORT=high goose`. On the Chat Completions provider, Goose sends the effort as `reasoning_effort`, and the gateway accepts it.

## Set the permission mode

Goose reads `GOOSE_MODE` to decide when it asks before it runs a tool:

| Mode            | Behavior                                             |
| --------------- | ---------------------------------------------------- |
| `auto`          | Runs tools without asking. This is the default.      |
| `smart_approve` | Asks only for tool calls that it flags as sensitive. |
| `approve`       | Asks before each tool call.                          |

Set the mode with `GOOSE_MODE` in the environment, or change it in a session with `/mode`, as the [Goose permissions guide](https://goose-docs.ai/docs/guides/managing-tools/goose-permissions) describes. The `approve` and `smart_approve` modes need a terminal to answer the prompts. A headless `goose run` stops with `Tool approval required in non-interactive mode`, so use `auto` for scripts and CI.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `goose` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `goose`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before:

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

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails. According to the [Goose provider docs](https://goose-docs.ai/docs/getting-started/providers#command-based-authentication), Goose reruns the auth command after `refresh_interval` seconds, and again after an auth failure. A request that still uses the old token fails with this error:

```text
Error: Ran into this error: Authentication error: Authentication failed for <base_url>/v1/chat/completions. Status: 401 Unauthorized. Response: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

To stop Goose from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401 Unauthorized` error. To connect again, create a new credential as in [Create a credential for Goose](#create-a-credential-for-goose).

</Steps>

## Use Goose Desktop

Goose Desktop is the Electron app for Goose, and it reads the same files as the CLI. When it starts, it loads the provider files in `~/.config/goose/custom_providers/` and the active provider and model in `~/.config/goose/config.yaml`. The Neon AI Gateway providers from [Configure Goose](#configure-goose) appear in the app without changes, and the app runs the auth command to get the token, as the CLI does.

To pick a model, select the model name in the chat box and choose **Change Model**. The **Models** page in **Settings** shows the current model and has a **Configure providers** button. The [Desktop](#demo) tab shows a session.

## Run Goose in scripts and CI

`goose run` runs one task and exits. Pass the task with `-t`, and use `--output-format json` to get the result as JSON:

```bash filename="Terminal"
GOOSE_MODE=auto goose run -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." --max-turns 10 --output-format json
```

To run a recipe, pass its file with `--recipe` and fill its parameters with `--params`. Check the file first with `goose recipe validate`:

```yaml filename="recipe.yaml"
version: 1.0.0
title: Primes
description: Print the first N prime numbers with a Node.js script
instructions: You write small Node.js scripts, run them with node, and report the output.
prompt: Create primes.mjs that prints the first {{count}} prime numbers, run it with node, and tell me the output.
parameters:
  - key: count
    input_type: number
    requirement: required
    description: How many primes to print
```

```bash filename="Terminal"
goose recipe validate recipe.yaml
GOOSE_MODE=auto goose run --recipe recipe.yaml --params count=10 --output-format json --no-session
```

Goose saves each run as a named session unless you pass `--no-session`. Add `-n <name>` to name the run, and add `-r` to continue it later with the same history:

```bash filename="Terminal"
goose run -n primes -t "Create primes.mjs that prints the first 10 prime numbers, run it with node." --max-turns 10
goose run -r -n primes -t "Which file did you create, and what is its path?" --max-turns 5
```

According to the [CLI reference](https://goose-docs.ai/docs/guides/goose-cli-commands#session-options), `goose session list` lists the saved sessions, and `goose session --resume -n <name>` resumes one in an interactive session.

For a CI runner, store the token as a secret, write it to a file the runner can read, and point the `auth` command at that file. Run the job with `GOOSE_MODE=auto`.

## Use Goose in editors with ACP

`goose acp` runs Goose as an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output. An ACP-compatible editor starts it and sends requests to it. The [Zed guide](https://goose-docs.ai/docs/guides/zed) shows an editor setup, and the [ACP reference](https://goose-docs.ai/docs/guides/goose-cli-commands#acp) lists the command's options.

The [ACP tab](#demo) shows a client that sends `initialize`, `session/new`, and `session/prompt` to `goose acp`, with `protocolVersion` set to `1`. Goose writes the file through its tools and returns the reply.

## Usage limits

Each request includes Goose's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, Goose retries it with a delay that grows after each attempt. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error: Ran into this error: Authentication error: Authentication failed for &lt;base_url&gt;/v1/chat/completions. Status: 401 Unauthorized.</summary>

The gateway rejected the token from the auth command. The credential may be revoked, or the token file may hold an old token. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and check the token file.

</details>

<details>
<summary>Error: Ran into this error: Request failed: Resource not found (404) at &lt;base_url&gt;/v1/responses</summary>

A GPT model is on a provider with a Chat Completions `base_url`. Goose sends GPT models to `/v1/responses` on that host, which the gateway doesn't serve. Move the model to a provider whose `base_url` ends in `/openai/v1/responses`, as in [Configure Goose](#configure-goose).

</details>

<details>
<summary>Error: Tool approval required in non-interactive mode with GooseMode::approve.</summary>

Set `GOOSE_MODE=auto` for `goose run`, or run the task in an interactive session with `approve` or `smart_approve`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does Goose need three providers for one Neon credential?">
Each provider points at one endpoint, so each endpoint needs its own file. The three files read the same auth command, so one credential covers them, and a rotation updates all three.
</FaqItem>

<FaqItem question="Can I keep the token out of Goose's files completely?">
With the auth command, the token isn't written to the provider files. The command reads it from your keychain on macOS or from a token file on Linux.
</FaqItem>

<FaqItem question="Why does Search all models list embedding and image models?">
With `dynamic_models: true`, **Search all models** lists everything that `/v1/models` returns, and that list includes embedding and image models. Pick a chat model from it.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Goose's provider settings and custom provider fields, see the [providers guide](https://goose-docs.ai/docs/getting-started/providers) and the [configuration files guide](https://goose-docs.ai/docs/guides/config-files).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
