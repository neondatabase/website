---
title: Use fast-agent with Neon AI Gateway
subtitle: Connect fast-agent to the Anthropic, OpenAI Responses, Gemini, and Chat Completions endpoints of Neon AI Gateway, and run Claude, GPT, Gemini, and open models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T14:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[fast-agent](https://github.com/evalstate/fast-agent) is an open-source framework and command-line tool for agents that use MCP servers, with support for many model providers. You start an interactive session with the `fast-agent` command. With shell access enabled, the agent can read your code, edit files, and run commands.

fast-agent chooses a provider from the prefix of each model string, such as `anthropic.claude-sonnet-5-5`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch four endpoints: [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Gemini](/docs/ai-gateway/gemini), and [Chat Completions](/docs/ai-gateway/chat-completions). In this guide, Claude goes to the first endpoint, GPT to the second, Gemini to the third, and the other model families to the fourth.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure fast-agent for each endpoint, check the connection, and choose a model. You'll also run fast-agent headless, attach an MCP server, define an agent in Python, and use fast-agent in an editor through ACP.

## Demo

The tabs below show fast-agent 0.10.86 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Tools"]}>

<TabItem>

**Session** shows fast-agent on Claude Sonnet 5.5 creating `primes.mjs` with its edit tool, running it with `node` through its shell tool, and reporting the output.

![fast-agent creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/fast-agent-neon-ai-gateway/fast-agent-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` panel for the session, with the selected model and its reasoning setting.

![fast-agent /model panel listing anthropic.claude-sonnet-5-5 as the selected model with reasoning disabled](https://cdn.neonapi.io/public/guides/fast-agent-neon-ai-gateway/fast-agent-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Tools** shows the time server from `--servers time`, and Claude calling its `get_current_time` tool to answer a question about the time in Tokyo.

![fast-agent calling the get_current_time tool of the time MCP server and reporting the time in Tokyo](https://cdn.neonapi.io/public/guides/fast-agent-neon-ai-gateway/fast-agent-neon-ai-gateway-tools.png)

</TabItem>

</Tabs>

## How fast-agent uses the gateway

fast-agent reads each provider's base URL from `fast-agent.yaml` and its key from `fast-agent.secrets.yaml`, both in a `.fast-agent` folder. A shell function sets the `NEON_AI_GATEWAY_TOKEN` variable from your keychain or a token file. The function runs each time you start fast-agent, and the secrets file reads that variable. fast-agent sends each model request, with its tool definitions, to the endpoint for that model's provider. When the model asks for a shell command, a file edit, or an MCP tool, fast-agent runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/fast-agent-neon-ai-gateway/fast-agent-neon-ai-gateway-flow.svg" title="fast-agent on your machine reads its base URLs from fast-agent.yaml and its key from the NEON_AI_GATEWAY_TOKEN variable. Claude goes to the Anthropic Messages endpoint, GPT to OpenAI Responses, Gemini to the Gemini endpoint, and open models to Chat Completions, all on your branch's gateway host. Tool calls and MCP tools run on your machine, and the gateway streams each model reply back." />

## Prerequisites

- [fast-agent](https://github.com/evalstate/fast-agent), installed with `uv tool install fast-agent-mcp`. It needs Python 3.12 or later and [uv](https://docs.astral.sh/uv/). Run `fast-agent --version` to check the installed version.
- [Node.js](https://nodejs.org/), for the `node` command that the example task runs.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir fast-agent-neon && cd fast-agent-neon
neon link --project-name fast-agent --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for fast-agent

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `fast-agent` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name fast-agent -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name fast-agent -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for fast-agent lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           fast-agent (morning-queen-26285007)
Branch            main (br-wandering-scene-bod7nji3)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-wandering-scene-bod7nji3-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

fast-agent needs a different path for each endpoint. Add these paths to `base_url` in the configuration that follows: `/anthropic` for Claude, `/openai/v1` for GPT, `/gemini` for Gemini, and `/v1` for the open models.

## Configure fast-agent

fast-agent reads its settings from a `.fast-agent` folder in the project. Create the folder, then save this file as `.fast-agent/fast-agent.yaml`, with your own branch host in each `base_url`:

```yaml filename=".fast-agent/fast-agent.yaml"
default_model: "anthropic.claude-sonnet-5-5"

anthropic:
  base_url: "https://br-wandering-scene-bod7nji3-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
  reasoning: "off"

generic:
  base_url: "https://br-wandering-scene-bod7nji3-api.ai.c-11.us-east-2.aws.neon.tech/v1"

responses:
  base_url: "https://br-wandering-scene-bod7nji3-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1"
  transport: "sse"

google:
  base_url: "https://br-wandering-scene-bod7nji3-api.ai.c-11.us-east-2.aws.neon.tech/gemini"
```

In the file above:

- `default_model` sets the model that new sessions start on.
- Each provider key sends its requests to the path in `base_url`. For `anthropic`, fast-agent adds `/v1/messages` to the path.
- `reasoning: "off"` turns off thinking for the Claude models on the `anthropic` provider.
- `transport: "sse"` sends the OpenAI Responses requests over server-sent events, so fast-agent doesn't try a websocket connection first.

Next, save the key in `.fast-agent/fast-agent.secrets.yaml`, which refers to the `NEON_AI_GATEWAY_TOKEN` variable and keeps the token out of both files:

```yaml filename=".fast-agent/fast-agent.secrets.yaml"
anthropic:
  api_key: "${NEON_AI_GATEWAY_TOKEN}"

generic:
  api_key: "${NEON_AI_GATEWAY_TOKEN}"

responses:
  api_key: "${NEON_AI_GATEWAY_TOKEN}"

google:
  api_key: "${NEON_AI_GATEWAY_TOKEN}"
  default_headers:
    Authorization: "Bearer ${NEON_AI_GATEWAY_TOKEN}"
```

Because the Google provider sends its key in the `x-goog-api-key` header, `default_headers` also sends the token as an `Authorization` header, which the gateway reads.

Add a shell function that sets the variable each time you run `fast-agent`. The function reads the token from the keychain or the token file, and `command fast-agent` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
fast-agent() {
  NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command fast-agent "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
fast-agent() {
  NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)" command fast-agent "$@"
}
```

</TabItem>

</Tabs>

Open a new shell so the function loads.

## Check the connection

Run `fast-agent check` in the project folder. It lists each provider and where its key comes from.

```bash filename="Terminal"
fast-agent check
```

Then start a session with shell access by using `-x`, and give it a task, like this one:

```bash filename="Terminal"
fast-agent go -x
```

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

fast-agent writes `primes.mjs`, runs it with `node`, and replies with the first 10 primes, from 2 to 29, as shown in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  fast-agent                         user            ai_gateway:invoke            2026-12-22T16:37:56Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Provider    | Endpoint               |
| ----------------------------------------- | ----------- | ---------------------- |
| Claude                                    | `anthropic` | Anthropic Messages     |
| GPT                                       | `responses` | OpenAI Responses       |
| Gemini                                    | `google`    | Gemini generateContent |
| Kimi, GLM, Qwen, Grok, gpt-oss, and Llama | `generic`   | Chat Completions       |

Only some Claude versions work through the `anthropic` provider in this setup, and reasoning stays off for them. Test a Claude version before you rely on it.

The model string is the provider key, a dot, and the model ID, as in `generic.kimi-k3`. Set the model with `default_model` in `fast-agent.yaml`, with `--model` on the command line, or with `/model` in a session. To start on another model, pass its string with `--model`:

```bash filename="Terminal"
fast-agent go -x --model google.gemini-3-8-flash
```

To use another model in the same family, change the ID after the provider key. Keep the provider key that matches the family, because each provider sends its requests to its own endpoint.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `fast-agent` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `fast-agent`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A fast-agent session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
AuthenticationError: Error code: 401 - {'error': {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

Exit that session, then start `fast-agent go -x` again in the same folder, and the shell function reads the new token when it starts.

To stop fast-agent from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for fast-agent](#create-a-credential-for-fast-agent).

</Steps>

## Use the interactive session

Run `fast-agent go` to open an interactive session. Add `-x` (also written `--shell`) to enable the shell tool that runs commands, along with the file tools for reading and editing files. In the Session tab, the shell command runs without an approval prompt, so use `-x` only in a folder you trust.

Type `/model` in a session to open the panel for the model you're using.

## Attach MCP servers

A server can attach to one run with `--servers`, which enables servers defined in `fast-agent.yaml`. The example below uses the time server from the `mcp-server-time` package, which you install as a uv tool:

```bash filename="Terminal"
uv tool install mcp-server-time
```

Add this block to `.fast-agent/fast-agent.yaml`:

```yaml filename=".fast-agent/fast-agent.yaml"
mcp:
  servers:
    time:
      transport: "stdio"
      command: "mcp-server-time"
      args: ["--local-timezone=UTC"]
```

fast-agent starts the server from your PATH, so the `mcp-server-time` command must resolve there. Start a session with the server attached as shown below:

```bash filename="Terminal"
fast-agent go -x --servers time
```

Then ask a question that needs the tool. This prompt works:

```text shouldWrap
What time is it in Tokyo? Use the time tool and tell me the time and the timezone you used.
```

The model calls the server's `get_current_time` tool through the gateway and answers with the result, as shown in the [Tools](#demo) tab.

## Define an agent in Python

fast-agent also defines agents in Python. The `@fast.agent` decorator declares an agent with its model string, and `fast.run()` starts the agents. This file sends one question to an agent that uses an open model through Chat Completions:

```python filename="agent.py"
import asyncio

from fast_agent import FastAgent

fast = FastAgent("Gateway agent")


@fast.agent(
    "gateway_writer",
    instruction="Answer in one short sentence.",
    model="generic.kimi-k3",
)
async def main() -> None:
    async with fast.run() as agent:
        reply = await agent.gateway_writer.send("What is a prime number?")
        print(reply)


if __name__ == "__main__":
    asyncio.run(main())
```

The shell function wraps only `fast-agent`, so set the variable in the shell before you run the file:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

</TabItem>

<TabItem>

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)"
```

</TabItem>

</Tabs>

Then run it from the project folder, so it reads the same `.fast-agent` configuration:

```bash filename="Terminal"
uv run --with fast-agent-mcp python agent.py
```

## Run fast-agent in scripts and CI

Pass a prompt with `--message`, or `-m`, and fast-agent runs that one turn and exits. `--results` saves the conversation to a JSON file:

```bash filename="Terminal"
fast-agent go -x --model responses.gpt-5-5 --results primes-history.json \
  --message "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

In CI, store the token as a secret named `NEON_AI_GATEWAY_TOKEN` and set it in the job's environment. The `${NEON_AI_GATEWAY_TOKEN}` references in the config files read that variable, so the job doesn't need the shell function.

## Use fast-agent in editors through ACP

fast-agent includes an [Agent Client Protocol](https://agentclientprotocol.com/) server, `fast-agent-acp`, which an editor starts and talks to over standard input and output. An ACP client sends `initialize`, then `session/new`, then `session/prompt`, and the agent answers with the same models and tools as the interactive session. The editor starts the server without your shell function, so the server's environment must include `NEON_AI_GATEWAY_TOKEN`. Run the server from a folder with the `.fast-agent` configuration:

```bash filename="Terminal"
fast-agent-acp -x --model anthropic.claude-sonnet-5-5
```

According to fast-agent's [ACP docs](https://fast-agent.ai/acp/), an editor that supports ACP registers the server through an `agent_servers` entry, and the docs show a Zed example. ACP tool calls prompt for permission by default, and `fast-agent-acp --no-permissions` turns those prompts off.

## Usage limits

Each request includes the prompt, the tool results, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. According to the [configuration reference](https://fast-agent.ai/ref/config_file/), fast-agent retries transient LLM API errors, and `llm_retries` sets how many times. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Responses API key not configured</summary>

fast-agent didn't load `fast-agent.yaml`, so the `responses` provider has no key. Run `fast-agent` from the project folder that holds `.fast-agent`, or pass the file with `-c`, as in `fast-agent go -c .fast-agent/fast-agent.yaml`.

</details>

<details>
<summary>AuthenticationError: Error code: 401</summary>

The token isn't an active credential, because it may be revoked or rotated. Run `neon credentials list -o yaml` and look for a `revoked_at` field on your `fast-agent` credential. Start a new session after you update the token, as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic, OpenAI, or Google account to use fast-agent with Neon AI Gateway?">
No. Each provider key in `fast-agent.secrets.yaml` refers to the Neon credential, and the gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why does the Google provider need an Authorization header?">
The gateway reads the credential from the `Authorization: Bearer` or `x-api-key` header, while the Google provider puts its key in `x-goog-api-key`. The `default_headers` block in the secrets file adds the `Authorization` header, as shown in [Configure fast-agent](#configure-fast-agent).
</FaqItem>

<FaqItem question="Can I use the same credential for all four endpoints?">
Yes. One Neon credential works on the Anthropic, OpenAI Responses, Gemini, and Chat Completions endpoints of the same branch.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Gemini](/docs/ai-gateway/gemini), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- To learn about fast-agent's settings, model strings, and providers, see the [configuration reference](https://fast-agent.ai/ref/config_file/) and the [providers](https://fast-agent.ai/models/llm_providers/) page.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
