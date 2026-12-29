---
title: Use Qoder CLI with Neon AI Gateway
subtitle: Connect Qoder CLI to Neon AI Gateway's Chat Completions, Responses, and Anthropic Messages endpoints and run Claude, GPT, and Kimi models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Qoder CLI](https://docs.qoder.com/cli/overview) is the terminal coding agent from Qoder. You start it with the `qodercli` command, and it reads your code, edits files, and runs commands.

Qoder CLI adds models through custom providers, and each provider has a base URL, an API style, a key, and a model ID. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project three endpoints: a [Chat Completions endpoint](/docs/ai-gateway/chat-completions), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). This guide routes Claude to Anthropic Messages, GPT to Responses, and Kimi to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to sign in to Qoder CLI, add the gateway as custom models in the `/model` wizard, and check the connection. You'll also choose a model, run Qoder CLI in scripts and CI, and use its permission modes, subagents, and MCP servers.

## Demo

The tabs below show Qoder CLI 1.2.2 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Qoder CLI on Claude Sonnet 5.5 writing `primes.mjs`, running it with `node` after you approve the command, and reporting the output.

![Qoder CLI creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/qoder-cli-neon-ai-gateway/qoder-cli-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the Custom tab of `/model`, with the models that you added from the gateway.

![Qoder CLI /model Custom tab listing claude-haiku-5-5 and claude-sonnet-5-5 as local endpoints](https://cdn.neonapi.io/public/guides/qoder-cli-neon-ai-gateway/qoder-cli-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the permission prompt that Qoder CLI opens before it writes a file. The prompt shows a diff and five options, including allow once and allow for this session.

![Qoder CLI permission prompt asking to apply a change to primes.mjs, with options to allow once, allow for this session, modify with an external editor, reject and type something, or answer no](https://cdn.neonapi.io/public/guides/qoder-cli-neon-ai-gateway/qoder-cli-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Qoder CLI uses the gateway

Qoder CLI reads the API key from the value you enter in the wizard, and it resolves an environment variable reference when that variable is set. Qoder CLI sends each model request with its tool definitions to the endpoint for that model's API style. When the model asks for a tool, Qoder CLI runs it on your machine and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/qoder-cli-neon-ai-gateway/qoder-cli-neon-ai-gateway-flow.svg" title="Qoder CLI on your machine adds custom models from a /model wizard. It sends the Neon AI Gateway token, read from an environment variable, to your branch's gateway host. Claude goes to /anthropic/v1/messages, GPT goes to /openai/v1/responses, and Kimi goes to /v1/chat/completions. The gateway streams each reply back. When the reply is a tool call, such as a shell command or a file edit, Qoder CLI runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Qoder CLI](https://docs.qoder.com/cli/installation), installed with the install script from the Qoder docs, `curl -fsSL https://qoder.com/install | bash`. Run `qodercli --version` to check the installed version.
- A [Qoder](https://qoder.com) account. According to Qoder's docs, [sign-in is required before you use Qoder CLI](https://docs.qoder.com/cli/authentication), and custom models are listed for the Individual plan. Check the Custom tab in `/model` after you sign in.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir qoder-cli-neon && cd qoder-cli-neon
neon link --project-name qoder-cli --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Qoder CLI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `qoder-cli` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name qoder-cli -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name qoder-cli -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Qoder CLI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           qoder-cli (green-queen-49841815)
Branch            main (br-fragrant-glitter-borr7mmn)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-fragrant-glitter-borr7mmn-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Qoder CLI needs one base URL for each API style. Add the path of each endpoint to `base_url`:

| API style          | Base URL to enter in the wizard | Qoder CLI sends requests to |
| ------------------ | ------------------------------- | --------------------------- |
| Chat Completions   | `base_url` + `/v1`              | `/v1/chat/completions`      |
| OpenAI Responses   | `base_url` + `/openai/v1`       | `/openai/v1/responses`      |
| Anthropic Messages | `base_url` + `/anthropic`       | `/anthropic/v1/messages`    |

## Sign in to Qoder CLI

Start Qoder CLI in a project folder and sign in with the device flow. The command prints a URL. Open it in a browser, sign in to your Qoder account, and approve the request:

```bash filename="Terminal"
qodercli login
```

When the sign-in finishes, `qodercli status` reports that you're signed in. Run `/logout` in an interactive session to sign out, and `qodercli status` then reports `Not logged in`.

## Add the gateway as custom models

Start `qodercli`, enter `/model`, switch to the **Custom** tab, and select **Add custom model...**. For each endpoint, the wizard asks for a provider type, a base URL, a model ID, and an API key. Repeat these steps for each endpoint you want to use.

Add Claude to Anthropic Messages first, so choose **Anthropic-compatible** and enter these values:

| Field    | Value                                                          |
| -------- | -------------------------------------------------------------- |
| Base URL | The `base_url` from the previous step, with `/anthropic` added |
| Model ID | `claude-sonnet-5-5`                                            |
| API Key  | `$NEON_AI_GATEWAY_TOKEN`                                       |

Then choose **Save model**, keep the default context budget, and repeat the steps for GPT. Choose **OpenAI-compatible**, then **Responses**, with the base URL that ends in `/openai/v1`, the model ID `gpt-5-5`, and the same key. Add Kimi last, with **OpenAI-compatible** and **Chat Completions**, the base URL that ends in `/v1`, and the model ID `kimi-k3`.

The wizard stores each model in `~/.qoder/settings.json` under `providers`. According to Qoder's docs, custom models are configured only through the wizard, so use it to change a model rather than editing that file.

The API key field takes a reference to an environment variable, so the token doesn't appear in the settings file. Qoder CLI resolves the reference from the environment, so set the variable before you start `qodercli`:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)"
```

On macOS, read the token from the keychain instead:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

If the variable isn't set, the gateway rejects the request, and in print mode, `qodercli -p` ends with `HTTP 401` and the message `invalid or missing credential`.

## Check the connection

Select `claude-sonnet-5-5` in the Custom tab of `/model`, then send this task:

```text
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

Qoder CLI asks you to approve the file write and the `node` command. Approve each one, and the reply shows the output:

```text
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

Then check the credential from the Neon side:

```bash filename="Terminal"
neon credentials list
```

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  qoder-cli                          user            ai_gateway:invoke            2026-12-22T09:12:44Z
```

The first two lines are the default credentials that new projects get, and the `qoder-cli` credential is the one you created for this guide.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | API style                           | Endpoint                 |
| ------ | ----------------------------------- | ------------------------ |
| Claude | Anthropic-compatible                | `/anthropic/v1/messages` |
| GPT    | OpenAI-compatible, Responses        | `/openai/v1/responses`   |
| Kimi   | OpenAI-compatible, Chat Completions | `/v1/chat/completions`   |

Each custom model gets its own entry in the wizard, so add one entry for each model ID you want to use. Choose the model in the Custom tab of `/model`, or start a session with `qodercli -m <model-id>`. To add a model, copy its ID from the model catalog, and take the context window and output limits from [`https://neon.com/models.json`](https://neon.com/models.json).

For a custom model, the wizard shows **Provider default** and no adjustable effort levels, so the gateway's default applies.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `qoder-cli` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `qoder-cli`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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
[ -n "$TOKEN" ] && (umask 077; printf '%s' "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

A shell keeps the value of `NEON_AI_GATEWAY_TOKEN` that you exported. Run the `export` command from [Add the gateway as custom models](#add-the-gateway-as-custom-models) again in each open shell before you start `qodercli`.

To stop Qoder CLI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the next request fails with a `401` from the gateway. In print mode, the run ends with this message:

```text
inference.messages.stream: HTTP 401: {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

</Steps>

## Use modes and permissions

Qoder CLI asks before it runs a tool that changes files or runs a command. In **Default** mode it asks for each change, and the interactive footer shows **Shift+Tab** to switch to **Accept Edits**. You can also set the mode at startup:

```bash filename="Terminal"
qodercli --permission-mode accept_edits
```

The `--permission-mode` flag accepts `default`, `accept_edits`, `bypass_permissions`, `dont_ask`, and `auto`. According to the [permissions docs](https://docs.qoder.com/cli/permissions), `bypass_permissions` skips the confirmation prompts, so use it only in a trusted environment.

**Allow for this session** in the approval prompt applies to the current session. You can also list the tools that a run may use with `--allowed-tools`, as shown in [Use MCP servers](#use-mcp-servers).

## Run Qoder CLI in scripts and CI

Use print mode for scripts. Add `-p` and pass the prompt, then Qoder CLI prints the reply and exits. Choose a custom model with `-m` and the model ID:

```bash filename="Terminal"
qodercli -p -m claude-sonnet-5-5 "Summarize the files in this folder."
```

Print mode can't ask for approval, so a tool that needs approval is denied and the run ends with exit code 2. A file write in the default mode fails this way, while the same prompt with `--permission-mode accept_edits` writes the file:

```bash filename="Terminal"
qodercli -p -m claude-sonnet-5-5 --permission-mode accept_edits "Add a README section."
```

According to the [authentication docs](https://docs.qoder.com/cli/authentication), a CI job signs in without a browser when you set a personal access token in `QODER_PERSONAL_ACCESS_TOKEN`, which you create at [qoder.com/account/integrations](https://qoder.com/account/integrations). The docs also say a service account disables custom model providers, so use a personal account for custom models.

## Use subagents

Qoder CLI starts a subagent with the `Agent` tool. The built-in subagents include `Explore`, `general-purpose`, and `Plan`, and you can list them with:

```bash filename="Terminal"
qodercli agents list
```

Ask for a subagent in the prompt, such as `Use the Agent tool to start a subagent that reviews this file`. The subagent's result then comes back to the main session.

## Use MCP servers

Add an MCP server with `qodercli mcp add`. The `--scope project` flag saves the entry to the project's configuration:

```bash filename="Terminal"
qodercli mcp add --scope project my-server -- node ./my-mcp-server.mjs
qodercli mcp list
```

In print mode, an MCP tool call needs a rule in `--allowed-tools` that names the tool, in the form `mcp__<server>__<tool>`, such as `mcp__my-server__<tool-name>`.

## Usage limits

Each request includes the tool definitions and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>inference.messages.stream: HTTP 401: invalid or missing credential</summary>

The gateway rejected the request. The `NEON_AI_GATEWAY_TOKEN` variable may be unset or empty in the shell that started `qodercli`, or the credential may be revoked. Run `neon credentials list -o yaml` and look for a `revoked_at` field on the `qoder-cli` credential. To fix an unset variable, run the `export` command from [Add the gateway as custom models](#add-the-gateway-as-custom-models), then start `qodercli` again.

</details>

<details>
<summary>Not logged in · Please run /login</summary>

Qoder CLI found no sign-in when the run started, and the run exits with code 1. Run `qodercli login`, as in [Sign in to Qoder CLI](#sign-in-to-qoder-cli), and then run the command again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Qoder account to use the gateway?">
Yes. Qoder's docs say you must sign in before you use Qoder CLI, and the Custom tab in `/model` depends on the plan and account. Custom models use your Neon credential for the model calls, but Qoder CLI still needs the sign-in.
</FaqItem>

<FaqItem question="Which API style should I pick for each model?">
Use Anthropic-compatible for Claude, so the gateway receives Anthropic Messages requests. Use OpenAI-compatible with Responses for GPT, and OpenAI-compatible with Chat Completions for Kimi.
</FaqItem>

<FaqItem question="Why does print mode exit with an error?">
Print mode denies any tool that needs approval, and it can't ask you. Use `--permission-mode accept_edits` for file edits, or add the tool to `--allowed-tools`.
</FaqItem>

<FaqItem question="Can I store the key in a file?">
Qoder CLI resolves an environment variable reference in the API key field. Set the variable from a file in your shell, as shown in the steps above, so the key stays out of the settings file.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) references.
- For Qoder CLI's commands, permission modes, and MCP setup, see the [Qoder CLI documentation](https://docs.qoder.com/cli/overview).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
