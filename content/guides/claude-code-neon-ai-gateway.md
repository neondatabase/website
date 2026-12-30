---
title: Use Claude Code with Neon AI Gateway
subtitle: Connect Claude Code to Neon AI Gateway's Anthropic Messages endpoint and run Fable, Opus, Sonnet, and Haiku with one Neon credential, without an Anthropic API key or a Claude subscription.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-10T00:00:00.000Z'
updatedOn: '2026-12-29T19:40:56.003Z'
---

Claude Code can use your Claude subscription or an Anthropic API key. [Neon AI Gateway](/docs/ai-gateway/overview) gives you an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for each branch of your project, so Claude Code can send requests to it with a Neon credential instead.

The same credential works for every Claude model in the model catalog. You pay for that usage out of your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, without any Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to save the credential in your keychain or a token file and configure Claude Code to use the gateway. You'll also test the connection and select models.

## Demo

The tabs below show Claude Code 2.1.340 running through the gateway:

<Tabs labels={["Session", "Status", "Models", "More models"]}>

<TabItem>

**Session** shows Claude Code writing and running a script on Opus 5.5. The header says `API Usage Billing` because the requests are billed per token, here from your Neon balance, and not from a Claude subscription.

![Claude Code creating and running primes.mjs on Opus 5.5 through Neon AI Gateway](/docs/guides/claude-code-neon-ai-gateway/claude-code-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Status** shows the credential source, `apiKeyHelper`, and the gateway's Anthropic base URL for the branch.

![Claude Code /status showing apiKeyHelper and the Neon AI Gateway base URL](/docs/guides/claude-code-neon-ai-gateway/claude-code-neon-ai-gateway-status.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with Claude Code's default model roles.

![Claude Code /model picker listing Opus 5.5, Fable 5.2, Sonnet 5.5, and Haiku 5.5](/docs/guides/claude-code-neon-ai-gateway/claude-code-neon-ai-gateway-model.png)

</TabItem>

<TabItem>

**More models** shows the same picker with gateway model discovery turned on. Claude Code adds the gateway's other Claude models, such as Opus 4.8, labeled `From gateway`.

![Claude Code /model picker with models labeled From gateway](/docs/guides/claude-code-neon-ai-gateway/claude-code-neon-ai-gateway-model-discovery.png)

</TabItem>

</Tabs>

## How Claude Code uses the gateway

Claude Code gets the token by running the `apiKeyHelper` command in its settings file, which reads the token from your keychain or a token file. It sends each model request with its tool definitions to the gateway's Anthropic Messages endpoint, and the gateway streams the reply back from the Claude model. When the model asks for a tool, like a shell command or a file edit, Claude Code runs it on your machine and sends the output in the next request:

<InlineSvg src="/docs/guides/claude-code-neon-ai-gateway/claude-code-neon-ai-gateway-flow.svg" title="Claude Code on your machine reads the gateway base URL and an apiKeyHelper command from settings.json. The command prints the Neon AI Gateway token from your keychain or a token file. Claude Code sends each model request with its tools to /anthropic/v1/messages on your branch's gateway host, which routes Fable, Opus, Sonnet, and Haiku requests to the model and streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Claude Code runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Claude Code](https://code.claude.com/docs/en/setup) installed
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir claude-code-neon && cd claude-code-neon
neon link --project-name claude-code --region-id aws-us-east-2 --no-env-pull
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. `--no-env-pull` keeps your Postgres connection strings out of this folder, where Claude Code runs; this guide doesn't need them. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link --no-env-pull` and choose it.

## Create a credential for Claude Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `claude-code` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name claude-code -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name claude-code -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, readable only by your user.

</TabItem>

</Tabs>

It doesn't have access to Object Storage or Neon Functions, and it's not connected to the credentials that your apps use, so you can revoke or rotate it without affecting them.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           claude-code (old-dew-56403941)
Branch            main (br-divine-art-be75gln2)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-divine-art-be75gln2-api.ai.c-9.us-east-2.aws.neon.tech"
}
```

Claude Code's base URL is `base_url` with `/anthropic` at the end. Don't add `/v1`, because Claude Code adds `/v1/messages` to the base URL.

## Configure Claude Code to use the gateway

Put `apiKeyHelper` and `ANTHROPIC_BASE_URL` in your user settings file, `~/.claude/settings.json`, with your own `base_url`. If you already have a settings file, add these keys to it.

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "security find-generic-password -a \"$USER\" -s neon-ai-gateway -w",
  "env": {
    "ANTHROPIC_BASE_URL": "https://br-divine-art-be75gln2-api.ai.c-9.us-east-2.aws.neon.tech/anthropic"
  }
}
```

</TabItem>

<TabItem>

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "cat ~/.neon-ai-gateway-token",
  "env": {
    "ANTHROPIC_BASE_URL": "https://br-divine-art-be75gln2-api.ai.c-9.us-east-2.aws.neon.tech/anthropic"
  }
}
```

</TabItem>

</Tabs>

In the settings above:

- `apiKeyHelper` is a command that prints the token. Claude Code sends its output in both the `Authorization: Bearer` and `X-Api-Key` headers, and the gateway accepts either. Claude Code caches the token for five minutes and runs the command again when a request fails with `401` or `403`.
- `ANTHROPIC_BASE_URL` sends every model request to the gateway's Anthropic Messages endpoint instead of `api.anthropic.com`.

You could set the token in the `env` block as `ANTHROPIC_AUTH_TOKEN`, but it would be stored in plain text in `settings.json` and passed to all subprocesses Claude Code starts. The [Claude Code settings reference](https://code.claude.com/docs/en/settings-reference#apikeyhelper) recommends `apiKeyHelper` for API credentials.

If you're logged in to Claude Code with a Claude subscription, you don't need to log out first, because per the Claude Code docs, `apiKeyHelper` takes [precedence](https://code.claude.com/docs/en/authentication#authentication-precedence) over a subscription login. If you have an `ANTHROPIC_AUTH_TOKEN` exported in your shell, it overrides the token from `apiKeyHelper` and all requests will fail. Unset it before continuing. If `ANTHROPIC_API_KEY` is exported, Claude Code will prompt you at startup about using it. Select **No**.

## Check the connection

In any project directory, start `claude`. Claude Code should start without asking you to log in. The header should show `Opus 5.5 · API Usage Billing`. In `/status`, `Auth token` and `API key` should both show `apiKeyHelper` and `Anthropic base URL` should be your gateway URL, as shown in the [Status](#demo) tab.

Then give it a task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Claude Code writes the file, runs it, and replies with `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`, as in the [Session](#demo) tab. To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name         Principal Type  Scopes             Created At
nak_live_0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f  claude-code  user            ai_gateway:invoke  2026-12-09T19:02:11Z
```

## Choose a model

Claude Code's model roles, `opus` (the default), `sonnet`, `haiku`, and `fable`, map to the matching Claude models in the [model catalog](/docs/ai-gateway/overview#available-models) without any model settings.

You can switch models with `/model` during a session, or start with `claude --model sonnet`. Input and output prices per token in the `/model` picker match the prices in the catalog.

For the gateway's other Claude models, such as older versions, you have three options:

- Pass the model ID directly, for example `claude --model claude-opus-4-8`.
- Turn on gateway model discovery, so `/model` lists them, as in the [More models](#demo) tab. Claude Code reads the list from the gateway's `/v1/models` endpoint:

  ```json filename="~/.claude/settings.json"
  {
    "env": {
      "CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY": "1"
    }
  }
  ```

- Map a role to another model, for example `"ANTHROPIC_DEFAULT_OPUS_MODEL": "claude-opus-4-8"` in the `env` block, so the `opus` role uses Opus 4.8. `ANTHROPIC_DEFAULT_SONNET_MODEL`, `ANTHROPIC_DEFAULT_HAIKU_MODEL`, and `ANTHROPIC_DEFAULT_FABLE_MODEL` work the same way. If a later Claude Code version defaults to a model the gateway doesn't serve yet, requests fail with `API Error: 400 unknown model`, and you can use this to pin a model that it does.

The endpoint supports the models listed in [Anthropic Messages API](/docs/ai-gateway/anthropic-messages#supported-models). Running `claude --model gpt-5-5` returns `API Error: 400 model "gpt-5-5" is not available on the anthropic_messages endpoint`.

File edits and shell commands, subagents, the WebSearch and WebFetch tools, image reading, and prompt caching also work through the gateway. Prompt caching is on by default, so later requests read the repeated part of each prompt from the cache. Cache reads cost less than input without caching.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `claude-code` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials. If more than one is named `claude-code`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

Running sessions continue to work. When they send the next request, they use the old token from cache, get a `401`, and run `apiKeyHelper` again to retry with the new token.

To stop Claude Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Later requests make Claude Code retry, then fail with `Not logged in · Please run /login`. Press `Esc` to stop the retries. To connect to the gateway again, create a new credential as described in [Create a credential for Claude Code](#create-a-credential-for-claude-code).

</Steps>

## Run Claude Code in scripts and CI

On a machine without a keychain, such as a CI runner, set the two variables in the environment instead of `settings.json`. Create a separate credential for each runner, store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`, and pass it as `ANTHROPIC_AUTH_TOKEN`:

```bash filename="Terminal"
export ANTHROPIC_BASE_URL="https://br-divine-art-be75gln2-api.ai.c-9.us-east-2.aws.neon.tech/anthropic"
export ANTHROPIC_AUTH_TOKEN="$NEON_AI_GATEWAY_TOKEN"
claude -p "Reply with only the word: pong"
```

```text
pong
```

Since Claude Code doesn't prompt for permissions in `-p` mode, you should pass `--allowedTools` to specify the tools it can use. Put the prompt first, since `--allowedTools` takes several values: `claude -p "Fix the failing test" --allowedTools 'Read,Edit,Bash(npm test)'`.

## Usage limits

Each request from Claude Code includes the system prompt, tool definitions, and the conversation so far, so a long session with Fable or Opus can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). If a request exceeds a limit, Claude Code shows an `API error · retrying` message and retries. The retry goes through once the minute resets.

## Troubleshooting

<details>
<summary>There's an issue with the selected model (claude-opus-5-5)</summary>

The base URL is incorrect. It should end with `/anthropic` and not include `/v1`.

</details>

<details>
<summary>API Error: 400 unknown model "claude-opus-9-9"</summary>

The gateway doesn't serve that model ID. Use an ID from the [model catalog](/docs/ai-gateway/overview#available-models), or [map the role](#choose-a-model) to one.

</details>

<details>
<summary>Not logged in · Please run /login</summary>

If Claude Code showed `401 invalid or missing credential` and retried before this error, then the credential is revoked or the token that Claude Code is sending is not a valid AI Gateway token. Running `/login` won't help. Run `neon credentials list -o yaml` and check `revoked_at`. Also make sure that your `apiKeyHelper` command outputs an `nt_live_` token if you run it from a terminal.

</details>

<details>
<summary>Your apiKeyHelper script is failing</summary>

The command returned an error or no output. This can happen if the token file or keychain item doesn't exist. `/status` shows the error output from the command.

</details>

<details>
<summary>Invalid API key · Fix external API key</summary>

You have an `ANTHROPIC_AUTH_TOKEN` exported in your shell. Claude Code will use that instead of the token from `apiKeyHelper`. Unset it or start Claude Code using `env -u ANTHROPIC_AUTH_TOKEN claude`.

</details>

<details>
<summary>Both apiKeyHelper and ANTHROPIC_API_KEY set · auth may not work as expected</summary>

You selected **Yes** when Claude Code prompted about an `ANTHROPIC_API_KEY` that was exported. Requests still work, because the gateway gets the token from the `Authorization` header. To get rid of the message, unset `ANTHROPIC_API_KEY` or disable **Use custom API key** in `/config`.

</details>

<details>
<summary>API error · retrying</summary>

If there's no other error message, this might be a [usage limit](#usage-limits) error.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic API key or a Claude subscription to use Claude Code with Neon AI Gateway?">
No. Claude Code uses a Neon credential with the `ai_gateway:invoke` scope to authenticate to the gateway, and usage is billed to your Neon AI Gateway prepaid balance. You do need AI Gateway credits, but you can purchase them on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Can I keep using my Claude subscription for some sessions?">
Yes. Use a separate Claude Code configuration directory for your gateway setup. Instead of `~/.claude/settings.json`, put your `apiKeyHelper` and `ANTHROPIC_BASE_URL` settings in `~/.claude-neon/settings.json`, and run `CLAUDE_CONFIG_DIR=~/.claude-neon claude` for those sessions. Your subscription login will still work with regular `claude`. The Claude Code docs have instructions for [logging in with multiple accounts](https://code.claude.com/docs/en/authentication#log-in-with-multiple-accounts).
</FaqItem>

<FaqItem question="Which Claude models can Claude Code use through the gateway?">
All Claude models in the [model catalog](/docs/ai-gateway/overview#available-models). GPT, Gemini, and open-weight models are not available on the Anthropic Messages endpoint, so Claude Code can't use them.
</FaqItem>

<FaqItem question="Does this work in the Claude Code extension for VS Code?">
According to the [Claude Code docs](https://code.claude.com/docs/en/authentication#credential-management), `apiKeyHelper`, `ANTHROPIC_API_KEY`, and `ANTHROPIC_AUTH_TOKEN` work with the CLI and the tools that use it, like the VS Code extension, GitHub Actions, and the Agent SDK. The Claude Desktop app and Claude Code on the web don't use them.
</FaqItem>

<FaqItem question="What happens to the code Claude Code sends to the gateway?">
Claude Code sends your prompts and the contents of any files it reads as part of each request. For information on what Databricks and Anthropic might store, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about headers, prompt caching, and extended thinking, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To give Claude Code access to your Neon projects, set up the [Neon MCP Server](/guides/claude-code-mcp-neon).
- To run several Claude Code subagents at once, each on its own Neon branch, see [Claude Code subagents in parallel](/guides/isolated-subagents-neon-branching).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
