---
title: Use Aider with Neon AI Gateway
subtitle: Connect Aider to Neon AI Gateway's Chat Completions endpoint, run Claude, GPT, Gemini, Grok, Kimi, GLM, Qwen, and Llama models with one Neon credential, and cache Claude prompts through the Anthropic Messages endpoint.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-20T08:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Aider](https://aider.chat) is an open-source AI pair programmer for your terminal. It edits the files in your git repository and commits each change.

Aider calls models through [LiteLLM](https://docs.litellm.ai), so it works with OpenAI-compatible APIs like the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) of [Neon AI Gateway](/docs/ai-gateway/overview). Through the gateway, Aider can use Claude, GPT, Gemini, Grok, and open-weight models like Kimi and GLM.

One Neon credential covers all of them. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway's models to Aider and set Aider to use the gateway. You'll also plan changes with one model and edit with another, cache Claude prompts, and check token usage.

## Demo

The tabs below show Aider 0.86.2 using the gateway, and the steps in this guide work on macOS and Linux:

<Tabs labels={["Session", "Models", "Architect", "Caching"]}>

<TabItem>

**Session** shows Aider on GPT-6.1 Sol, started with `--model`, writing `primes.mjs` as a SEARCH/REPLACE edit, committing the file, and running `node primes.mjs` after you approve the command. The `Tokens` line shows Aider's cost estimate, which uses the gateway prices from [Add the gateway's models to Aider](#add-the-gateways-models-to-aider).

![Aider creating, committing, and running primes.mjs on GPT-6.1 Sol through Neon AI Gateway](https://cdn.neonapi.io/public/guides/aider-neon-ai-gateway/aider-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows `/models openai/claude`, which lists the gateway's Claude models, and `/model` switching the session to Kimi K3.

![Aider /models listing the Claude models of Neon AI Gateway, then /model switching to Kimi K3](https://cdn.neonapi.io/public/guides/aider-neon-ai-gateway/aider-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Architect** shows architect mode, with Claude Opus 5.5 planning a change and Claude Sonnet 5.5 writing the edit.

![Aider architect mode with Claude Opus 5.5 as the architect and Claude Sonnet 5.5 as the editor](https://cdn.neonapi.io/public/guides/aider-neon-ai-gateway/aider-neon-ai-gateway-architect.png)

</TabItem>

<TabItem>

**Caching** shows Claude Sonnet 5.5 on the gateway's Anthropic Messages endpoint. The first request writes to the prompt cache, and the second request reads from it.

![Aider on Claude Sonnet 5.5 with prompt caching, showing a cache write and then a cache hit](https://cdn.neonapi.io/public/guides/aider-neon-ai-gateway/aider-neon-ai-gateway-caching.png)

</TabItem>

</Tabs>

## How Aider uses the gateway

When you start Aider, a shell function reads the token from your keychain or a token file and passes it to Aider. Each request carries Aider's instructions, a map of your repository, the files in the chat, and the conversation so far. Requests for `openai/` model names go to the Chat Completions endpoint, and `anthropic/` names go to the Anthropic Messages endpoint. The model replies with edit blocks instead of tool calls. Aider applies them to the files on your machine and commits the change, so the gateway only receives the model requests:

<InlineSvg src="/docs/guides/aider-neon-ai-gateway/aider-neon-ai-gateway-flow.svg" title="Aider on your machine starts through a shell function that reads a Neon AI Gateway token from your keychain or a token file. Aider reads the files in your repo and sends the repository map, the files in the chat, and the conversation to your branch's gateway host: openai/ model names go to /v1/chat/completions, for any chat model, and anthropic/ names go to /anthropic/v1/messages, for Claude with prompt caching. The gateway streams back the reply with edit blocks, and Aider applies the edits to your files and commits them." />

## Prerequisites

- [Aider](https://aider.chat/docs/install.html), installed with `python -m pip install aider-install` and then `aider-install`
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir aider-neon && cd aider-neon
neon link --project-name aider --region-id aws-us-east-2
```

The `neon link` command creates a `.neon` file, and later commands use the project and branch from it. AI Gateway is enabled by default for new projects. To use an existing project instead, run `neon link` without any flags and select it.

## Create a credential for Aider

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `aider` and save its token in the same command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name aider -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name aider -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`, but a separate credential for Aider lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host, so first run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           aider (shy-voice-80314749)
Branch            main (br-lingering-moon-bn4j2y01)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-lingering-moon-bn4j2y01-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Aider's base URL is `base_url` with `/v1` at the end. Aider adds `/chat/completions` to it, so don't include that part.

## Add the gateway's models to Aider

Aider keeps settings and metadata, like the edit format, context window, and prices, for the models it knows. It has none for the gateway's models, because you use them as `openai/<model-id>`, where the `openai/` prefix tells Aider to call an OpenAI-compatible API. For a model it doesn't recognize, Aider falls back to defaults, so it:

- prints `Unknown context window size and costs, using sane defaults` at startup and doesn't show costs
- uses the `whole` edit format, so the model sends back the entire file for every change
- sends `temperature: 0`, which Claude Sonnet 5.5 and other newer models reject with `does not support the temperature parameter`

To fix this, save the following script as `neon-aider-models.py`. It reads the gateway's public catalog at [`neon.com/models.json`](https://neon.com/models.json) and writes Aider's two model files to your home directory:

```python filename="neon-aider-models.py"
# Reads Neon AI Gateway's public model catalog on stdin and writes Aider's model files to your
# home directory: context windows and prices to ~/.aider.model.metadata.json, and edit format,
# temperature, reasoning, and caching settings to ~/.aider.model.settings.yml.
# Every chat model gets an openai/ name for the Chat Completions endpoint. Claude models also
# get an anthropic/ name for the Anthropic Messages endpoint, with prompt caching turned on and
# without --reasoning-effort, which that endpoint rejects when it comes from Aider.
import json
import sys
from pathlib import Path

models = json.load(sys.stdin)["neon"]["models"]
metadata, settings = {}, []

for model_id, model in sorted(models.items()):
    if not model.get("released") or "text" not in (model.get("modalities") or {}).get("output", []):
        continue
    providers = ["openai", "anthropic"] if model["lab"] == "anthropic" else ["openai"]
    for provider in providers:
        name = f"{provider}/{model_id}"
        cost = model.get("cost", {})
        metadata[name] = {
            "litellm_provider": provider,
            "mode": "chat",
            "max_input_tokens": model["limit"]["context"],
            "max_output_tokens": model["limit"]["output"],
            "input_cost_per_token": cost.get("input", 0) / 1e6,
            "output_cost_per_token": cost.get("output", 0) / 1e6,
            "supports_vision": "image" in model["modalities"]["input"],
        }
        entry = [f"- name: {name}"]
        entry.append(f"  edit_format: {'diff-fenced' if model['lab'] == 'google' else 'diff'}")
        entry.append("  use_repo_map: true")
        if model.get("temperature") is False:
            entry.append("  use_temperature: false")
        if provider == "anthropic":
            entry.append("  cache_control: true")
        elif any(option["type"] == "effort" for option in model.get("reasoning_options", [])):
            entry.append("  accepts_settings: [reasoning_effort]")
        settings.append("\n".join(entry))

Path.home().joinpath(".aider.model.metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")
Path.home().joinpath(".aider.model.settings.yml").write_text("\n".join(settings) + "\n")
print(f"Wrote metadata and settings for {len(metadata)} models")
```

Then run the script with the gateway's current catalog:

```bash filename="Terminal"
curl -s https://neon.com/models.json | python3 neon-aider-models.py
```

The files give each model its context window and prices for Aider's cost estimates, the `diff` edit format (`diff-fenced` for Gemini), and the temperature and reasoning settings it accepts. Each Claude model also gets an `anthropic/` name, which [Cache Claude prompts with the Anthropic Messages endpoint](#cache-claude-prompts-with-the-anthropic-messages-endpoint) uses. The script replaces both files, so back them up first if you already have them, and run the command again when the gateway adds models.

## Configure Aider to use the gateway

Aider reads its options from `~/.aider.conf.yml`, so add the gateway's base URL and your models to that file, with your own `base_url`. If the file already exists, add these keys to it:

```yaml filename="~/.aider.conf.yml"
openai-api-base: https://br-lingering-moon-bn4j2y01-api.ai.c-10.us-east-2.aws.neon.tech/v1
model: openai/claude-sonnet-5-5
weak-model: openai/claude-haiku-5-5
```

`openai-api-base` sends every `openai/` model request to the gateway's Chat Completions endpoint. `model` is the main model, which writes the edits, and `weak-model` writes commit messages and summarizes long chats, which Aider otherwise does with the main model.

Aider has no setting that runs a command to get its API key, so add a shell function to `~/.zshrc` or `~/.bashrc` that reads the token each time you start Aider:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
aider() {
  local token
  token="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" || return
  AIDER_OPENAI_API_KEY="$token" AIDER_ANTHROPIC_API_KEY="$token" command aider "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
aider() {
  local token
  token="$(cat ~/.neon-ai-gateway-token)" || return
  AIDER_OPENAI_API_KEY="$token" AIDER_ANTHROPIC_API_KEY="$token" command aider "$@"
}
```

</TabItem>

</Tabs>

Open a new terminal, or run `source ~/.zshrc` or `source ~/.bashrc`, so that `aider` runs the function. The function passes the token only to the Aider process it starts and the commands Aider runs, like `/run`:

- `AIDER_OPENAI_API_KEY` sets Aider's `--openai-api-key` option, which Aider applies after it loads `.env` files. A project `.env` with its own `OPENAI_API_KEY` would replace a plain `OPENAI_API_KEY` variable and break every request with `invalid or missing credential`, but it can't replace this one.
- `AIDER_ANTHROPIC_API_KEY` passes the same token for the `anthropic/` model names in [Cache Claude prompts with the Anthropic Messages endpoint](#cache-claude-prompts-with-the-anthropic-messages-endpoint).

If your shell exports `OPENAI_BASE_URL` for another tool, unset it in the terminal where you run Aider. LiteLLM uses that variable before `openai-api-base`, so Aider would send its requests and the Neon token to that URL.

## Check the connection

Run `aider` in a git repository, check that the banner shows `Main model: openai/claude-sonnet-5-5 with diff edit format` and `Weak model: openai/claude-haiku-5-5` without any warnings, and give it a task:

```text
Create primes.mjs that prints the first 10 prime numbers.
```

Aider replies with a SEARCH/REPLACE block for the new file and asks `Create new file?`. If you answer yes, it applies the edit and commits it. When the model suggests a command like `node primes.mjs`, Aider asks `Run shell command?` first, as in the Session tab of the [demo](#demo).

To check on the Neon side that Aider used the credential, run `neon credentials list -o yaml`. The `aider` entry's `last_used_at` field shows the time of its last request:

```yaml
- token_id: nak_live_1f2e3d4c5b6a7f8e9d0c1b2a3f4e5d6c
  token_id_short: 1f2e3d4c5b6a
  name: aider
  scopes:
    - ai_gateway:invoke
  branch_id: br-lingering-moon-bn4j2y01
  principal_type: user
  created_at: 2026-12-19T06:32:19Z
  last_used_at: 2026-12-19T06:40:05Z
```

## Choose a model

Start Aider with `--model`, like `aider --model openai/gpt-6-1-sol`, or switch in a session with `/model openai/kimi-k3`. `/models openai/claude` lists the gateway's Claude models from the metadata file, as in the Models tab of the [demo](#demo). Other searches, like `openai/gpt`, also match models from LiteLLM's own list that the gateway doesn't serve.

These model families work with Aider through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                                         | Model name             | Endpoint           |
| -------------------------------------------------------------- | ---------------------- | ------------------ |
| Claude, GPT, Gemini, Grok, Kimi, GLM, Qwen, Llama, and gpt-oss | `openai/<model-id>`    | Chat Completions   |
| Claude, with prompt caching                                    | `anthropic/<model-id>` | Anthropic Messages |

GPT models that require the Responses API, listed in the [model reference](/docs/ai-gateway/models), don't work with Aider, because Aider sends GPT requests to Chat Completions.

For models with reasoning effort levels, like Claude Sonnet 5.5, pass `--reasoning-effort high` or run `/reasoning-effort high` in a session, and Aider sends it to the gateway as `reasoning_effort`. Aider ignores `--thinking-tokens` for the gateway's models and prints a warning instead.

Models with image input in the catalog, like Claude, GPT, and Gemini, also accept images, like a screenshot, that you add to the chat with `/add` or on the command line. Aider leaves images out for models without image input in the metadata.

The `Tokens` line after each reply is Aider's own estimate, and [Check usage and spend](#check-usage-and-spend) shows how to get the gateway's counts.

## Rotate and revoke the credential

When you rotate the credential, Neon generates a new token and keeps the same token ID, `nak_live_...`. For the `aider` credential, you can find it in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also includes revoked credentials, so if more than one is named `aider`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Rotate the credential and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of an incorrect token ID:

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

New Aider sessions pick up the new token, but a session that's already open keeps the old one, and its next request fails with `invalid or missing credential`. Type `/exit` and run `aider --restore-chat-history` to continue the same conversation with the new token.

To stop Aider from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Aider's next request fails with the same `invalid or missing credential` error. To connect again, create a new credential as in [Create a credential for Aider](#create-a-credential-for-aider).

</Steps>

## Plan with one model and edit with another

In architect mode, the main model plans the change, and the editor model writes the edits. You can plan with a model like Claude Opus 5.5 and let Claude Sonnet 5.5 write the edits:

```bash filename="Terminal"
aider --architect --model openai/claude-opus-5-5 --editor-model openai/claude-sonnet-5-5
```

The banner lists both models, as in the Architect tab of the [demo](#demo). Aider passes each plan to the editor model without asking, because `--auto-accept-architect` is on by default, so pass `--no-auto-accept-architect` if you want to approve each plan first. In a regular session, `/architect <request>` uses architect mode for a single message.

## Cache Claude prompts with the Anthropic Messages endpoint

Aider resends your files and the repository map in every request. It can mark these parts for Claude's prompt caching, but on the Chat Completions endpoint, LiteLLM removes the marks, so Claude requests aren't cached. The `anthropic/` model names from the script send Claude requests to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) instead, which caches them. To use them, update `~/.aider.conf.yml` with your own `base_url`:

```yaml filename="~/.aider.conf.yml"
openai-api-base: https://br-lingering-moon-bn4j2y01-api.ai.c-10.us-east-2.aws.neon.tech/v1
set-env:
  - ANTHROPIC_API_BASE=https://br-lingering-moon-bn4j2y01-api.ai.c-10.us-east-2.aws.neon.tech/anthropic
model: anthropic/claude-sonnet-5-5
weak-model: anthropic/claude-haiku-5-5
cache-prompts: true
```

`ANTHROPIC_API_BASE` is the base URL that LiteLLM uses for `anthropic/` models. It's `base_url` with `/anthropic` but without `/v1`, because LiteLLM adds `/v1/messages`. The shell function already passes the token for these models as `AIDER_ANTHROPIC_API_KEY`. Keep the `openai-api-base` line, so that `/model openai/gpt-6-1-sol` still works in the same session.

Once caching is on, the banner shows `prompt cache` after the edit format. From the second request of a session, Claude reads the repeated part of each request from the cache, and the gateway bills cache reads at a lower price than input. Aider shows cache hits only when you start it with `--no-stream`, as in the Caching tab of the [demo](#demo), and its cost estimate doesn't apply the lower cache price.

Aider ignores `--reasoning-effort` for `anthropic/` names and prints `does not support 'reasoning_effort', ignoring`, so use a Claude model's `openai/` name when you want to set a reasoning effort. Check the Anthropic Messages endpoint's [supported models](/docs/ai-gateway/anthropic-messages#supported-models) before you use an `anthropic/` name. For example, `anthropic/gpt-6-1-sol` returns `model "gpt-6-1-sol" is not available on the anthropic_messages endpoint`.

## Run Aider in scripts and CI

On a CI runner, create a separate credential for each runner and store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`. Then add the model files, set the base URL and token as environment variables, and send one message:

```bash filename="Terminal"
curl -s https://neon.com/models.json | python3 neon-aider-models.py
export AIDER_OPENAI_API_BASE="https://br-lingering-moon-bn4j2y01-api.ai.c-10.us-east-2.aws.neon.tech/v1"
export AIDER_OPENAI_API_KEY="$NEON_AI_GATEWAY_TOKEN"
aider --model openai/claude-sonnet-5-5 --weak-model openai/claude-haiku-5-5 --yes-always --no-analytics \
  --message "Make primes.mjs print the primes on one line, separated by spaces." primes.mjs
```

With `--message`, Aider sends one message, applies and commits the edits, and exits. `--yes-always` answers yes to Aider's questions, but Aider still doesn't run the shell commands that the model suggests. `--no-analytics` keeps analytics off for the run, because Aider asks some users to opt in, and `--yes-always` would answer yes to that question too.

Set `user.name` and `user.email` in git on the runner first. Otherwise, Aider writes `Your Name` and `you@example.com` to the repository's git config and commits with them.

## Check usage and spend

Your AI Gateway balance is on the **AI gateway credits** card of the **Billing** page in the Neon Console. To see how many tokens went through the gateway, query the [consumption metrics API](/docs/guides/consumption-metrics) for the branch with `neon api`. Use the project, branch, and organization IDs from `neon status`:

```bash filename="Terminal" shouldWrap
neon api "/consumption_history/v2/branches?project_ids=<project-id>&branch_ids=<branch-id>&org_id=<org-id>&from=2026-12-19T00:00:00Z&to=2026-12-20T00:00:00Z&granularity=daily&metrics=ai_gateway_input_tokens,ai_gateway_output_tokens,ai_gateway_cached_input_tokens"
```

The response lists the input, output, and cached input tokens for each day, counted across every credential on the branch, not only Aider's. If your organization has per-model metrics enabled, add `&group_by=model` to get one value for each model. The API is available on paid plans, but not on the Free plan.

A credential has no spending cap of its own, and an organization [spending limit](/docs/introduction/spending-limits) doesn't apply to AI Gateway. Your prepaid balance limits what Aider can spend, along with the daily spend limit in [Usage limits](#usage-limits).

## Usage limits

Requests grow with the files in the chat and the length of the conversation. A request in a small repository starts at a few thousand input tokens, and a large file in the chat can add tens of thousands. A long session with large files can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

When a request exceeds a limit, the gateway returns `429`, and Aider waits and retries on its own. If the limit is still exceeded, Aider shows `litellm.RateLimitError` with the gateway's message while it keeps retrying.

## Troubleshooting

<details>
<summary>Unknown context window size and costs, using sane defaults</summary>

Aider has no metadata for that model name, so run the script from [Add the gateway's models to Aider](#add-the-gateways-models-to-aider), and check that the name starts with `openai/` and matches an ID in the [model catalog](/docs/ai-gateway/overview#available-models).

</details>

<details>
<summary>Model global.anthropic.claude-sonnet-5-5 does not support the temperature parameter</summary>

Aider has no settings for that model name, so it sent `temperature: 0`. Run the script from [Add the gateway's models to Aider](#add-the-gateways-models-to-aider), and check that the name you use is in `~/.aider.model.settings.yml`.

</details>

<details>
<summary>litellm.NotFoundError: NotFoundError: OpenAIException - 404 page not found</summary>

Check the base URL, because `openai-api-base` needs `base_url` with `/v1` and without `/chat/completions`. For `anthropic/` models, `ANTHROPIC_API_BASE` needs `base_url` with `/anthropic` and without `/v1`.

</details>

<details>
<summary>litellm.InternalServerError: InternalServerError: OpenAIException - Connection error</summary>

Aider couldn't reach the base URL, so check `openai-api-base` and run `echo $OPENAI_BASE_URL`. If your shell exports `OPENAI_BASE_URL`, LiteLLM uses it instead of `openai-api-base`, so unset it and start Aider again.

</details>

<details>
<summary>litellm.AuthenticationError: AuthenticationError: OpenAIException - invalid or missing credential</summary>

The gateway didn't accept the token, so first run `type aider` to check that `aider` is the shell function. Then check that `cut -c1-8 ~/.neon-ai-gateway-token` prints `nt_live_`, or `security find-generic-password -a "$USER" -s neon-ai-gateway -w | cut -c1-8` on macOS. If you set the token as `OPENAI_API_KEY`, a project `.env` file can replace it, so use the function from [Configure Aider to use the gateway](#configure-aider-to-use-the-gateway). To see if the credential was revoked, run `neon credentials list -o yaml` and look for a `revoked_at` field.

</details>

<details>
<summary>openai/claude-sonnet-5-5 expects these environment variables - OPENAI_API_KEY: Not set</summary>

Aider started without the token, for example in a terminal that hasn't loaded the shell function yet. Open a new terminal, or `source` the file you added the function to. If the message names `ANTHROPIC_API_KEY`, check that the function sets `AIDER_ANTHROPIC_API_KEY`.

</details>

<details>
<summary>Missing Anthropic API Key - A call is being made to anthropic but no key is set</summary>

The model name has no prefix, like `claude-sonnet-5-5`, so LiteLLM sent it to Anthropic instead of the gateway. Use `openai/claude-sonnet-5-5` instead, or use `anthropic/claude-sonnet-5-5` with `ANTHROPIC_API_BASE` set to the gateway.

</details>

<details>
<summary>unknown model "claude-opus-9-9"</summary>

The gateway doesn't serve that model ID, so pick one from the [model catalog](/docs/ai-gateway/overview#available-models).

</details>

<details>
<summary>model "gpt-5-3-codex" is not available on the chat_completions endpoint</summary>

That model needs the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), but Aider uses Chat Completions for `openai/` models, so pick another GPT model from [Choose a model](#choose-a-model).

</details>

<details>
<summary>The specified item could not be found in the keychain</summary>

The `neon-ai-gateway` keychain item doesn't exist, so the shell function stopped before it started Aider. Run the macOS command in [Create a credential for Aider](#create-a-credential-for-aider) to add it.

</details>

<details>
<summary>litellm.RateLimitError: RateLimitError: OpenAIException - You've exceeded your AI Gateway input token limit</summary>

A request exceeded a [usage limit](#usage-limits), and Aider retries it on its own.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic API key to use Aider with Neon AI Gateway?">
No, Aider connects to the gateway with a Neon credential that has the `ai_gateway:invoke` scope, and Neon charges usage against your AI Gateway prepaid balance. You do need AI Gateway credits, which you can buy on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Which models can Aider use through the gateway?">
The chat models in the [model catalog](/docs/ai-gateway/overview#available-models) that work on the Chat Completions endpoint, from Claude, GPT, Gemini, Grok, Kimi, GLM, Qwen, Llama, and gpt-oss. It doesn't include models that only work on the OpenAI Responses endpoint.
</FaqItem>

<FaqItem question="What happens to the code Aider sends to the gateway?">
Aider sends your prompts, a map of your repository, and the contents of the files you add to the chat in each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for details on what Databricks and the model providers may retain.
</FaqItem>

</Faq>

## Next steps

- To learn about Aider's chat modes, git integration, and options, see the [Aider documentation](https://aider.chat/docs/).
- To learn about request options, streaming, and error codes, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To learn about prompt caching and extended thinking for Claude, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
