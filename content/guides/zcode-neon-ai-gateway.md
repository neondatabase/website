---
title: Use ZCode with Neon AI Gateway
subtitle: Connect ZCode to Neon AI Gateway's Chat Completions and OpenAI Responses endpoints and run GLM, Kimi, Grok, and GPT models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T23:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[ZCode](https://zcode.z.ai/en) is the agentic development environment from Z.ai, a desktop app that reads your project, edits files, and runs commands in a terminal.

ZCode reads custom providers from its `config.json` file, and each provider names an API format that ZCode uses to send each model request. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). This guide routes GLM, Kimi, and Grok to Chat Completions, and GPT models to Responses.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a custom provider, choose models in the model picker, and let ZCode edit files and run commands in a project. You'll also check the connection with a primes task.

## Demo

The tabs below show ZCode 4.2.1 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals", "Add model"]}>

<TabItem>

**Session** shows ZCode on GLM 5.3 writing `primes.mjs`, running it with `node` after you approve the command, and reporting the output.

![ZCode creating and running primes.mjs on GLM 5.3 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker with the Neon AI Gateway provider. Each model is listed under the provider name.

![ZCode model picker listing kimi-k3 and grok-4-7 under Neon AI Gateway](https://cdn.neonapi.io/public/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the permission prompt that ZCode opens before it changes a file.

![ZCode permission prompt asking to allow the edit to primes.mjs, with options to allow once, always allow in this project, or deny](https://cdn.neonapi.io/public/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-approval.png)

</TabItem>

<TabItem>

**Add model** shows the dialog for adding a model to a custom provider in Model settings.

![ZCode Add model dialog with Model ID, Context window, and Max output tokens fields](https://cdn.neonapi.io/public/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-add-model.png)

</TabItem>

</Tabs>

## How ZCode uses the gateway

ZCode reads the token from the `apiKey` field in `config.json`. The token is stored in that file, which only your user can read. ZCode sends each model request with its tool definitions to the endpoint of the provider that the model uses. When the model asks for a tool, such as a shell command or a file edit, ZCode runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-flow.svg" title="ZCode on your machine reads its custom provider from config.json, which holds the Neon AI Gateway token in a file. It sends each model request with its tools to your branch's gateway host: GPT models to /openai/v1/responses, and GLM and Kimi models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, ZCode runs it on your machine and sends the output in the next request." />

## Prerequisites

- [ZCode](https://zcode.z.ai/en). Download the Linux package for your architecture from the [ZCode install page](https://zcode.z.ai/en/docs/install).
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir zcode-neon && cd zcode-neon
neon link --project-name zcode --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for ZCode

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `zcode` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name zcode -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name zcode -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for ZCode lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           zcode (steep-fog-81755915)
Branch            main (br-green-thunder-bnjg46kd)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-green-thunder-bnjg46kd-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

ZCode needs one base URL for each endpoint. Add the path of each endpoint to `base_url`:

| API              | Base URL in `config.json` | ZCode sends requests to |
| ---------------- | ------------------------- | ----------------------- |
| Chat Completions | `base_url` + `/v1`        | `/v1/chat/completions`  |
| OpenAI Responses | `base_url` + `/openai/v1` | `/openai/v1/responses`  |

## Configure ZCode

Quit ZCode before you edit its config.

ZCode reads custom providers from `~/.zcode/v2/config.json`. Create the file with the provider for the Chat Completions models. Leave `apiKey` empty for now, and the next step fills it in:

```json filename="~/.zcode/v2/config.json"
{
  "provider": {
    "neon-gateway": {
      "name": "Neon AI Gateway",
      "kind": "openai-compatible",
      "source": "custom",
      "options": {
        "apiKey": "",
        "baseURL": "https://br-green-thunder-bnjg46kd-api.ai.c-10.us-east-2.aws.neon.tech/v1",
        "apiKeyRequired": true
      },
      "models": {
        "glm-5-3": {
          "name": "GLM 5.3",
          "limit": { "context": 1048576, "output": 131072 }
        },
        "kimi-k3": {
          "name": "Kimi K3",
          "limit": { "context": 1048576, "output": 65536 }
        },
        "grok-4-7": {
          "name": "Grok 4.7",
          "limit": { "context": 500000, "output": 524288 }
        }
      }
    }
  }
}
```

In the config above:

- `kind: "openai-compatible"` sends Chat Completions requests.
- The `limit` values for each entry come from that model's `limit` field in [`https://neon.com/models.json`](https://neon.com/models.json).

GPT models use the Responses endpoint, so they need their own provider with `kind: "openai"`. Add this entry inside the same `provider` object, after `neon-gateway`, with the `/openai/v1` base URL:

```json filename="~/.zcode/v2/config.json"
"neon-responses": {
  "name": "Neon AI Gateway (Responses)",
  "kind": "openai",
  "source": "custom",
  "options": {
    "apiKey": "",
    "baseURL": "https://br-green-thunder-bnjg46kd-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1",
    "apiKeyRequired": true
  },
  "models": {
    "gpt-5-5": {
      "name": "GPT-5.5",
      "limit": { "context": 1050000, "output": 128000 }
    }
  }
}
```

Both providers stay in `config.json`. The next command writes the token into the `apiKey` of each provider in the file, and it doesn't print the token:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
(umask 077; jq --arg k "$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" \
  '.provider |= map_values(.options.apiKey = $k)' ~/.zcode/v2/config.json > ~/.zcode/v2/config.json.tmp) \
  && mv ~/.zcode/v2/config.json.tmp ~/.zcode/v2/config.json
```

The command reads the token from the `neon-ai-gateway` keychain item and needs [`jq`](https://jqlang.org/), which you can install with `brew install jq`.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; jq --arg k "$(cat ~/.neon-ai-gateway-token)" \
  '.provider |= map_values(.options.apiKey = $k)' ~/.zcode/v2/config.json > ~/.zcode/v2/config.json.tmp) \
  && mv ~/.zcode/v2/config.json.tmp ~/.zcode/v2/config.json
```

The command reads the token from `~/.neon-ai-gateway-token` and needs `jq`, which your package manager installs, for example with `sudo apt install jq`.

</TabItem>

</Tabs>

Quit ZCode before you run it.

On first launch, ZCode copies the providers from `config.json` into `~/.zcode/v2/provider_config.json` and keeps your `config.json`.

The file holds the token in plain text. Keep its mode at `600` (`chmod 600 ~/.zcode/v2/config.json`).

## Start ZCode and skip the sign-in

Start ZCode, select **Use API key** on the welcome screen, then select **Skip for now**. The next screen asks for a Z.ai key, which this guide doesn't use. Finish the three onboarding screens to reach the main window.

## Check the connection

Select **New task**, then open the model picker and choose **GLM 5.3**. Select a project folder that you trust, and send this task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

ZCode asks before it writes `primes.mjs` and before it runs `node`. Select **Allow** for each prompt, and ZCode then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_0a1b2c3d4e5f60718293a4b5c6d7e8f9  Default AI gateway credential      user            ai_gateway:invoke            2026-12-21T20:21:16Z
nak_live_1f2e3d4c5b6a79808172a3b4c5d6e7f8  Default object storage credential  user            storage:read, storage:write  2026-12-21T20:21:16Z
nak_live_9e8d7c6b5a4938271605f4e3d2c1b0a9  zcode                              user            ai_gateway:invoke            2026-12-21T20:21:36Z
```

## Choose a model

Open the model picker in the chat, which lists the models of the provider you're on. Select the arrow next to the provider name to switch between **Neon AI Gateway** (the Chat Completions models) and **Neon AI Gateway (Responses)** (GPT).

![ZCode Model settings page for Neon AI Gateway showing the base URL, the Chat completions API format, the API key, and the model list](https://cdn.neonapi.io/public/guides/zcode-neon-ai-gateway/zcode-neon-ai-gateway-settings.png)

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models              | Provider `kind`     | Endpoint         |
| ------------------- | ------------------- | ---------------- |
| GPT                 | `openai`            | Responses        |
| GLM, Kimi, and Grok | `openai-compatible` | Chat Completions |

To add a model, open **Settings** > **Model settings**, select the Neon provider, and select **Add model**. Enter the model ID from the catalog, then the context window and maximum output tokens from the same model entry in [`https://neon.com/models.json`](https://neon.com/models.json).

## Let ZCode edit files and run commands

ZCode runs in **Ask before changes** mode, and before it edits a file or runs a shell command, it shows a permission prompt. The prompt offers **Allow** for this one time, **Always allow in this project** for the same file operation, **Allow and switch to Autonomous mode**, and **Deny**.

After a turn that changed files, ZCode lists the changed files with the number of added and removed lines.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `zcode` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token to the file:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; printf '%s' "$TOKEN" > ~/.neon-ai-gateway-token)
```

Then quit ZCode, run the write command from [Configure ZCode](#configure-zcode) again, and start ZCode. A session that's already open keeps the old token, and its next request fails.

To stop ZCode from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential makes the gateway return `401` with this body:

```text
{"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

To connect again, create a new credential as in [Create a credential for ZCode](#create-a-credential-for-zcode).

</Steps>

## Usage limits

Each request includes ZCode's system prompt, its tool definitions, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the `apiKey` in `config.json` with a `401`. The credential may be revoked, or the file may still hold the token from before a rotation. Run `neon credentials list -o yaml` to check for a `revoked_at` field, and write the current token into `config.json` as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Z.ai account to use ZCode with Neon AI Gateway?">
No. ZCode only needs the token in `config.json`, and the gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Can I run ZCode from a script or CI job?">
This guide covers the desktop app only. The ZCode command-line interface wasn't part of the steps above, so the guide doesn't describe scripted or headless runs.
</FaqItem>

<FaqItem question="Why are GPT models in a separate provider?">
The `openai` kind sends Responses requests, and GPT models use the Responses endpoint, so they need their own provider.
</FaqItem>

<FaqItem question="Where does ZCode store its settings on Linux?">
ZCode keeps the custom providers in `~/.zcode/v2/config.json` and `~/.zcode/v2/provider_config.json`, and it keeps app preferences in `~/.zcode/v2/setting.json`. Quit ZCode before you edit `config.json`.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) and [OpenAI Responses](/docs/ai-gateway/openai-responses) references.
- For ZCode's own install notes, see the [ZCode install page](https://zcode.z.ai/en/docs/install).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
