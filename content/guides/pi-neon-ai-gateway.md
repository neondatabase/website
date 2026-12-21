---
title: Use Pi with Neon AI Gateway
subtitle: Add Neon AI Gateway to Pi as a custom provider and run Claude, GPT, Gemini, Kimi, and GLM models with one Neon credential, with Claude on Anthropic Messages and GPT on OpenAI Responses.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-20T18:00:00.000Z'
updatedOn: '2026-12-21T08:08:45.649Z'
---

[Pi](https://pi.dev) is an open-source coding agent that runs in your terminal. Its source and docs are in the [Pi repository](https://github.com/earendil-works/pi).

Pi has no built-in Neon provider, so you add [Neon AI Gateway](/docs/ai-gateway/overview) as a custom provider in Pi's `models.json` file. Pi then sends Claude models to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), GPT models to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and other models to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential works for all three. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway to Pi with a script and check the connection. You'll also pick models and thinking levels, check prompt caching, and run Pi in scripts and CI.

## Demo

The tabs below show Pi 1.10.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Thinking", "Caching"]}>

<TabItem>

**Session** shows Pi on Claude Sonnet 5.5 writing `primes.mjs` with its `write` tool, running it with its `bash` tool, and reporting the output. The footer shows input and output tokens, cache reads (`R`), the cache hit rate (`CH`), and the cost.

![Pi on Claude Sonnet 5.5 writing and running primes.mjs through Neon AI Gateway](/docs/guides/pi-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker with the gateway's models, each marked `[neon]`.

![Pi /model picker listing the Neon AI Gateway models](/docs/guides/pi-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Thinking** shows the `/thinking` picker for Claude Sonnet 5.5. The picker lists only the levels that the catalog gives the model, so `off` isn't there.

![Pi /thinking picker for Claude Sonnet 5.5 showing low, medium, high, xhigh, and max](/docs/guides/pi-neon-ai-gateway-thinking.png)

</TabItem>

<TabItem>

**Caching** shows the footer after a second prompt in the same Claude Sonnet 5.5 session, with cache reads (`R`) and the cache hit rate (`CH`).

![Pi footer showing cache reads and the cache hit rate on Claude Sonnet 5.5](/docs/guides/pi-neon-ai-gateway-caching.png)

</TabItem>

</Tabs>

## How Pi uses the gateway

Pi reads `models.json`, which names the gateway's models and the endpoint for each one. Before each request, Pi runs the key command in that file, which reads the token from your keychain or a token file. Each request carries Pi's system prompt, its tool definitions, and the conversation. The gateway streams the reply back. When the model calls a tool, such as `bash`, `edit`, or `write`, Pi runs it on your machine and sends the output in the next request. The gateway receives only the model requests:

<InlineSvg src="/docs/guides/pi-neon-ai-gateway-flow.svg" title="Pi on your machine gets a Neon AI Gateway token by running the key command in models.json, which reads your keychain or a token file before each request. It sends each model request to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and all other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as bash, edit, or write, Pi runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/quickstart.md), installed with `npm install -g --ignore-scripts @earendil-works/pi-coding-agent`. The npm install needs Node.js 22.19 or later. Pi's quickstart also has an installer.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a folder, and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir pi-neon && cd pi-neon
neon link --project-name pi --region-id aws-us-east-2
```

`neon link` creates a `.neon` file, and later commands read the project and branch from it. It also writes a `.env.local` file with the project's connection variables. AI Gateway is enabled by default for new projects. If your account belongs to more than one organization, add `--org-id <org-id>` to the `neon link` command. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Pi

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on each branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `pi` and save its token in the same command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name pi -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name pi -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`. A separate credential for Pi lets you rotate or revoke it without affecting the default credential or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project and branch IDs, which appear in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           pi (rough-waterfall-75785867)
Region            aws-us-east-2
Postgres Version  18
Organization      org-little-queen-96793811
Branch            main (br-silent-poetry-bnjavujl)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-silent-poetry-bnjavujl-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Save the `base_url` value. The script in the next step adds the endpoint paths to it.

## Add the gateway to Pi

Pi doesn't know Neon's models, and the endpoint depends on the model family. The script below reads the gateway's public catalog at [`neon.com/models.json`](https://neon.com/models.json) and writes a `neon` provider to Pi's `models.json` file. Save it as `neon-pi-models.mjs` in your `pi-neon` folder:

```js filename="neon-pi-models.mjs"
// Writes a `neon` provider to Pi's models.json from Neon AI Gateway's public model catalog.
// Usage: node neon-pi-models.mjs <branch-base-url> [catalog.json]
// Claude models use anthropic-messages at <base>/anthropic, GPT-5 and GPT-6 models use
// openai-responses at <base>/openai/v1, and every other model uses openai-completions at <base>/v1.
// Other providers in models.json are kept. The file goes to $PI_CODING_AGENT_DIR (default ~/.pi/agent).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [baseArg, catalogFile] = process.argv.slice(2);
if (!baseArg) {
  console.error('Usage: node neon-pi-models.mjs <branch-base-url> [catalog.json]');
  process.exit(1);
}
const base = baseArg.replace(/\/+$/, '');
const catalogText = catalogFile
  ? fs.readFileSync(catalogFile, 'utf8')
  : await (await fetch('https://neon.com/models.json')).text();
const models = JSON.parse(catalogText).neon.models;

const LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
const RESPONSES_MODEL = /^gpt-[56]/;
// These Claude models reject thinking.type "enabled" and need adaptive thinking with an effort level.
// The other Claude models accept "enabled" with a budget, which is Pi's default request shape.
const ADAPTIVE_CLAUDE = /^claude-(opus-5|sonnet-5|haiku-5|fable-5|opus-4-[78])/;

function thinkingLevelMap(reasoningOptions = []) {
  const efforts = reasoningOptions.find((option) => option.type === 'effort')?.values ?? [];
  const map = {};
  for (const level of LEVELS) map[level] = efforts.includes(level) ? level : null;
  if (efforts.includes('none')) map.off = 'none';
  return map;
}

function toPiModel(id, model) {
  const cost = model.cost ?? {};
  const entry = {
    id,
    name: model.name,
    input: model.modalities?.input?.includes('image') ? ['text', 'image'] : ['text'],
    contextWindow: model.limit.context,
    maxTokens: model.limit.output,
    cost: { input: cost.input ?? 0, output: cost.output ?? 0, cacheRead: cost.cache_read ?? 0, cacheWrite: cost.cache_write ?? 0 },
  };
  if (cost.tiers?.length) {
    entry.cost.tiers = cost.tiers.map((tier) => ({
      inputTokensAbove: tier.tier.size,
      input: tier.input,
      output: tier.output,
      cacheRead: tier.cache_read ?? 0,
      cacheWrite: tier.cache_write ?? 0,
    }));
  }
  if (model.lab === 'anthropic') {
    entry.api = 'anthropic-messages';
    entry.baseUrl = `${base}/anthropic`;
    if (ADAPTIVE_CLAUDE.test(id)) entry.compat = { forceAdaptiveThinking: true };
    // claude-opus-4-1 rejects Pi's eager tool streaming field and its thinking display field.
    if (id === 'claude-opus-4-1') entry.compat = { supportsEagerToolInputStreaming: false };
  } else if (RESPONSES_MODEL.test(id)) {
    entry.api = 'openai-responses';
    entry.baseUrl = `${base}/openai/v1`;
  } else {
    entry.api = 'openai-completions';
    entry.baseUrl = `${base}/v1`;
  }
  if (model.reasoning_options?.length && id !== 'claude-opus-4-1') {
    entry.reasoning = true;
    // Only effort-based models get a level map. Budget-only models keep Pi's default levels.
    if (model.reasoning_options.some((option) => option.type === 'effort')) {
      entry.thinkingLevelMap = thinkingLevelMap(model.reasoning_options);
    }
  }
  return entry;
}

const piModels = Object.entries(models)
  // Google image models return content arrays that Pi prints as [object Object], so they are left out.
  .filter(([, model]) => model.released && model.modalities?.output?.includes('text') && model.limit?.context)
  .filter(([, model]) => !(model.lab === 'google' && model.modalities.output.includes('image')))
  .map(([id, model]) => toPiModel(id, model))
  .sort((a, b) => a.id.localeCompare(b.id));

// The default reads the keychain item on macOS and the token file elsewhere.
// NEON_KEY_COMMAND overrides it, for example when the config is generated on one machine and used in another.
const keyCommand =
  process.env.NEON_KEY_COMMAND ||
  (process.platform === 'darwin'
    ? '!security find-generic-password -a "$USER" -s neon-ai-gateway -w'
    : '!cat ~/.neon-ai-gateway-token');

const agentDir = process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi', 'agent');
const file = path.join(agentDir, 'models.json');
const existing = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
existing.providers = existing.providers ?? {};
existing.providers.neon = {
  name: 'Neon AI Gateway',
  apiKey: keyCommand,
  compat: { supportsStore: false },
  models: piModels,
};
fs.mkdirSync(agentDir, { recursive: true });
fs.writeFileSync(file, JSON.stringify(existing, null, 2) + '\n', { mode: 0o600 });
console.log(`Wrote ${piModels.length} Neon models to ${file}`);
```

Run it with your branch's `base_url`:

```bash filename="Terminal"
node neon-pi-models.mjs https://br-silent-poetry-bnjavujl-api.ai.c-10.us-east-2.aws.neon.tech
```

The script prints the number of models it wrote, and that count changes as the catalog changes. Run it again when the gateway adds models. The `neon` provider is the only entry it replaces, so other providers in `models.json` stay as they are. Back up the file first if you edited it yourself.

The script sets the provider's `apiKey` to a shell command: `!cat ~/.neon-ai-gateway-token` on Linux and WSL, and the keychain command on macOS. Pi runs that command to read the token, so the token never goes into `models.json`. Set `NEON_KEY_COMMAND` before you run the script to use a different command.

Each model gets the endpoint that its family uses. For example, the `claude-sonnet-5-5` entry looks like this:

```json filename="~/.pi/agent/models.json (excerpt)"
{
  "providers": {
    "neon": {
      "name": "Neon AI Gateway",
      "apiKey": "!cat ~/.neon-ai-gateway-token",
      "compat": {
        "supportsStore": false
      },
      "models": [
        {
          "id": "claude-sonnet-5-5",
          "name": "Claude Sonnet 5.5",
          "input": [
            "text",
            "image"
          ],
          "contextWindow": 1000000,
          "maxTokens": 128000,
          "cost": {
            "input": 2,
            "output": 10,
            "cacheRead": 0.2,
            "cacheWrite": 2.5
          },
          "api": "anthropic-messages",
          "baseUrl": "https://br-silent-poetry-bnjavujl-api.ai.c-10.us-east-2.aws.neon.tech/anthropic",
          "compat": {
            "forceAdaptiveThinking": true
          },
          "reasoning": true,
          "thinkingLevelMap": {
            "off": null,
            "minimal": null,
            "low": "low",
            "medium": "medium",
            "high": "high",
            "xhigh": "xhigh",
            "max": "max"
          }
        }
      ]
    }
  }
}
```

The `forceAdaptiveThinking` flag tells Pi to send `thinking.type: "adaptive"` for the Claude models that reject the older `enabled` form. Without it, a Claude request fails with `"thinking.type.enabled" is not supported for this model`. The `supportsStore` flag on the provider turns off the `store` field, which Gemini models on Chat Completions don't accept.

## Check the connection

Start Pi in a project folder, select the gateway's model with `--provider` and `--model`, and give it a task:

```bash filename="Terminal"
pi --provider neon --model claude-sonnet-5-5
```

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Pi calls its `write` tool to create `primes.mjs` and its `bash` tool to run `node primes.mjs`, then replies with the output. You can see this in the Session tab of the [demo](#demo). Pi doesn't ask before it runs a command. The commands run with your user's permissions, as [Pi's security docs](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/security.md) describe.

To check on the Neon side that Pi used the credential, run `neon credentials list -o yaml`. The `pi` entry's `last_used_at` field shows the time of its last request:

```yaml
- token_id: nak_live_1f2e3d4c5b6a7f8e9d0c1b2a3f4e5d6c
  token_id_short: 1f2e3d4c5b6a
  name: pi
  scopes:
    - ai_gateway:invoke
  branch_id: br-silent-poetry-bnjavujl
  principal_type: user
  created_at: 2026-12-21T02:10:11Z
  last_used_at: 2026-12-21T02:14:05Z
```

## Choose a model

Pass a model ID with `--model`, like `pi --provider neon --model gpt-6-1-sol`, or switch models in a session with `/model`. `Ctrl+P` cycles through the models in the scope that `--models` sets. Pass `--models` with a comma-separated list of model IDs to limit the cycle to those models. With `pi --models neon/kimi-k3,neon/claude-sonnet-5-5`, Pi starts on `kimi-k3`, and each `Ctrl+P` switches to the other model in the list.

These models work with tool calls with the configuration in this guide:

| Endpoint                                  | Model IDs                                                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Anthropic Messages (`anthropic-messages`) | `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`                                                                                     |
| OpenAI Responses (`openai-responses`)     | `gpt-6-1-sol`, `gpt-6-sol`, `gpt-6-luna`, `gpt-5-5`, `gpt-5-4-mini`, `gpt-5-3-codex`                                                                               |
| Chat Completions (`openai-completions`)   | `gemini-3-flash`, `gemini-3-1-pro`, `gemini-3-8-flash`, `gemini-4-argon`, `kimi-k3`, `glm-5-3`, `qwen35-122b-a10b`, `grok-4-7`, `llama-4-maverick`, `gpt-oss-120b` |

Models with a reasoning effort accept the levels the catalog lists for them. Pick a level with `--thinking <level>` or `/thinking`, or cycle levels with Shift+Tab. The [thinking table](#pick-thinking-levels) shows the value that Pi sends for each level.

The script adds image input for each model whose catalog entry accepts images, so you can attach an image with `@file`. Pi scales down large images before it sends them. For a text-only model, like GLM-5.3, Pi replaces the image with the text `(image omitted: model does not support images)`, and the model answers without the image.

To make a model the default, set it in `~/.pi/agent/settings.json`:

```json filename="~/.pi/agent/settings.json"
{
  "defaultProvider": "neon",
  "defaultModel": "claude-sonnet-5-5",
  "defaultThinkingLevel": "medium"
}
```

## Rotate and revoke the credential

Rotating a credential replaces its token and keeps the token ID, `nak_live_...`. Find the ID for the `pi` credential with `neon credentials list`. The list also includes revoked credentials, so if more than one is named `pi`, use the one without a `revoked_at` field in `neon credentials list -o yaml`. Then rotate it and save the new token where the old one was:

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

The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of an incorrect token ID.

Pi runs the key command before each request, so an open session uses the new token on its next request.

Pi caches the output of a `!` command in `auth.json` for the life of the process. An open session keeps the old token and gets `401` after rotation. Keep the key in the `models.json` key command. Don't use `/login`, which saves its key to `auth.json`.

To stop Pi from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

In print mode after the revoke, Pi prints this error and exits with code `1`:

```text
401 {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

To connect again, create a new credential as in [Create a credential for Pi](#create-a-credential-for-pi), and save its token in the same place.

</Steps>

## Pick thinking levels

Pi sends the thinking level in the field that each endpoint uses. This table shows the value that Pi sends for each level:

| Pi level | Claude Sonnet 5.5 (`output_config.effort`) | GPT-6.1 Sol (`reasoning.effort`) | Gemini 3 Flash (`reasoning_effort`) | Kimi K3 (`reasoning_effort`) |
| -------- | ------------------------------------------ | -------------------------------- | ----------------------------------- | ---------------------------- |
| `off`    | `low`                                      | `low`                            | `low`                               | `none`                       |
| `low`    | `low`                                      | `low`                            | `low`                               | `low`                        |
| `high`   | `high`                                     | `high`                           | `high`                              | `high`                       |
| `max`    | `max`                                      | `max`                            | `high`                              | `max`                        |

Pi sends `thinking.type: "adaptive"` with each Claude Sonnet 5.5 request, and the level changes only the effort value. When the catalog gives a model no value for a level, Pi uses the closest level that the model offers. `off` becomes `low` for Claude Sonnet 5.5, GPT-6.1 Sol, and Gemini 3 Flash, and `max` becomes `high` for Gemini 3 Flash.

## Check prompt caching and usage

Pi sends `cache_control` markers with each Claude request on the Anthropic Messages endpoint, and the gateway forwards them, so later requests in a session read from the cache. The footer shows cache reads (`R`) and the cache hit rate (`CH`), as in the Caching tab of the [demo](#demo). Pi sends no `cache_control` markers on Chat Completions, so the script routes Claude models to Anthropic Messages.

Pi computes the cost in the footer from the `cost` values that the script wrote to `models.json`. Those values come from the catalog, so the footer follows the per-token list prices in the [model catalog](/docs/ai-gateway/models#pricing).

To see how many tokens went through the gateway, query the [consumption metrics API](/docs/guides/consumption-metrics) for the branch with `neon api`. Use the project, branch, and organization IDs from `neon status`:

```bash filename="Terminal" shouldWrap
neon api "/consumption_history/v2/branches?project_ids=<project-id>&branch_ids=<branch-id>&org_id=<org-id>&from=2026-12-21T00:00:00Z&to=2026-12-22T00:00:00Z&granularity=daily&metrics=ai_gateway_input_tokens,ai_gateway_output_tokens,ai_gateway_cached_input_tokens"
```

The response counts tokens for the whole branch, not only Pi's credential. The API is available on paid plans, but not on the Free plan. Your AI Gateway balance is on the **AI gateway credits** card of the **Billing** page in the Neon Console.

## Run Pi in scripts and CI

Pi has three headless modes. Each one reads the same `models.json`:

- `pi -p "<prompt>"` runs the prompt, writes the final reply to stdout, and exits. In print mode, Pi exits with code `1` when the request fails.
- `pi --mode json "<prompt>"` runs the prompt and writes one JSON event per line to stdout, which you can save to a file.
- `pi --mode rpc` reads JSON commands on stdin and writes responses and events to stdout until it stops. Use it when another program drives Pi.

Add `--no-session` to any of these to skip saving the session to disk. [Pi's CLI reference](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/cli.md) lists all the options.

On a CI runner, create a separate credential for each runner, and store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`. The runner needs Node.js 22.19 or later, Pi, and `neon-pi-models.mjs` from your repository. The job generates the `models.json` file with a key command that reads that variable, and then runs one prompt:

```bash filename="ci.sh"
NEON_KEY_COMMAND='$NEON_AI_GATEWAY_TOKEN' node neon-pi-models.mjs https://br-silent-poetry-bnjavujl-api.ai.c-10.us-east-2.aws.neon.tech
pi -p "Make primes.mjs print the first 10 primes on one line, then run it with node." --provider neon --model claude-sonnet-5-5 --no-session
```

Run the job in a container with only the files and the token it needs, because Pi runs commands without asking. Without the variable, `pi` prints `No API key found for neon.` and exits with code `1`.

Pi downloads the `fd` search tool into `~/.pi/agent/bin` the first time it starts, so the first run needs network access.

## Usage limits

When a request exceeds a [usage limit](/docs/ai-gateway/prepaid-credits#usage-limits), the gateway returns `429`, and Pi retries the request with increasing delays. Pi doesn't wait for the time in the `Retry-After` header, so its retries can run out before the limit resets. After its last retry, Pi prints the gateway's message and exits with code `1`:

```text
429 You've exceeded your AI Gateway input token limit for model "claude-haiku-5-5". Retry after the current minute resets.
```

[Pi's settings](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/settings.md#network-and-retries) set the retry count in `retry.maxRetries`. The default is `3`. Provider-level retries can honor the server's delay, and they're off by default. The gateway also returns `429` when your prepaid balance drops below $2, according to the [prepaid credits page](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>API key auth failed for provider neon</summary>

Pi couldn't run the key command, or the command printed nothing. The full message names the command, for example `cat ~/.neon-ai-gateway-token`. Check the file with `cut -c1-8 ~/.neon-ai-gateway-token`, which prints `nt_live_`. On macOS, check the keychain item with `security find-generic-password -a "$USER" -s neon-ai-gateway -w | cut -c1-8`.

</details>

<details>
<summary>No API key found for neon.</summary>

The `apiKey` in `models.json` names an environment variable, and the variable isn't set in the process that started Pi. Export the variable in the same shell, or pass it to the job, and start Pi again.

</details>

<details>
<summary>"thinking.type.enabled" is not supported for this model</summary>

The Claude model needs adaptive thinking, and its entry in `models.json` lacks `"compat": { "forceAdaptiveThinking": true }`. Run the script again to regenerate the file.

</details>

<details>
<summary>You've exceeded your AI Gateway input token limit</summary>

The request hit a [usage limit](#usage-limits), and Pi retries it up to three times. If the limit remains, wait for the minute to reset, or reduce the size of the files in the chat.

</details>

<details>
<summary>invalid or missing credential</summary>

The token is revoked, or Pi holds an older token. Check the credential with `neon credentials list -o yaml` for a `revoked_at` field. If the key is in `auth.json`, Pi keeps the old token until it restarts, so restart Pi after a rotation, and move the key to the `models.json` key command.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Claude or OpenAI API key to use Pi with Neon AI Gateway?">
No. Pi uses one Neon credential with the `ai_gateway:invoke` scope, and Neon charges usage against your AI Gateway prepaid balance. You need AI Gateway credits, and the [prepaid credits page](/docs/ai-gateway/prepaid-credits) lists the minimum purchase.
</FaqItem>

<FaqItem question="Which models can Pi use through the gateway?">
The models in the table in [Choose a model](#choose-a-model) work with tool calls. The script also writes the gateway's other chat models, which you can pick with `/model`. It leaves out the Google image models, whose replies Pi can't display, and the embedding and decision models, which aren't chat models. Claude models use Anthropic Messages, GPT-5 and GPT-6 models use Responses, and the rest use Chat Completions.
</FaqItem>

<FaqItem question="What happens to the code Pi sends to the gateway?">
Pi sends your prompts, the tool results, and the file contents that its tools read as part of each request. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for what Databricks and the model providers may retain.
</FaqItem>

<FaqItem question="Is the footer cost the amount Neon bills?">
No. Pi calculates the footer cost from the per-token prices that the script copied from the catalog into `models.json`. Check the **AI gateway credits** card on the **Billing** page for your balance.
</FaqItem>

</Faq>

## Next steps

- To learn about Pi's providers, models, and settings, see the [Pi docs](https://github.com/earendil-works/pi/tree/main/packages/coding-agent/docs).
- To learn about request options, streaming, and error codes, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To learn about prompt caching and extended thinking for Claude, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To use other coding agents with the gateway, see the guides for [Claude Code](/guides/claude-code-neon-ai-gateway), [Codex CLI](/guides/codex-neon-ai-gateway), [Cline](/guides/cline-neon-ai-gateway), [OpenCode](/guides/opencode-neon-ai-gateway), [Aider](/guides/aider-neon-ai-gateway), [Continue CLI](/guides/continue-neon-ai-gateway), [Command Code](/guides/command-code-neon-ai-gateway), [Kimi Code CLI](/guides/kimi-code-neon-ai-gateway), [Deep Agents Code](/guides/deep-agents-cli-neon-ai-gateway), [GitHub Copilot CLI](/guides/github-copilot-cli-neon-ai-gateway), and [Kilo Code](/guides/kilo-code-neon-ai-gateway).

<NeedHelp/>
