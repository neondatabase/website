---
title: Use Dyad with Neon AI Gateway
subtitle: Add Neon AI Gateway to Dyad as a custom provider for Chat Completions models, route GPT models through the Responses endpoint, and build an app with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:05:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Dyad](https://github.com/dyad-sh/dyad) is an open-source AI app builder that runs on your machine as a desktop app. You describe an app in a chat, and Dyad's agent writes the files, runs the commands, and shows the result in a preview. Dyad sends its model requests to the providers you configure, and [Neon AI Gateway](/docs/ai-gateway/overview) can be one of them.

Dyad reads models from providers. A custom provider takes a base URL and an API key, and Dyad calls `GET /v1/models` on that URL to list the models. This guide uses the gateway's [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for Claude, Gemini, Kimi, GLM, Qwen, gpt-oss, and Grok, and the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) for GPT models.

One Neon credential covers those requests. Usage is billed to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a custom provider, send GPT models through the OpenAI provider, and build a small app with the agent. You'll also rotate and revoke the credential, and check Dyad's telemetry setting and where it keeps the key.

## Demo

The tabs below show Dyad 1.26.0 running through the gateway on Linux.

<Tabs labels={["Build", "Preview", "Models"]}>

<TabItem>

**Build** shows an edit with GLM 5.3 through the gateway. The agent runs a search and replace on `src/pages/Index.tsx`, lists the modified file, and the preview shows the new label.

![Dyad chat with a Search and Replace step on src/pages/Index.tsx, the modified files list, and the primes app preview](https://cdn.neonapi.io/public/guides/dyad-neon-ai-gateway/dyad-neon-ai-gateway-build.png)

</TabItem>

<TabItem>

**Preview** shows the primes app in Dyad's preview panel after the agent's edits, with the dark mode toggle in the header.

![Dyad preview panel showing the Is it prime? page with the dark mode toggle](https://cdn.neonapi.io/public/guides/dyad-neon-ai-gateway/dyad-neon-ai-gateway-preview.png)

</TabItem>

<TabItem>

**Models** shows the Import Models dialog for the Neon AI Gateway provider. Dyad lists the model IDs that the gateway's `/v1/models` endpoint returns, and you choose the ones to add.

![Dyad Import Models dialog listing Claude model IDs from Neon AI Gateway](https://cdn.neonapi.io/public/guides/dyad-neon-ai-gateway/dyad-neon-ai-gateway-models.png)

</TabItem>

</Tabs>

## How Dyad uses the gateway

For each model request, Dyad sends the conversation, the file contents it has read, and its tool definitions to the model's endpoint. The gateway only receives model requests:

<InlineSvg src="/docs/guides/dyad-neon-ai-gateway/dyad-neon-ai-gateway-flow.svg" title="Flow diagram of Dyad sending requests through Neon AI Gateway to the OpenAI Responses and Chat Completions endpoints" />

The model returns text and tool calls, and Dyad applies the file edits that the tool calls describe. Tool calls are how the agent changes your app, so the model you pick has to support them through the gateway.

## Prerequisites

- [Dyad](https://www.dyad.sh/#download) installed. This guide uses the Linux package, `dyad_1.26.0_amd64.deb`, from the [release page](https://github.com/dyad-sh/dyad/releases).
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir dyad-neon && cd dyad-neon
neon link --project-name dyad-neon-ai-gateway --region-id aws-us-east-2
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for Dyad

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `dyad` and save its token to a file that only your user can read, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name dyad -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

You'll paste the token into Dyad's provider settings in the next steps. To print it later, run `cat ~/.neon-ai-gateway-token`.

Dyad stores the token in its own settings, so a separate credential lets you rotate or revoke it without affecting your other apps.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to see the project and branch that the link points to:

```bash filename="Terminal"
neon status
```

```text
Project           dyad-neon-ai-gateway (winter-bonus-66068723)
Region            aws-us-east-2
Organization      org-little-queen-96793811
Branch            main (br-mute-water-bof4x3km)
```

Then look up the branch's gateway URL with `neon api`, using the project ID and branch ID from that output:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-mute-water-bof4x3km-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

## Add the gateway as a custom provider

Open Dyad and go to **Settings** > **Model Providers**. Scroll to the bottom of the provider list and select **Add custom provider**. Fill in the fields like this:

- **Provider ID:** `neon-gateway`
- **Display Name:** `Neon AI Gateway`
- **API Base URL:** your `base_url` with `/v1` at the end

Leave **Environment Variable (Optional)** empty, and select **Add Provider**. Dyad opens the provider page.

Under **API Key from Settings**, paste the token from the credential step and select **Save Key**.

Dyad keeps the key in its settings file, `user-settings.json`. On Linux without a running keyring, Dyad writes the key as plain text. On a shared machine, anyone who can read that file can read the key.

Under **Models**, select **Import Models**. Dyad calls `GET /v1/models` with your key and lists the model IDs. Search for the IDs you want, select them, and select **Add N models**. The examples in this guide use `claude-sonnet-5-5`, `gemini-3-8-flash`, `kimi-k3`, `glm-5-3`, `qwen35-122b-a10b`, `gpt-oss-120b`, and `grok-4-7`.

## Route GPT models through the OpenAI provider

Dyad's custom providers send requests to Chat Completions only. GPT models work through the gateway's Responses endpoint, and Dyad reaches that endpoint through its built-in OpenAI provider. That provider reads its base URL from the `OPENAI_BASE_URL` environment variable when Dyad starts. Start Dyad from a terminal that sets the variable, replacing `<base_url>` with the `base_url` from the **Get the gateway URL** step:

```bash filename="Terminal"
OPENAI_BASE_URL=<base_url>/openai/v1 dyad
```

Watch out for the model list in the OpenAI provider. Dyad's built-in GPT entries use dotted IDs, such as `gpt-6.2-sol`, and the gateway rejects those IDs with `unknown model`. Add the model with its gateway ID instead. Go to **Settings** > **Model Providers** > **OpenAI**, paste the same token under **API Key from Settings**, and select **Add Custom Model**. Set **Model ID** to `gpt-5-5` and **Name** to `GPT 5.5`, then select **Add Model**.

## Check the connection

Choose the **Neon AI Gateway** model `claude-sonnet-5-5` in the chat model picker, then send this request:

```text
Build a small primes page. Show the first 50 prime numbers as a list, and add an input where I can type a number and see whether it is prime.
```

Dyad asks a few questions about the page, then shows a plan for you to approve. After you approve it, the agent writes the files and starts a dev server. The preview panel displays the page once the build finishes, as the [Preview](#demo) tab shows.

To see the credential on the Neon side, run `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

```text
Token ID                                   Name                               Principal Type  Scopes             Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke  2026-12-28T17:02:11Z
nak_live_...                               dyad                               user            ai_gateway:invoke  2026-12-28T17:05:40Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                             | Dyad provider                     | Endpoint                       |
| -------------------------------------------------- | --------------------------------- | ------------------------------ |
| Claude, Gemini, Kimi, GLM, Qwen, gpt-oss, and Grok | Neon AI Gateway (custom provider) | `<base>/v1` (Chat Completions) |
| GPT                                                | OpenAI (custom model)             | `<base>/openai/v1` (Responses) |

Pick the model in the chat model picker. Output limits, reasoning levels, and cache-read prices come from [models.json](https://neon.com/models.json), not from this guide.

## Build an app with the agent

Dyad's mode menu lists Build, Plan, Ask, and Basic Agent. This guide sends the first request in Basic Agent mode and switches to Build mode for the edits. Basic Agent allows 20 messages a day without Dyad Pro. When that limit is reached, the chat stops with a message, and Build mode keeps working with your own key.

Send a follow-up message such as `Add a small dark mode toggle button in the top right corner of the page.`

Dyad applies the edit and updates the preview, as the [Preview](#demo) tab shows.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `dyad` token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token to the same file:

```bash filename="Terminal" shouldWrap
cd dyad-neon
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. After you rotate, paste the new token into **API Key from Settings** for each Neon AI Gateway provider and the OpenAI provider, and select **Save Key**. Until you do, **Import Models** fails with the 401 error that the [Troubleshooting](#troubleshooting) section shows.

To stop Dyad from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, a chat request fails with this error in the chat:

```text
Error: AI_APICallError: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To connect again, create a new credential as described in [Create a credential for Dyad](#create-a-credential-for-dyad).

</Steps>

## Check the telemetry setting

Dyad asks once whether it can record anonymous usage data, with **Accept**, **Reject**, and **Later** buttons. Choosing **Reject** saves the choice to Dyad's settings file as `opted_out`. You can change it later in **Settings** > **Telemetry** with the **Enable Telemetry** switch. The app's own text says it does not log your code or messages.

## Usage limits

A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). If a request fails with a 429, send the message again after the limit resets.

## Troubleshooting

<details>
<summary>Error: AI_APICallError: unknown model "gpt-6.2-sol"</summary>

Dyad's built-in OpenAI model list uses dotted IDs. Select the model you added by its gateway ID, such as `gpt-5-5`, as the **Route GPT models through the OpenAI provider** step describes.

</details>

<details>
<summary>ai gateway upstream model rejected the request: thinking.adaptive.block_binding: Extra inputs are not permitted</summary>

This error appears when Dyad's built-in Anthropic provider sends requests to the gateway through `ANTHROPIC_BASE_URL`. That provider has no base URL field. In this guide, Claude models use the custom provider instead.

</details>

<details>
<summary>The provider endpoint returned 401. Check the API key on this provider's settings page.</summary>

The key was rotated or revoked. Paste the current token into **API Key from Settings** and select **Save Key**.

</details>

<details>
<summary>Error: AI_APICallError: invalid or missing credential</summary>

The token was revoked or rotated out. Follow the **Rotate and revoke the credential** step to connect with a new token.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Dyad need an account to use Neon AI Gateway?">
No. Dyad connects to the gateway through a custom provider and your own key. Dyad Pro and the Supabase and Neon integrations need an account, so this guide omits them.
</FaqItem>

<FaqItem question="Where does Dyad keep my key?">
Dyad saves the key in `user-settings.json`. See the [Add the gateway as a custom provider](#add-the-gateway-as-a-custom-provider) step for how that file stores the key on Linux without a keyring.
</FaqItem>

<FaqItem question="Why does GPT use a different endpoint from the other models?">
Dyad's custom provider sends Chat Completions requests only. GPT models run on the Responses endpoint, which Dyad reaches through the OpenAI provider's base URL.
</FaqItem>

</Faq>

## Next steps

- To learn about the request format and headers, read the [Chat Completions](/docs/ai-gateway/chat-completions) and [OpenAI Responses](/docs/ai-gateway/openai-responses) references.
- To read Dyad's code and release notes, see the [Dyad repository](https://github.com/dyad-sh/dyad).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
