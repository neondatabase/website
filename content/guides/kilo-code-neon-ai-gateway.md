---
title: Use Kilo Code with Neon AI Gateway
subtitle: Connect the Kilo CLI and the Kilo Code VS Code extension to Neon AI Gateway with one Neon credential, and run Claude, GPT, Gemini, Kimi, and other models through the built-in neon provider.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-21T06:00:00.000Z'
updatedOn: '2026-12-21T08:08:45.649Z'
---

[Kilo Code](https://kilo.ai) is an open-source coding agent with a terminal CLI and a VS Code extension. The Kilo CLI is a fork of [OpenCode](https://opencode.ai), and both surfaces read the same `kilo.jsonc` or `kilo.json` file.

Kilo includes a built-in `neon` provider, which reads the gateway base URL from the `NEON_AI_GATEWAY_BASE_URL` environment variable. It sends GPT and Grok requests to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) of [Neon AI Gateway](/docs/ai-gateway/overview), and the other models to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential gives you access to Claude, GPT, Gemini, Kimi, and other model families. Neon bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure Kilo and check the connection from the CLI and the extension. You'll also choose models, give each agent its own model, and run Kilo in scripts.

## Demo

The tabs below show Kilo CLI 7.10.0 and the Kilo Code extension 7.10.0 running through the gateway on Linux:

<Tabs labels={["CLI Session", "Models", "Extension"]}>

<TabItem>

**CLI Session** shows Kilo on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve the command, and reporting the output.

![Kilo CLI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/kilo-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker, opened with `ctrl+x m` and filtered to Sonnet 5.5, with Claude Sonnet 5.5 under the **Neon** group.

![Kilo CLI model picker listing Claude Sonnet 5.5 under the Neon group](/docs/guides/kilo-code-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Extension** shows the Kilo Code extension in VS Code after the primes task on Claude Sonnet 5.5 from the `neon` provider, with `primes.mjs` open in the editor.

![Kilo Code extension in the VS Code side bar showing the primes output from Claude Sonnet 5.5 through Neon AI Gateway, with primes.mjs open in the editor](/docs/guides/kilo-code-neon-ai-gateway-extension.png)

</TabItem>

</Tabs>

## How Kilo uses the gateway

When Kilo starts, it reads the Neon token from your token file or from `NEON_AI_GATEWAY_TOKEN`, which your shell sets from the keychain on macOS. For each model request, it sends the request and its tool definitions to the endpoint for that model. When the model asks for a tool, like a shell command or a file edit, Kilo runs it on your machine and sends the result in the next request. Your commands never reach the gateway, which only receives model requests:

<InlineSvg src="/docs/guides/kilo-code-neon-ai-gateway-flow.svg" title="Kilo on your machine reads a Neon AI Gateway token from a key file or your keychain, through the neon provider in kilo.json, when it starts. The CLI and the VS Code extension send each model request with its tools to your branch's gateway host. GPT and Grok models go to /openai/v1/responses, and Claude, Gemini, Kimi, and other models go to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Kilo runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Kilo CLI](https://kilo.ai/docs/code-with-ai/platforms/cli), installed with `npm install -g @kilocode/cli`. Run `kilo --version` to check the version you have.
- The [Kilo Code extension](https://kilo.ai/docs/code-with-ai/platforms/vscode) for VS Code, if you want to use Kilo in the editor. The steps below use the same config file for both.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash
neon login
mkdir kilo-code-neon && cd kilo-code-neon
neon link --project-name kilo-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Kilo

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `kilo-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name kilo-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash
(umask 077; neon credentials create --scope ai_gateway:invoke --name kilo-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

Rotating or revoking this credential doesn't change your other credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash
neon status
```

```text
Project           kilo-code (dark-frog-01342870)
Branch            main (br-twilight-scene-boyciodl)
```

Then look up the branch's gateway URL with `neon api`:

```bash
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-twilight-scene-boyciodl-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Kilo's `neon` provider needs the `base_url` without a path. It adds `/v1` for Chat Completions and `/openai/v1` for the Responses models.

## Set the gateway URL in your shell

Kilo reads the base URL from the `NEON_AI_GATEWAY_BASE_URL` environment variable when it starts. Export it from your shell profile, with your own `base_url`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
echo 'export NEON_AI_GATEWAY_BASE_URL="https://br-twilight-scene-boyciodl-api.ai.c-11.us-east-2.aws.neon.tech"' >> ~/.zshrc
source ~/.zshrc
```

</TabItem>

<TabItem>

```bash filename="Terminal"
echo 'export NEON_AI_GATEWAY_BASE_URL="https://br-twilight-scene-boyciodl-api.ai.c-11.us-east-2.aws.neon.tech"' >> ~/.bashrc
source ~/.bashrc
```

</TabItem>

</Tabs>

If the variable isn't set, `kilo run` stops before it sends a request and prints `Error: Invalid URL`.

## Configure Kilo

Kilo reads its global config from `~/.config/kilo/kilo.json`. Save the following file there. If you already have one, add the `model`, `provider`, `agent`, and `permission` keys to it. This config reads the token from `~/.neon-ai-gateway-token`, so it works on Linux and WSL:

```json filename="~/.config/kilo/kilo.json"
{
  "$schema": "https://app.kilo.ai/config.json",
  "model": "neon/claude-sonnet-5-5",
  "provider": {
    "neon": {
      "options": {
        "apiKey": "{file:~/.neon-ai-gateway-token}"
      },
      "models": {
        "claude-fable-5-2": {
          "name": "Claude Fable 5.2",
          "tool_call": true,
          "reasoning": true,
          "limit": {
            "context": 1000000,
            "output": 128000
          }
        }
      }
    }
  },
  "agent": {
    "explore": {
      "model": "neon/claude-haiku-5-5"
    },
    "plan": {
      "model": "neon/gpt-6-1-sol"
    }
  },
  "permission": {
    "bash": "ask"
  }
}
```

In the config above:

- `model` is the default model, in the form `provider/model`.
- `options.apiKey` reads the token from the file when Kilo loads the config. Keep the key reference in this global file, not in a project's `kilo.json` that you might commit.
- `provider.neon.models` declares a model that Kilo's catalog doesn't list. The `claude-fable-5-2` entry is one example. [Choose a model](#choose-a-model) explains when to add one.
- `agent` sets a model for individual agents. [Give each agent its own model](#give-each-agent-its-own-model) shows how it works.
- `permission.bash` set to `ask` makes Kilo ask before it runs a shell command. Without a `bash` rule, Kilo 7.10.0 adds `"bash": "allow"` to this file the first time it starts, and then runs shell commands without asking.

On macOS, the token is in your keychain, so `{file:...}` doesn't apply. Use this `apiKey` line instead:

```json
"apiKey": "{env:NEON_AI_GATEWAY_TOKEN}"
```

Then add this function to `~/.zshrc`. It reads the keychain item and sets the variable for each `kilo` start:

```bash filename="~/.zshrc"
kilo() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command kilo "$@"
}
```

Run `source ~/.zshrc` after you edit it, and then start Kilo in a new terminal.

You can also store the key with Kilo. Run `kilo auth login --provider neon` in a terminal, and paste the token when Kilo asks for it. Kilo saves the key to `~/.local/share/kilo/auth.json`. Kilo uses that key when the config has no `apiKey`, so remove the `apiKey` line from `provider.neon.options` if you use this option. Kilo then works without the token file or the shell function.

## Check the connection

Start Kilo in the project directory:

```bash
kilo
```

Kilo opens on the default model, `Claude Sonnet 5.5`. Give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Kilo asks before it runs `node primes.mjs`, so press `Enter` to allow it once. It then replies with `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [CLI Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  kilo-code                          user            ai_gateway:invoke            2026-12-19T06:36:37Z
```

## Choose a model

Pick a model with `ctrl+x m` during a session, or start a session on one with `kilo run -m neon/<model-id>`. These models work with tool calls through the gateway with the config above. The Endpoint column shows where Kilo sends each one:

| Model             | Model ID            | Endpoint         |
| ----------------- | ------------------- | ---------------- |
| Claude Opus 5.5   | `claude-opus-5-5`   | Chat Completions |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | Chat Completions |
| Claude Haiku 5.5  | `claude-haiku-5-5`  | Chat Completions |
| Claude Fable 5.2  | `claude-fable-5-2`  | Chat Completions |
| GPT-6.1 Sol       | `gpt-6-1-sol`       | Responses        |
| GPT-6 Luna        | `gpt-6-luna`        | Responses        |
| GPT-5.5           | `gpt-5-5`           | Responses        |
| GPT-5.3 Codex     | `gpt-5-3-codex`     | Responses        |
| Grok 4.7          | `grok-4-7`          | Responses        |
| Gemini 3.1 Pro    | `gemini-3-1-pro`    | Chat Completions |
| Gemini 3.8 Flash  | `gemini-3-8-flash`  | Chat Completions |
| Gemini 4 Argon    | `gemini-4-argon`    | Chat Completions |
| Kimi K3           | `kimi-k3`           | Chat Completions |
| GLM-5.3           | `glm-5-3`           | Chat Completions |
| Qwen3.5 122B A10B | `qwen35-122b-a10b`  | Chat Completions |
| Llama 4 Maverick  | `llama-4-maverick`  | Chat Completions |

The `neon` provider in Kilo's catalog covers most of these models. A model that isn't in the catalog, like `claude-fable-5-2` in the config above, gives `Error: Model not found: neon/claude-fable-5-2` until you declare it under `provider.neon.models`, as the config does. Copy the model ID from the [gateway catalog](/docs/ai-gateway/models) and give it a `name`, `tool_call`, `reasoning`, and `limit` as shown. Then select it with `ctrl+x m`.

`kilo models neon` lists the models in Kilo's catalog and the ones you declare. It doesn't list the models that the gateway serves from its `/v1/models` endpoint.

Kilo also sends session titles to a small model on the same provider. For the `neon` provider, it uses `gemini-3-8-flash`. Set `small_model` in the config to choose a different one.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `kilo-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `kilo-code`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token where Kilo reads it:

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

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. Kilo reads the token when it starts, so a session that was already open keeps the old token, and its next request fails with `invalid or missing credential`. Quit the open session and start Kilo again after you rotate.

To stop Kilo from calling models, revoke the credential:

```bash
neon credentials revoke <token-id>
```

After a revoke, `kilo run` exits with code `1` and `Error: invalid or missing credential`. To connect again, create a new credential as in [Create a credential for Kilo](#create-a-credential-for-kilo).

</Steps>

## Use Neon AI Gateway in the Kilo Code extension

The Kilo Code extension reads the same `~/.config/kilo/kilo.json` file that the CLI reads, so the steps above set it up for both. VS Code reads `NEON_AI_GATEWAY_BASE_URL` from the environment it starts with. Start VS Code from a terminal where the variable is exported, for example with `code .`, so the extension can find it.

Open the Kilo Code view in the activity bar. On first launch, the extension asks how you want to work: **Review first** or **High autonomy**. Choosing **Review first** adds display settings, such as `reasoning_display`, to `~/.config/kilo/kilo.json`. The composer starts on the `model` from that file, Claude Sonnet 5.5. To use another model, open the model picker and choose a model labeled **Neon**. Models labeled **Kilo Gateway**, such as **Auto Free**, go through Kilo's own gateway, not Neon.

![Kilo Code model picker in VS Code filtered to Sonnet 5.5, listing each model from Kilo Gateway and from Neon, with Claude Sonnet 5.5 from Neon highlighted](/docs/guides/kilo-code-neon-ai-gateway-extension-models.png)

Send the primes task from [Check the connection](#check-the-connection) to run it in the extension, as in the [Extension](#demo) tab.

Approvals in the extension follow the `permission` rules in `~/.config/kilo/kilo.json`. The `code` agent writes `primes.mjs` without asking. With the `"bash": "ask"` rule from [Configure Kilo](#configure-kilo), the extension asks before it runs `node primes.mjs`, so choose **Allow once**:

![Kilo Code in VS Code asking for permission to run node primes.mjs after it wrote primes.mjs, with Allow once and Deny buttons](/docs/guides/kilo-code-neon-ai-gateway-extension-approval.png)

If the file has `"bash": "allow"` instead, the extension runs the command without asking and shows `Auto-approved by your global config matched bash rule *`.

## Give each agent its own model

Kilo runs each task with an agent. The `code` agent writes and runs code, `plan` plans without changing files, and `explore` is a subagent that reads code for the main agent. Each agent can use its own model with the `agent` key in the config. The config in [Configure Kilo](#configure-kilo) sets two:

- `agent.plan.model` sends the `plan` agent to `neon/gpt-6-1-sol`, which uses the Responses endpoint.
- `agent.explore.model` sends the `explore` subagent to `neon/claude-haiku-5-5`.

The main `code` agent stays on Claude Sonnet 5.5 on Chat Completions. When the main agent calls the explore subagent, the explore requests go to Claude Haiku 5.5. A `plan` run sends its requests to GPT-6.1 Sol on the Responses endpoint. The explore agent uses its model only when the main agent calls it as a subagent. If you run `kilo run --agent explore` directly, Kilo uses the session model.

## Run Kilo in scripts and CI

On a CI runner, create a separate credential for each runner, store its token as a CI secret called `NEON_AI_GATEWAY_TOKEN`, and set the base URL in the job's environment. The job writes a config that reads the token from that variable, then runs one prompt:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-twilight-scene-boyciodl-api.ai.c-11.us-east-2.aws.neon.tech"
mkdir -p ~/.config/kilo
cat > ~/.config/kilo/kilo.json <<'EOF'
{
  "$schema": "https://app.kilo.ai/config.json",
  "model": "neon/claude-haiku-5-5",
  "provider": { "neon": { "options": { "apiKey": "{env:NEON_AI_GATEWAY_TOKEN}" } } }
}
EOF
kilo run --auto -m neon/claude-haiku-5-5 "Reply with only the word: pong"
```

Use `--auto` for runs without a person. Without it, Kilo can't ask for approval, so it rejects each tool call that a rule sets to `ask`. With `"bash": "ask"`, a run that tries a shell command exits with code `1` and prints `permission requested: bash (node primes.mjs); auto-rejecting`, followed by `Error: run ended with an auto-rejected permission; pass --auto for autonomous use`. A run that finishes exits with `0`. Kilo's docs list `124` for a run that times out. Run it only on a runner you can discard, since `--auto` approves tool calls that the config doesn't deny.

## Usage limits

Each request includes Kilo's system prompt, its tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When a request gets a `429`, Kilo waits for the time in the `retry-after` header and retries. If the limit hasn't reset after its retries, Kilo exits with code `1`. The message ends with `Error: Too Many Requests: You've exceeded your AI Gateway input token limit for model "kimi-k3". Retry after the current minute resets.`

## Troubleshooting

<details>
<summary>Error: Invalid URL</summary>

Kilo doesn't have `NEON_AI_GATEWAY_BASE_URL` in its environment. Export it in your shell profile as in [Set the gateway URL in your shell](#set-the-gateway-url-in-your-shell), then open a new terminal.

</details>

<details>
<summary>Error: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token. It's empty, revoked, or rotated after Kilo started. Run `neon credentials list -o yaml` to see whether the credential has a `revoked_at` field. If it's active, start Kilo again so it reads the current token, and check that the token file isn't empty.

</details>

<details>
<summary>Error: Model not found: neon/claude-fable-5-2</summary>

Kilo's catalog doesn't list this model. Add it under `provider.neon.models`, as the config in [Configure Kilo](#configure-kilo) does, or choose a model from the table in [Choose a model](#choose-a-model).

</details>

<details>
<summary>Error: run ended with an auto-rejected permission; pass --auto for autonomous use</summary>

A run without `--auto` asked for approval and had no one to answer. Add `--auto` for scripts, as in [Run Kilo in scripts and CI](#run-kilo-in-scripts-and-ci).

</details>

<details>
<summary>Error: Too Many Requests: You've exceeded your AI Gateway input token limit for model</summary>

The model's input token limit for the current minute is used up. Kilo retries on its own. If the error stops the run, wait for the minute to reset and send the task again, or use a smaller task.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Kilo account to use Kilo with Neon AI Gateway?">
No. `kilo run` and the extension work with the `neon` provider without a Kilo account. Models labeled **Kilo Gateway** in the extension's model picker, such as **Auto Free**, go through Kilo's own gateway, so choose a model labeled **Neon** to send requests through Neon.
</FaqItem>

<FaqItem question="Does Claude cache prompts through the gateway?">
Yes. Claude on Chat Completions caches prompts, so later requests in a session read most of their input from the cache.
</FaqItem>

<FaqItem question="What happens to the code Kilo sends to the gateway?">
Kilo sends your prompts and the contents of the files it reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about prompt caching and the Anthropic endpoint, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about reasoning and the models that need Responses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- For more settings, like agents, permissions, and providers, see Kilo's [documentation](https://kilo.ai/docs).
- To use other coding agents with the gateway, see the guides for [Claude Code](/guides/claude-code-neon-ai-gateway), [Codex CLI](/guides/codex-neon-ai-gateway), [Cline](/guides/cline-neon-ai-gateway), [OpenCode](/guides/opencode-neon-ai-gateway), [Aider](/guides/aider-neon-ai-gateway), [Continue CLI](/guides/continue-neon-ai-gateway), [Command Code](/guides/command-code-neon-ai-gateway), [Pi](/guides/pi-neon-ai-gateway), [Kimi Code CLI](/guides/kimi-code-neon-ai-gateway), [Deep Agents Code](/guides/deep-agents-cli-neon-ai-gateway), and [GitHub Copilot CLI](/guides/github-copilot-cli-neon-ai-gateway).

<NeedHelp/>
