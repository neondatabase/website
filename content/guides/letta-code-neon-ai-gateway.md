---
title: Use Letta Code with Neon AI Gateway
subtitle: Connect Letta Code's local backend to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints and run Claude, GPT, Gemini, Kimi, GLM, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T08:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Letta Code](https://github.com/letta-ai/letta-code) is a terminal coding agent from Letta. Its agents keep memory across sessions, and you start it with the `letta` command. The local backend stores agents and their memory on your machine, so you don't need a Letta Cloud account.

Letta Code reads providers from its built-in connections and from provider mods in `~/.letta/mods`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project three endpoints: an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). A mod registers one provider for each endpoint, so each model family uses the endpoint that suits it.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the provider mod, set the gateway URL and token, and choose models. You'll also look at where agents and memory are stored, run Letta Code in scripts and CI, and use its subagents.

## Demo

The tabs below show Letta Code 0.34.105 running through the gateway on Linux.

<Tabs labels={["Session", "GPT", "Memory"]}>

<TabItem>

**Session** shows Letta Code on Claude Haiku 5.5 writing `primes.mjs`, running it with `node`, and reporting the output.

![Letta Code session on Claude Haiku 5.5 creating and running primes.mjs through Neon AI Gateway](https://cdn.neonapi.io/public/guides/letta-code-neon-ai-gateway/letta-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**GPT** shows a session on GPT-5.5 through the OpenAI Responses endpoint, writing `primes.mjs`, running it with `node`, and reporting the output.

![Letta Code session on GPT-5.5 creating and running primes.mjs through Neon AI Gateway, with the header showing gpt-5-5](https://cdn.neonapi.io/public/guides/letta-code-neon-ai-gateway/letta-code-neon-ai-gateway-gpt.png)

</TabItem>

<TabItem>

**Memory** shows a second session on the same agent, which resumes the conversation and answers from the memory that the first session saved.

![Letta Code resumed session on Claude Haiku 5.5 answering Teal to the question about the favorite color saved in an earlier session](https://cdn.neonapi.io/public/guides/letta-code-neon-ai-gateway/letta-code-neon-ai-gateway-memory.png)

</TabItem>

</Tabs>

## How Letta Code uses the gateway

Letta Code runs the agent loop on your machine. It sends each model request with the tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, Letta Code runs it locally and sends the result in the next request. The gateway only receives model requests, and it streams the replies back to Letta Code:

<InlineSvg src="/docs/guides/letta-code-neon-ai-gateway/letta-code-neon-ai-gateway-flow.svg" title="Letta Code on your machine loads a provider mod that reads the Neon AI Gateway URL and token from environment variables. It sends Claude requests with tools to your branch's gateway host at /anthropic/v1/messages, GPT requests to /openai/v1/responses, and the other models to /v1/chat/completions. The gateway streams each reply back. When the reply is a tool call, Letta Code runs the tool on your machine and sends the output in the next request." />

## Prerequisites

- [Letta Code](https://github.com/letta-ai/letta-code), installed with `npm install -g @letta-ai/letta-code`. Run `letta --version` to check the installed version. The package supports Node.js 22.23.4 or later on the 22 line, 24.22.1 or later on the 24 line, and 26.15.1 or later on the 26 line.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir letta-code-neon && cd letta-code-neon
neon link --project-name letta-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Letta Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `letta-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name letta-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name letta-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Letta Code lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           letta-code (empty-thunder-07606843)
Branch            main (br-aged-hill-bojlp5vo)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-aged-hill-bojlp5vo-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

The mod in the next step adds the path of each endpoint to `base_url`:

| API                | Path the mod adds | Letta Code sends requests to |
| ------------------ | ----------------- | ---------------------------- |
| Anthropic Messages | `/anthropic`      | `/anthropic/v1/messages`     |
| OpenAI Responses   | `/openai/v1`      | `/openai/v1/responses`       |
| Chat Completions   | `/v1`             | `/v1/chat/completions`       |

## Add the provider mod

Letta Code loads the mod files in `~/.letta/mods` at startup. Save the following as `~/.letta/mods/neon-gateway.ts`. It registers three providers, `neon-claude`, `neon-gpt`, and `neon-chat`, and reads the gateway URL and token from two environment variables:

```ts filename="~/.letta/mods/neon-gateway.ts"
// ~/.letta/mods/neon-gateway.ts
// Registers three providers for Neon AI Gateway. Set NEON_AI_GATEWAY_URL to your branch's
// gateway URL and NEON_AI_GATEWAY_TOKEN to your credential before you start Letta Code.
export default function activate(letta) {
  if (!letta.capabilities.providers) return;

  const gatewayURL = process.env.NEON_AI_GATEWAY_URL;
  if (!gatewayURL) return;
  const base = gatewayURL.replace(/\/+$/, "");
  const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  // Doesn't send the store field on Chat Completions.
  const chatCompat = { supportsStore: false };

  letta.providers.register("neon-chat", {
    name: "Neon Chat Completions",
    api: "openai-completions",
    baseUrl: `${base}/v1`,
    apiKey: "NEON_AI_GATEWAY_TOKEN",
    authHeader: true,
    connect: false,
    models: [
      { id: "gemini-3-8-flash", name: "Gemini 3.8 Flash", reasoning: false, input: ["text"], cost, contextWindow: 1048576, maxTokens: 65536, compat: chatCompat },
      { id: "kimi-k3", name: "Kimi K3", reasoning: false, input: ["text"], cost, contextWindow: 1048576, maxTokens: 65536, compat: chatCompat },
      { id: "glm-5-3", name: "GLM 5.3", reasoning: false, input: ["text"], cost, contextWindow: 1048576, maxTokens: 131072, compat: chatCompat },
      { id: "grok-4-7", name: "Grok 4.7", reasoning: false, input: ["text"], cost, contextWindow: 500000, maxTokens: 524288, compat: chatCompat },
      { id: "qwen35-122b-a10b", name: "Qwen 3.5 122B", reasoning: false, input: ["text"], cost, contextWindow: 262144, maxTokens: 25000, compat: chatCompat },
    ],
  });

  letta.providers.register("neon-gpt", {
    name: "Neon GPT Responses",
    api: "openai-responses",
    baseUrl: `${base}/openai/v1`,
    apiKey: "NEON_AI_GATEWAY_TOKEN",
    authHeader: true,
    connect: false,
    models: [
      { id: "gpt-5-5", name: "GPT-5.5", reasoning: true, input: ["text"], cost, contextWindow: 1050000, maxTokens: 128000 },
      // GPT-6.1 Sol has no "off" level, so map "off" to "low".
      { id: "gpt-6-1-sol", name: "GPT-6.1 Sol", reasoning: true, input: ["text"], cost, contextWindow: 1050000, maxTokens: 128000, thinkingLevelMap: { off: "low" } },
    ],
  });

  letta.providers.register("neon-claude", {
    name: "Neon Claude Messages",
    api: "anthropic-messages",
    baseUrl: `${base}/anthropic`,
    apiKey: "NEON_AI_GATEWAY_TOKEN",
    authHeader: false,
    connect: false,
    models: [
      // Turns off extended thinking for Claude.
      { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", reasoning: false, input: ["text"], cost, contextWindow: 200000, maxTokens: 64000 },
      { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", reasoning: false, input: ["text"], cost, contextWindow: 1000000, maxTokens: 128000 },
      { id: "claude-opus-5-5", name: "Claude Opus 5.5", reasoning: false, input: ["text"], cost, contextWindow: 1000000, maxTokens: 128000 },
    ],
  });
}
```

Each provider has `connect: false`, so Letta Code doesn't show it in `/connect`. The mod reads the URL and token when Letta Code starts, so you set them in the shell that starts `letta`.

Next, add a shell function to `~/.zshrc` or `~/.bashrc`. It reads the token from the keychain or the token file, and it sets the gateway URL to the `base_url` from the previous step:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
letta() {
  NEON_AI_GATEWAY_URL="https://br-aged-hill-bojlp5vo-api.ai.c-11.us-east-2.aws.neon.tech" \
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command letta "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
letta() {
  NEON_AI_GATEWAY_URL="https://br-aged-hill-bojlp5vo-api.ai.c-11.us-east-2.aws.neon.tech" \
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command letta "$@"
}
```

</TabItem>

</Tabs>

Replace the URL with your branch's `base_url`, and then open a new shell so the function loads. Keep `NEON_AI_GATEWAY_TOKEN` out of your repository and out of shared shell profiles.

## Set the local backend

Set the local backend as the default. Letta Code then creates agents on your machine, and it doesn't ask you to sign in to Letta Cloud:

```bash filename="Terminal"
letta backend local
```

The command saves the setting in `~/.letta/settings.json`. Add `--backend local` to a single command to use local mode without changing the saved setting.

## Check the connection

Start Letta Code in a project folder:

```bash filename="Terminal"
letta
```

Letta Code opens a new agent. If the agent isn't on one of the Neon models, select one with `/model`, then give it this task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

The reply gives the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  letta-code                         user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Choose a model

Run `/model` in a session to pick a model. Letta Code lists the models from the Neon providers next to the built-in ones. To start with a model, pass its handle with `-m`, as in `letta -m neon-claude/claude-sonnet-5-5`.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                    | Handle prefix  | Endpoint           |
| ------------------------- | -------------- | ------------------ |
| Claude                    | `neon-claude/` | Anthropic Messages |
| GPT                       | `neon-gpt/`    | OpenAI Responses   |
| Gemini                    | `neon-chat/`   | Chat Completions   |
| Kimi, GLM, Qwen, and Grok | `neon-chat/`   | Chat Completions   |

The handle is the provider name, a slash, and the model ID, such as `neon-chat/kimi-k3`. For the Claude models, the mod sets `reasoning: false`, so they run without extended thinking in Letta Code. To add a model, add an entry to the `models` list of the matching provider with the model ID from the catalog. Then take its context window and output limit from [`models.json`](https://neon.com/models.json). Models that take a reasoning level, such as GPT-5.5, open a reasoning picker after you select them in `/model`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `letta-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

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

A session that's already running keeps the old token, so start a new `letta` session after you rotate.

To stop Letta Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After you revoke the credential, the next request fails with `401` and the message `invalid or missing credential`. To connect again, create a new credential as in [Create a credential for Letta Code](#create-a-credential-for-letta-code) and then start a new `letta` session.

</Steps>

## Memory and agents

Letta Code stores each agent in `~/.letta/lc-local-backend`, or in the folder that `LETTA_LOCAL_BACKEND_DIR` sets. That folder holds three things:

- `agents/` has one JSON file for each agent's settings.
- `conversations/` has the message history for each conversation.
- `memfs/<agent-id>/memory/` has the agent's memory as Markdown files, such as `human.md` and `persona.md`, in a Git repository.

Memory outlives a session, and Letta Code commits each memory change to the Git repository in `memfs`, so you can read the history with `git log` in that folder. Start a new process with `-a <agent-id>` to continue the same agent, and it reads its memory from those files. To find an agent ID, run `letta agents list`.

Agents are local to the machine that created them, and Letta Code doesn't copy them to another computer.

## Run Letta Code in scripts and CI

`letta -p` runs one prompt, prints the result, and exits. Pass the backend and model explicitly, and add `--yolo` so tool calls run without an approval prompt:

```bash filename="Terminal"
letta -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --backend local -m neon-claude/claude-sonnet-5-5 --new-agent --yolo --output-format text
```

Use `--yolo` only on a runner you can discard.

`--output-format` accepts `text`, `json`, and `stream-json`, and the `json` format prints one object with the `result`, the `agent_id`, the `conversation_id`, and token `usage`. For a later run on the same agent, use `--agent <agent-id>`.

In a CI job, copy the mod file to `~/.letta/mods/` on the runner, set `NEON_AI_GATEWAY_URL` and `NEON_AI_GATEWAY_TOKEN` from the job's secrets, and run the command above. You don't need a `/connect` step, because the mod reads both values from the environment.

## Subagents

Letta Code has an `Agent` tool that starts a subagent, which runs in parallel with its parent, and Letta Code sends the parent a notification when the subagent finishes. The `general-purpose` type works on a task with the file and shell tools, while the `fork` type starts with the parent's conversation history and `recall` searches past conversations.

Use `SendAgentMessage` to send a message to a running subagent, and `TaskStop` to stop one. To read a subagent's full conversation, run `letta messages list --agent <agent-id> --conversation <conversation-id>`.

## Usage limits

Each request includes Letta Code's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Unknown model "&lt;id&gt;" for provider "neon-chat". Choose an available model with /model.</summary>

The model ID after the slash isn't one that the mod registers. Copy the ID from the model catalog, add it to the `models` list of the matching provider in `~/.letta/mods/neon-gateway.ts`, and start a new session.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Letta Cloud account to use Letta Code with Neon AI Gateway?">
No. With `letta backend local`, Letta Code keeps agents on your machine and calls the providers that the mod registers. The `/login` command stays in the menu, but you don't have to run it.
</FaqItem>

<FaqItem question="Does Letta Code need a Letta server or database?">
No. The local backend runs inside the `letta` process and stores its files in `~/.letta/lc-local-backend`, and you don't run a separate server.
</FaqItem>

<FaqItem question="Why use a provider mod instead of /connect?">
The mod registers the gateway's model IDs under one provider for each endpoint and turns off the `store` field on Chat Completions requests. It also reads the token from the environment, so the token isn't saved in Letta Code's provider file.
</FaqItem>

<FaqItem question="Why do the Claude models run without thinking?">
The mod sets `reasoning: false` on the Claude models, so Letta Code doesn't send the thinking field. They still answer, and they call tools as usual.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Letta Code's commands, headless flags, and memory, see the [Letta Code documentation](https://docs.letta.com/letta-code).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
