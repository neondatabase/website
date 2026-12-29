---
title: Use mini-swe-agent with Neon AI Gateway
subtitle: Run mini-swe-agent, a bash-only coding agent, through Neon AI Gateway's Anthropic Messages and Chat Completions endpoints, with one Neon credential for the models.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T16:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[mini-swe-agent](https://mini-swe-agent.com/latest/) is a minimal software engineering agent from the team behind SWE-bench and SWE-agent. It gives the model one tool, `bash`, and runs the commands on your machine, which makes it a small starting point for coding tasks and benchmark runs.

mini-swe-agent sends model requests through [LiteLLM](https://www.litellm.ai/), which picks the provider from the model name. This guide sends Claude models to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) and the other model families to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) on your branch's gateway host.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to point `mini` at the gateway, check the connection with a small coding task, and choose a model. You'll also set up a model registry for cost tracking, use the Python API, and learn where batch runs fit.

## Demo

The tabs below show mini-swe-agent 3.1.0 running Claude Haiku 5.5 through the gateway on Linux.

<Tabs labels={["Session", "Exit", "Trajectory"]}>

<TabItem>

**Session** shows `mini` in confirm mode. Before it runs each command, `mini` waits for you to press Enter.

![mini in confirm mode, with the agent's bash command waiting for confirmation](https://cdn.neonapi.io/public/guides/mini-swe-agent-neon-ai-gateway/mini-swe-agent-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Exit** shows the prompt that appears when the agent wants to finish. Press Enter to quit, or type a new task to keep going.

![mini asking whether to quit after the agent wants to finish](https://cdn.neonapi.io/public/guides/mini-swe-agent-neon-ai-gateway/mini-swe-agent-neon-ai-gateway-exit.png)

</TabItem>

<TabItem>

**Trajectory** shows the saved run in `mini-extra inspect`. This step is the agent writing `primes.mjs` with a heredoc.

![mini-extra inspect showing the assistant step that writes primes.mjs](https://cdn.neonapi.io/public/guides/mini-swe-agent-neon-ai-gateway/mini-swe-agent-neon-ai-gateway-trajectory.png)

</TabItem>

</Tabs>

## How mini-swe-agent uses the gateway

`mini` reads its settings from a global `.env` file and from environment variables, and LiteLLM, the library it uses to send model requests, reads the gateway token and endpoint from those variables. Each step sends the conversation and the `bash` tool definition to the gateway. When the reply is a tool call, `mini` runs the command on your machine and sends the output back in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/mini-swe-agent-neon-ai-gateway/mini-swe-agent-neon-ai-gateway-flow.svg" title="mini-swe-agent on your machine reads a Neon AI Gateway token from your keychain or a token file and passes it to LiteLLM through an environment variable. The agent sends each model request with its bash tool to your branch's gateway host. Claude models go to the Anthropic Messages endpoint, and the other models go to the Chat Completions endpoint. When the reply is a tool call, mini runs the command on your machine and sends the output in the next request." />

## Prerequisites

- Python 3.10 or later, with pip. Install mini-swe-agent with `pip install mini-swe-agent`. The [quick start](https://mini-swe-agent.com/latest/quickstart/) also lists `uv` and `pipx` as install options.
- [Node.js](https://nodejs.org/en/download), for the check task in this guide, which runs `node primes.mjs`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir mini-swe-agent-neon && cd mini-swe-agent-neon
neon link --project-name mini-swe-agent --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for mini-swe-agent

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `mini-swe-agent` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name mini-swe-agent -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name mini-swe-agent -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for mini-swe-agent lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your other tools.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           mini-swe-agent (royal-sea-21429892)
Branch            main (br-floral-darkness-bogzkpwv)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-floral-darkness-bogzkpwv-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Claude models use the `base_url` with `/anthropic` added. The other models use the `base_url` with `/v1` added. The examples below use the branch from the output above, so replace the host with your own `base_url`.

## Configure mini-swe-agent

Set the default model and mark the first-run setup as done. `mini` asks for these settings the first time it starts, and `mini-extra config set` writes them to the global `.env` file:

```bash filename="Terminal"
mini-extra config set MSWEA_MODEL_NAME anthropic/claude-haiku-5-5
mini-extra config set MSWEA_CONFIGURED true
```

Keep the token out of the `.env` file, and export it in each shell from your keychain or token file. On macOS, read it from the keychain:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

On Linux and WSL, read it from the token file:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)"
```

Then point each provider's variables at the gateway. Claude models read `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL`:

```bash filename="Terminal"
export ANTHROPIC_API_KEY="$NEON_AI_GATEWAY_TOKEN"
export ANTHROPIC_BASE_URL="https://br-floral-darkness-bogzkpwv-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
```

The other models read `OPENAI_API_KEY` and `OPENAI_BASE_URL`. Set these too if you plan to use GPT, Gemini, Kimi, GLM, Qwen, or Grok models:

```bash filename="Terminal"
export OPENAI_API_KEY="$NEON_AI_GATEWAY_TOKEN"
export OPENAI_BASE_URL="https://br-floral-darkness-bogzkpwv-api.ai.c-11.us-east-2.aws.neon.tech/v1"
```

## Check the connection

Run the check task in an empty folder. In yolo mode, `mini` runs each command without asking, and the agent writes `primes.mjs` into the folder you run it from:

```bash filename="Terminal"
mini -y --exit-immediately -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

When the agent finishes, run the script yourself to see the output:

```bash filename="Terminal"
node primes.mjs
```

```text
2 3 5 7 11 13 17 19 23 29
```

The `neon credentials list` command shows the credential on the Neon side. The sample uses fake token IDs:

```text
Token ID                                   Name                               Principal Type  Scopes             Created At
nak_live_0a1b2c3d4e5f60718293a4b5c6d7e8f9  Default AI gateway credential      user            ai_gateway:invoke            2026-12-23T16:00:00Z
nak_live_1b2c3d4e5f60718293a4b5c6d7e8f90a  Default object storage credential  user            storage:read, storage:write  2026-12-23T16:00:00Z
nak_live_2c3d4e5f60718293a4b5c6d7e8f90a1b  mini-swe-agent                     user            ai_gateway:invoke            2026-12-23T16:05:00Z
```

Remove the `--exit-immediately` flag to see the exit prompt in the [Demo](#demo), where you can type a new task instead of quitting.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                 | LiteLLM prefix | Endpoint                          |
| -------------------------------------- | -------------- | --------------------------------- |
| Claude                                 | `anthropic/`   | Anthropic Messages (`/anthropic`) |
| GPT, Gemini, Kimi, GLM, Qwen, and Grok | `openai/`      | Chat Completions (`/v1`)          |

For GPT, this guide uses the GPT-5 models. The GPT-6 models don't accept tool calls on Chat Completions. To use a model that isn't in the table, copy its ID from the catalog and check its context window and output limits in [`models.json`](https://neon.com/models.json).

Pass the model with `-m`, with the prefix from the table, and run the command from a folder you use for tasks:

```bash filename="Terminal"
mini -m openai/gpt-5-5 -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Claude Haiku 5.5 and Claude Sonnet 5.5 have prices in LiteLLM, so they run without a model registry. The other models need one, as described in [Cost tracking](#cost-tracking).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `mini-swe-agent` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `mini-swe-agent`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

After a rotation, the old token returns `401`, so export the new token in each shell before you run `mini` again.

To stop mini-swe-agent from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Requests that use the revoked token fail with `401` from the gateway. To connect again, create a new credential as described in [Create a credential for mini-swe-agent](#create-a-credential-for-mini-swe-agent).

</Steps>

## Modes

`mini` starts in confirm mode, which asks you to press Enter before each command the agent proposes. Yolo mode runs those commands without asking, and you start it with `-y`. According to the [mini docs](https://mini-swe-agent.com/latest/usage/mini/), `/y` switches to yolo mode during a run, `/c` switches back to confirm mode, and `/u` lets you type commands yourself.

When the agent wants to finish, `mini` asks for a new task or Enter to quit. The `--exit-immediately` flag skips that question, as the check task does.

## Configuration files

`mini` reads the default agent configuration from `mini.yaml`, which sets the prompt templates, the step and cost limits, and the mode. Pass `-c` with a file name or a path to use a different file. Pass `-c` with a key and value to change one setting. When you pass any `-c`, list `mini.yaml` first, or `mini` drops the default prompts:

```bash filename="Terminal"
mini -c mini.yaml -c model.model_class=litellm -m anthropic/claude-haiku-5-5 -t "Say hello."
```

To keep the model settings in a file, write a YAML file with a `model` section. This example sends Kimi through the Chat Completions endpoint. The model name uses the `openai/` prefix, and `custom_llm_provider` matches it:

```yaml filename="neon-kimi.yaml"
model:
  model_name: "openai/kimi-k3"
  model_kwargs:
    custom_llm_provider: "openai"
    api_base: "https://br-floral-darkness-bogzkpwv-api.ai.c-11.us-east-2.aws.neon.tech/v1"
  litellm_model_registry: "/absolute/path/to/guide-registry.json"
```

Pass the file after `mini.yaml`, and keep `OPENAI_API_KEY` set in the shell:

```bash filename="Terminal"
mini -c mini.yaml -c neon-kimi.yaml -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." -y --exit-immediately
```

Keep the token out of `model_kwargs`. `mini` saves the model configuration in each trajectory file, so a key written there ends up in the saved file.

Settings can also come from environment variables. `MSWEA_MODEL_NAME` sets the default model, and `LITELLM_MODEL_REGISTRY_PATH` sets the model registry:

```bash filename="Terminal"
export MSWEA_MODEL_NAME=openai/gpt-5-5
export LITELLM_MODEL_REGISTRY_PATH="/absolute/path/to/guide-registry.json"
mini -t "Say hello." -y --exit-immediately
```

According to the [global configuration docs](https://mini-swe-agent.com/latest/advanced/global_configuration/), `MSWEA_MINI_CONFIG_PATH` replaces the default `mini.yaml`, and `MSWEA_COST_TRACKING=ignore_errors` turns cost errors off. Use that setting only when you don't need cost tracking.

## Cost tracking

`mini` calculates the cost of each step from LiteLLM's price table. LiteLLM doesn't have the Neon model IDs in the `openai/` family, so the first step fails. A model registry adds the missing entries. Its keys must match the model name, and `litellm_provider` must match the prefix. Use the values from the model catalog:

```json filename="guide-registry.json"
{
  "openai/kimi-k3": {
    "max_input_tokens": 1048576,
    "max_tokens": 65536,
    "input_cost_per_token": 0.000003,
    "output_cost_per_token": 0.000015,
    "litellm_provider": "openai",
    "mode": "chat",
    "cache_read_input_token_cost": 3e-7
  },
  "openai/gpt-5-5": {
    "max_input_tokens": 922000,
    "max_tokens": 128000,
    "input_cost_per_token": 0.000005,
    "output_cost_per_token": 0.00003,
    "litellm_provider": "openai",
    "mode": "chat",
    "cache_read_input_token_cost": 5e-7
  }
}
```

The `max_input_tokens` value also tells `mini` when to compact the conversation. Add one entry for each `openai/` model ID you use. The [model catalog](/docs/ai-gateway/overview#available-models) lists the context window, and [`models.json`](https://neon.com/models.json) lists the output limits and cache-read prices for each model ID.

## Python API

The Python API uses the same agent and model classes as the `mini` command. Load the default configuration with `get_config_from_spec`, then pass the model and agent settings to `DefaultAgent`:

```python filename="run_task.py"
from minisweagent.agents.default import DefaultAgent
from minisweagent.config import get_config_from_spec
from minisweagent.environments.local import LocalEnvironment
from minisweagent.models import get_model

config = get_config_from_spec("mini.yaml")
model = get_model(input_model_name="anthropic/claude-haiku-5-5", config=config["model"])
agent = DefaultAgent(model, LocalEnvironment(), **(config["agent"] | {"step_limit": 12}))
result = agent.run("Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.")
print(result)
```

Run it with `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` set as in [Configure mini-swe-agent](#configure-mini-swe-agent). `run` returns a dictionary with the `exit_status` and the `submission`. The `LocalEnvironment` runs each command on your machine, the same as the `mini` command does.

## Run mini-swe-agent in scripts and CI

For a script or a CI job, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and set the provider variables from it instead of reading a keychain or a token file. This script installs mini-swe-agent and runs one task in yolo mode:

```bash filename="ci/run-mini.sh"
#!/bin/sh
set -eu
pip install mini-swe-agent
export MSWEA_CONFIGURED=true
export ANTHROPIC_API_KEY="$NEON_AI_GATEWAY_TOKEN"
export ANTHROPIC_BASE_URL="https://br-floral-darkness-bogzkpwv-api.ai.c-11.us-east-2.aws.neon.tech/anthropic"
mini -m anthropic/claude-haiku-5-5 -l 1 -t "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." -y --exit-immediately -o trajectory.json
```

The `-l` flag sets a cost limit in dollars, and `-o` picks the trajectory file. The trajectory holds the commands and their output, so keep it out of public logs. Use a separate credential for each runner, so you can revoke one runner's token without affecting the others.

## Usage limits

Each step sends the full conversation again, so a long task can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). `mini` stops when the run reaches the cost limit, which you set with `-l` or the `MSWEA_GLOBAL_COST_LIMIT` variable. The run then ends with the `LimitsExceeded` exit status in the trajectory file.

According to the [global configuration docs](https://mini-swe-agent.com/latest/advanced/global_configuration/), `mini` retries a failed model call with backoff. The `MSWEA_MODEL_RETRY_STOP_AFTER_ATTEMPT` variable sets the number of attempts.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Batch runs

`mini-extra` also includes batch runners for benchmarks. According to the [mini docs](https://mini-swe-agent.com/latest/usage/swebench/), `mini-extra swebench` runs many SWE-bench instances, and `mini-extra swebench-single` runs one. Each instance runs in its own Docker container. The docs also say the SWE-bench containers assume an x86_64 Linux host. This guide doesn't run a batch, so check the docs for the image and runner requirements before you start one.

```bash filename="Terminal"
mini-extra --help
```

## Troubleshooting

<details>
<summary>ValueError: Please set `model.context_window`.</summary>

Add `max_input_tokens` for the model to the model registry in [Cost tracking](#cost-tracking), or set `model.context_window` in the config file.

</details>

<details>
<summary>Error calculating cost for model openai/kimi-k3: This model isn't mapped yet.</summary>

Add an entry for the model to the registry described in [Cost tracking](#cost-tracking), and set `LITELLM_MODEL_REGISTRY_PATH` to the file or set `litellm_model_registry` in the config file.

</details>

<details>
<summary>ValidationError: 2 validation errors for InteractiveAgentConfig</summary>

List `mini.yaml` before any other `-c` option, as in [Configuration files](#configuration-files).

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token is revoked, rotated, or not set in the shell. Run `neon credentials list`, check that the credential has no `revoked_at` field, then export the current token and run `mini` again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does mini-swe-agent write my token to its trajectory files?">
No. The token stays in the environment variables that LiteLLM reads. The trajectory saves the model settings from your config and the agent settings, so a token you write into the config would end up in the file.
</FaqItem>

<FaqItem question="Can I use one credential for Claude and the other models?">
Yes. The same token works for the Anthropic Messages endpoint and the Chat Completions endpoint on the same branch, so you set it in both `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`.
</FaqItem>

<FaqItem question="Does mini-swe-agent run commands in a container?">
By default, `mini` runs commands on your machine. According to the [mini docs](https://mini-swe-agent.com/latest/advanced/environments/), it also supports a Docker environment for running commands in a container.
</FaqItem>

<FaqItem question="Why does mini-swe-agent need a model registry?">
LiteLLM keeps a price table and a context window for each model ID. A model that isn't in the table has no price, so cost tracking fails, and `mini` needs the context window to compact long conversations. The registry adds those values for your model IDs.
</FaqItem>

</Faq>

## Next steps

- To learn about the Anthropic Messages endpoint that Claude models use, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about the Chat Completions endpoint that the other models use, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To read mini-swe-agent's own documentation for the CLI, the configuration files, and the Python API, see the [mini-swe-agent docs](https://mini-swe-agent.com/latest/).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
