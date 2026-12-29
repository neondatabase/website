---
title: Use OpenWork with Neon AI Gateway
subtitle: Connect the OpenWork desktop app to Neon AI Gateway through workspace custom providers, and run Claude, GPT, Gemini, Kimi, GLM, and Grok with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:20:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[OpenWork](https://github.com/different-ai/openwork) is an open-source desktop app for running AI agents on your own files. It runs [OpenCode](https://opencode.ai) underneath, so its sessions use the same tools for shell commands and file edits.

OpenWork reads model providers from an `opencode.jsonc` file in each workspace folder. This guide adds three providers to that file, one per gateway endpoint. Claude, Gemini, Kimi, and GLM models go to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions). GPT and Grok models go to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses).

All of them use a single Neon credential. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, without any Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to save the credential to a token file, add the gateway providers to a workspace, and check the connection with a tool call. You'll also choose a model, rotate and revoke the credential, and read the errors the app shows when the credential stops working.

## Demo

The tabs below show OpenWork 0.18.83 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Responses"]}>

<TabItem>

**Session** shows a session on Claude Sonnet 5.5 through the Chat Completions provider. The agent creates `primes.mjs`, runs it with `node`, and reports the output.

![OpenWork session on Claude Sonnet 5.5 creating and running primes.mjs through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openwork-neon-ai-gateway/openwork-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker with the Neon AI Gateway groups from the workspace config, next to the default OpenWork model.

![OpenWork model picker listing Neon AI Gateway models under their provider groups](https://cdn.neonapi.io/public/guides/openwork-neon-ai-gateway/openwork-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Responses** shows a session on GPT-5.5 through the Responses provider. The agent runs the same primes task.

![OpenWork session on GPT-5.5 creating and running primes.mjs through Neon AI Gateway Responses](https://cdn.neonapi.io/public/guides/openwork-neon-ai-gateway/openwork-neon-ai-gateway-responses.png)

</TabItem>

</Tabs>

## How OpenWork uses the gateway

OpenWork sends each model request with the tool definitions. When the model asks for a tool, such as a shell command or a file edit, OpenWork runs it on your machine and sends the result in the next request.

Each provider in `opencode.jsonc` sets its own base URL and reads the token from your token file. The gateway URL doesn't come from a shell environment variable, so the config doesn't depend on how you start the app. The gateway only receives model requests:

<InlineSvg src="/docs/guides/openwork-neon-ai-gateway/openwork-neon-ai-gateway-flow.svg" title="Flow diagram of OpenWork sending requests through Neon AI Gateway to the OpenAI Responses and Chat Completions endpoints" />

## Prerequisites

- [OpenWork](https://github.com/different-ai/openwork/releases) desktop app. This guide uses version 0.18.83.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a directory and link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
neon login
mkdir openwork-neon && cd openwork-neon
neon link --project-name openwork --region-id aws-us-east-2
```

The `neon link` command writes a `.neon` file, so later commands in this folder use the same project and branch. AI Gateway is enabled by default for new projects.

## Create a credential for OpenWork

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It works on the branch it was created for, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create a credential named `openwork` and save its token to a file, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name openwork -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The file is readable only by your user. OpenWork reads it when it loads the workspace config.

New projects also come with a `Default AI gateway credential`. A separate credential for OpenWork lets you rotate or revoke it without affecting the default credential or your apps.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to see the project and branch that the `.neon` file points to:

```bash filename="Terminal"
neon status
```

```text
Status
Project           openwork-neon-ai-gateway (flat-fire-13082100)
Region            aws-us-east-2
Postgres Version  18
Organization      org-little-queen-96793811
Branch            main (br-late-breeze-bnxddrhq)
Default           yes
```

Then look up the branch's gateway URL with `neon api`, using the project ID and branch ID from the output:

```bash filename="Terminal"
neon api /projects/flat-fire-13082100/branches/br-late-breeze-bnxddrhq/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-late-breeze-bnxddrhq-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Copy the `base_url` value. The next step adds `/v1` and `/openai/v1` to it.

## Add the gateway providers to a workspace

OpenWork uses a workspace for each folder you open. Create a folder for this guide, or pick an existing one, and save the following as `opencode.jsonc` in its root. Replace the two `baseURL` values with your `base_url` and keep the `/v1` and `/openai/v1` suffixes:

```jsonc filename="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "model": "neon-chat/claude-sonnet-5-5",
  "providers": {
    "neon-chat": {
      "name": "Neon AI Gateway (Chat Completions)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://br-late-breeze-bnxddrhq-api.ai.c-10.us-east-2.aws.neon.tech/v1",
        "apiKey": "{file:~/.neon-ai-gateway-token}"
      },
      "models": {
        "claude-sonnet-5-5": { "name": "Claude Sonnet 5.5" },
        "claude-haiku-5-5": { "name": "Claude Haiku 5.5" },
        "kimi-k3": { "name": "Kimi K3" },
        "gemini-3-8-flash": { "name": "Gemini 3.8 Flash" },
        "glm-5-3": { "name": "GLM 5.3" }
      }
    },
    "neon-responses": {
      "name": "Neon AI Gateway (Responses)",
      "package": "@opencode/ai/providers/openai/responses",
      "settings": {
        "baseURL": "https://br-late-breeze-bnxddrhq-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1",
        "apiKey": "{file:~/.neon-ai-gateway-token}"
      },
      "body": { "store": false },
      "models": {
        "gpt-5-5": { "name": "GPT-5.5" },
        "grok-4-7": { "name": "Grok 4.7" }
      }
    }
  }
}
```

The `package` field picks the runtime that talks to each provider. The `openai-compatible` package sends Chat Completions requests, and the `openai/responses` package sends Responses requests. The `settings.apiKey` field reads the token file when OpenWork loads the workspace.

The `body` field adds `"store": false` to each Responses request.

The `model` field sets the model for new sessions, in the form `provider/model`.

This guide doesn't use the built-in `neon` provider. In OpenWork 0.18.83, the V2 engine doesn't pass `NEON_AI_GATEWAY_BASE_URL` to the session process, even when you set it in **Settings > Environment**.

Point OpenWork at that folder as a workspace, then open a new session. The model picker lists the models under their provider group names, as shown in the Models tab of the [demo](#demo).

## Check the connection

Open a new session, select **Claude Sonnet 5.5** under **Neon AI Gateway (Chat Completions)** in the picker, and send this task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

The agent creates the file, runs it, and replies with `2, 3, 5, 7, 11, 13, 17, 19, 23, 29`. The file stays in the workspace folder, so you can run it again with `node primes.mjs`.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-01T10:14:52Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-01T10:14:52Z
nak_live_3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f  openwork                           user            ai_gateway:invoke            2026-12-14T21:30:12Z
```

## Choose a model

Pick a model from the model picker in the composer. Each model runs through the provider that serves it, so pick the one under the group that matches its endpoint. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                | Provider                           | Endpoint         |
| --------------------- | ---------------------------------- | ---------------- |
| Claude                | Neon AI Gateway (Chat Completions) | Chat Completions |
| Gemini, Kimi, and GLM | Neon AI Gateway (Chat Completions) | Chat Completions |
| GPT and Grok          | Neon AI Gateway (Responses)        | OpenAI Responses |

To use another model, add an entry for its ID under the matching provider's `models`. Copy the ID from the model catalog. Take the context window and output limits from [`neon.com/models.json`](https://neon.com/models.json), where the `limit` fields are listed.

The picker also lists Claude under an Anthropic Messages group. Choose Claude under the Chat Completions group instead, because the Anthropic Messages requests fail as described in [Troubleshooting](#troubleshooting).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `openwork` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials. If more than one is named `openwork`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field.

Rotate the credential and write the new token to the same file. The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

OpenWork keeps sending the old token until you restart the app. The next task then stops with the **Check your model connection** message, because the gateway returns `invalid or missing credential`. Quit OpenWork and open it again, and the next task uses the new token.

To stop OpenWork from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential stays revoked. Create a new one as shown in [Create a credential for OpenWork](#create-a-credential-for-openwork), save its token to the file, and restart OpenWork.

</Steps>

## Usage limits

Each task counts against your AI Gateway prepaid balance, and a long session sends more tokens with each request, because each request resends the conversation so far. The gateway returns `429` when a request is over a limit, such as the per-minute request limit, and when your prepaid balance drops below $2. Wait for the limit to reset, or add credits, then send the task again. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Check your model connection after a rotation or revoke</summary>

The app shows **Check your model connection** and **Update your connection in model settings** when the token in the file isn't accepted. If the message appears after a rotation, restart OpenWork. If it appears after a revoke, create a new credential as shown in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). If the message stays, run `neon credentials list` and confirm the credential has no `revoked_at` value.

</details>

<details>
<summary>Claude on the Anthropic Messages endpoint is rejected</summary>

In OpenWork 0.18.83, requests to the Anthropic Messages endpoint include a `thinking` field with a `block_binding` option. Setting `thinking` in the provider `body` didn't remove the field. The gateway returns this error:

```text
ai gateway upstream model rejected the request: thinking.adaptive.block_binding: Extra inputs are not permitted
```

</details>

<details>
<summary>NEON_AI_GATEWAY_BASE_URL is required to resolve the provider endpoint</summary>

The built-in `neon` provider fails with this message in OpenWork 0.18.83. Use the custom providers from [Add the gateway providers to a workspace](#add-the-gateway-providers-to-a-workspace) instead.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need to sign in to OpenWork Cloud?">
No. The providers in this guide use only your Neon token file, so OpenWork doesn't need a sign-in to run them. The **Sign in** entry in the sidebar is labeled OpenWork Cloud.
</FaqItem>

<FaqItem question="Why does each provider have its own base URL?">
The two endpoints use different paths: `/v1` for Chat Completions and `/openai/v1` for Responses. Each provider has one base URL, so this guide sets up one provider per endpoint.
</FaqItem>

</Faq>

## Next steps

- Read [Chat Completions](/docs/ai-gateway/chat-completions) and [OpenAI Responses](/docs/ai-gateway/openai-responses) to see the request formats each provider uses.
- Read [AI Gateway authentication](/docs/ai-gateway/authentication) for how credentials scope to branches.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
