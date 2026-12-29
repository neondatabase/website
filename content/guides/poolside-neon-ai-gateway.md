---
title: Use the Poolside Agent CLI with Neon AI Gateway
subtitle: Connect the Poolside Agent CLI (pool) to the Chat Completions endpoint of Neon AI Gateway and run Claude, GPT, Gemini, Kimi, GLM, and Grok models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T13:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

The [Poolside Agent CLI](https://docs.poolside.ai/cli/pool) is Poolside's coding agent for the terminal. You start it with the `pool` command, and it reads your code, edits files, and runs commands. It can also run as an [ACP](https://agentclientprotocol.com/) server inside editors, and as a non-interactive command for scripts.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), which pool can use in place of the Poolside API. Pool reads that base URL from an environment variable and sends its model requests there.

One Neon credential covers those requests. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure pool, check the connection, and choose a model. You'll also run pool in scripts and CI, and use it in editors through ACP.

## Demo

The tabs below show Poolside Agent CLI 1.0.16 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows pool writing `primes.mjs` with Claude Sonnet 5.5, running it with `node` after you approve each action, and reporting the output.

![Poolside Agent CLI writing primes.mjs with Claude Sonnet 5.5 through Neon AI Gateway, then reporting the first 10 primes](https://cdn.neonapi.io/public/guides/poolside-neon-ai-gateway/poolside-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker with Claude models from the gateway and `claude-sonnet-5-5` selected.

![Poolside Agent CLI model picker listing Claude models from Neon AI Gateway, with claude-sonnet-5-5 selected](https://cdn.neonapi.io/public/guides/poolside-neon-ai-gateway/poolside-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the prompt that pool opens before it writes a file in the default approval mode.

![Poolside Agent CLI asking to allow a write to primes.mjs, with options to allow once, accept edits for this session, or reject](https://cdn.neonapi.io/public/guides/poolside-neon-ai-gateway/poolside-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How the Poolside Agent CLI uses the gateway

Pool reads its endpoint from `POOLSIDE_STANDALONE_BASE_URL` and its token from `POOLSIDE_API_KEY`. A shell function sets the token from your keychain or a token file each time you run `pool`. Pool sends each model request, with its tool definitions, to the Chat Completions endpoint of your branch. When the model asks for a shell command or a file edit, pool runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/poolside-neon-ai-gateway/poolside-neon-ai-gateway-flow.svg" title="Poolside Agent CLI on your machine reads its endpoint from POOLSIDE_STANDALONE_BASE_URL. A shell function passes the Neon AI Gateway token from your keychain or a token file in POOLSIDE_API_KEY. Pool sends each model request with its tools to your branch's Chat Completions endpoint, and the gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, pool runs it on your machine and sends the output in the next request." />

## Prerequisites

- The [Poolside Agent CLI](https://docs.poolside.ai/cli/install), installed with `curl -fsSL https://downloads.poolside.ai/pool/install.sh | sh`. Run `pool --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir poolside-neon && cd poolside-neon
neon link --project-name poolside --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for pool

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `poolside` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name poolside -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name poolside -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for pool lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           poolside (winter-recipe-51961392)
Branch            main (br-silent-silence-bnwdsiwb)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-silent-silence-bnwdsiwb-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Pool needs the `/v1` path added to `base_url`. It appends `/chat/completions` to the URL you give it, so the base URL ends at `/v1`.

## Configure pool

Pool reads its endpoint, its token, and its default model from environment variables. Add the base URL and the model to your shell profile, and add a shell function that sets the token for each `pool` command. The function reads the token from the keychain or the token file, and `command pool` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
export POOLSIDE_STANDALONE_BASE_URL=https://br-silent-silence-bnwdsiwb-api.ai.c-10.us-east-2.aws.neon.tech/v1
export POOLSIDE_STANDALONE_MODEL=claude-sonnet-5-5

pool() {
  POOLSIDE_API_KEY="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command pool "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
export POOLSIDE_STANDALONE_BASE_URL=https://br-silent-silence-bnwdsiwb-api.ai.c-10.us-east-2.aws.neon.tech/v1
export POOLSIDE_STANDALONE_MODEL=claude-sonnet-5-5

pool() {
  POOLSIDE_API_KEY="$(cat ~/.neon-ai-gateway-token)" command pool "$@"
}
```

</TabItem>

</Tabs>

Replace the branch host in `POOLSIDE_STANDALONE_BASE_URL` with your own, and open a new shell so the function loads. Set `POOLSIDE_STANDALONE_MODEL` to a model ID from [Choose a model](#choose-a-model). Without it, pool uses `poolside/laguna-s-2.1` by default, which Neon AI Gateway doesn't serve.

Don't run `pool login` for this setup. Without a URL, it saves the key for Poolside's own API, so Poolside would get the Neon token. According to the [CLI reference](https://docs.poolside.ai/cli/cli-reference), setting `POOLSIDE_API_KEY` authenticates one invocation without saved credentials.

The shell commands that pool runs inherit `POOLSIDE_API_KEY` from its environment. Approve only the commands you recognize, and revoke the credential if you think it leaked.

## Check the connection

Run `pool` in a project folder. The banner shows `Connected to agent server` with the host of your branch, and the footer shows the model.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Pool asks before it writes `primes.mjs` and before it runs `node`. Select **Allow once** for each prompt, and pool replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  poolside                           user            ai_gateway:invoke            2026-12-22T13:10:01Z
```

## Choose a model

Set the default model with `POOLSIDE_STANDALONE_MODEL`. According to the [CLI reference](https://docs.poolside.ai/cli/cli-reference), `-m` overrides the model for one session, as in `pool -m gpt-5-5`. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models              | Example model ID                    | Endpoint               |
| ------------------- | ----------------------------------- | ---------------------- |
| Claude              | `claude-sonnet-5-5`                 | `/v1/chat/completions` |
| GPT                 | `gpt-5-5`                           | `/v1/chat/completions` |
| Gemini              | `gemini-3-8-flash`                  | `/v1/chat/completions` |
| Kimi, GLM, and Grok | `kimi-k3`, `glm-5-3`, or `grok-4-7` | `/v1/chat/completions` |

Some GPT versions don't work with pool's tool calls, so test a GPT version with the primes task before you rely on it. Take per-model values, such as context windows and output limits, from [`neon.com/models.json`](https://neon.com/models.json).

The model picker, which opens with `Alt+M`, also lists models that the gateway doesn't serve on Chat Completions, and choosing `gpt-5-5-pro` there fails with the error in [Troubleshooting](#troubleshooting).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `poolside` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `poolside`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `pool` session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
401 Unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication: encountered unexpected error
```

Exit the session, then start `pool` again in the same folder, and the shell function reads the new token when it starts.

To stop pool from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for pool](#create-a-credential-for-pool).

</Steps>

## Set the approval mode

Pool starts in the Always ask mode. Press `Shift+Tab` to cycle through the modes, or start pool with `--mode` to set one for the session:

| Mode         | Flag value     | Behavior                                                                         |
| ------------ | -------------- | -------------------------------------------------------------------------------- |
| Always ask   | `default`      | Prompts before tool actions that aren't already allowed.                         |
| Accept edits | `accept-edits` | Approves workspace file reads and writes, and still asks for shell commands.     |
| Auto         | `auto`         | Classifies each request by risk. It needs a classifier model in `settings.yaml`. |
| Allow all    | `always-allow` | Approves tool calls without asking.                                              |

You can find the mode descriptions in the [Poolside docs](https://docs.poolside.ai/permissions). Use Allow all only in a folder where you're comfortable with commands running without a prompt.

## Use pool in editors through ACP

`pool acp` runs pool as an [Agent Client Protocol](https://agentclientprotocol.com/) server over standard input and output, which is the process an ACP-compatible editor starts. You can find the editor setup in the [Poolside docs](https://docs.poolside.ai/tools/other-acp).

An editor starts the process with its own environment, so start the editor from a shell where `POOLSIDE_STANDALONE_BASE_URL`, `POOLSIDE_STANDALONE_MODEL`, and `POOLSIDE_API_KEY` are set.

## Add MCP servers

Pool connects to [Model Context Protocol](https://modelcontextprotocol.io/) servers and gives their tools to the model. Add a stdio server with `pool mcp add`, and list the configured servers with `pool mcp list`:

```bash filename="Terminal"
pool mcp add echo -- node ~/mcp/echo-server.mjs
pool mcp list
```

The model sees each tool with its server name in front, such as `echo__echo_phrase`. According to the [CLI reference](https://docs.poolside.ai/cli/cli-reference), `--transport http` and `--transport sse` add remote servers. According to the [Poolside docs](https://docs.poolside.ai/mcp-servers), pool keeps the servers under `mcp_servers` in your settings file.

## Run pool in scripts and CI

Use `pool exec` to run one prompt and exit. Add `--unsafe-auto-allow` so the run doesn't wait for approvals, along with `-o json` to get the output as newline-delimited JSON:

```bash filename="Terminal"
pool exec -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  -o json --unsafe-auto-allow
```

Without `--unsafe-auto-allow`, the first write stops the run with `approval required in non-interactive mode`. In the JSON output, `toolCall` and `toolCallResult` records show each action and its result.

The run exits with the codes below, as the [CLI reference](https://docs.poolside.ai/cli/cli-reference#exit-codes) lists them:

| Code  | Meaning                                                        |
| ----- | -------------------------------------------------------------- |
| `0`   | The task completed.                                            |
| `4`   | The agent ran but reported that it couldn't complete the task. |
| Other | An unexpected CLI or request error.                            |

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and set `POOLSIDE_STANDALONE_BASE_URL` and `POOLSIDE_STANDALONE_MODEL` in the job's environment. The script below passes the token only to the `pool exec` command:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
POOLSIDE_API_KEY="${NEON_AI_GATEWAY_TOKEN}" pool exec \
  -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  -o json --unsafe-auto-allow
```

## Usage limits

Each request includes the prompt, the tool results, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>400 Bad Request: unknown model "poolside/laguna-s-2.1": encountered unexpected error</summary>

Pool is using its default model because `POOLSIDE_STANDALONE_MODEL` isn't set in this shell. Add the variable to your shell profile, as in [Configure pool](#configure-pool), and open a new shell.

</details>

<details>
<summary>model "gpt-5-5-pro" is not available on the chat_completions endpoint</summary>

The gateway serves this model only on the Responses API, which pool doesn't use. Choose a model from [Choose a model](#choose-a-model).

</details>

<details>
<summary>approval required in non-interactive mode: encountered unexpected error</summary>

`pool exec` stopped at a tool action that needs approval. Add `--unsafe-auto-allow` to the command, as in [Run pool in scripts and CI](#run-pool-in-scripts-and-ci).

</details>

<details>
<summary>401 Unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication: encountered unexpected error</summary>

The token isn't an active credential. It may be revoked or rotated, or the shell function may have read an empty file. Run `neon credentials list -o yaml` and look for a `revoked_at` field on your `poolside` credential. Start a new `pool` session after you fix the token.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Poolside account or plan to use pool with Neon AI Gateway?">
No. The environment variables send the requests to your gateway branch, and pool doesn't need a Poolside login or create a credentials file when you use them.
</FaqItem>

<FaqItem question="Can I use Poolside's own models, such as laguna-s-2.1, through the gateway?">
No. The gateway doesn't serve that model ID, so pool returns a `400` error for it. Pick an ID from [Choose a model](#choose-a-model) instead.
</FaqItem>

<FaqItem question="Does pool use the Responses API or the Anthropic Messages API?">
No. When you set `POOLSIDE_STANDALONE_BASE_URL`, pool sends model requests to the Chat Completions endpoint only.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoint this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) reference.
- To learn about pool's commands, flags, and exit codes, see the [CLI reference](https://docs.poolside.ai/cli/cli-reference). To learn about its settings, see the [settings file reference](https://docs.poolside.ai/settings-file-reference).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
