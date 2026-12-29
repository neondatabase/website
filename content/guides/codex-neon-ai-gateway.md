---
title: Use OpenAI Codex CLI with Neon AI Gateway
subtitle: Connect the Codex CLI to Neon AI Gateway's OpenAI Responses endpoint and run GPT models with one Neon credential, without an OpenAI API key or a ChatGPT plan.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-10T11:46:13.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

The [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) can log in with a ChatGPT plan or an OpenAI API key. [Neon AI Gateway](/docs/ai-gateway/overview) provides an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), the API that Codex talks to, for each branch of your project. You can use it as a model provider for Codex with a Neon credential instead.

The credential works with all GPT models in the gateway catalog. You pay for usage out of your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the providers' list prices, without any markup from Neon. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to give Codex metadata for the gateway's models and configure the provider. You'll also test streaming and tool calls and select models.

## Demo

The tabs below show Codex CLI 0.175.0 running through the gateway:

<Tabs labels={["Session", "Status", "Models"]}>

<TabItem>

**Session** shows Codex on GPT-6.1 Sol writing `primes.mjs` with a patch, running it with `node`, and reporting the output. Each step is a tool call that the model streamed through the gateway and Codex ran on your machine.

![Codex creating and running primes.mjs on GPT-6.1 Sol through Neon AI Gateway](https://cdn.neonapi.io/public/guides/codex-neon-ai-gateway/codex-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Status** shows `/status` with `neon` as the model provider.

![Codex /status showing the neon model provider and GPT-6.1 Sol](https://cdn.neonapi.io/public/guides/codex-neon-ai-gateway/codex-neon-ai-gateway-status.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker, which lists only models that the gateway serves after you add the model catalog in this guide.

![Codex /model picker listing GPT-6.1 Terra, GPT-6.1 Sol, GPT-6 Astra, GPT-6 Sol, GPT-6 Luna, and GPT-5.6 models](https://cdn.neonapi.io/public/guides/codex-neon-ai-gateway/codex-neon-ai-gateway-model.png)

</TabItem>

</Tabs>

## How Codex uses the gateway

Codex sends all model requests to the gateway with `stream: true`. When the model requests a tool, such as a shell command or file patch, Codex runs it on your machine, in its sandbox, and sends the output back in the next request. The gateway only sees model requests. It never runs your commands:

<InlineSvg src="/docs/guides/codex-neon-ai-gateway/codex-neon-ai-gateway-flow.svg" title="Codex reads a Neon AI Gateway token from your keychain or a token file with its auth command. Codex on your machine sends each model request with its tools to the Neon AI Gateway OpenAI Responses endpoint, which sends it to the GPT model and streams the events back. When the response ends in a tool call, such as a shell command or a file patch, Codex runs it in its sandbox on your machine and sends the output to the gateway in the next request." />

## Prerequisites

- The [Codex CLI](https://learn.chatgpt.com/docs/codex/cli), installed with `npm i -g @openai/codex`
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir codex-neon && cd codex-neon
neon link --project-name codex --region-id aws-us-east-2
```

`neon link` writes a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Codex

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `codex` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name codex -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name codex -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, readable only by your user.

</TabItem>

</Tabs>

The credential can't access Object Storage or Neon Functions, and it's separate from the credentials your apps use, so you can rotate or revoke it without affecting them.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           codex (patient-queen-81798653)
Branch            main (br-summer-frost-bew702d4)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-summer-frost-bew702d4-api.ai.c-9.us-east-2.aws.neon.tech"
}
```

The Codex base URL is `base_url` with `/openai/v1` at the end. Codex adds `/responses` to it, so don't include that part.

## Create a model catalog for the gateway

Codex has metadata about each OpenAI model, like its reasoning levels, tools, and context window, indexed by model IDs like `gpt-6.1-sol`. The gateway uses model IDs with dashes, like `gpt-6-1-sol`, and doesn't accept the dotted IDs. If Codex sees a model ID it doesn't recognize, it warns with a message ending in `Defaulting to fallback metadata`, omits tools such as `apply_patch`, and doesn't send a reasoning level. It also includes the dotted model IDs in the `/model` picker, which the gateway doesn't accept.

To fix both, save this script as `~/.codex/neon-models.mjs`. It reads the catalog built into Codex, renames each model to its gateway ID, and keeps only models in the gateway's public catalog at [`neon.com/models.json`](https://neon.com/models.json):

```javascript filename="~/.codex/neon-models.mjs"
// Reads Codex's bundled model catalog on stdin. Prints the models that Neon AI Gateway serves,
// renamed to gateway model IDs, with only the reasoning efforts that the gateway accepts.
const { models } = JSON.parse(await new Response(process.stdin).text());
const gateway = (await (await fetch('https://neon.com/models.json')).json()).neon.models;

const catalog = [];
for (const model of models) {
  const slug = model.slug.replace(/^gpt-(\d+)\.(\d+)/, 'gpt-$1-$2');
  const efforts = gateway[slug]?.reasoning_options?.find((option) => option.type === 'effort')?.values;
  if (!gateway[slug]?.released || !efforts) continue;
  catalog.push({
    ...model,
    slug,
    supported_reasoning_levels: model.supported_reasoning_levels.filter((level) => efforts.includes(level.effort)),
  });
}
console.log(JSON.stringify({ models: catalog }));
```

The script also removes the `ultra` reasoning level from Codex's catalog. The gateway returns `400` for it with `Supported values are: 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', and 'max'`.

Run it with the catalog from your installed Codex version:

```bash filename="Terminal"
codex debug models --bundled | node ~/.codex/neon-models.mjs > ~/.codex/neon-models.json
```

The catalog is based on your Codex version, so run the command again if you update Codex.

## Configure Codex to use the gateway

Add the gateway as a model provider named `neon` to your user config file, `~/.codex/config.toml`, with your own `base_url`. If you have a config file already, add these keys to it. Put the top-level keys before any `[table]` in the file.

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```toml filename="~/.codex/config.toml"
model = "gpt-6-1-sol"
model_provider = "neon"
model_catalog_json = "~/.codex/neon-models.json"

[model_providers.neon]
name = "Neon AI Gateway"
base_url = "https://br-summer-frost-bew702d4-api.ai.c-9.us-east-2.aws.neon.tech/openai/v1"
wire_api = "responses"

[model_providers.neon.auth]
command = "security"
args = ["find-generic-password", "-s", "neon-ai-gateway", "-w"]
```

</TabItem>

<TabItem>

```toml filename="~/.codex/config.toml"
model = "gpt-6-1-sol"
model_provider = "neon"
model_catalog_json = "~/.codex/neon-models.json"

[model_providers.neon]
name = "Neon AI Gateway"
base_url = "https://br-summer-frost-bew702d4-api.ai.c-9.us-east-2.aws.neon.tech/openai/v1"
wire_api = "responses"

[model_providers.neon.auth]
command = "sh"
args = ["-c", "cat ~/.neon-ai-gateway-token"]
```

</TabItem>

</Tabs>

In the config above:

- `model` is the gateway model ID that Codex will use by default. Set it, because Codex otherwise uses its built-in default model, which the gateway doesn't serve.
- `model_catalog_json` is the path to the catalog you created in the previous step.
- `wire_api = "responses"` uses the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). It's the only value Codex supports and also the default, so the line is optional, but it shows which API the provider uses.
- `[model_providers.neon.auth]` is a command that outputs the token, which Codex sends in the `Authorization: Bearer` header. Codex runs the command again every five minutes, and on a `401` response. It doesn't run it in a shell, so `~` in `args` won't be expanded, which is why the Linux version uses `sh -c` to run `cat`.

You could set the token as an environment variable and use `env_key = "NEON_AI_GATEWAY_TOKEN"` instead of the `auth` table, but then every shell you start Codex from would need to have it set. Codex rejects a provider that sets both with `provider auth cannot be combined with env_key`. [Run Codex in scripts and CI](#run-codex-in-scripts-and-ci) uses `env_key`.

The provider has to be in your user config. Codex ignores `model_provider` in a project's `.codex/config.toml` and prints `Ignored unsupported project-local config keys`.

The interactive `codex` command starts a background server that persists when you exit, with the config it started with. If you've used Codex before, or whenever you change `config.toml`, restart it so that new sessions use the new config:

```bash filename="Terminal"
codex app-server daemon restart
```

## Check the connection

In a project directory, run `codex`. Use `/status` and go to the **Configuration** tab. It should say `neon` for `Model provider`, as in the [Status](#demo) tab. The footer shows `GPT-6.1-Sol default`.

Then give it a task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Codex uses `apply_patch` to write the file and runs `node primes.mjs`. It responds with `2 3 5 7 11 13 17 19 23 29`, as shown in the [Session](#demo) tab. You can press `Ctrl+T` to see the tool calls. Each response streams in as the model generates it.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name   Principal Type  Scopes             Created At
nak_live_2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e  codex  user            ai_gateway:invoke  2026-12-10T10:58:27Z
```

## Choose a model

Codex uses the `model` you configured. You can use `/model` in a session to change models, which also sets the reasoning level. You can also start with `codex -m gpt-6-sol`. The [gateway catalog](/docs/ai-gateway/overview#available-models) lists each model's ID and prices.

The catalog file from [Create a model catalog for the gateway](#create-a-model-catalog-for-the-gateway) includes the gateway's GPT models that Codex has metadata for. You can select other GPT models from the gateway catalog with `-m`, like `gpt-5-3-codex`, but Codex prints the fallback metadata warning for them.

To keep a different model and reasoning level for some sessions, put them in a profile file. Codex loads `~/.codex/config.toml` and then the profile's keys on top:

```toml filename="~/.codex/deep.config.toml"
model = "gpt-6-sol"
model_reasoning_effort = "high"
```

Start it with `codex -p deep`.

Shell commands, `apply_patch` edits, image input via `-i`, subagents, `/compact`, session resume, and prompt caching also work through the gateway. After the first request of a task, most of each request's input is read from the cache. Cache reads cost less than uncached input.

Codex's web search tool works with `gpt-5-5` and `gpt-5-3-codex`. With GPT-6.1 Sol, Codex doesn't send the tool to the gateway.

The endpoint only serves OpenAI models. Running `codex -m claude-sonnet-5-5` returns `model "claude-sonnet-5-5" is not available on the openai_responses endpoint`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `codex` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials. If more than one is named `codex`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

Running sessions continue to work. Their next request uses the old token and receives a `401`, and Codex runs the auth command and retries with the new token. The prompt goes through without an error.

To stop Codex from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Later prompts fail with `unexpected status 401 Unauthorized: invalid or missing credential` after Codex retries them. To reconnect to the gateway, create a new credential as in [Create a credential for Codex](#create-a-credential-for-codex).

</Steps>

## Run Codex in scripts and CI

On a machine without a keychain, such as a CI runner, write a config that reads the token from an environment variable. Create a separate credential for each runner, store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`, and run `codex exec`:

```bash filename="Terminal"
mkdir -p ~/.codex
cat > ~/.codex/config.toml <<'EOF'
model = "gpt-6-1-sol"
model_provider = "neon"

[model_providers.neon]
name = "Neon AI Gateway"
base_url = "https://br-summer-frost-bew702d4-api.ai.c-9.us-east-2.aws.neon.tech/openai/v1"
env_key = "NEON_AI_GATEWAY_TOKEN"
EOF
codex exec "Reply with only the word: pong"
```

```text
pong
```

`codex exec` prints the final message to stdout and progress to stderr. It runs in a read-only sandbox by default and rejects any request for approval, so pass `--sandbox workspace-write` if the task needs to write files in the checkout. You'll also need to pass `--skip-git-repo-check` if you're not in a git repository. Codex prints the fallback metadata warning without the catalog, but the run works. To add it, run the catalog command from [Create a model catalog for the gateway](#create-a-model-catalog-for-the-gateway) as part of the job and add the `model_catalog_json` line.

## Usage limits

Each request to the gateway includes Codex's instructions, tool definitions, and the conversation so far, so long sessions can hit the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request exceeds the token limit per minute, Codex retries and shows `Server is busy, reconnecting` and `Exceeded retry limit, last status: 429 Too Many Requests`. The response arrives once the minute resets.

## Troubleshooting

<details>
<summary>Model metadata for gpt-6-1-sol not found</summary>

Codex doesn't have metadata for that model ID, so it uses fallback values. Create the [model catalog](#create-a-model-catalog-for-the-gateway), and make sure `model_catalog_json` has its path.

</details>

<details>
<summary>unexpected status 404 Not Found: 404 page not found, url: .../responses</summary>

The base URL is wrong. The `url` in the message is the path that Codex tried to access. It should end in `/openai/v1/responses`. Set `base_url` to the `base_url` of the branch, with `/openai/v1` at the end.

</details>

<details>
<summary>unknown model "gpt-6.1-sol"</summary>

The gateway doesn't have that model ID. Gateway model IDs use dashes, like `gpt-6-1-sol`. Pick one from the [gateway catalog](/docs/ai-gateway/overview#available-models), or create the [model catalog](#create-a-model-catalog-for-the-gateway) so that `/model` shows the gateway IDs.

</details>

<details>
<summary>unexpected status 401 Unauthorized: invalid or missing credential</summary>

The credential was revoked, or the auth command printed something other than an AI Gateway token. Run `neon credentials list -o yaml` and check the `revoked_at` field. Also check that the auth command prints an `nt_live_` token when you run it from a terminal, such as `security find-generic-password -s neon-ai-gateway -w`.

</details>

<details>
<summary>provider auth command sh exited with status exit status: 1</summary>

The auth command failed. The error output from it is included in the rest of the message, like `No such file or directory` if the token file doesn't exist. If you used `~` in the `args` without `sh -c`, Codex doesn't expand it, so use the Linux config as shown.

</details>

<details>
<summary>Missing environment variable: NEON_AI_GATEWAY_TOKEN</summary>

The provider uses `env_key`, and the variable isn't set in the shell that started Codex. Export it, or use the `auth` table from [Configure Codex to use the gateway](#configure-codex-to-use-the-gateway).

</details>

<details>
<summary>Not inside a trusted directory and --skip-git-repo-check was not specified</summary>

`codex exec` runs only in a git repository or a folder that you trusted in an interactive session. Run it from a repository, or pass `--skip-git-repo-check`.

</details>

<details>
<summary>codex exec stops at Reading additional input from stdin...</summary>

When stdin is piped, `codex exec` reads it to the end and appends it to the prompt as a `<stdin>` block. If the pipe stays open, Codex waits for it to close. Run `codex exec "..." < /dev/null` to skip it.

</details>

<details>
<summary>Server is busy, reconnecting</summary>

If the message continues with `last status: 429 Too Many Requests`, a [usage limit](#usage-limits) was hit. Codex retries on its own.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI API key or a ChatGPT plan to use Codex with Neon AI Gateway?">
No. Codex uses a Neon credential with the `ai_gateway:invoke` scope to authenticate with the gateway. Usage is billed to your Neon AI Gateway prepaid balance. You do need to have credits in AI Gateway. You can get those on any Neon plan, including Free.
</FaqItem>

<FaqItem question="Can I keep signing in with ChatGPT for some sessions?">
Yes. Instead of putting the gateway config in `~/.codex/config.toml`, you can put it in a profile file. Save the `model`, `model_provider`, and `model_catalog_json` keys and the `[model_providers.neon]` tables to `~/.codex/neon.config.toml`, and run those sessions with `codex -p neon`. `codex` without the profile uses the default `openai` provider.
</FaqItem>

<FaqItem question="Which models can Codex use through the gateway?">
All GPT models in the [gateway catalog](/docs/ai-gateway/overview#available-models). You can't use Claude, Gemini, or open-weight models with Codex, because they're not available from the OpenAI Responses endpoint.
</FaqItem>

<FaqItem question="Does the gateway support streaming and tool calls for Codex?">
Yes. Codex always streams responses, and the gateway streams text, reasoning, function call, and custom tool call events back as they come in. Codex runs tools on your machine and sends the output back in the next request.
</FaqItem>

<FaqItem question="What happens to the code Codex sends to the gateway?">
Codex sends your prompts, and any file contents it reads, as part of the requests. You can read about what Databricks and OpenAI might store in [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about streaming, web search, and which models need the endpoint, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- To let Codex refactor a schema on its own Neon branch, see [Safe AI-powered schema refactoring with OpenAI Codex and Neon](/guides/openai-codex-neon-mcp).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
