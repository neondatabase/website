---
title: Use Deep Agents Code with Neon AI Gateway
subtitle: Add three Neon AI Gateway providers to Deep Agents Code so Claude, GPT, and open-weight models each use their own endpoint, all with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-21T00:00:00.000Z'
updatedOn: '2026-12-21T08:08:45.649Z'
---

[Deep Agents Code](https://docs.langchain.com/oss/deepagents/code/overview) is LangChain's terminal coding agent, built on the Deep Agents SDK. You start it with `dcode`, and LangChain first called it Deep Agents CLI.

Deep Agents Code reads its models from `~/.deepagents/config.toml`, where each provider names its own LangChain class and base URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). In this guide, Claude goes to Anthropic Messages, GPT-5 and GPT-6 models go to Responses, and the other models go to Chat Completions.

One Neon credential covers all three. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the credential from a shell function, so the token stays out of your config files, and how to add the three providers to `config.toml`. You'll also choose models and reasoning levels, use subagents and skills, run Deep Agents Code in CI, and call the gateway from the Deep Agents SDK.

## Demo

The tabs below show Deep Agents Code 0.2.27 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Subagents"]}>

<TabItem>

**Session** shows Deep Agents Code on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve each step, and reporting the output.

![Deep Agents Code creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](/docs/guides/deep-agents-cli-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` switcher filtered to `neon`. Each provider's `display_name` is its group heading, and the models from `config.toml` are listed under it.

![Deep Agents Code model switcher filtered to the Neon AI Gateway providers, listing Chat Completions, Responses, and Anthropic Messages models](/docs/guides/deep-agents-cli-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Subagents** shows Claude Sonnet 5.5 asking to start the `word-counter` subagent. The subagent runs on GPT-OSS 120B through the Chat Completions endpoint, and the approval prompt appears because subagents can run shell commands. See [Use subagents, memory, and skills](#use-subagents-memory-and-skills).

![Deep Agents Code approval prompt for the word-counter subagent on Claude Sonnet 5.5](/docs/guides/deep-agents-cli-neon-ai-gateway-subagent.png)

</TabItem>

</Tabs>

## How Deep Agents Code uses the gateway

Before each model request, `dcode` sends the messages and tool definitions to the endpoint of the provider that owns the model. The token comes from `NEON_AI_GATEWAY_TOKEN`, which a shell function sets from your keychain or a token file. Tool calls run on your machine. `dcode` runs each shell command or file edit that the model requests, then sends the result back in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/deep-agents-cli-neon-ai-gateway-flow.svg" title="Deep Agents Code on your machine starts with a shell function that reads a Neon AI Gateway token from your keychain or a token file and sets it as NEON_AI_GATEWAY_TOKEN. Each model request, with its tools, goes to your branch's gateway host through the endpoint for its model family: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, GLM, and other open-weight models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Deep Agents Code runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Deep Agents Code](https://docs.langchain.com/oss/deepagents/code/quickstart), installed with `uv tool install deepagents-code`. The package requires Python 3.14. LangChain's installer script, `curl -LsSf https://langch.in/dcode | bash`, is the other documented install path. Deep Agents Code doesn't officially support Windows, so use [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) there.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir deep-agents-neon && cd deep-agents-neon
neon link --project-name deep-agents --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file, and later commands use the project and branch from it. AI Gateway is on by default for new projects. To use an existing project, run `neon link` without flags and select it.

## Create a credential for Deep Agents Code

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `deep-agents` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name deep-agents -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name deep-agents -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Deep Agents Code lets you rotate or revoke it without affecting your apps or the default credential that new projects get.

## Get the gateway URL

Each branch has its own gateway host, so run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           deep-agents (odd-shape-48382804)
Branch            main (br-lucky-lake-bntc8v5z)
```

Then look up the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-lucky-lake-bntc8v5z-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

The config below uses this `base_url`. Each provider adds its own path to it, as shown in the table in [Route each model family to its endpoint](#route-each-model-family-to-its-endpoint).

## Add the gateway as a provider

Deep Agents Code reads `~/.deepagents/config.toml`. Create the file with your own `base_url` in each `base_url` line. If you already have a config file, add the `[models.providers.<name>]` tables to it:

```toml filename="~/.deepagents/config.toml"
[models]
default = "neon-anthropic:claude-sonnet-5-5"
openai_prompt_cache_key = false

[models.providers.neon]
display_name = "Neon AI Gateway (Chat Completions)"
api_key_env = "NEON_AI_GATEWAY_TOKEN"
base_url = "https://br-lucky-lake-bntc8v5z-api.ai.c-10.us-east-2.aws.neon.tech/v1"
class_path = "langchain_openai:ChatOpenAI"
models = ["gemini-3-1-pro", "kimi-k3", "glm-5-3", "gpt-oss-120b"]

[models.providers.neon.params]
use_responses_api = false

[models.providers.neon.profile]
max_input_tokens = 1048576

[models.providers.neon.profile."gpt-oss-120b"]
max_input_tokens = 131072

[models.providers.neon.profile."kimi-k3"]
reasoning_output = true
reasoning_effort_levels = ["none", "minimal", "low", "medium", "high", "max"]

[models.providers.neon-responses]
display_name = "Neon AI Gateway (Responses)"
api_key_env = "NEON_AI_GATEWAY_TOKEN"
base_url = "https://br-lucky-lake-bntc8v5z-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"
class_path = "langchain_openai:ChatOpenAI"
models = ["gpt-6-1-sol", "gpt-5-5"]

[models.providers.neon-responses.params]
use_responses_api = true

[models.providers.neon-responses.profile]
max_input_tokens = 922000

[models.providers.neon-responses.profile."gpt-6-1-sol"]
reasoning_output = true
reasoning_effort_levels = ["low", "medium", "high", "xhigh", "max"]

[models.providers.neon-responses.profile."gpt-5-5"]
reasoning_output = true
reasoning_effort_levels = ["none", "low", "medium", "high", "xhigh"]

[models.providers.neon-anthropic]
display_name = "Neon AI Gateway (Anthropic Messages)"
api_key_env = "NEON_AI_GATEWAY_TOKEN"
base_url = "https://br-lucky-lake-bntc8v5z-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
class_path = "langchain_anthropic:ChatAnthropic"
models = ["claude-opus-5-5", "claude-sonnet-5-5"]

[models.providers.neon-anthropic.params]
max_tokens = 16000
```

The config works like this:

- `class_path` names the LangChain class that Deep Agents Code creates for the provider. `langchain_openai:ChatOpenAI` sends OpenAI-style requests, and `langchain_anthropic:ChatAnthropic` sends Anthropic Messages requests.
- `api_key_env` names the environment variable that the shell function in the next step sets.
- `models` lists the models that appear in the `/model` switcher under the provider. It doesn't restrict requests. `-M neon:qwen35-122b-a10b` runs Qwen3.5 122B, which isn't in the list.
- `params` passes constructor arguments to every model of the provider. `use_responses_api = false` keeps the Chat Completions provider off the Responses API, and `max_tokens = 16000` sets the output limit on Claude requests.
- `profile` sets model limits and reasoning levels. `max_input_tokens` sets the context size that `/context` shows. According to the [config file reference](https://docs.langchain.com/oss/deepagents/code/config-file), auto-summarization falls back to a fixed trigger near 170,000 tokens when the profile has no `max_input_tokens`. The `reasoning_output` and `reasoning_effort_levels` keys set the levels that `/effort` offers. Without them, `/effort` reports that reasoning effort is not configurable for the model.
- Claude Sonnet 5.5 and Claude Opus 5.5 have built-in profiles, so they need no profile tables. `max_output_tokens` doesn't change requests, and it only sets the output figure in the switcher, so this config leaves it out.
- `[models].default` sets the model that starts a session when you don't pass `--model`. According to the config file reference, `[models].summarization_default` sets a separate model for conversation summaries.

Deep Agents Code shows the provider's `display_name` in the switcher, but it has no per-model display name key. Models with a built-in profile show the name from that profile, like Claude Sonnet 5.5. Other models show their ID.

The `openai_prompt_cache_key = false` line stops Deep Agents Code from adding a `prompt_cache_key` field to OpenAI-style requests. Gemini models on Chat Completions need this setting.

## Set the token with a shell function

Deep Agents Code reads the key from the environment variable named in `api_key_env`, so set the variable in a shell function. The function reads the token each time you start `dcode`, and the token isn't written to a startup file. Add it to `~/.zshrc` or `~/.bashrc`:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
dcode() {
  local token
  token="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" || return
  NEON_AI_GATEWAY_TOKEN="$token" command dcode "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
dcode() {
  local token
  token="$(cat ~/.neon-ai-gateway-token)" || return
  NEON_AI_GATEWAY_TOKEN="$token" command dcode "$@"
}
```

</TabItem>

</Tabs>

Open a new terminal, or run `source ~/.zshrc` or `source ~/.bashrc`. The `command` keyword makes the function run the `dcode` program, not the shell function. The variable exists only in the `dcode` process that the function starts. If `dcode` starts without the function, such as when you run it through `timeout`, it fails with `No credentials found for provider 'neon'`.

## Check the connection

Run `dcode` in a project directory. On the first run, it asks for a name, which you can leave blank, and then shows a list of recommended models. Press `Enter` to skip the name, then `Esc` to close the list. Deep Agents Code also prints a notice that web search is off until you add a Tavily key.

The header shows `neon-anthropic:claude-sonnet-5-5`, the default model. Give it a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Deep Agents Code asks before it writes `primes.mjs`, and again before it runs `node primes.mjs`. Press `y` to select **Approve** each time. It then replies with the list of primes, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-20T20:52:06Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-20T20:52:06Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  deep-agents                        user            ai_gateway:invoke            2026-12-20T20:52:34Z
```

## Choose a model

Run `/model` in a session to open the switcher, type `neon` to filter it, and pick a model. Or start with a model with `--model`, like `dcode --model neon:kimi-k3`. The switcher lists the models in `models` under each provider. `-M` also accepts a model ID that isn't in the list.

Each model needs an endpoint that accepts its tool calls. These models work with tool calls through the gateway:

| Provider                               | Models                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `neon-anthropic:` (Anthropic Messages) | `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`                                                                   |
| `neon-responses:` (Responses)          | `gpt-6-1-sol`, `gpt-6-sol`, `gpt-5-5`, `gpt-5-3-codex`                                                                                           |
| `neon:` (Chat Completions)             | `kimi-k3`, `glm-5-3`, `qwen35-122b-a10b`, `gpt-oss-120b`, `llama-4-maverick`, `grok-4-7`, `gemini-3-1-pro`, `gemini-3-8-flash`, `gemini-4-argon` |

The switcher shows `gpt-5-5` only under Neon AI Gateway (Responses), so select it there.

Set the reasoning level with `/effort` in a session, or pass `--model-params` for one run. For models without a built-in profile, the levels that `/effort` offers come from the profile tables above. The `--model-params` value is the constructor argument for the model's class:

```bash filename="Terminal"
dcode --model neon-anthropic:claude-sonnet-5-5 --model-params '{"effort": "low"}'
dcode --model neon:kimi-k3 --model-params '{"reasoning_effort": "high"}'
dcode --model neon-responses:gpt-5-5 --model-params '{"reasoning": {"effort": "low"}}'
```

The first command sends `thinking` with type `adaptive` and an `output_config` field to Anthropic Messages. Claude Sonnet 5.5 rejects a thinking budget, so `{"thinking": {"type": "enabled", "budget_tokens": 2048}}` fails with the error in [Troubleshooting](#troubleshooting). Each form is the constructor argument for its class, as described in [Model parameters](https://docs.langchain.com/oss/deepagents/code/providers#model-parameters).

## Rotate and revoke the credential

When you rotate the credential, Neon issues a new token and keeps the token ID. Find the ID of the `deep-agents` credential with `neon credentials list`, then rotate it and save the new token where the shell function reads it:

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

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. Sessions that are already open keep the old token, because the shell function sets the variable only when `dcode` starts. Their next request fails with `AnthropicAuthenticationError`, as shown in [Troubleshooting](#troubleshooting). Run `/quit`, then start `dcode` again.

To stop Deep Agents Code from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next request in an open session fails with the same `AnthropicAuthenticationError`. To connect again, create a new credential as in [Create a credential for Deep Agents Code](#create-a-credential-for-deep-agents-code).

</Steps>

## Route each model family to its endpoint

Each provider talks to one gateway endpoint, and one credential works for all three:

| Provider         | `class_path`                        | `base_url`                | Endpoint                 | Models                                        |
| ---------------- | ----------------------------------- | ------------------------- | ------------------------ | --------------------------------------------- |
| `neon`           | `langchain_openai:ChatOpenAI`       | `base_url` + `/v1`        | `/v1/chat/completions`   | Gemini, Kimi, GLM, Qwen, gpt-oss, Llama, Grok |
| `neon-responses` | `langchain_openai:ChatOpenAI`       | `base_url` + `/openai/v1` | `/openai/v1/responses`   | GPT                                           |
| `neon-anthropic` | `langchain_anthropic:ChatAnthropic` | `base_url` + `/anthropic` | `/anthropic/v1/messages` | Claude                                        |

The Deep Agents SDK adds Anthropic prompt caching to Claude models, so their requests carry `cache_control` markers, and later requests in a session read most of their input from the cache. GPT requests on Responses also read from the cache, and Kimi K3 requests on Chat Completions can too.

## Use subagents, memory, and skills

Deep Agents Code loads project files from the project root, which it finds by looking for a `.git` folder. Subagents and project skills load only when that folder exists, so run `git init` in the project first.

Project memory comes from `.deepagents/AGENTS.md`, which loads at the start of each session. For example, if the file says `The project codename is Heron.`, the agent can answer questions about the codename.

Subagents are stored in `.deepagents/agents/<name>/AGENTS.md`. The `model` field in the YAML header sets the model for that subagent, in the same `provider:model` format as `/model`:

```markdown filename=".deepagents/agents/word-counter/AGENTS.md"
---
name: word-counter
description: Counts the words in a short piece of text and returns only the number
model: neon:gpt-oss-120b
---

You count words. Reply with the number only.
```

With this file, the subagent sends its requests to `gpt-oss-120b` on the Chat Completions endpoint, and the main agent stays on its own model. According to the [subagents reference](https://docs.langchain.com/oss/deepagents/code/subagents), this file format can't set tools, so the subagent gets the main agent's tools. In manual approval mode, Deep Agents Code asks before each `task` call, as in the [Subagents](#demo) tab.

Skills are stored in `.deepagents/skills/<name>/SKILL.md`. This skill writes a one-line release note:

```markdown filename=".deepagents/skills/release-note/SKILL.md"
---
name: release-note
description: Writes a one-line release note from a commit subject
---

When invoked, write one line that starts with "Release note:" and restates the commit subject in plain words.
```

Run a skill on launch with `-s`:

```bash filename="Terminal"
dcode -s release-note -n "Fix login redirect loop on Safari" -q
```

The skill replies with one release-note line, such as `Release note: Fixed a bug where logging in on Safari sent users around in an endless redirect loop.`

## Run Deep Agents Code in scripts and CI

Headless mode, `-n`, runs one task and exits. Add `-q` to print only the final reply, `-M` to choose the model, and `--timeout` to set a limit in seconds.

For a CI runner, commit a config file, such as `ci/deepagents-config.toml`, with the same contents as the config in [Add the gateway as a provider](#add-the-gateway-as-a-provider). Create a separate credential for each runner, and store its token as the `NEON_AI_GATEWAY_TOKEN` secret. The job copies the config to `~/.deepagents/config.toml` and runs the task:

```bash filename="CI script"
mkdir -p ~/.deepagents
cp ci/deepagents-config.toml ~/.deepagents/config.toml
dcode -n "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  -M neon:kimi-k3 -S node --timeout 300 -q </dev/null
```

The `</dev/null` redirect stops `dcode` from waiting on stdin. If a job's stdin stays open, `dcode` keeps waiting, so the job doesn't finish.

Headless mode doesn't ask for approval. Without `-S`, the agent has no shell tool. `-S` takes a comma-separated list of commands, so `-S node` allows only `node`. A command outside the list fails with `rejected by the shell allow-list`. `--yolo` has no effect in headless mode, and `dcode` prints a warning when you pass it.

Headless runs exit with:

- `0`: the task finished.
- `1`: a request failed, for example with an unknown model or a missing key.
- `124`: `--timeout` ran out.

## Use the gateway from the Deep Agents SDK

The Deep Agents SDK, which Deep Agents Code is built on, can call the same gateway endpoints from Python. Install the SDK and the two provider packages in a virtual environment:

```bash filename="Terminal"
python3 -m venv .venv && . .venv/bin/activate
pip install deepagents==0.7.53 langchain-anthropic langchain-openai
```

The script below creates a Claude Sonnet 5.5 model with `ChatAnthropic` and a Kimi K3 model with `ChatOpenAI`, then asks each one a question through a Deep Agents agent. It reads the branch host and the token from environment variables:

```python filename="sdk_check.py"
import os
from deepagents import create_deep_agent
from langchain_anthropic import ChatAnthropic
from langchain_openai import ChatOpenAI

base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
token = os.environ["NEON_AI_GATEWAY_TOKEN"]
models = {
    "claude": ChatAnthropic(model="claude-sonnet-5-5", base_url=f"{base}/anthropic", api_key=token, max_tokens=2000),
    "kimi": ChatOpenAI(model="kimi-k3", base_url=f"{base}/v1", api_key=token, use_responses_api=False),
}
for name, model in models.items():
    agent = create_deep_agent(model=model)
    out = agent.invoke({"messages": [{"role": "user", "content": "What is 17 times 23? Reply with the number only."}]})
    print(name, "->", out["messages"][-1].content)
```

Set `NEON_AI_GATEWAY_BASE_URL` to the bare branch host, which is the `base_url` from [Get the gateway URL](#get-the-gateway-url) without a path. Set `NEON_AI_GATEWAY_TOKEN` to your token, then run the script:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL=https://br-lucky-lake-bntc8v5z-api.ai.c-10.us-east-2.aws.neon.tech
export NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)"
python sdk_check.py
```

On macOS, set the token with `security find-generic-password -a "$USER" -s neon-ai-gateway -w` in place of `cat ~/.neon-ai-gateway-token`.

Both models reply `391`.

## Usage limits

Each request includes Deep Agents Code's system prompt and tool definitions, so even a short prompt sends a large request. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits), and the gateway then returns `429`.

When the gateway returns `429` with a `Retry-After` header, the model client libraries that Deep Agents Code uses wait for that time and retry.

The Anthropic SDK also retries on its own. `--max-retries 0` doesn't turn that retry off. Set the provider's `param` to `max_retries` to turn it off. With this config, a single `429` ends the run with exit `1`:

```toml filename="~/.deepagents/config.toml"
[retries.neon-anthropic]
param = "max_retries"
max_retries = 0
```

## Troubleshooting

<details>
<summary>AnthropicAuthenticationError: An internal error occurred</summary>

The token that the session started with is no longer valid, because you rotated or revoked the credential. The gateway returns `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.` Run `/quit`, then start `dcode` again. If you revoked the credential, see [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>MissingCredentialsError: No credentials found for provider 'neon'</summary>

The full message is `Unexpected error (MissingCredentialsError): No credentials found for provider 'neon'. Please set the NEON_AI_GATEWAY_TOKEN environment variable.` The `dcode` process started without the shell function, for example through `timeout` or with the full binary path. Run `dcode` from a shell where the function is loaded, or call `command dcode` through the function.

</details>

<details>
<summary>OpenAIInvalidRequestError: An internal error occurred</summary>

The gateway rejected the request, and Deep Agents Code hides the gateway's message. Check that the model uses the provider shown in the table in [Choose a model](#choose-a-model), and that `[models]` has `openai_prompt_cache_key = false`, as in [Add the gateway as a provider](#add-the-gateway-as-a-provider).

</details>

<details>
<summary>ValueError: `thinking={"type": "enabled", "budget_tokens": ...}` is not supported for claude-sonnet-5-5</summary>

The full message is `` `thinking={"type": "enabled", "budget_tokens": ...}` is not supported for claude-sonnet-5-5; use adaptive thinking and `output_config.effort` instead. `` Claude Sonnet 5.5 doesn't take a thinking budget. Use `--model-params '{"effort": "low"}'`, as in [Choose a model](#choose-a-model).

</details>

<details>
<summary>AnthropicInvalidRequestError: An internal error occurred</summary>

The gateway doesn't serve the model ID, and its message is `unknown model "<model-id>"`. Pick an ID from the [gateway catalog](/docs/ai-gateway/models).

</details>

<details>
<summary>Skill 'release-note' was not found</summary>

The full message is `ValueError: Skill 'release-note' was not found.` Project skills and subagents load only from a folder with a `.git` folder. Run `git init` in the project, as described in [Use subagents, memory, and skills](#use-subagents-memory-and-skills).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Which command starts Deep Agents Code?">
Run `dcode`. The package also installs the same program as `deepagents-code`. The `deepagents` and `deepagents-cli` commands come from the older `deepagents-cli` package, which PyPI now marks as deprecated.
</FaqItem>

<FaqItem question="Do I need a LangChain account?">
No. Tracing to LangSmith stays off until you add a LangSmith key with `/auth`, according to the [quickstart](https://docs.langchain.com/oss/deepagents/code/quickstart#trace-with-langsmith). The model requests use your Neon credential.
</FaqItem>

<FaqItem question="Does the gateway see the files and shell commands that Deep Agents Code runs?">
The gateway sees the contents of each model request, which include the messages, the tool definitions, and the output of any tool that ran before. Shell commands and file edits run on your machine. For what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Which models can Deep Agents Code use through the gateway?">
The models in the table in [Choose a model](#choose-a-model) work through the gateway. Claude models use `neon-anthropic`, and GPT models use `neon-responses`. Gemini, Kimi, GLM, and the other open-weight models use `neon`. Gemini needs `openai_prompt_cache_key = false` in `[models]`, which applies to every provider.
</FaqItem>

</Faq>

## Next steps

- To learn about request options and errors for each endpoint, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For the full list of provider and config options, see the [Deep Agents Code provider docs](https://docs.langchain.com/oss/deepagents/code/providers) and [config file reference](https://docs.langchain.com/oss/deepagents/code/config-file).
- To use other coding agents with the gateway, see the guides for [Claude Code](/guides/claude-code-neon-ai-gateway), [Codex CLI](/guides/codex-neon-ai-gateway), [Cline](/guides/cline-neon-ai-gateway), [OpenCode](/guides/opencode-neon-ai-gateway), [Aider](/guides/aider-neon-ai-gateway), [Continue CLI](/guides/continue-neon-ai-gateway), [Command Code](/guides/command-code-neon-ai-gateway), [Pi](/guides/pi-neon-ai-gateway), [Kimi Code CLI](/guides/kimi-code-neon-ai-gateway), [GitHub Copilot CLI](/guides/github-copilot-cli-neon-ai-gateway), and [Kilo Code](/guides/kilo-code-neon-ai-gateway).

<NeedHelp/>
