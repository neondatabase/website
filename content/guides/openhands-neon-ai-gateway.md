---
title: Use OpenHands with Neon AI Gateway
subtitle: Connect OpenHands Agent Canvas and the OpenHands CLI to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Kimi, GLM, Qwen, Grok, and gpt-oss models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T22:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[OpenHands](https://github.com/OpenHands/OpenHands) is an open-source coding agent. Its local app, Agent Canvas, runs in your browser and works in folders you open on your machine. The [OpenHands CLI](https://github.com/OpenHands/OpenHands-CLI) runs the same agent in a terminal.

Both use the [OpenHands Software Agent SDK](https://github.com/OpenHands/software-agent-sdk), which calls models through LiteLLM. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). OpenHands uses the Anthropic endpoint for Claude, the Responses endpoint for GPT, and the Chat Completions endpoint for the other models.

One Neon credential covers all of them. Neon bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Agent Canvas with the gateway as its model provider. You'll also set up the OpenHands CLI, choose models, and run OpenHands in scripts.

## Demo

The tabs below show Agent Canvas 1.57.0, run in Docker on macOS, and OpenHands CLI 1.16.0, run in a Linux container:

<Tabs labels={["Session", "Settings", "CLI"]}>

<TabItem>

**Session** shows Agent Canvas on Claude Sonnet 5.5 creating `primes.mjs`, running it with `node`, and reporting the first 10 primes.

![Agent Canvas creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openhands-neon-ai-gateway/openhands-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Settings** shows the LLM step of the Agent Canvas setup, with the Advanced tab set to the Claude Sonnet 5.5 model and the gateway's Anthropic Messages URL. The API key is masked.

![Agent Canvas Set up your LLM step with Custom Model anthropic/claude-sonnet-5-5, the Neon gateway base URL, and a masked API key](https://cdn.neonapi.io/public/guides/openhands-neon-ai-gateway/openhands-neon-ai-gateway-llm.png)

</TabItem>

<TabItem>

**CLI** shows the OpenHands CLI in headless mode on Claude Sonnet 5.5. The task is passed with `-t`, and the summary at the end shows the agent's reply with the primes.

![OpenHands CLI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openhands-neon-ai-gateway/openhands-neon-ai-gateway-cli.png)

</TabItem>

</Tabs>

## How OpenHands uses the gateway

Agent Canvas stores your LLM profile on the machine that runs it, with the API key encrypted. The CLI reads the same kind of settings from `~/.openhands/agent_settings.json`, or from environment variables. Each model request carries the agent's tool definitions and the conversation so far. When the model asks for a tool, such as a shell command or a file edit, OpenHands runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/openhands-neon-ai-gateway/openhands-neon-ai-gateway-flow.svg" title="OpenHands on your machine reads its LLM settings from agent_settings.json, or from environment variables, and gets the Neon AI Gateway token from your keychain or a token file. It sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Kimi, GLM, Qwen, Grok, and gpt-oss models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, OpenHands runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), to run Agent Canvas with the image from its docs. Agent Canvas also installs with npm, as its [setup page](https://docs.openhands.dev/openhands/usage/agent-canvas/setup) describes.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir openhands-neon && cd openhands-neon
neon link --project-name openhands --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file, and later commands use the project and branch from it. AI Gateway is enabled by default for new projects. To use an existing project instead, run `neon link` without any flags and select it.

## Create a credential for OpenHands

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `openhands` and save its token in the same command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name openhands -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name openhands -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`, but a separate credential for OpenHands lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           openhands (misty-snow-53712133)
Branch            main (br-crimson-forest-bolz1wtf)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Keep the `base_url` value. The steps below add `/anthropic` for Claude, `/openai/v1` for GPT, and `/v1` for the other models.

## Install and start Agent Canvas

Start Agent Canvas in Docker. The `openhands-data` volume keeps your settings, secrets, and conversations between runs, and `~/projects` is the folder the agent can open:

```bash filename="Terminal"
mkdir -p ~/projects

docker run -it --rm \
  -p 127.0.0.1:8000:8000 \
  -e AGENT_CANVAS_ALLOW_LAN_SESSION_KEY=true \
  -v openhands-data:/home/openhands/.openhands \
  -v ~/projects:/projects \
  ghcr.io/openhands/agent-canvas:latest
```

Open `http://localhost:8000/canvas` in your browser. The `127.0.0.1:` prefix keeps the port on your machine. According to the Agent Canvas docs, `AGENT_CANVAS_ALLOW_LAN_SESSION_KEY=true` lets the page receive the backend key automatically when the port is published on localhost. Without it, Agent Canvas asks for the backend API key. Leave the terminal open while you use Agent Canvas, because `--rm` removes the container when you stop it.

## Add the gateway as the LLM provider

On the first launch, Agent Canvas asks for a preference on anonymous usage data, then shows a setup wizard. Choose **OpenHands** as the agent and select **Next**. On the **Set up your LLM** step, open the **Advanced** tab and enter the following:

- **Custom Model:** `anthropic/claude-sonnet-5-5`
- **Base URL:** your `base_url` from the previous step, with `/anthropic` at the end
- **API Key:** your token

The `anthropic/` prefix tells OpenHands to send the model request to the Anthropic Messages endpoint. End the Base URL with `/anthropic`, without `/v1`, because LiteLLM appends `/v1/messages`.

To paste the token, copy it first. On macOS, run this command, then paste with <kbd>Cmd</kbd>+<kbd>V</kbd> into the **API Key** field:

```bash filename="Terminal"
security find-generic-password -a "$USER" -s neon-ai-gateway -w | pbcopy
```

On Linux and WSL, open `~/.neon-ai-gateway-token` in a text editor, or copy its contents with your clipboard tool, and paste it into the field.

Agent Canvas saves the profile, then continues to the **Say hello** step. Agent Canvas stores the key in an encrypted profile file, `profiles/<model>.json`, under `~/.openhands` for npm installs, or in the `openhands-data` volume for Docker. The key that decrypts it sits in `agent-canvas/secret-key.txt` in the same folder, so both files are readable by the user that runs Agent Canvas.

## Check the connection

In the **Say hello** step, send this task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Agent Canvas creates the file, runs it, and replies with the primes, as in the Session tab of the [demo](#demo).

To check on the Neon side that Agent Canvas used the credential, run `neon credentials list -o yaml`. The `openhands` entry's `last_used_at` field shows the time of its last request:

```yaml
- token_id: nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b
  token_id_short: 6e7f8a9b0c1d
  name: openhands
  scopes:
    - ai_gateway:invoke
  branch_id: br-crimson-forest-bolz1wtf
  principal_type: user
  created_at: 2026-12-21T11:40:14Z
  last_used_at: 2026-12-21T12:05:31Z
```

## Choose a model

Each model family uses one endpoint, so change the **Custom Model** and **Base URL** together. Enter `openai/<model-id>` for the models on Chat Completions and Responses. Enter `anthropic/<model-id>` for Claude. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Custom Model           | Base URL               | Endpoint                                                  |
| ---------------------------------- | ---------------------- | ---------------------- | --------------------------------------------------------- |
| Claude                             | `anthropic/<model-id>` | `<base_url>/anthropic` | [Anthropic Messages](/docs/ai-gateway/anthropic-messages) |
| GPT                                | `openai/<model-id>`    | `<base_url>/openai/v1` | [OpenAI Responses](/docs/ai-gateway/openai-responses)     |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `openai/<model-id>`    | `<base_url>/v1`        | [Chat Completions](/docs/ai-gateway/chat-completions)     |

Open **Settings** from the gear icon at the bottom of the sidebar to change them after setup.

## Rotate and revoke the credential

When you rotate the credential, Neon generates a new token and keeps the same token ID, `nak_live_...`. Find the ID with `neon credentials list`, then rotate it and save the new token where the old one was:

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

The old token stops working as soon as the rotation finishes. Requests that use it fail with `401` and the message in [Troubleshooting](#troubleshooting). Update the **API Key** under **Settings** in Agent Canvas. Save the new token in the CLI settings or the `neon-ai-gateway` keychain item, as the commands above show.

To stop Agent Canvas from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Requests that use a revoked token fail with the same `401` message, `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication`. To connect again, create a new credential as in [Create a credential for OpenHands](#create-a-credential-for-openhands).

</Steps>

## Use the OpenHands CLI

The OpenHands docs say the CLI is no longer actively maintained. They recommend Agent Canvas for a maintained local install. The CLI still runs, and this section covers it for scripts and terminal use.

Install it with [uv](https://docs.astral.sh/uv/). It needs Python 3.12:

```bash filename="Terminal"
uv tool install openhands --python 3.12 --with authlib
```

The `--with authlib` flag adds a package that the CLI's SDK imports but doesn't declare. Without the flag, `openhands` fails when it starts. Run `openhands --version` to check the install.

The CLI stores its settings in `~/.openhands/agent_settings.json`. Create the file with mode `0600` first:

```bash filename="Terminal"
mkdir -p ~/.openhands && chmod 700 ~/.openhands
(umask 077; touch ~/.openhands/agent_settings.json)
```

Then add the gateway's model, token, and base URL to its `llm` block:

```json filename="~/.openhands/agent_settings.json"
{
  "llm": {
    "usage_id": "agent",
    "model": "anthropic/claude-sonnet-5-5",
    "api_key": "<your-token>",
    "base_url": "https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
  }
}
```

This method puts the token in the file. The CLI can also read the token from an environment variable, so the token stays out of the file. Add this function to `~/.zshrc` or `~/.bashrc`. It reads the token from the keychain, then starts `openhands` with `--override-with-envs`, which applies the environment values to the stored settings for that run only:

```bash filename="~/.zshrc"
openhands() {
  local token
  token="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" || return
  LLM_API_KEY="$token" \
  LLM_MODEL=anthropic/claude-sonnet-5-5 \
  LLM_BASE_URL="https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic" \
    command openhands --override-with-envs "$@"
}
```

On Linux and WSL, replace the `token=` line with `token="$(cat ~/.neon-ai-gateway-token)" || return`. The variables apply only to the `openhands` process it starts. Without `--override-with-envs`, the CLI ignores these variables and prints a warning.

The CLI process has the token in its environment. Commands that the agent runs inherit that environment. An agent shell command can read `LLM_API_KEY`. With the settings file method, the token sits in `agent_settings.json`. An agent shell command can read that file too, because it runs as your user.

To change the model in the CLI, press <kbd>Ctrl</kbd>+<kbd>P</kbd> and select **Settings**. The **Agent Settings** tab shows the **Custom Model** field, then the **Base URL** and **API Key** fields. Select **Save** to apply the change.

The CLI can also use a second model to summarize long conversations. Add a `condenser` block next to `llm`, and give its `llm` block the same model, token, and base URL:

```json filename="~/.openhands/agent_settings.json"
{
  "llm": {
    "usage_id": "agent",
    "model": "anthropic/claude-sonnet-5-5",
    "api_key": "<your-token>",
    "base_url": "https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
  },
  "condenser": {
    "kind": "LLMSummarizingCondenser",
    "llm": {
      "usage_id": "condenser",
      "model": "anthropic/claude-sonnet-5-5",
      "api_key": "<your-token>",
      "base_url": "https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
    },
    "max_size": 80,
    "keep_first": 4
  }
}
```

The condenser summarizes older events once the history grows past `max_size`. It calls the model in `condenser.llm`. `keep_first` must be less than half of `max_size`. With `--override-with-envs`, the environment values replace the model and key in both `llm` and `condenser.llm`.

## Run OpenHands in scripts and CI

On a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, then pass it to the CLI as `LLM_API_KEY` for one headless run:

```bash filename="Terminal"
export LLM_API_KEY="$NEON_AI_GATEWAY_TOKEN"
export LLM_MODEL="anthropic/claude-sonnet-5-5"
export LLM_BASE_URL="https://br-crimson-forest-bolz1wtf-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"

openhands --headless --override-with-envs -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."

node primes.mjs
```

Headless mode runs with no approval prompts. It works without a settings file when you set the `LLM_*` variables. It exits with `0` even when the model request fails, so check the task's output in your script, as the `node primes.mjs` line does.

To call the models from Python, use the Software Agent SDK. This example uses the same environment variables. Install the packages with `pip install openhands-sdk==1.72.0 openhands-tools==1.72.0`, then save the script as `primes_agent.py`:

```python filename="primes_agent.py"
import os

from openhands.sdk import LLM, Agent, Conversation, Tool
from openhands.tools.file_editor import FileEditorTool
from openhands.tools.task_tracker import TaskTrackerTool
from openhands.tools.terminal import TerminalTool

llm = LLM(
    usage_id="agent",
    model=os.environ["LLM_MODEL"],
    api_key=os.environ["LLM_API_KEY"],
    base_url=os.environ["LLM_BASE_URL"],
)
agent = Agent(
    llm=llm,
    tools=[
        Tool(name=TerminalTool.name),
        Tool(name=FileEditorTool.name),
        Tool(name=TaskTrackerTool.name),
    ],
)
conversation = Conversation(agent=agent, workspace=os.getcwd())
conversation.send_message(
    "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
)
conversation.run()
print("SDK run finished")
```

Run it with the same three variables set, for example `LLM_API_KEY="$NEON_AI_GATEWAY_TOKEN" LLM_MODEL=anthropic/claude-sonnet-5-5 LLM_BASE_URL=... python primes_agent.py`.

## Usage limits

Requests grow with the conversation, because the agent sends its tool definitions and the history in each one. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When the gateway returns `429`, the SDK retries the request, with a wait that grows between attempts. The SDK's `num_retries`, `retry_min_wait`, and `retry_max_wait` fields set the retry count and the waits.

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The gateway rejected the token, which happens when the token is wrong, rotated, or revoked. Check the token you saved with `neon credentials list -o yaml`, and look for a `revoked_at` field on the `openhands` entry. Save a new token with the commands in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), then restart the agent.

</details>

<details>
<summary>Headless mode requires existing settings.</summary>

The CLI found no settings file and no `LLM_*` variables with `--override-with-envs`. It also prints this message when `agent_settings.json` fails validation. Check the file against the example in [Use the OpenHands CLI](#use-the-openhands-cli), and check that `keep_first` is less than half of `max_size`. The command exits with `0`.

</details>

<details>
<summary>Environment variable(s) LLM_API_KEY, LLM_MODEL, LLM_BASE_URL detected but will be ignored.</summary>

You set the variables, but you didn't pass `--override-with-envs`. Add the flag, or use the `openhands` function from [Use the OpenHands CLI](#use-the-openhands-cli), which adds it.

</details>

<details>
<summary>ModuleNotFoundError: No module named 'authlib'</summary>

The CLI needs the `authlib` package, which its install doesn't add. Reinstall with `uv tool install openhands --python 3.12 --with authlib`.

</details>

<details>
<summary>keep_first must be less than max_size // 2 to leave room for condensation</summary>

The `condenser` block has a `keep_first` value that is too high for its `max_size`. Lower `keep_first`, or raise `max_size`, as in the example in [Use the OpenHands CLI](#use-the-openhands-cli).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI API key to use OpenHands with the gateway?">
No. OpenHands authenticates to the gateway with a Neon credential, and the gateway bills your prepaid AI Gateway balance. You need AI Gateway credits, which you can buy on any Neon plan, including Free.
</FaqItem>

<FaqItem question="What happens to the code OpenHands sends to the gateway?">
OpenHands sends your prompts and the contents of the files it reads as part of each request. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Should I use Agent Canvas or the CLI?">
Agent Canvas is the local app that OpenHands maintains. The CLI fits terminal sessions and headless runs in scripts. Both connect to the gateway with the same kind of Neon credential.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).
- To learn about Agent Canvas and its settings, see the [Agent Canvas docs](https://docs.openhands.dev/openhands/usage/agent-canvas/overview).
- To learn about the CLI commands and options, see the [OpenHands CLI docs](https://docs.openhands.dev/openhands/usage/cli/command-reference).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
