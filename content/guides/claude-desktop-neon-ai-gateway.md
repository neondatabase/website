---
title: Use Claude Desktop with Neon AI Gateway
subtitle: Point the Chat and Code tabs of Claude Desktop at Neon AI Gateway's Anthropic Messages endpoint, with one Neon credential, set in the app or in a managed settings file.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T06:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Claude Desktop](https://claude.com/download) is Anthropic's desktop app. It has a Chat tab for conversations and a Code tab that runs Claude Code sessions. Its Third-Party Inference setting sends those sessions to a gateway instead of Anthropic's own service, and [Neon AI Gateway](/docs/ai-gateway/overview) can be that gateway.

Claude Desktop sends each model request to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) of your project's branch. The Chat and Code tabs use the same endpoint, and the model picker lists the Claude models that the gateway returns. The gateway runs the Claude models, so you don't need an Anthropic API key or a Claude subscription.

You use one Neon credential for these requests. Usage is billed to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to set the gateway in the app's Developer settings or in a managed settings file on Linux. You'll also send a message in Chat and Code, choose a model, and rotate and revoke the credential.

## Demo

The tabs below show Claude Desktop 20.3155.1 running through the gateway on Linux.

<Tabs labels={["Session", "Chat", "Models", "Gateway settings", "Managed setup"]}>

<TabItem>

**Session** shows the Code tab writing `primes.mjs` in the app's work folder, running it with `node`, and printing the first 10 primes.

![Claude Desktop Code session creating primes.mjs, running it with node, and printing the first 10 primes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Chat** shows a new conversation with the reply to a one-line prompt. The reply comes from the Claude model that the gateway serves.

![Claude Desktop Chat tab replying pong through Neon AI Gateway](https://cdn.neonapi.io/public/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Models** shows the model picker, with the Claude models that the gateway returns for your credential.

![Claude Desktop model picker listing Claude models from the gateway](https://cdn.neonapi.io/public/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Gateway settings** shows the Developer > Configure Third-Party Inference window after a connection test. The test result appears above the Apply Changes button.

![Configure Third-Party Inference window with a passing connection test above Apply Changes](https://cdn.neonapi.io/public/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-gateway-settings.png)

</TabItem>

<TabItem>

**Managed setup** shows the first screen after the app starts from a managed settings file. The screen says the organization uses a custom gateway, and it doesn't ask for a Claude.ai account.

![Claude Desktop welcome screen for a custom gateway set in a managed settings file](https://cdn.neonapi.io/public/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-managed-welcome.png)

</TabItem>

</Tabs>

## How Claude Desktop uses the gateway

Claude Desktop reads the gateway base URL and the credential from its settings. When you send a message, it sends the request with its tool definitions to the gateway's Anthropic Messages endpoint. The gateway streams the reply from the Claude model back to the app.

In a Code session, Claude Desktop runs Claude Code, which runs the shell commands and file edits on your machine. The output goes back to the model in the next request, through the same gateway endpoint.

<InlineSvg src="/docs/guides/claude-desktop-neon-ai-gateway/claude-desktop-neon-ai-gateway-flow.svg" title="Claude Desktop reads the gateway base URL and API key from the Developer settings or from a managed settings file. It sends Chat and Code model requests with their tool definitions to the Anthropic Messages endpoint of your branch's gateway host. The gateway streams the Claude model's reply back, and Code sessions run shell commands and file edits on your machine." />

## Prerequisites

- [Claude Desktop](https://claude.com/download) installed. On Linux, the app is in beta and needs Ubuntu 22.04 or later, or Debian 12 or later, on x64 or arm64. Anthropic's [Linux install steps](https://code.claude.com/docs/en/desktop-linux#install) add the apt repository and install the `claude-desktop` package.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir claude-desktop-neon && cd claude-desktop-neon
neon link --project-name claude-desktop --region-id aws-us-east-2
```

`neon link` creates a `.neon` file, so the next commands know which project and branch to use. AI Gateway is enabled by default on new projects.

## Create a credential for Claude Desktop

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `claude-desktop` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name claude-desktop -o yaml | awk '/^api_token:/ {print $2}')"
```

The token is stored in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name claude-desktop -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The token is stored in `~/.neon-ai-gateway-token`, readable only by your user.

</TabItem>

</Tabs>

You'll paste the token into the app or the managed settings file in the next steps. To print it, run `security find-generic-password -s neon-ai-gateway -w` on macOS, or `cat ~/.neon-ai-gateway-token` on Linux.

It doesn't have access to Object Storage or Neon Functions, and it's not connected to the credentials that your apps use, so you can revoke or rotate it without affecting them.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           claude-desktop (lingering-feather-75348125)
Branch            main (br-dawn-mode-boe0hkkw)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-dawn-mode-boe0hkkw-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Claude Desktop's gateway base URL is `base_url` with `/anthropic` at the end, as in the [Claude Code guide](/guides/claude-code-neon-ai-gateway#get-the-gateway-url). Don't add `/v1`, because the app adds `/v1/messages` to the base URL.

## Set the gateway in Claude Desktop

Choose one of the two methods below. The in-app window suits a single device that you set up yourself. The managed settings file suits a device that should start on the gateway without that setup step.

<Tabs labels={["In the app", "Managed settings file"]}>

<TabItem>

Open Claude Desktop and select **Help** > **Troubleshooting** > **Enable Developer Mode**, then confirm. The **Developer** menu appears in the top menu bar. Select **Developer** > **Configure Third-Party Inference**, and then fill in the fields under **Connection**:

- **Inference provider**: **Gateway**
- **Credential kind**: **Static API key**
- **Gateway base URL**: your `base_url` with `/anthropic` at the end
- **Gateway API key**: the token you saved in the previous step
- **Gateway auth scheme**: **bearer**

Select **Test connection**. Then select **Apply Changes** and **Save & Restart**. The app relaunches and uses the gateway for Chat and Code.

Anthropic's [in-app configuration page](https://claude.com/docs/third-party/claude-desktop/in-app-configuration) describes the same window. Anthropic's [data storage page](https://claude.com/docs/third-party/claude-desktop/data-storage#unreadable-saved-api-keys) says that where the device has secure storage, the app encrypts the API keys it saves for the OS user account.

</TabItem>

<TabItem>

A managed settings file sets the same keys without the window. On Linux, the file is `/etc/claude-desktop/managed-settings.json`. Only root can write it, and the users it configures can read it. Create it with these keys, with your own gateway base URL and token:

```json filename="/etc/claude-desktop/managed-settings.json"
{
  "inferenceProvider": "gateway",
  "inferenceGatewayBaseUrl": "https://br-dawn-mode-boe0hkkw-api.ai.c-11.us-east-2.aws.neon.tech/anthropic",
  "inferenceGatewayApiKey": "nt_live_...",
  "inferenceGatewayAuthScheme": "bearer"
}
```

Watch out for the key. The `inferenceGatewayApiKey` value is plain text in this file, and anyone who can read the file can read the token. Anthropic's [configuration reference](https://claude.com/docs/third-party/claude-desktop/configuration-format#the-linux-configuration-file) describes this file and its permission checks. If the file is wrong, the app logs the reason to `main.log` in its logs folder, as Anthropic's page describes.

On a managed macOS device, Anthropic's [configuration page](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) puts the same keys in the profile `/Library/Managed Preferences/com.anthropic.claudefordesktop.plist`. On Windows, it puts them in the registry policy `HKLM\SOFTWARE\Policies\Claude`. This guide covers the Linux file only. Anthropic's [Linux configuration section](https://claude.com/docs/third-party/claude-desktop/configuration-format#the-linux-configuration-file) also says you can build the file from the app's **Export** menu.

Anthropic's [credential helper page](https://claude.com/docs/third-party/claude-desktop/credential-helper) describes an `inferenceCredentialHelper` key that runs a program to print the token, so the token doesn't sit in the file.

The managed file skips the Developer Mode step in the app. The first run still shows a short role question, which is a local choice and doesn't sign you in.

</TabItem>

</Tabs>

## Check the connection

Open the **Chat** tab and send a short prompt:

```text
Reply with only the word pong.
```

Claude replies `pong`, as in the [Chat](#demo) tab. Then open the **Code** tab, choose **Local** as the environment, and send this task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Claude Desktop writes the file, runs it, and prints the first 10 primes, as in the [Session](#demo) tab. To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name            Principal Type  Scopes             Created At
nak_live_...                               claude-desktop  user            ai_gateway:invoke  2026-12-28T17:02:11Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Provider  | Endpoint           |
| ------ | --------- | ------------------ |
| Claude | Anthropic | `<base>/anthropic` |

The model picker lists the Claude models that the gateway returns from its `/v1/models` endpoint, as Anthropic's [gateway page](https://claude.com/docs/third-party/claude-desktop/gateway#models) describes. The picker in the [Models](#demo) tab lists Opus models, including 1M-context variants, and Opus 4.8 is selected.

To pin a model, set it in the managed file with `inferenceModels`, or pick one from the picker. Anthropic's [configuration reference](https://claude.com/docs/third-party/claude-desktop/configuration#inferencemodels) lists the options. Output limits, reasoning levels, and cache-read prices come from [models.json](https://neon.com/models.json), not from this guide.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `claude-desktop` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials. If more than one is named `claude-desktop`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

Then put the new token in the **Gateway API key** field or in the managed file, and restart the app. Anthropic's [configuration page](https://claude.com/docs/third-party/claude-desktop/configuration-format) says a change takes effect at launch.

To stop Claude Desktop from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Requests that use the revoked token fail. To connect again, create a new credential as described in [Create a credential for Claude Desktop](#create-a-credential-for-claude-desktop).

</Steps>

## Use the Code tab and other features

The Code tab runs Claude Code inside Claude Desktop. According to Anthropic's [gateway page](https://claude.com/docs/third-party/claude-desktop/gateway), sessions in the Claude and Code tabs send their model requests to the gateway. Watch out for Auto mode: the Code tab can run commands and edit files without asking you first. The mode selector sits under the prompt box, as Anthropic's [permission modes page](https://code.claude.com/docs/en/permission-modes) describes.

Cowork tasks run in a virtual machine. On Linux, Anthropic's [Linux page](https://code.claude.com/docs/en/desktop-linux#cowork-requirements) says Cowork needs hardware virtualization (KVM) and access to the `kvm` group. This guide doesn't cover Cowork, MCP servers, connectors, or the macOS and Windows apps.

## Usage limits

Each request from Claude Desktop includes the conversation so far, along with the tool definitions and the system prompt. A long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request is rejected for that reason, send the message again after the limit resets.

## Troubleshooting

<details>
<summary>Your sign-in won't be saved on this device</summary>

Anthropic's [Linux troubleshooting section](https://code.claude.com/docs/en/desktop-linux#your-sign-in-wont-be-saved-on-this-device) says the app needs an unlocked keyring, such as GNOME Keyring, to save secrets. Install it with `sudo apt install gnome-keyring`, unlock it, and restart the app.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic account to use Claude Desktop with Neon AI Gateway?">
No, when the gateway is configured. The welcome screen says no Claude.ai account is needed. The first run also asks what kind of work you do. Pick one of the roles in the list. The choice is local and doesn't sign you in to Claude.ai.
</FaqItem>

<FaqItem question="Which Claude models can Claude Desktop use through the gateway?">
The Claude models that the gateway serves on the Anthropic Messages endpoint. This guide covers those models only.
</FaqItem>

<FaqItem question="What happens to the code Claude Desktop sends to the gateway?">
Claude Desktop sends your prompts and the contents of any files it reads as part of each request. For information on what Databricks and Anthropic might store, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- To learn about the request format and headers, read the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To use Claude Code in a terminal, follow the [Claude Code guide](/guides/claude-code-neon-ai-gateway).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
