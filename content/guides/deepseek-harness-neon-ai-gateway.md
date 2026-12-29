---
title: Use DeepSeek Harness with Neon AI Gateway
subtitle: Add Neon AI Gateway to DeepSeek Harness as three providers, one per API protocol, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T14:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`) is DeepSeek AI's open-source agent harness. It runs a Web UI and a headless mode from one command, and it builds its model layer on the pi-ai library.

dsh reads its providers from a plugin patch file in its home directory. Each provider uses one API protocol, so [Neon AI Gateway](/docs/ai-gateway/overview) needs three providers. One serves Claude on the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). One serves GPT on the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). The third serves the other models on the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential covers all three providers. Neon bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway to dsh, pass the token through an environment variable, and check the connection in the Web UI and in headless mode. You'll also choose models and reasoning effort, route a subagent to a different model, and run dsh in scripts.

## Demo

The tabs below show DeepSeek Harness 0.3.0-rc.3 in the Web UI, running in a Linux container.

<Tabs labels={["Session", "Models", "Effort", "Approval"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![DeepSeek Harness Web UI on Claude Sonnet 5.5 writing and running primes.mjs through Neon AI Gateway](https://cdn.neonapi.io/public/guides/deepseek-harness-neon-ai-gateway/deepseek-harness-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker, with the models grouped under each provider's display name.

![DeepSeek Harness model picker listing Claude, GPT, and other models under Neon AI Gateway provider groups](https://cdn.neonapi.io/public/guides/deepseek-harness-neon-ai-gateway/deepseek-harness-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Effort** shows the **Effort** menu for Claude Sonnet 5.5. The menu appears for models that declare reasoning levels in the config.

![DeepSeek Harness Effort menu for Claude Sonnet 5.5 with Default, Low, Medium, High, Xhigh, and Max](https://cdn.neonapi.io/public/guides/deepseek-harness-neon-ai-gateway/deepseek-harness-neon-ai-gateway-effort.png)

</TabItem>

<TabItem>

**Approval** shows the approval card. The agent asked for full file access to write outside the workspace, and dsh waits for **Allow once** or **Reject**.

![DeepSeek Harness approval card asking to allow a write outside the workspace, with Reject and Allow once buttons](https://cdn.neonapi.io/public/guides/deepseek-harness-neon-ai-gateway/deepseek-harness-neon-ai-gateway-approval.png)

</TabItem>

</Tabs>

## How DeepSeek Harness uses the gateway

When dsh starts, it reads the token from the `NEON_AI_GATEWAY_TOKEN` environment variable. The shell function in the steps below sets that variable from your keychain or a token file. For each model request, dsh sends the messages and tool definitions to the endpoint of the provider that owns the model. When the model asks for a tool, such as a shell command or a file edit, dsh runs it on your machine and sends the result in the next request. The gateway receives only the model requests:

<InlineSvg src="/docs/guides/deepseek-harness-neon-ai-gateway/deepseek-harness-neon-ai-gateway-flow.svg" title="DeepSeek Harness on your machine reads a Neon AI Gateway token from the NEON_AI_GATEWAY_TOKEN environment variable, which a shell function sets from your keychain or a token file, and its providers in cordis.patch.yml. It sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and the other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, dsh runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Node.js](https://nodejs.org) 24.22.3 or later, or 26.13.1 or later. dsh's package sets this range in its `engines` field.
- [DeepSeek Harness](https://www.npmjs.com/package/@deepseek-ai/dsh), installed with `npm install -g @deepseek-ai/dsh`. Run `dsh --version` to check the version you have.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a folder, and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir dsh-neon && cd dsh-neon
neon link --project-name deepseek-harness --region-id aws-us-east-2
```

`neon link` creates a `.neon` file, and later commands read the project and branch from it. AI Gateway is enabled by default for new projects. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for DeepSeek Harness

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It works on the branch it was created for and on each branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `deepseek-harness` and save its token in the same command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name deepseek-harness -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name deepseek-harness -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

Rotating or revoking this credential doesn't change your other credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project and branch IDs, which appear in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           deepseek-harness (twilight-wildflower-29524405)
Branch            main (br-gentle-waterfall-bnqdonfp)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-gentle-waterfall-bnqdonfp-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Save the `base_url` value. The provider paths in the next step add `/anthropic`, `/openai/v1`, and `/v1` to it.

## Set the token variable for each run

dsh reads each provider's key from the environment variable that the provider names. The providers in this guide name `NEON_AI_GATEWAY_TOKEN`. Add a shell function that sets the variable from your keychain or token file, so each `dsh` run gets the current token.

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
dsh() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command dsh "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
dsh() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command dsh "$@"
}
```

</TabItem>

</Tabs>

Run `source` on the file, or open a new terminal. The function sets the variable only for that `dsh` process.

The variable doesn't reach the commands that dsh runs. dsh removes environment variables whose names contain `KEY`, `TOKEN`, `SECRET`, or `PASSWORD` from the environment of each shell command, so a command the model runs can't read the token.

## Configure DeepSeek Harness

dsh stores its files in `~/.dsh` by default. Set `DSH_HOME` to point at another directory. Each profile keeps its own patch file at `$DSH_HOME/profiles/<profile>/cordis.patch.yml`. The `web` profile runs the Web UI. The `headless` profile runs one task from the command line.

Create the profile folder, then save the following file as `~/.dsh/profiles/web/cordis.patch.yml`:

```bash filename="Terminal"
mkdir -p ~/.dsh/profiles/web
```

Copy it to `~/.dsh/profiles/headless/cordis.patch.yml` too if you want headless runs to use the same providers. The file contains no token, only the name of the variable:

```yaml filename="~/.dsh/profiles/web/cordis.patch.yml"
- id: llm-pi-ai
  config:
    providers:
      neon-claude:
        displayName: "Neon AI Gateway: Claude"
        apiKeyEnv: NEON_AI_GATEWAY_TOKEN
        api: anthropic-messages
        baseURL: https://br-gentle-waterfall-bnqdonfp-api.ai.c-10.us-east-2.aws.neon.tech/anthropic
        models:
          - id: claude-sonnet-5-5
            name: Claude Sonnet 5.5
            contextWindow: 1000000
            maxTokens: 128000
            reasoningEfforts:
              low: low
              medium: medium
              high: high
              xhigh: xhigh
              max: max
      neon-gpt:
        displayName: "Neon AI Gateway: GPT"
        apiKeyEnv: NEON_AI_GATEWAY_TOKEN
        api: openai-responses
        baseURL: https://br-gentle-waterfall-bnqdonfp-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1
        models:
          - id: gpt-6-1-sol
            name: GPT-6.1 Sol
            contextWindow: 1050000
            maxTokens: 128000
            reasoningEfforts:
              low: low
              medium: medium
              high: high
              xhigh: xhigh
              max: max
      neon-chat:
        displayName: "Neon AI Gateway: other models"
        apiKeyEnv: NEON_AI_GATEWAY_TOKEN
        api: openai-completions
        baseURL: https://br-gentle-waterfall-bnqdonfp-api.ai.c-10.us-east-2.aws.neon.tech/v1
        compat:
          supportsStore: false
        models:
          - id: kimi-k3
            name: Kimi K3
            contextWindow: 1048576
            maxTokens: 65536
- id: agent-default-model
  config:
    provider: neon-claude
    model: claude-sonnet-5-5
```

Replace the host in each `baseURL` with your branch's `base_url` host. Each entry in `models` adds one model to the picker. dsh doesn't read the catalog, so set `contextWindow` to the model's context window from the [model catalog](/docs/ai-gateway/overview#available-models), and `maxTokens` to its `limit.output` value in [`neon.com/models.json`](https://neon.com/models.json). The `compat.supportsStore` setting stops dsh from sending the `store` field on Chat Completions requests.

The `agent-default-model` entry sets the model that new sessions start on. Choosing a model in the picker saves it to this entry.

To add another model, copy its ID from the [model catalog](/docs/ai-gateway/overview#available-models) and add an entry under the provider for its family, as listed in [Choose a model](#choose-a-model).

## Check the connection

Start the Web UI in a project folder:

```bash filename="Terminal"
dsh web
```

dsh prints a local URL and opens it in your browser. Choose a workspace, and send this task on the default model, Claude Sonnet 5.5:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

dsh writes `primes.mjs`, runs it with `node`, and replies with the output, as in the [Session](#demo) tab. The Web UI asks before it runs a command that needs more access than the workspace allows, as in the [Approval](#demo) tab.

To run the same task without the Web UI, use the headless profile:

```bash filename="Terminal"
dsh --profile headless "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Headless mode prints the final reply to stdout and exits.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  deepseek-harness                   user            ai_gateway:invoke            2026-12-19T06:37:02Z
```

## Choose a model

Pick a model in the Web UI from the composer's model button. The picker groups models under each provider's `displayName`. To pick a model for one headless run, pass a patch file that names the model with `--patch`. A patch file is an overlay that dsh applies after the profile's own file:

```yaml filename="~/.dsh/overlays/gpt-sol.yml"
- id: agent-default-model
  config:
    provider: neon-gpt
    model: gpt-6-1-sol
```

```bash filename="Terminal"
dsh --profile headless --patch ~/.dsh/overlays/gpt-sol.yml "Reply with only the word: pong"
```

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | Provider      | Endpoint           |
| ------------------------------------------ | ------------- | ------------------ |
| Claude                                     | `neon-claude` | Anthropic Messages |
| GPT                                        | `neon-gpt`    | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `neon-chat`   | Chat Completions   |

Models with reasoning levels show an **Effort** row in the composer's model menu, as in the [Effort](#demo) tab. The levels come from the `reasoningEfforts` list in the config. When you pick a level, dsh sends it on the request as the endpoint's reasoning field. According to the [DeepSeek Harness docs](https://deepseek-harness.github.io/deepseek-harness/), a model without a `reasoningEfforts` list doesn't show the row.

## Rotate and revoke the credential

Rotating a credential replaces its token and keeps the token ID, `nak_live_...`. Find the ID for the `deepseek-harness` credential with `neon credentials list`. The list also includes revoked credentials, so if more than one is named `deepseek-harness`, use the one without a `revoked_at` field in `neon credentials list -o yaml`. Then rotate it and save the new token where the old one was:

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

The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of an incorrect token ID. After a rotation, the old token returns `401` at once. dsh reads the variable when a process starts, so a Web UI window that was already open or a headless run in progress keeps the old token. Restart dsh to use the new one.

To stop dsh from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, a headless run exits with code `1` and prints this error:

```text
dsh: AUTH: 401 {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

To connect again, create a new credential as in [Create a credential for DeepSeek Harness](#create-a-credential-for-deepseek-harness), and save its token in the same place.

</Steps>

## Run DeepSeek Harness in scripts and CI

Headless mode runs one task and exits. The answer goes to stdout, and diagnostics go to stderr. The headless profile disables dsh's saved credential store, so dsh reads the key only from the environment. On a CI runner, create a separate credential for each runner and store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`. Export the secret as that variable in the job, then run the task:

```bash filename="ci.sh"
dsh --profile headless --patch ./overlays/haiku.yml "Reply with only the word: pong"
```

`haiku.yml` is an overlay like the one in [Choose a model](#choose-a-model), with `claude-haiku-5-5` as the model. Add an entry for `claude-haiku-5-5` under `neon-claude` in the headless profile's patch file. Commit the overlay, not the token.

These flags change how a headless run works:

- `--json` writes newline-delimited events to stdout instead of the final answer. The first event, `session`, includes the session ID.
- `--session-id <id>` continues an earlier session. Pass the ID from the `session` event.
- `--permission-mode <preset>` picks a permission preset for the run. `danger-full-access` lets commands write outside the workspace without asking.

Exit code `0` means the task finished. A denied command doesn't change the exit code, so check the output of a task that writes files.

## Tool approvals

dsh runs commands in a sandbox. The default `workspace-write` preset lets commands write inside the workspace, and it asks before a command needs more access. In the Web UI, the approval card shows the command and the reason, and you choose **Allow once** or **Reject**, as in the [Approval](#demo) tab.

A headless run has no one to answer the prompt, so the request fails. The command's result shows this error:

```text
Error: sandbox escalation to "danger-full-access" requires approval, but no approval channel is available
```

Use `--permission-mode danger-full-access` only on a runner you can discard, because that preset runs commands without a sandbox.

## Run a subagent on another model

dsh's subagent tool starts a child agent with the parent's model unless its config names one. To send the child to a different provider, set `agentOptions` on the `tool-subagent` entry. Add this entry to the profile's patch file next to the providers:

```yaml filename="~/.dsh/profiles/headless/cordis.patch.yml (excerpt)"
- id: tool-subagent
  config:
    provider: spawn
    toolName: subagent
    agentOptions:
      provider: neon-chat
      model: gpt-oss-120b
```

The `neon-chat` provider also needs an entry for `gpt-oss-120b` in its `models` list. With this entry, the parent stays on Claude Sonnet 5.5, and the subagent's requests go to the Chat Completions endpoint.

## Usage limits

Each request includes dsh's system prompt, its tool definitions, and the conversation so far. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When the gateway returns `429`, dsh waits and retries the request. It uses the time in the `Retry-After` header when that time fits the retry policy, and it uses its own backoff otherwise. Each retry appears in the session log as an `llm/retry` event. The [llm-retry package reference](https://github.com/deepseek-ai/deepseek-harness/tree/main/packages/llm/llm-retry) describes the default retry policy. If the retries run out, the run ends with the gateway's message.

## Troubleshooting

<details>
<summary>dsh: MISSING_CREDENTIAL: llm-pi-ai: no credential for provider route</summary>

The `NEON_AI_GATEWAY_TOKEN` variable isn't set in the shell that started dsh. Open a new terminal after you add the shell function, or run the command through the function instead of calling the binary directly.

</details>

<details>
<summary>`dsh: AUTH: 401 {"error":{"message":"invalid or missing credential`</summary>

The token is revoked, or it's an old token from before a rotation. Run `neon credentials list -o yaml` and check that the `deepseek-harness` credential has no `revoked_at` field. If it's active, start dsh again so it reads the current token.

</details>

<details>
<summary>dsh: UNKNOWN_MODEL: pi-ai provider "neon-claude" has no configured model</summary>

The model you chose isn't in the provider's `models` list. Add the model under the provider for its endpoint, as in [Configure DeepSeek Harness](#configure-deepseek-harness), or choose a model from the list in the Web UI.

</details>

<details>
<summary>Error: sandbox escalation to "danger-full-access" requires approval</summary>

A headless run asked for more file access than the workspace allows, and no one could answer. Keep the task inside the workspace, or add `--permission-mode danger-full-access` for a runner you can discard, as in [Tool approvals](#tool-approvals).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does the picker show DeepSeek's own models?">
Not with this configuration. The picker lists the providers you configure. DeepSeek Harness has a DeepSeek provider of its own, which needs a DeepSeek API key, and this guide doesn't set one up. The [DeepSeek Harness docs](https://deepseek-harness.github.io/deepseek-harness/) cover that provider.
</FaqItem>

<FaqItem question="Where does the model I pick in the picker get saved?">
In the `agent-default-model` entry of the profile's `cordis.patch.yml`. New sessions start on that model. A session that has already started keeps the model it was created with.
</FaqItem>

</Faq>

## Next steps

- To learn about prompt caching and the Anthropic endpoint, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about reasoning and the models that need Responses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- For the full list of provider and profile settings, see the [DeepSeek Harness docs](https://deepseek-harness.github.io/deepseek-harness/).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
