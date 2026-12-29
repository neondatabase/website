---
title: Use Android Studio with Neon AI Gateway
subtitle: Connect Android Studio's AI assistant to Neon AI Gateway's Chat Completions endpoint, and run GPT and Kimi models in Agent mode with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T09:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Android Studio](https://developer.android.com/studio) is Google's IDE for Android and JVM development. Its AI assistant has a chat window and an Agent mode that edits files and runs commands. You can point it at a third-party model provider under **Tools > AI > Model Providers**.

Android Studio sends the requests from the assistant and Agent mode to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) of [Neon AI Gateway](/docs/ai-gateway/overview), which routes each model to its provider. The model list comes from `GET /v1/models` on the same endpoint.

One Neon credential covers the models in this guide. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to add the gateway as a third-party model provider in Android Studio. You'll also choose a model and run Agent mode on a small project.

## Demo

The tabs below show Android Studio Rabbit 3 (2026.2.3 Patch 1) running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Settings"]}>

<TabItem>

**Session** shows the Agent panel on Kimi K3.1 Pro, which writes `primes.mjs`, runs it with `node`, and reports the output.

![Android Studio Agent panel running primes.mjs on Kimi K3.1 Pro through Neon AI Gateway](https://cdn.neonapi.io/public/guides/android-studio-neon-ai-gateway/android-studio-neon-ai-gateway-session-kimi.png)

</TabItem>

<TabItem>

**Models** shows the model picker under the input box, with the models from the Neon provider listed under **Neon AI Gateway**.

![Android Studio model picker listing the Neon AI Gateway models, with kimi-k3-1-pro selected](https://cdn.neonapi.io/public/guides/android-studio-neon-ai-gateway/android-studio-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Settings** shows the Neon provider with **URL** set to the gateway endpoint and the models enabled in **Available models**.

![Android Studio Model Providers settings with the Neon AI Gateway URL, OpenAI-compatible schema, and enabled models](https://cdn.neonapi.io/public/guides/android-studio-neon-ai-gateway/android-studio-neon-ai-gateway-settings.png)

</TabItem>

</Tabs>

## How Android Studio uses the gateway

Android Studio sends each chat message and each Agent step to the gateway, along with the tool definitions for Agent mode. When the model asks for a tool, such as a file edit or a shell command, Android Studio runs it on your machine after you approve it. It then sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/android-studio-neon-ai-gateway/android-studio-neon-ai-gateway-flow.svg" title="Android Studio reads the gateway URL and a Neon AI Gateway token from a third-party model provider in its settings on your machine. It fetches the model list from /v1/models and sends each chat and Agent request, with the Agent tool definitions, to /v1/chat/completions, which routes each request to its model and streams the reply back. When the reply asks for a tool, such as a file edit or a shell command, Android Studio runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Android Studio](https://developer.android.com/studio) with the AI assistant. This guide uses the Linux build, Android Studio Rabbit 3 | 2026.2.3 Patch 1.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir android-studio-neon && cd android-studio-neon
neon link --project-name android-studio --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for Android Studio

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `android-studio` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name android-studio -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name android-studio -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

You paste the token into the **API key** field in the next steps. A separate credential for Android Studio lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-young-mode-bnd1grsc-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Paste the base URL with `/v1` added: `https://br-young-mode-bnd1grsc-api.ai.c-10.us-east-2.aws.neon.tech/v1`. Android Studio adds `/models` and `/chat/completions` to it, so don't add either path yourself.

## Add the gateway as a third-party provider

In Android Studio, open **Settings** (**Android Studio > Settings** on macOS), then go to **Tools > AI > Model Providers**. Click the **+** button, choose **Third-Party Remote Provider**, and set these fields:

- **Description**: `Neon AI Gateway`
- **URL**: the base URL with `/v1` from the previous step
- **URL Schema**: `OpenAI-compatible`, which is the default
- **API key**: the token from the credential step. On macOS, run `security find-generic-password -a "$USER" -s neon-ai-gateway -w` to print it. On Linux and WSL, run `cat ~/.neon-ai-gateway-token`.

Click **Refresh**. Android Studio lists the models that the gateway serves. Turn on the models you want in the **Enabled** column, then click **OK**.

Android Studio shows a warning that your code and prompts go to the model provider.

## Check the connection

Open the **Agent** tool window, and open the model picker under the input box. Choose a model under **Neon AI Gateway**, then send a task:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Android Studio asks before it creates `primes.mjs` and before it runs `node primes.mjs`. After you allow both, the agent replies with the primes, as in the Session tab of the [demo](#demo).

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_6f1e2d3c4b5a69788796a5b4c3d2e1f0  Default AI gateway credential      user            ai_gateway:invoke            2026-12-01T10:14:52Z
nak_live_a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2  Default object storage credential  user            storage:read, storage:write  2026-12-01T10:14:52Z
nak_live_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d  android-studio                     user            ai_gateway:invoke            2026-12-23T09:00:00Z
```

## Choose a model

The model picker under the Agent input box lists the models you turned on for each provider. Pick a model under **Neon AI Gateway** before you send a message. The reply shows the model name below it, as in the Session tabs of the [demo](#demo).

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint               |
| ------ | ---------------------- |
| GPT    | `/v1/chat/completions` |
| Kimi   | `/v1/chat/completions` |

The picker lists each model by its catalog ID, such as `kimi-k3-1-pro`. To use another model, turn it on under **Available models** in the same settings page. The gateway lists the models by their catalog IDs, and per-model values such as the context window and the output limit are in the [model catalog](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `android-studio` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. If more than one credential has the name `android-studio`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it, and save the new token in the same place as before:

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

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. Paste the new token into the **API key** field of the provider, and click **Refresh** to check it.

To stop Android Studio from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Android Studio](#create-a-credential-for-android-studio), then paste the new token into the **API key** field.

</Steps>

## Use chat and Agent mode

The Agent panel sends your message to the selected model and shows the reply. Agent mode also reads and edits files in the project and runs commands. Android Studio asks for permission before it writes a file or runs a command.

Google's docs say that chat and Agent features work with third-party models, and that some of the specialized AI features in the [feature list](https://developer.android.com/studio/gemini/features) might not work as expected.

## Use MCP servers

According to [Android Studio's MCP docs](https://developer.android.com/studio/gemini/add-mcp-server), you can add MCP servers under **Settings > Tools > AI > MCP Servers**, either from the marketplace or with **Add via JSON**. The docs say the integration connects to streamable HTTP servers that set `httpUrl`, and that it doesn't support `stdio` servers.

## Usage limits

Each request includes the tool definitions and the conversation so far, so a long Agent session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Model query failed: 401: invalid or missing credential</summary>

The message appears when the API key in the provider holds a token that was rotated or revoked. Paste the current token into the **API key** field, click **Refresh**, and send the message again. The steps for printing the token are in [Add the gateway as a third-party provider](#add-the-gateway-as-a-third-party-provider).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Google account to use the gateway in Android Studio?">
When you open a project, Android Studio shows a **Sign in to Android Studio** screen with a **Skip for now** link. Choose **Skip for now**, and the Agent panel works with the Neon provider.
</FaqItem>

<FaqItem question="Why does the model picker list Gemini and Gemma entries?">
Android Studio lists its own providers next to the ones you add. The Gemini entry asks for a signed-in Google account, and the Gemma entry runs a local model. Pick a model under **Neon AI Gateway** to use the gateway.
</FaqItem>

<FaqItem question="Can I run Android Studio's Agent mode in scripts or CI?">
Google's Agent mode docs don't describe a headless mode. The Agent panel runs inside the IDE window, so use a CLI agent for scripted runs.
</FaqItem>

<FaqItem question="Can I use the same credential in other coding agents?">
Yes. Still, create one credential per agent, so you can rotate or revoke one without affecting the others.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoint this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions) reference.
- For Android Studio's model provider and Agent mode settings, see [Use a remote model](https://developer.android.com/studio/gemini/use-a-remote-model) and [Agent mode](https://developer.android.com/studio/gemini/agent-mode) in the Android Studio docs.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
