---
title: Use Junie CLI with Neon AI Gateway
subtitle: Connect Junie CLI to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Kimi, GLM, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T18:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Junie CLI](https://junie.jetbrains.com/docs/junie-cli.html) is JetBrains' terminal coding agent. You start it with the `junie` command, and it reads its models from profile files that you write yourself.

Each profile is a JSON file in the `models` folder of Junie's home directory. A profile names a model, the full endpoint URL, and the API type. The API type tells Junie which request format to use. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). With one profile per model, Claude uses Anthropic Messages, GPT uses Responses, and Kimi, GLM, and Grok use Chat Completions.

One Neon credential covers all three. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to write the profiles, start Junie on a profile, and check the connection. You'll also switch models in a session, run Junie in scripts, and choose how Junie asks for approval.

## Demo

The tabs below show Junie CLI 26.12.2 running through the gateway on Linux:

<Tabs labels={["Session", "Models", "Approval", "Switch"]}>

<TabItem>

**Session** shows Junie on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![Junie CLI task result for primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/junie-neon-ai-gateway/junie-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker on the Custom tab, with the profiles from the `models` folder and the Claude Sonnet 5.5 profile selected.

![Junie CLI model picker on the Custom tab listing Claude Haiku 5.5, Claude Sonnet 5.5, GPT-6.1 Sol, Kimi K3, and GLM 5.3](https://cdn.neonapi.io/public/guides/junie-neon-ai-gateway/junie-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approval** shows Junie asking before it runs `node primes.mjs`. The prompt offers **Allow once**, **Deny**, and a reason field.

![Junie CLI asking for approval to run node primes.mjs, with Allow once and Deny options](https://cdn.neonapi.io/public/guides/junie-neon-ai-gateway/junie-neon-ai-gateway-approval.png)

</TabItem>

<TabItem>

**Switch** shows `/model` changing the session from Claude Sonnet 5.5 to GPT-6.1 Sol, and the next task answering from GPT-6.1 Sol through the Responses endpoint.

![Junie CLI after switching from Claude Sonnet 5.5 to GPT-6.1 Sol, answering a question about the primes output](https://cdn.neonapi.io/public/guides/junie-neon-ai-gateway/junie-neon-ai-gateway-switch.png)

</TabItem>

</Tabs>

## How Junie uses the gateway

When Junie loads a profile, it resolves the `${NEON_AI_GATEWAY_TOKEN}` reference from the environment. A shell function sets that variable from your keychain or a token file each time you run `junie`. For each model request, Junie sends the request and its tool definitions to the `baseUrl` in the profile. When the model asks for a tool, like a shell command or a file edit, Junie runs it on your machine and sends the result in the next request. Your commands never reach the gateway, which only receives model requests:

<InlineSvg src="/docs/guides/junie-neon-ai-gateway/junie-neon-ai-gateway-flow.svg" title="Junie CLI on your machine reads model profiles from the models folder in JUNIE_HOME. Each profile takes the Neon AI Gateway token from an environment variable, which your keychain or a token file sets before Junie starts. Junie sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Kimi, GLM, and Grok models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Junie runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Junie CLI](https://junie.jetbrains.com/docs/junie-cli.html), installed with `curl -fsSL https://junie.jetbrains.com/install.sh | bash`. Run `junie --version` to check the version you have. JetBrains also documents a Homebrew formula (`brew tap JetBrains/junie` and `brew install junie`) and an npm package (`npm install -g @jetbrains/junie`).
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir junie-neon && cd junie-neon
neon link --project-name junie --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Junie

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `junie` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name junie -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name junie -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

Rotating or revoking this credential doesn't change your other credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           junie (misty-truth-28662195)
Branch            main (br-ancient-salad-bnlxg86e)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-ancient-salad-bnlxg86e-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each profile needs the full endpoint URL. Add the path for the API type to the `base_url`:

| API type           | Profile `baseUrl`                     | Junie sends requests to  |
| ------------------ | ------------------------------------- | ------------------------ |
| `Anthropic`        | `base_url` + `/anthropic/v1/messages` | `/anthropic/v1/messages` |
| `OpenAIResponses`  | `base_url` + `/openai/v1/responses`   | `/openai/v1/responses`   |
| `OpenAICompletion` | `base_url` + `/v1/chat/completions`   | `/v1/chat/completions`   |

Junie uses the `baseUrl` as written. It doesn't add a path.

## Set the token in your shell

Junie reads `${NEON_AI_GATEWAY_TOKEN}` from its environment when it loads a profile, so the token stays out of the profile files. Add a function that sets the variable for each `junie` command.

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
junie() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command junie "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
junie() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command junie "$@"
}
```

</TabItem>

</Tabs>

Run `source ~/.zshrc` or `source ~/.bashrc`, or open a new terminal. Junie reads the variable when it starts, so a session that's already running keeps the token it started with.

Commands that Junie runs inherit `NEON_AI_GATEWAY_TOKEN`, so `env` prints the token. Approve only the commands you recognize, and use a separate credential for Junie so you can revoke it without affecting your other tools.

## Configure Junie

Junie keeps its profiles in `~/.junie/models` by default. Set `JUNIE_HOME` to use another home directory. Create the folder, then save one profile for each model you want. The file name without `.json` is the profile name, so `neon-claude-sonnet-5-5.json` is selected with `custom:neon-claude-sonnet-5-5`.

```bash filename="Terminal"
mkdir -p ~/.junie/models
```

This profile uses the Anthropic Messages endpoint for Claude:

```json filename="~/.junie/models/neon-claude-sonnet-5-5.json"
{
  "id": "claude-sonnet-5-5",
  "displayName": "Claude Sonnet 5.5",
  "providerName": "Neon",
  "baseUrl": "https://br-ancient-salad-bnlxg86e-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1/messages",
  "apiType": "Anthropic",
  "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
  "maxContextLength": 1000000
}
```

This profile uses the Responses endpoint for GPT. It declares `efforts`, because Junie offers only `none` for a profile whose model ID it doesn't recognize, according to [Custom LLMs](https://junie.jetbrains.com/docs/custom-llm-models.html):

```json filename="~/.junie/models/neon-gpt-6-1-sol.json"
{
  "id": "gpt-6-1-sol",
  "displayName": "GPT-6.1 Sol",
  "providerName": "Neon",
  "baseUrl": "https://br-ancient-salad-bnlxg86e-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1/responses",
  "apiType": "OpenAIResponses",
  "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
  "maxContextLength": 1050000,
  "efforts": ["low", "medium", "high", "xhigh", "max"],
  "defaultEffort": "medium"
}
```

This profile uses Chat Completions for Kimi K3. Use the same shape for GLM and Grok models, with their IDs from the [model catalog](/docs/ai-gateway/overview#available-models):

```json filename="~/.junie/models/neon-kimi-k3.json"
{
  "id": "kimi-k3",
  "displayName": "Kimi K3",
  "providerName": "Neon",
  "baseUrl": "https://br-ancient-salad-bnlxg86e-api.ai.c-10.us-east-2.aws.neon.tech/v1/chat/completions",
  "apiType": "OpenAICompletion",
  "apiKey": "${NEON_AI_GATEWAY_TOKEN}",
  "maxContextLength": 1048576
}
```

In these profiles:

- `id` is the model ID that the gateway expects, and `displayName` is the name in the `/model` picker.
- `baseUrl` is the full endpoint URL. `apiType` sets the request format, and it's one of `Anthropic`, `OpenAIResponses`, `OpenAICompletion`, or `Google`.
- `apiKey` reads the token from `NEON_AI_GATEWAY_TOKEN`, so you can commit the file.
- `providerName` appears as a label in the prompt footer, for example `Neon`. It doesn't group the models in the picker.
- `maxContextLength` tells Junie how much context the model accepts, so it knows when to summarize the conversation.

Start Junie in a project directory with the profile:

```bash filename="Terminal"
junie --model custom:neon-claude-sonnet-5-5
```

To pick a profile after Junie starts, run `/model`. The **Custom** tab lists your profiles after the built-in tabs.

## Check the connection

Start Junie in the project directory and give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Junie writes `primes.mjs`, then asks before it runs `node primes.mjs`. Select **Allow once**, as in the [Approval](#demo) tab. Junie then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  junie                              user            ai_gateway:invoke            2026-12-19T06:37:12Z
```

## Choose a model

Pick a profile with `/model` during a session, or start Junie on one with `--model custom:<profile-name>`. The `JUNIE_MODEL` environment variable does the same. These model families work with tool calls through the gateway with the profiles above. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models) into a profile's `id`:

| Models              | Profile API type   | Endpoint           |
| ------------------- | ------------------ | ------------------ |
| Claude              | `Anthropic`        | Anthropic Messages |
| GPT                 | `OpenAIResponses`  | OpenAI Responses   |
| Kimi, GLM, and Grok | `OpenAICompletion` | Chat Completions   |

Set the reasoning effort in `/model` during a session, or with `--effort <level>` and `JUNIE_EFFORT` when you start Junie. Junie accepts only the levels in the profile's `efforts` list. If you set something else, it fails with an error that lists the supported levels. Claude profiles use the levels that Junie knows for the model, so they don't need an `efforts` list.

Junie shows `$0.00` for custom profiles. The gateway bills each request to your prepaid balance at the provider's list price.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `junie` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `junie`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before:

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

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. A Junie session that's already open keeps the old token. Its next prompt stops with `The task was stopped due to an error. Try again.` Quit that session and start Junie again.

To stop Junie from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, a new headless run exits with code `1` and prints the error in the `errors` field of its JSON output. To connect again, create a new credential as in [Create a credential for Junie](#create-a-credential-for-junie).

</Steps>

## Approve commands

Junie asks before it runs a terminal command or edits a file outside the project. The prompt offers **Allow once**, **Deny**, and a reason field, as in the [Approval](#demo) tab. Junie's docs describe three approval modes. A new install starts in Auto mode, and `node primes.mjs` still asks for approval in that mode. Press `Alt+B` to cycle through the modes, and the footer shows the current mode:

- **Off** asks before each sensitive action that isn't on the allowlist.
- **Auto** approves the commands that Junie's safety check considers safe, and asks for the rest.
- **On** runs sensitive actions without asking.

According to Junie's docs, choosing **Always allow** adds a command to the allowlist in `~/.junie/allowlist.json`. Junie then runs it without asking in later sessions.

## Run Junie in scripts and CI

Pass a prompt as the positional argument, and set `--output-format json` to get one JSON object on standard output:

```bash filename="Terminal"
junie --model custom:neon-claude-sonnet-5-5 --output-format json "Reply with only the word: pong"
```

The object has a `result` field with the reply. It also has a `changes` list with the files the run created or edited, a `llmUsage` list, and an `errors` list. Use `--output-format json-stream` to get one object per line, with `"type":"session"`, `"type":"step"`, and a final `"type":"result"` line. Add `--json-output-file <path>` to write the JSON to a file instead of standard output.

A headless run exits with code `1` when a gateway or profile error stops the run. It can exit with code `0` when it reaches a step limit or when the `errors` list has a message, so check the `errors` field in your script. Use `--max-steps <n>` to limit the number of agent steps. Use `--allowed-tools <list>` to limit the tools the agent may use.

Headless runs don't stop for approval. Without `--brave`, Junie runs in Auto mode. According to Junie's docs, Auto mode approves the terminal commands its safety check considers safe. Auto mode can run commands such as `rm -rf` without asking, so run headless tasks on a runner that you can discard.

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, commit the profile to the repository, and point Junie at the folder with `--model-location`:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
junie --skip-update-check --model-location ci/models \
  --model custom:neon-claude-sonnet-5-5 --output-format json \
  "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Commit the profile as `ci/models/neon-claude-sonnet-5-5.json` with the same content as the Claude profile above. Run the script with `NEON_AI_GATEWAY_TOKEN` in the job's environment, so the profile can resolve it. Use `--skip-update-check` on runners so that Junie doesn't check for updates at startup.

JetBrains also documents a GitHub Action, [`JetBrains/junie-github-action`](https://github.com/JetBrains/junie-github-action), for CI.

## Usage limits

Each request includes Junie's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When a request gets a `429`, Junie waits for the time in the `retry-after` header and retries. If the limit doesn't clear after its retries, Junie stops the run. A headless run then exits with code `1` and prints this message in `errors`: `The model provider is not available right now: it is overloaded or keeps rejecting requests.`

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Failed to load custom model profile 'custom:neon-claude-sonnet-5-5': Environment variable 'NEON_AI_GATEWAY_TOKEN' referenced in the model profile is not set. Set it before starting Junie, or replace the `${NEON_AI_GATEWAY_TOKEN}` reference with a literal value.</summary>

The shell function from [Set the token in your shell](#set-the-token-in-your-shell) isn't loaded in this terminal. Run `source ~/.zshrc` or open a new terminal, then start Junie again. Junie stops before it sends a request.

</details>

<details>
<summary>Anthropic: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The gateway rejected the token. It's revoked, or it was rotated after Junie started. Run `neon credentials list -o yaml` to check for a `revoked_at` field on the `junie` credential. If the credential is active, start Junie again so it reads the current token, and check that `~/.neon-ai-gateway-token` isn't empty.

</details>

<details>
<summary>Effort 'low' is not supported for model 'custom:neon-gpt-6-1-sol'. Supported efforts: none</summary>

The profile doesn't declare the effort level you asked for. Add the level to the `efforts` list in the profile, as the GPT profile in [Configure Junie](#configure-junie) does, and set `defaultEffort` to one of them.

</details>

<details>
<summary>The model provider is not available right now: it is overloaded or keeps rejecting requests.</summary>

Junie retried the request, and the gateway kept returning `429`. Run the task again later, or choose another model with `/model`. The full message continues with `Try again in a few minutes or switch to another model.`

</details>

<details>
<summary>The run reached its step limit before finishing the task</summary>

The run stopped at the `--max-steps` value before it finished. Raise the limit, or split the task into smaller prompts. The JSON output lists this message in `errors`, and a headless run can still exit with code `0`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a JetBrains account or a Junie subscription?">
No, for the custom profiles in this guide. The TUI and headless runs start on a custom profile without a JetBrains sign-in or a Junie API key. The `/model` picker's **Defaults** tab, which uses JetBrains AI models, is separate and needs a JetBrains AI subscription.
</FaqItem>

<FaqItem question="Does Claude cache prompts through the gateway?">
Yes. Claude caches prompts through the Anthropic Messages endpoint, so later requests in a session read most of their input from the cache. Junie uses `Anthropic` as the API type for the Claude profiles for this reason.
</FaqItem>

<FaqItem question="What happens to the code Junie sends to the gateway?">
Junie sends your prompts and the contents of the files it reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Can I use these profiles in JetBrains IDEs?">
According to JetBrains, the Junie plugin for JetBrains IDEs is retiring, and Junie moves into JetBrains Air. See the [Junie site](https://junie.jetbrains.com/) for the current status. This guide doesn't cover the IDE route.
</FaqItem>

</Faq>

## Next steps

- To learn about prompt caching and the Anthropic endpoint, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about reasoning and the models that need Responses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- For more settings, like profiles, approvals, and MCP servers, see Junie's [documentation](https://junie.jetbrains.com/docs/junie-cli.html).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
