---
title: Use omp with Neon AI Gateway
subtitle: Add Neon AI Gateway to omp as a custom provider in models.yml and run Claude, GPT, Gemini, and other models with one Neon credential, with Claude on Anthropic Messages and GPT on OpenAI Responses.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[omp](https://omp.sh) is an open-source coding agent that runs in your terminal, and you'll find its source in the [oh-my-pi repository](https://github.com/can1357/oh-my-pi). It started as a fork of [Pi](https://pi.dev).

omp reads custom providers from a `models.yml` file in `~/.omp/agent`, and this guide adds one provider to that file. It sends Claude models to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), GPT models to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and other models to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential works for all three. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to install omp, add the gateway to it, and check the connection. You'll also choose models and thinking levels, run omp in scripts and editors, and rotate the credential.

## Demo

The tabs below show omp 19.8.6 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Subagents"]}>

<TabItem>

**Session** shows omp on Claude Sonnet 5.5 writing `primes.mjs` with its `write` tool, running it with its `bash` tool, and reporting the output. The footer shows the model, the directory, and the cost of the session so far.

![omp on Claude Sonnet 5.5 writing and running primes.mjs through Neon AI Gateway](https://cdn.neonapi.io/public/guides/omp-neon-ai-gateway/omp-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the `/model` picker filtered to the `neon` provider. Each row shows the context window and the price per million tokens.

![omp /model picker listing the Neon AI Gateway models](https://cdn.neonapi.io/public/guides/omp-neon-ai-gateway/omp-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Subagents** shows the `task` tool starting a subagent. The subagent card reports its own requests and cost, and the main reply reports the subagent's answer.

![omp task tool showing a subagent that replied ok through Neon AI Gateway](https://cdn.neonapi.io/public/guides/omp-neon-ai-gateway/omp-neon-ai-gateway-subagents.png)

</TabItem>

</Tabs>

## How omp uses the gateway

omp reads `models.yml`, which names the gateway's models and the endpoint for each one. omp runs the key command in that file to read the token from your keychain or a token file. Each request carries omp's system prompt, its tool definitions, and the conversation. The gateway streams the reply back. When the model calls a tool, such as `bash`, `edit`, or `write`, omp runs it on your machine and sends the output in the next request. The gateway receives only the model requests:

<InlineSvg src="/docs/guides/omp-neon-ai-gateway/omp-neon-ai-gateway-flow.svg" title="omp on your machine gets a Neon AI Gateway token by running the key command in models.yml, which reads your keychain or a token file. It sends each model request to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, and Gemini, Kimi, and GLM models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as bash, edit, or write, omp runs it on your machine and sends the output in the next request." />

## Prerequisites

- omp, installed with the command from its docs: `curl -fsSL https://raw.githubusercontent.com/can1357/oh-my-pi/main/scripts/install.sh | sh`. The default installer downloads a prebuilt binary, so it doesn't install Bun. It checks the release signature with `openssl`, so install `openssl` first if your system lacks it.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a folder, and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir omp-neon && cd omp-neon
neon link --org-id <org-id> --project-name omp --region-id aws-us-east-2
```

`neon link` creates a `.neon` file, and later commands read the project and branch from it. It also writes a `.env.local` file with the project's connection variables. AI Gateway is enabled by default for new projects. Pass `--org-id` only if your account belongs to more than one organization. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for omp

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on each branch created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `omp` and save its token in the same command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name omp -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name omp -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`. A separate credential for omp lets you rotate or revoke it without affecting the default credential or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project and branch IDs, which appear in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           omp (curly-bar-58860239)
Region            aws-us-east-2
Postgres Version  18
Organization      org-little-queen-96793811
Branch            main (br-jolly-feather-bn93bf1m)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-jolly-feather-bn93bf1m-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Save the `base_url` value. The script in the next step adds the endpoint paths to it.

## Add the gateway to omp

omp doesn't know Neon's models, and the endpoint depends on the model family. The script below reads the gateway's public catalog at [`neon.com/models.json`](https://neon.com/models.json) and writes `~/.omp/agent/models.yml` with one `neon` provider. Save it as `neon-omp-models.mjs` in your `omp-neon` folder:

```js filename="neon-omp-models.mjs"
// Writes a `neon` provider to omp's models.yml from Neon AI Gateway's public model catalog.
// Usage: node neon-omp-models.mjs <branch-base-url> [catalog.json]
// Claude models use anthropic-messages at <base>/anthropic, GPT-5 and GPT-6 models use
// openai-responses at <base>/openai/v1, and every other model uses openai-completions at <base>/v1.
// The file goes to ~/.omp/agent/models.yml.
// An existing models.yml is saved as models.yml.bak first, because this script replaces the file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [baseArg, catalogFile] = process.argv.slice(2);
if (!baseArg) {
  console.error('Usage: node neon-omp-models.mjs <branch-base-url> [catalog.json]');
  process.exit(1);
}
const base = baseArg.replace(/\/+$/, '');
const catalogText = catalogFile
  ? fs.readFileSync(catalogFile, 'utf8')
  : await (await fetch('https://neon.com/models.json')).text();
const models = JSON.parse(catalogText).neon.models;

const RESPONSES_MODEL = /^gpt-[56]/;

function effortValues(model) {
  return model.reasoning_options?.find((option) => option.type === 'effort')?.values ?? [];
}

function toOmpModel(id, model) {
  const cost = model.cost ?? {};
  const entry = {
    id,
    name: model.name,
    reasoning: Boolean(model.reasoning_options?.length),
    input: model.modalities?.input?.includes('image') ? ['text', 'image'] : ['text'],
    contextWindow: model.limit.context,
    maxTokens: model.limit.output,
    cost: { input: cost.input ?? 0, output: cost.output ?? 0, cacheRead: cost.cache_read ?? 0, cacheWrite: cost.cache_write ?? 0 },
  };
  if (model.lab === 'anthropic') {
    entry.api = 'anthropic-messages';
    entry.baseUrl = `${base}/anthropic`;
  } else if (RESPONSES_MODEL.test(id)) {
    entry.api = 'openai-responses';
    entry.baseUrl = `${base}/openai/v1`;
    if (effortValues(model).includes('none')) entry.compat = { reasoningDisableMode: 'none-effort' };
  } else {
    entry.api = 'openai-completions';
    // The gateway rejects the store field on Chat Completions for some models (Gemini among them).
    entry.compat = { supportsStore: false };
    // Without a thinking format, omp probes the server to learn how to turn thinking off.
    // Set the format from the catalog's effort list so omp doesn't send probe requests.
    entry.compat.thinkingFormat = 'openai';
    entry.compat.reasoningDisableMode = effortValues(model).includes('none') ? 'none-effort' : 'lowest-effort';
  }
  // Effort levels come from the catalog, not omp's own list for the model. A catalog level of `none`
  // is the off setting, and omp sends it only when requiresEffort is false.
  const efforts = effortValues(model);
  if (entry.reasoning && efforts.length) {
    const hasNone = efforts.includes('none');
    entry.thinking = {
      mode: model.lab === 'anthropic' ? 'anthropic-adaptive' : 'effort',
      efforts: efforts.filter((effort) => effort !== 'none'),
      ...(hasNone ? { requiresEffort: false } : {}),
    };
  }
  return entry;
}

const ompModels = Object.entries(models)
  // Image-output models are left out, because they are not chat models.
  .filter(([, model]) => model.released && model.modalities?.output?.includes('text') && model.limit?.context)
  .filter(([, model]) => !(model.lab === 'google' && model.modalities.output.includes('image')))
  .map(([id, model]) => toOmpModel(id, model))
  .sort((a, b) => a.id.localeCompare(b.id));

// The default reads the keychain item on macOS and the token file elsewhere.
// NEON_KEY_COMMAND overrides it, for example for an env var name or another command.
const keyCommand =
  process.env.NEON_KEY_COMMAND ||
  (process.platform === 'darwin'
    ? '!security find-generic-password -a "$USER" -s neon-ai-gateway -w'
    : '!cat ~/.neon-ai-gateway-token');

// YAML emitter for the plain values used here. JSON strings are valid YAML double-quoted scalars.
function yaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (item && typeof item === 'object') {
        const [first, ...rest] = yaml(item, indent + 2).split('\n');
        return `${pad}- ${first.trimStart()}\n${rest.filter(Boolean).join('\n')}${rest.length ? '\n' : ''}`;
      }
      return `${pad}- ${JSON.stringify(item)}\n`;
    }).join('').replace(/\n$/, '');
  }
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => {
        if (item && typeof item === 'object') return `${pad}${key}:\n${yaml(item, indent + 2)}`;
        return `${pad}${key}: ${JSON.stringify(item)}`;
      })
      .join('\n');
  }
  return `${pad}${JSON.stringify(value)}`;
}

const config = {
  providers: {
    neon: {
      baseUrl: `${base}/v1`,
      api: 'openai-completions',
      auth: 'apiKey',
      apiKey: keyCommand,
      models: ompModels,
    },
  },
};

const agentDir = path.join(os.homedir(), '.omp', 'agent');
const file = path.join(agentDir, 'models.yml');
fs.mkdirSync(agentDir, { recursive: true });
if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak`);
fs.writeFileSync(file, yaml(config) + '\n', { mode: 0o600 });
console.log(`Wrote ${ompModels.length} Neon models to ${file}`);
```

Run it with your branch's `base_url`:

```bash filename="Terminal"
node neon-omp-models.mjs https://br-jolly-feather-bn93bf1m-api.ai.c-10.us-east-2.aws.neon.tech
```

The script prints how many models it wrote, and that count changes as the catalog changes. Run it again when the gateway adds models. The script replaces the whole `models.yml` file, so it saves an existing file as `models.yml.bak` first. Move any other providers from the backup into the new file.

The provider's `apiKey` is a shell command: `!cat ~/.neon-ai-gateway-token` on Linux and WSL, and the keychain command on macOS. omp runs the command to read the token, so the token never goes into `models.yml`. Set `NEON_KEY_COMMAND` before you run the script to use a different value, for example `NEON_KEY_COMMAND=NEON_AI_GATEWAY_KEY`, which makes omp read the key from that environment variable or from `~/.omp/.env`.

Each model gets the endpoint that its family uses. The `neon` provider and the `claude-sonnet-5-5` entry look like this:

```yaml filename="~/.omp/agent/models.yml (excerpt)"
providers:
  neon:
    baseUrl: "https://br-jolly-feather-bn93bf1m-api.ai.c-10.us-east-2.aws.neon.tech/v1"
    api: "openai-completions"
    auth: "apiKey"
    apiKey: "!cat ~/.neon-ai-gateway-token"
    models:
      - id: "claude-sonnet-5-5"
        name: "Claude Sonnet 5.5"
        reasoning: true
        input:
          - "text"
          - "image"
        contextWindow: 1000000
        maxTokens: 128000
        cost:
          input: 2
          output: 10
          cacheRead: 0.2
          cacheWrite: 2.5
        api: "anthropic-messages"
        baseUrl: "https://br-jolly-feather-bn93bf1m-api.ai.c-10.us-east-2.aws.neon.tech/anthropic"
        thinking:
          mode: "anthropic-adaptive"
          efforts:
            - "low"
            - "medium"
            - "high"
            - "xhigh"
            - "max"
```

The provider sets `auth: "apiKey"`, which sends Claude models a plain API-key request, and the script sets `supportsStore: false` on Chat Completions models, so omp doesn't send the `store` field. It also sets each model's `thinking` efforts from the catalog, so the levels you pick map to values the catalog lists.

## Check the connection

Start omp in a project folder, select the gateway's model with `--model`, and give it a task. The first start opens a setup wizard that you can skip by pressing Esc on each step. Then run the task from the command line:

```bash filename="Terminal"
omp -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." --model neon/claude-sonnet-5-5 --no-session
```

```text
2 3 5 7 11 13 17 19 23 29
```

omp writes `primes.mjs` with its `write` tool, runs `node primes.mjs` with its `bash` tool, and prints the output, as in the Session tab of the [demo](#demo). omp doesn't ask before it runs a command, so the commands run with your user's permissions. Run the same task without `-p` to see the session in the terminal.

To check the credential on the Neon side, run `neon credentials list -o yaml`. The `omp` entry lists its creation time, and a `revoked_at` field appears after a revoke:

```yaml
- token_id: nak_live_1f2e3d4c5b6a7f8e9d0c1b2a3f4e5d6c
  name: Default AI gateway credential
  created_at: 2026-12-21T20:14:41Z
- token_id: nak_live_9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b
  name: omp
  created_at: 2026-12-21T20:15:24Z
```

## Choose a model

Pass a model ID with `--model`, like `omp --model neon/gpt-5-5`. In a session, open the model picker with `/model`, which lists models by provider, and the `neon` section shows the models that the script wrote.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                     | `api`                | Endpoint           |
| ------------------------------------------ | -------------------- | ------------------ |
| Claude                                     | `anthropic-messages` | Anthropic Messages |
| GPT                                        | `openai-responses`   | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `openai-completions` | Chat Completions   |

The script writes the released chat models in the catalog. For output limits, reasoning levels, and cache-read prices, see [`models.json`](https://neon.com/models.json), which the script reads. If a model is missing, copy its ID from the model catalog and take the context window and output limit from `models.json`.

To make a model the default for new sessions, set `modelRoles.default` in `~/.omp/agent/config.yml`. The same file holds the other [model roles](#run-subagents-on-other-models):

```yaml filename="~/.omp/agent/config.yml"
modelRoles:
  default: neon/claude-sonnet-5-5
```

## Pick thinking levels

omp sends the thinking level in the field that each endpoint uses. Press Shift+Tab in a session to cycle through the levels the model offers. The table shows the value that omp sends for each level on three example models:

| omp level | Claude Sonnet 5.5              | GPT-5.5                   | Kimi K3                  |
| --------- | ------------------------------ | ------------------------- | ------------------------ |
| `off`     | `thinking.type: between_tools` | `reasoning.effort: none`  | `reasoning_effort: none` |
| `low`     | `output_config.effort: low`    | `reasoning.effort: low`   | `reasoning_effort: low`  |
| `high`    | `output_config.effort: high`   | `reasoning.effort: high`  | `reasoning_effort: high` |
| `max`     | `output_config.effort: max`    | `reasoning.effort: xhigh` | `reasoning_effort: max`  |

Claude Sonnet 5.5 sends `thinking.type: adaptive` with each effort level. For `off`, omp sends `between_tools`. GPT-5.5 has no `max` level, so omp sends `xhigh` for it.

## Rotate and revoke the credential

Rotating a credential replaces its token and keeps the token ID, `nak_live_...`. Find the ID for the `omp` credential with `neon credentials list`. The list also includes revoked credentials, so if more than one is named `omp`, use the one without a `revoked_at` field in `neon credentials list -o yaml`. Then rotate it and save the new token where the old one was:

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

An open `omp --mode rpc` session keeps the token that its key command returned at its first request. After rotation, that request gets `401`, and omp runs the key command again and retries. The retry uses the new token, so you don't need to restart the session.

To stop omp from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

When the credential is revoked, the next request fails. In print mode, omp prints this error and exits with code `1`:

```text
401 {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

To connect again, create a new credential as in [Create a credential for omp](#create-a-credential-for-omp), and save its token in the same place.

</Steps>

## Run omp in scripts and editors

omp has four non-interactive modes, and each one reads the same `models.yml`:

- `omp -p "<prompt>"` runs the prompt, prints the final reply, and exits. Add `--no-session` to skip saving the session to disk.
- `omp --mode json -p "<prompt>"` prints one JSON event per line, which you can save to a file.
- `omp --mode rpc` reads JSON commands on stdin and writes responses and events to stdout. Use it when another program drives omp. A prompt looks like `{"id": "req_1", "type": "prompt", "message": "Summarize this repo"}`.
- `omp acp` runs an [Agent Client Protocol](https://agentclientprotocol.com) server over stdio, for editors that speak ACP. Pass `--model neon/gpt-5-5` to choose the model for its sessions.

On a CI runner, create a separate credential for each runner, and store its token as a CI secret named `NEON_AI_GATEWAY_KEY`. The runner needs omp, Node.js, and `neon-omp-models.mjs` from your repository. The job generates `models.yml` with a key that reads that variable, and then runs one prompt:

```bash filename="ci.sh"
NEON_KEY_COMMAND=NEON_AI_GATEWAY_KEY node neon-omp-models.mjs https://br-jolly-feather-bn93bf1m-api.ai.c-10.us-east-2.aws.neon.tech
omp -p "Make primes.mjs print the first 10 primes on one line, then run it with node." --model neon/claude-sonnet-5-5 --no-session
```

Run the job in a container with only the files and the token it needs.

## Run subagents on other models

omp's `task` tool starts subagents, and each one runs in its own session and reports back to the main session. Bundled agents take their model from a role in `modelRoles`, and the `task` agent uses the `task` role while the `sonic` agent uses the `smol` role.

To run subagents on GPT-5.5 and the main session on Claude Haiku 5.5, set both roles:

```yaml filename="~/.omp/agent/config.yml"
modelRoles:
  default: neon/claude-haiku-5-5
  task: neon/gpt-5-5
```

Start omp without `--model` to use the roles.

## Usage limits

When a request exceeds a [usage limit](/docs/ai-gateway/prepaid-credits#usage-limits), the gateway returns `429`, and omp retries the request. When the response includes a `Retry-After` header, omp waits for that delay before it retries. The gateway also returns `429` when your prepaid balance drops below $2, according to the [prepaid credits page](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Login failed: Unknown OAuth provider 'neon'</summary>

You ran `/login neon` in a session, but `/login` doesn't recognize `neon`, because the gateway is a custom provider. The key for the `neon` provider comes from the `apiKey` in `models.yml`, so you don't need to log in.

</details>

<details>
<summary>401 invalid or missing credential</summary>

The token is revoked, or the key command returns nothing. Run `cat ~/.neon-ai-gateway-token | cut -c1-8` on Linux or WSL, or `security find-generic-password -a "$USER" -s neon-ai-gateway -w | cut -c1-8` on macOS, and check that the output starts with `nt_live_`. Then check the credential with `neon credentials list -o yaml` for a `revoked_at` field.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Claude or OpenAI API key to use omp with Neon AI Gateway?">
No. omp uses one Neon credential with the `ai_gateway:invoke` scope, and Neon charges usage against your AI Gateway prepaid balance. You need AI Gateway credits, and the [prepaid credits page](/docs/ai-gateway/prepaid-credits) lists the minimum purchase.
</FaqItem>

<FaqItem question="Can I log in with /login instead of editing models.yml?">
No. `/login neon` fails with `Unknown OAuth provider 'neon'` because the gateway is a custom provider, and its key comes from the `apiKey` in `models.yml`.
</FaqItem>

<FaqItem question="Which models can omp use through the gateway?">
The families in the table in [Choose a model](#choose-a-model) work with tool calls, with Claude models using Anthropic Messages, GPT models using Responses, and the rest using Chat Completions. The script also writes the other released chat models, so `/model` lists them. The table lists the families this guide covers.
</FaqItem>

</Faq>

## Next steps

- To learn about omp's providers, models, and settings, see the [omp model and provider docs](https://github.com/can1357/oh-my-pi/blob/main/docs/models.md) and the [CLI reference](https://github.com/can1357/oh-my-pi/blob/main/docs/cli-reference.md).
- To learn about request options, streaming, and error codes, see the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) reference.
- To learn about prompt caching and extended thinking for Claude, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
