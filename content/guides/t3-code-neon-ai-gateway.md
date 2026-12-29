---
title: Use T3 Code with Neon AI Gateway
subtitle: Run Codex and Claude Code threads in T3 Code through Neon AI Gateway's OpenAI Responses and Anthropic Messages endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T11:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[T3 Code](https://t3.codes) is an open-source control plane for coding agents that runs the Codex CLI and Claude Code on your machine, with one interface for their threads. T3 Code doesn't call models directly, so each agent reads its own settings and sends its own requests.

Codex sends GPT model requests to the gateway's [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and Claude Code sends Claude model requests to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup, and you can rotate or revoke the credential with the Neon CLI.

This guide shows how to point the Codex and Claude Code providers in T3 Code at the gateway. You'll also start a thread, choose a model, and run T3 Code on a server.

## Demo

The tabs below show T3 Code 0.1.17 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Providers"]}>

<TabItem>

**Session** shows a Codex thread on GPT-5.5 that writes `primes.mjs`, runs it with Node, and reports the output.

![T3 Code thread running a Codex primes task through Neon AI Gateway](https://cdn.neonapi.io/public/guides/t3-code-neon-ai-gateway/t3-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker in a Codex thread. The GPT models come from the model catalog that Codex reads, and the icons on the left switch between providers.

![T3 Code model picker listing GPT models from the Neon AI Gateway catalog](https://cdn.neonapi.io/public/guides/t3-code-neon-ai-gateway/t3-code-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Providers** shows Codex and Claude turned on for the `t3-code-neon` project. Claude reports a custom API endpoint when its settings point at the gateway base URL.

![T3 Code Settings Providers page with Codex and Claude enabled for the t3-code-neon project](https://cdn.neonapi.io/public/guides/t3-code-neon-ai-gateway/t3-code-neon-ai-gateway-providers.png)

</TabItem>

</Tabs>

## How T3 Code uses the gateway

T3 Code runs as a local server and starts Codex and Claude Code. Codex reads `~/.codex/config.toml` and Claude Code reads `~/.claude/settings.json`, so the gateway settings in those files apply to threads that T3 Code starts. Each agent sends its model requests to the gateway with its tool definitions. When the model asks for a shell command or a file edit, the agent runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/t3-code-neon-ai-gateway/t3-code-neon-ai-gateway-flow.svg" title="T3 Code on your machine starts the Codex CLI and Claude Code. Codex reads a Neon AI Gateway token from your keychain or a token file and sends GPT requests with its tools to the OpenAI Responses endpoint. Claude Code gets the token from an apiKeyHelper command and sends Claude requests to the Anthropic Messages endpoint. The gateway streams each reply back to the agent, which runs any shell command or file edit on your machine." />

## Prerequisites

- [T3 Code](https://t3.codes/download), installed with `curl -fsSL https://t3.codes/install.sh | sh`. The installer adds the `t3` command.
- The [Codex CLI](https://learn.chatgpt.com/docs/codex/cli), installed with `npm i -g @openai/codex`
- [Claude Code](https://code.claude.com/docs/en/overview), installed with `npm i -g @anthropic-ai/claude-code`
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

T3 Code needs at least one agent installed. This guide sends the agents' requests through the gateway, so you don't need a Codex or Claude subscription.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir t3-code-neon && cd t3-code-neon
neon link --project-name t3-code --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for T3 Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `t3-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name t3-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name t3-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for T3 Code lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           t3-code (polished-dew-64555077)
Branch            main (br-dawn-sunset-bo4qfgc3)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-dawn-sunset-bo4qfgc3-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Add `/openai/v1` to the end of `base_url` for Codex, and add `/anthropic` for Claude Code.

## Configure Codex for T3 Code

Follow [Create a model catalog for the gateway](/guides/codex-neon-ai-gateway#create-a-model-catalog-for-the-gateway) and [Configure Codex to use the gateway](/guides/codex-neon-ai-gateway#configure-codex-to-use-the-gateway) in the Codex guide. Use the `neon` provider and the `~/.codex/config.toml` file as written there.

T3 Code's Codex threads read the same `config.toml` as the Codex CLI. New threads pick up changes to that file without a T3 Code restart.

## Configure Claude Code for T3 Code

Follow [Configure Claude Code to use the gateway](/guides/claude-code-neon-ai-gateway#configure-claude-code-to-use-the-gateway) in the Claude Code guide. Put `apiKeyHelper` and `ANTHROPIC_BASE_URL` in `~/.claude/settings.json`, with the `base_url` from the previous step.

T3 Code runs Claude Code through its agent SDK, which reads the same settings file. According to T3 Code's [provider docs](https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md), you can also set endpoint overrides in the Claude provider's **Environment variables** setting, and mark secret values as sensitive. This guide uses the settings file instead, which the Claude Code guide explains.

## Turn on the providers for a project

Open **Settings**, then **Providers**, and under **Applying settings for**, choose the project, such as `t3-code-neon`. Turn on **Codex** and **Claude** for that project.

Providers are set per project. A thread in a project with Claude turned off can't start a Claude turn, even when Claude is on for other projects.

## Check the connection

Open a thread in the project, choose a GPT model from the model picker, and send this message:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

The thread writes `primes.mjs`, runs it, and replies with `2 3 5 7 11 13 17 19 23 29`, as shown in the [Session](#demo) tab. Repeat the check with a Claude model from the picker. Claude Code writes the file and replies with the same ten primes.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes             Created At
nak_live_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d  Default AI gateway credential      user            ai_gateway:invoke  2026-12-22T10:58:27Z
nak_live_9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b  t3-code                            user            ai_gateway:invoke  2026-12-22T11:02:14Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Agent in T3 Code | Endpoint                          |
| ------ | ---------------- | --------------------------------- |
| GPT    | Codex            | `/openai/v1` (OpenAI Responses)   |
| Claude | Claude Code      | `/anthropic` (Anthropic Messages) |

In a Codex thread, the model picker lists the GPT models from the catalog file that you created for Codex, and it also has a reasoning level control. For GPT-5.5, the control offers Low, Medium, High, and Extra High. Add an entry for another model by copying its ID from the model catalog. Take per-model values, such as the context window or cache prices, from [`neon.com/models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `t3-code` credential's token ID (`nak_live_...`) with `neon credentials list`, then rotate it and save the new token in the same place as before. Use the commands in [Rotate and revoke the credential](/guides/codex-neon-ai-gateway#rotate-and-revoke-the-credential) in the Codex guide.

A new thread on the running T3 Code server uses the new token, so you don't need to restart T3 Code.

To stop T3 Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next prompt in a thread fails with `unexpected status 401 Unauthorized: invalid or missing credential`, as described in [Troubleshooting](#troubleshooting).

</Steps>

## Run T3 Code on a server

Run `t3 serve` to start the T3 Code server, then open the web app it serves and enter a one-time pairing token. Run `t3 pair` to mint one. According to the CLI help, a token expires after five minutes by default.

To work on a project from the command line, add it to T3 Code, then start a thread with `t3 thread start`. The agent replies in the thread, and `--wait` prints the reply:

```bash filename="Terminal"
t3 project add ~/t3-code-neon
t3 thread start ~/t3-code-neon --provider codex --model gpt-5-5 --wait "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

The `--provider` value is the provider's instance ID: `codex` for Codex and `claudeAgent` for Claude.

## Use T3 Code without a T3 account

Local use doesn't need a T3 account. According to T3 Code's [remote access docs](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md), the phone app and other devices connect through T3 Connect, which needs a T3 account sign-in. This guide doesn't use T3 Connect.

## Usage limits

Each request to the gateway includes the agent's instructions, its tool definitions, and the conversation so far. A long thread can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Codex retries `429` responses on its own, as described in the Codex guide. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>unexpected status 401 Unauthorized: invalid or missing credential</summary>

The credential was revoked. The thread stops with `Thread ... stopped with status failed:` followed by this error. Run `neon credentials list -o yaml` and check the `revoked_at` field for the `t3-code` credential. If it's revoked, create a new credential as in [Create a credential for T3 Code](#create-a-credential-for-t3-code).

</details>

<details>
<summary>Provider instance "claudeAgent" is disabled for project PROJECT_ID.</summary>

The Claude provider is off for the project that the thread belongs to. Open **Settings**, then **Providers**, choose the project under **Applying settings for**, and turn on **Claude**.

</details>

For Claude Code errors that come from its settings, such as a failing `apiKeyHelper`, see [Troubleshooting](/guides/claude-code-neon-ai-gateway#troubleshooting) in the Claude Code guide.

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a T3 account to use T3 Code with the gateway?">
No. The web app asks for a one-time pairing token from `t3 pair`, which is the only sign-in for local use. A T3 account is only needed for T3 Connect, which the phone app and other devices use for remote access.
</FaqItem>

<FaqItem question="Does T3 Code use my ChatGPT or Claude subscription with this setup?">
No. Codex and Claude Code send their requests to the gateway with the Neon credential, so the requests don't use a ChatGPT plan or a Claude subscription. Usage is billed to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Does T3 Code support other agents with the gateway?">
T3 Code also runs other agents, such as OpenCode and Pi, according to its [README](https://github.com/pingdotgg/t3code#readme). This guide covers only Codex and Claude Code. The other agents need their own gateway configuration.
</FaqItem>

</Faq>

## Next steps

- To learn about streaming, web search, and which models need the endpoint, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- To learn about Claude prompt caching and the Anthropic-compatible endpoint, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To read T3 Code's own documentation, see the [user docs](https://github.com/pingdotgg/t3code/tree/main/docs/user) in its repository.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
