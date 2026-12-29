---
title: Use Wave Terminal with Neon AI Gateway
subtitle: Connect Wave AI's modes to Neon AI Gateway's Anthropic Messages, Responses, and Chat Completions endpoints, and run Claude, GPT, and Kimi models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:20:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Wave Terminal](https://waveterm.dev/) is an open-source terminal with a built-in AI panel called Wave AI. It reads the output of a terminal block, reads and writes files with your approval, and answers questions about your workspace.

Wave AI reads its models from AI modes in a `waveai.json` file. Each mode names an API type, a model, and an endpoint URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). This guide sends Claude to Anthropic Messages, GPT to Responses and Chat Completions, and Kimi to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as Wave AI modes and read the key from an environment variable. You'll also ask Wave AI to write a file and read your terminal back, and you'll switch modes and manage the credential.

## Demo

The tabs below show Wave Terminal 0.14.5 running through the gateway on Linux.

<Tabs labels={["Session", "Picker", "Config"]}>

<TabItem>

**Session** shows Claude Sonnet 5.5 asking to write `primes.mjs`. After you approve the change, Wave AI reads the terminal, where `node primes.mjs` printed the first 10 primes, and lists them.

![Wave AI chat beside a terminal, showing Claude Sonnet 5.5 writing primes.mjs and then reading the terminal output back as the first 10 primes](https://cdn.neonapi.io/public/guides/wave-terminal-neon-ai-gateway/wave-terminal-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Picker** shows the mode menu with Claude Sonnet 5.5 as the current mode. The GPT-5.5 and Kimi K3 modes are listed as incompatible with this chat.

![Wave AI mode picker listing Claude Sonnet 5.5 as the current mode and GPT-5.5 (Responses), GPT-5.5 (Chat Completions), and Kimi K3 as incompatible modes](https://cdn.neonapi.io/public/guides/wave-terminal-neon-ai-gateway/wave-terminal-neon-ai-gateway-picker.png)

</TabItem>

<TabItem>

**Config** shows `waveai.json` open in an editor, with the Claude mode. The endpoint line is hidden in the screenshot, and the key is read from `NEON_AI_GATEWAY_TOKEN`.

![waveai.json open in an editor, showing the Claude Sonnet 5.5 mode with anthropic-messages as its API type and the key read from an environment variable](https://cdn.neonapi.io/public/guides/wave-terminal-neon-ai-gateway/wave-terminal-neon-ai-gateway-config.png)

</TabItem>

</Tabs>

## How Wave Terminal uses the gateway

When you send a message, Wave AI sends the conversation and its tool definitions to the endpoint of the selected mode. When the model calls a tool, Wave runs it on your machine. A file write waits for your approval first, and Wave sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/wave-terminal-neon-ai-gateway/wave-terminal-neon-ai-gateway-flow.svg" title="Flow diagram of Wave Terminal sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, and Chat Completions endpoints" />

## Prerequisites

- [Wave Terminal](https://waveterm.dev/), installed on your machine. The steps in this guide use the Linux build.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Create a folder, then link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
mkdir wave-terminal-neon && cd wave-terminal-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name wave-terminal --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Wave Terminal

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `wave-terminal`, and save its token to a file that only your user can read. The token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name wave-terminal -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The CLI's YAML output also includes a storage key. `TOKEN` takes only the `api_token` line, so the storage key stays out of the file.

A separate credential for Wave Terminal lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-little-feather-botfsc65-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

According to [Wave's AI modes docs](https://docs.waveterm.dev/waveai-modes), `ai:endpoint` takes the full endpoint URL, not the base URL. Add the path of the endpoint you want to `base_url`:

| API type in Wave AI  | Endpoint path            | Used for               |
| -------------------- | ------------------------ | ---------------------- |
| `anthropic-messages` | `/anthropic/v1/messages` | Claude                 |
| `openai-responses`   | `/openai/v1/responses`   | GPT                    |
| `openai-chat`        | `/v1/chat/completions`   | GPT, Kimi, and gpt-oss |

According to [Wave's AI modes docs](https://docs.waveterm.dev/waveai-modes), the API types are `openai-chat`, `openai-responses`, and `google-gemini`. The Claude mode uses `anthropic-messages`, which the docs don't list.

## Configure the Wave AI modes

Wave reads its AI modes from `waveai.json`, which the docs place in `~/.config/waveterm`. Create the file with one mode for each endpoint. Replace the base URL with your own from the previous step:

```json filename="~/.config/waveterm/waveai.json"
{
  "wave-claude-sonnet": {
    "display:name": "Claude Sonnet 5.5",
    "display:order": 1,
    "display:icon": "sparkles",
    "display:description": "Claude through Anthropic Messages",
    "ai:apitype": "anthropic-messages",
    "ai:model": "claude-sonnet-5-5",
    "ai:endpoint": "https://br-little-feather-botfsc65-api.ai.c-11.us-east-2.aws.neon.tech/anthropic/v1/messages",
    "ai:apitoken": "$ENV:NEON_AI_GATEWAY_TOKEN",
    "ai:thinkinglevel": "low",
    "ai:capabilities": [
      "tools",
      "images",
      "pdfs"
    ]
  },
  "wave-gpt-responses": {
    "display:name": "GPT-5.5 (Responses)",
    "display:order": 2,
    "display:icon": "sparkles",
    "display:description": "GPT through OpenAI Responses",
    "ai:apitype": "openai-responses",
    "ai:model": "gpt-5-5",
    "ai:endpoint": "https://br-little-feather-botfsc65-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1/responses",
    "ai:apitoken": "$ENV:NEON_AI_GATEWAY_TOKEN",
    "ai:capabilities": [
      "tools",
      "images"
    ]
  },
  "wave-gpt-chat": {
    "display:name": "GPT-5.5 (Chat Completions)",
    "display:order": 3,
    "display:icon": "server",
    "display:description": "GPT through Chat Completions",
    "ai:apitype": "openai-chat",
    "ai:model": "gpt-5-5",
    "ai:endpoint": "https://br-little-feather-botfsc65-api.ai.c-11.us-east-2.aws.neon.tech/v1/chat/completions",
    "ai:apitoken": "$ENV:NEON_AI_GATEWAY_TOKEN",
    "ai:capabilities": [
      "tools",
      "images"
    ]
  },
  "wave-kimi-chat": {
    "display:name": "Kimi K3 (Chat Completions)",
    "display:order": 4,
    "display:icon": "server",
    "display:description": "Kimi through Chat Completions",
    "ai:apitype": "openai-chat",
    "ai:model": "kimi-k3",
    "ai:endpoint": "https://br-little-feather-botfsc65-api.ai.c-11.us-east-2.aws.neon.tech/v1/chat/completions",
    "ai:apitoken": "$ENV:NEON_AI_GATEWAY_TOKEN",
    "ai:capabilities": [
      "tools",
      "images"
    ]
  }
}
```

The `"ai:apitoken"` value is a reference to an environment variable, not the key. Wave replaces `$ENV:NEON_AI_GATEWAY_TOKEN` with the variable's value, so the key stays out of the file. The `ai:capabilities` list tells Wave AI what a mode supports. The file and terminal tools need the `tools` entry, and each mode in this guide has it.

The Claude mode sets `ai:thinkinglevel` to `low`. Wave's default level is medium, and at that level Wave asks Claude for extended thinking. Claude Sonnet 5.5 rejects that request through the gateway, so set the level to `low`.

Wave can also read the key from `ai:apitoken`, a key typed into the file and stored in plain text, or from `ai:apitokensecretname`, a name in Wave's secret store. According to the [secrets docs](https://docs.waveterm.dev/secrets), that store is encrypted with the operating system's keychain. This guide uses the environment variable instead.

Next, create the settings file. It turns off telemetry, sets the default mode, and hides Wave's own cloud modes from the picker:

```json filename="~/.config/waveterm/settings.json"
{
  "telemetry:enabled": false,
  "waveai:defaultmode": "wave-claude-sonnet",
  "waveai:showcloudmodes": false
}
```

Wave adds more keys to this file when it starts, such as `autoupdate:channel`. Leave those keys in place.

## Start Wave with the token

Wave reads `$ENV:` values when it loads its config. Start it from a terminal that sets the variable from the token file. The command runs the binary that the `.deb` package installs:

```bash filename="Terminal"
NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" /opt/Wave/waveterm
```

The variable exists only for that Wave process.

## Check the connection

Wave AI can write files with your approval, and it can read the output of a terminal block. It has no tool that runs a command, so you run the command yourself and ask Wave AI to read the result.

Open the Wave AI panel with the AI button in the header. Turn on **Widget Context** so Wave AI can use its tools. Then send this prompt:

```text shouldWrap
Create primes.mjs in my home folder. It should print the first 10 prime numbers, one per line. Write the file with the file tool, then tell me it is saved.
```

Wave AI shows a `write_text_file` card with **Approve** and **Deny**, and a **Show Diff** link. Choose **Approve**. The model then replies that the file is saved.

In a terminal block, run the file from your home folder:

```bash filename="Terminal"
node primes.mjs
```

The terminal prints one prime per line, from 2 to 29. Then send this prompt in the same Wave AI chat:

```text shouldWrap
Read my terminal output and list the numbers that node printed. Reply with the list only.
```

Wave AI calls `term_get_scrollback`, which reads the terminal block's recent output, and replies with the list: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29. The first prompt makes the model call a file tool, and the second makes it call the terminal tool.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID        Name                               Principal Type  Scopes              Created At
nak_live_...    Default AI gateway credential      user            ai_gateway:invoke   2026-12-19T06:36:10Z
nak_live_...    wave-terminal                      user            ai_gateway:invoke   2026-12-28T22:01:40Z
```

The `Default AI gateway credential` row comes with the project. The `wave-terminal` row is the credential this guide created.

## Choose a mode

Open the mode menu at the top of the Wave AI panel to switch models. A chat keeps the model it started with, so choose **New Chat** or press Alt+K before you switch to a mode for another model.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models           | API type in `waveai.json`           | Endpoint                      |
| ---------------- | ----------------------------------- | ----------------------------- |
| Claude           | `anthropic-messages`                | Anthropic Messages            |
| GPT              | `openai-responses` or `openai-chat` | Responses or Chat Completions |
| Kimi and gpt-oss | `openai-chat`                       | Chat Completions              |

To add a model, copy one of the mode blocks, give it a new key, and set `ai:model` to the model ID from the catalog. Keep the endpoint and API type from the table. Output limits, reasoning levels, and cache-read prices come from [models.json](https://neon.com/models.json), not from this guide.

## Turn off telemetry

On first launch, Wave asks whether to send anonymous usage data. The `telemetry:enabled` key in the settings file sets the same choice. According to [Wave's telemetry docs](https://docs.waveterm.dev/telemetry), the usage data covers app and feature use, plus Wave AI details such as the model, provider, and token counts. The docs say prompts and responses aren't included.

This guide turns telemetry off. With telemetry off, Wave sends a request that records your choice, and then it stops sending usage events. Wave's own cloud modes need telemetry turned on, and `waveai:showcloudmodes` hides them from the picker. The modes in this guide send model requests only to the gateway.

According to the telemetry docs, Wave also sends a diagnostics ping at most once a day. Set the `WAVETERM_NOPING` environment variable to stop it.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `wave-terminal` token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token to the same file:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails. Wave reads the variable when it starts, so quit Wave and start it again with the command from [Start Wave with the token](#start-wave-with-the-token). Until you do, the chat shows a `401` error, which the [Troubleshooting](#troubleshooting) section lists.

To stop Wave AI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Wave Terminal](#create-a-credential-for-wave-terminal), save it to the token file, and start Wave again.

</Steps>

## Run Wave in scripts and CI

Wave Terminal is a desktop app, and Wave AI runs inside its window, so this guide doesn't set up a headless run. To check the gateway credential in a CI job, use a script that reads only the environment. The job sets `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` from its secrets:

```js filename="ci/check-gateway.mjs"
// Checks that the Neon AI Gateway accepts the credential in the environment.
// Reads NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN, sends one short chat request,
// and exits 0 on success or 1 with the gateway's error message.
const base = process.env.NEON_AI_GATEWAY_BASE_URL;
const token = process.env.NEON_AI_GATEWAY_TOKEN;
if (!base || !token) {
  console.error('Set NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN.');
  process.exit(2);
}
const res = await fetch(`${base}/v1/chat/completions`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
  body: JSON.stringify({
    model: 'gpt-5-5',
    max_completion_tokens: 20,
    messages: [{ role: 'user', content: 'Reply with the word ready.' }],
  }),
});
const body = await res.text();
if (res.ok) {
  console.log(`gateway check passed (HTTP ${res.status})`);
  process.exit(0);
}
let message = body.slice(0, 200);
try {
  message = JSON.parse(body).error?.message ?? message;
} catch {}
console.error(`gateway check failed (HTTP ${res.status}): ${message}`);
process.exit(1);
```

Run the script in the job, with the two variables set:

```bash filename="Terminal"
node ci/check-gateway.mjs
```

A valid credential prints `gateway check passed (HTTP 200)` and exits with `0`. A revoked or rotated-out credential prints the gateway's error and exits with `1`:

```text
gateway check failed (HTTP 401): invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

## Usage limits

Each chat request sends the conversation so far and the tool definitions, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Start a new chat for a new task.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>anthropic 401 Unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

Wave shows this error when the credential is revoked or Wave still holds the token from before a rotation. Run `neon credentials list -o yaml` and check the `wave-terminal` credential for a `revoked_at` field. If the credential is active, start Wave again from a terminal that sets `NEON_AI_GATEWAY_TOKEN` to the current token.

A mode with the `google-gemini` API type gets the same message from the gateway. Wave sends that type's key in an `x-goog-api-key` header, and the gateway returns `401` for that header alone. Use an `openai-chat` mode for Gemini, as this guide does.

</details>

<details>
<summary>anthropic 400 Bad Request: ai gateway upstream model rejected the request: messages.3.content.0.thinking.thinking: Field required</summary>

Claude Haiku 5.5 returns this error on the request that follows a tool call. Use Claude Sonnet 5.5 for the Claude mode.

</details>

<details>
<summary>ai gateway upstream model rejected the request: Requests ending with a model turn are not supported.</summary>

Gemini 3.8 Flash on Chat Completions returns this error partway through a task that calls several tools. Start a new chat for the task, or use Claude Sonnet 5.5, GPT-5.5, or Kimi K3 instead.

</details>

<details>
<summary>error getting linux storage backend: failed to get storage backend: encryption is not available</summary>

Wave shows this error when you run `wsh secret set` on Linux without a keyring service. Use the environment variable, as this guide does.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Wave account to use Wave AI with Neon AI Gateway?">
No. The modes in this guide send requests to the gateway with your Neon credential, and none of the steps asks you to sign in to Wave.
</FaqItem>

<FaqItem question="Does Wave send my prompts to Wave's servers?">
Wave sends each model request to the endpoint in your mode, which is the gateway in this guide. According to [Wave's telemetry docs](https://docs.waveterm.dev/telemetry), prompts and responses aren't part of the usage data.
</FaqItem>

<FaqItem question="Why can't Wave AI run my commands?">
The tools in this Wave build read the terminal output, read, edit, and delete files, and navigate web widgets. None of them runs a command, so you run the command in the terminal and ask Wave AI to read the output.
</FaqItem>

<FaqItem question="Why does the Claude mode use a different API type from GPT and Kimi?">
Claude uses the Anthropic Messages endpoint, and Wave's API type for it is `anthropic-messages`. The GPT and Kimi modes use the OpenAI-compatible types, `openai-responses` and `openai-chat`.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Wave's AI modes and telemetry settings, see the [Wave AI modes](https://docs.waveterm.dev/waveai-modes) and [Telemetry](https://docs.waveterm.dev/telemetry) docs.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
