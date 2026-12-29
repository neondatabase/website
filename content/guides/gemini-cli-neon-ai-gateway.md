---
title: Use Gemini CLI with Neon AI Gateway
subtitle: Connect Gemini CLI to the Gemini endpoint of Neon AI Gateway and run Gemini models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T02:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Gemini CLI](https://github.com/google-gemini/gemini-cli) is Google's open-source coding agent for the terminal. You start it with the `gemini` command, and it reads your code, edits files, and runs commands. It speaks only the Gemini API, so this guide covers Gemini models only.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Gemini endpoint](/docs/ai-gateway/gemini), which Gemini CLI can use in place of Google's API.

One Neon credential covers those requests. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to configure Gemini CLI, check the connection, and choose a model. You'll also run Gemini CLI in scripts and CI, and use it in editors through ACP.

## Demo

The tabs below show Gemini CLI 0.74.1 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Approvals"]}>

<TabItem>

**Session** shows Gemini CLI writing `primes.mjs`, running it with `node` after you approve each action, and reporting the output.

![Gemini CLI creating and running primes.mjs on Gemini 3.8 Flash through Neon AI Gateway](https://cdn.neonapi.io/public/guides/gemini-cli-neon-ai-gateway/gemini-cli-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the startup screen for a session started with `-m gemini-3-8-flash`. The footer names the model that the session uses.

![Gemini CLI startup screen with the footer showing gemini-3-8-flash and the Authenticated with gateway banner](https://cdn.neonapi.io/public/guides/gemini-cli-neon-ai-gateway/gemini-cli-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Approvals** shows the prompt that Gemini CLI opens before it writes a file in the default approval mode.

![Gemini CLI asking to apply a WriteFile change to primes.mjs, with options to allow once, allow for this session, or suggest changes](https://cdn.neonapi.io/public/guides/gemini-cli-neon-ai-gateway/gemini-cli-neon-ai-gateway-approvals.png)

</TabItem>

</Tabs>

## How Gemini CLI uses the gateway

Gemini CLI reads the base URL from `GOOGLE_GEMINI_BASE_URL` and the token from the `GEMINI_CLI_CUSTOM_HEADERS` variable, which holds an `Authorization` header. A shell function sets that header from your keychain or a token file each time you run `gemini`. Gemini CLI sends each model request, with its tool definitions, to the Gemini endpoint of your branch. When the model asks for a shell command or a file edit, Gemini CLI runs it on your machine and sends the result in the next request. The gateway only receives model requests.

<InlineSvg src="/docs/guides/gemini-cli-neon-ai-gateway/gemini-cli-neon-ai-gateway-flow.svg" title="Gemini CLI on your machine reads its base URL from GOOGLE_GEMINI_BASE_URL. A shell function passes the Neon AI Gateway token from your keychain or a token file in the GEMINI_CLI_CUSTOM_HEADERS variable. Gemini CLI sends each model request with its tools to your branch's /gemini endpoint, and the gateway streams the reply back. When the reply is a tool call, such as a shell command or a file edit, Gemini CLI runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Gemini CLI](https://github.com/google-gemini/gemini-cli), installed with `npm install -g @google/gemini-cli@latest`. It needs Node.js 20 or later. Run `gemini --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir gemini-cli-neon && cd gemini-cli-neon
neon link --project-name gemini-cli --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Gemini CLI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `gemini-cli` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name gemini-cli -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name gemini-cli -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Gemini CLI lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           gemini-cli (lively-bar-56845919)
Branch            main (br-misty-darkness-bnb1g5kn)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-misty-darkness-bnb1g5kn-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Gemini CLI needs the `/gemini` path added to `base_url`. The SDK inside Gemini CLI appends `/v1beta/models/<model>:streamGenerateContent`, so the base URL stops at `/gemini`.

## Configure Gemini CLI

Gemini CLI reads its settings from `~/.gemini/settings.json`, so create the file with this content:

```json filename="~/.gemini/settings.json"
{
  "security": {
    "auth": {
      "selectedType": "gateway",
      "useExternal": true
    }
  },
  "model": {
    "name": "gemini-3-8-flash"
  }
}
```

In the file above:

- `selectedType` set to `gateway` picks the gateway for each run, and it makes the sign-in screen unnecessary.
- `useExternal` set to `true` turns off Gemini CLI's startup check of the auth type. Without it, `gemini -p` runs stop before they send a request, as described in [Troubleshooting](#troubleshooting).
- `model.name` sets the model for new sessions.

Gemini CLI reads the base URL and the header from environment variables, not from `settings.json`. Add the base URL to your shell profile, and add a shell function that sets the header for each `gemini` command. The function reads the token from the keychain or the token file, and `command gemini` runs the installed binary:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="~/.zshrc"
export GOOGLE_GEMINI_BASE_URL=https://br-misty-darkness-bnb1g5kn-api.ai.c-10.us-east-2.aws.neon.tech/gemini

gemini() {
  GEMINI_CLI_CUSTOM_HEADERS="Authorization: Bearer $(security find-generic-password -a "$USER" -s neon-ai-gateway -w)" command gemini "$@"
}
```

</TabItem>

<TabItem>

```bash filename="~/.bashrc"
export GOOGLE_GEMINI_BASE_URL=https://br-misty-darkness-bnb1g5kn-api.ai.c-10.us-east-2.aws.neon.tech/gemini

gemini() {
  GEMINI_CLI_CUSTOM_HEADERS="Authorization: Bearer $(cat ~/.neon-ai-gateway-token)" command gemini "$@"
}
```

</TabItem>

</Tabs>

Replace the branch host in `GOOGLE_GEMINI_BASE_URL` with your own, and open a new shell so the function loads. Leave `GEMINI_API_KEY` unset. By default, Gemini CLI sends that value in the `x-goog-api-key` header, and this setup authenticates with the `Authorization` header instead.

According to the [configuration reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md), Gemini CLI loads a `.env` file from the project folder at startup, so the base URL can go there. Keep the token out of `.env` files, because a committed file can expose it.

Gemini CLI's shell tool can read the `GEMINI_CLI_CUSTOM_HEADERS` variable. According to the [configuration reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md), variables that start with `GEMINI_CLI_` aren't redacted from the environment of the commands it runs. Approve only the shell commands you recognize, and revoke the credential if you think it leaked.

## Check the connection

Run `gemini` in a project folder. The banner shows `Authenticated with gateway`, and the footer shows the model.

Give it a task, like this one:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

When Gemini CLI asks before it writes `primes.mjs` and before it runs `node`, select **1. Allow once** for each prompt. It then replies with the first 10 primes, from 2 to 29, as in the [Session](#demo) tab.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  gemini-cli                         user            ai_gateway:invoke            2026-12-22T00:10:01Z
```

## Choose a model

Set the model at startup with `-m`, as in `gemini -m gemini-3-1-pro`, or with `model.name` in `settings.json`. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Base URL path | Endpoint               |
| ------ | ------------- | ---------------------- |
| Gemini | `/gemini`     | Gemini generateContent |

Don't change the model with `/model` in a session. Its entries use names with dots, such as `gemini-3.8-flash`, and this endpoint doesn't accept them. Start a new session with `-m` or `model.name` instead.

To set the thinking level for one model, add an entry to `modelConfigs.overrides` in `settings.json`. The levels a model accepts depend on the model, and this example uses `HIGH` for Gemini 3.1 Pro:

```json filename="~/.gemini/settings.json"
{
  "modelConfigs": {
    "overrides": [
      {
        "match": { "model": "gemini-3-1-pro" },
        "modelConfig": {
          "generateContentConfig": {
            "thinkingConfig": { "thinkingLevel": "HIGH" }
          }
        }
      }
    ]
  }
}
```

Merge the `modelConfigs` key into the `settings.json` you already have. Gemini CLI sends the level as `thinkingConfig.thinkingLevel` in requests to that model.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `gemini-cli` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `gemini-cli`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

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

A `gemini` session that's already open keeps the old token. The old token stops working after rotation, so the session's next request fails with this error:

```text
[API Error: {"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

Exit that session, then start `gemini` again in the same folder, and the shell function reads the new token when it starts.

To stop Gemini CLI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error. To connect again, create a new credential as in [Create a credential for Gemini CLI](#create-a-credential-for-gemini-cli).

</Steps>

## Set the approval mode

Gemini CLI starts each session in the approval mode that you pass with `--approval-mode`. According to the [configuration reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md), the modes are:

| Mode        | Behavior                |
| ----------- | ----------------------- |
| `default`   | Prompt for approval     |
| `auto_edit` | Auto-approve edit tools |
| `yolo`      | Auto-approve all tools  |
| `plan`      | Read-only mode          |

Use `yolo` only in a folder where you're comfortable with commands running without a prompt.

## Use GEMINI.md for project context

When Gemini CLI starts, it loads a `GEMINI.md` file from the project folder, and the footer shows how many context files it loaded. Put project conventions, test commands, or notes about the code in the file, and Gemini CLI reads them with your prompts. Keep credentials out of it, because Gemini CLI sends its contents to the model.

## Run Gemini CLI in scripts and CI

Use `gemini -p` with a prompt to run one task without the interface. Add `--approval-mode yolo` so commands and edits run without a prompt, and `--output-format json` to get the result as JSON:

```bash filename="Terminal"
gemini -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --approval-mode yolo --output-format json -m gemini-3-8-flash
```

`--output-format` accepts three values, and each one changes the shape of the output. With `text`, it prints the final reply, and `json` prints one object with `response`, `stats`, and `error` fields. For `stream-json`, it prints one JSON object per line, starting with an `init` event and ending with a `result` event.

The run exits with these codes:

| Code | Meaning                                                                           |
| ---- | --------------------------------------------------------------------------------- |
| `0`  | The run finished.                                                                 |
| `1`  | General error or API failure.                                                     |
| `41` | The auth method isn't valid for the run. See [Troubleshooting](#troubleshooting). |
| `42` | Input error, such as an invalid prompt or arguments.                              |
| `53` | The run reached the `model.maxSessionTurns` limit in `settings.json`.             |

A request that the gateway rejects also ends the run with a non-zero exit code. Check the `error` field in the JSON output for the cause.

For a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and set `GOOGLE_GEMINI_BASE_URL` in the job's environment. The script below writes its settings into a temporary `GEMINI_CLI_HOME`, so Gemini CLI doesn't write to the runner's home folder. It also sets `model.maxSessionTurns`, so a stuck run stops:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
export GEMINI_CLI_HOME="$(mktemp -d)"
mkdir -p "$GEMINI_CLI_HOME/.gemini"
cat > "$GEMINI_CLI_HOME/.gemini/settings.json" <<'JSON'
{
  "security": { "auth": { "selectedType": "gateway", "useExternal": true } },
  "model": { "name": "gemini-3-8-flash", "maxSessionTurns": 10 }
}
JSON
export GEMINI_CLI_TRUST_WORKSPACE=true
export GEMINI_CLI_CUSTOM_HEADERS="Authorization: Bearer ${NEON_AI_GATEWAY_TOKEN}"
gemini -p "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output." \
  --approval-mode yolo --output-format json
```

According to the configuration reference, `GEMINI_CLI_TRUST_WORKSPACE` trusts the workspace for the session.

## Use Gemini CLI in editors through ACP

`gemini --acp` starts Gemini CLI as an [Agent Client Protocol](https://agentclientprotocol.com/) server that talks over standard input and output. An editor starts the process with its own environment, so start the editor from a shell where `GOOGLE_GEMINI_BASE_URL` and `GEMINI_CLI_CUSTOM_HEADERS` are set.

## Usage limits

Each request includes the prompt, the tool results, and the conversation so far, so a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Invalid auth method selected.</summary>

Gemini CLI rejects the gateway auth type in headless runs when `security.auth.useExternal` isn't `true`. Add `"useExternal": true` under `security.auth` in `~/.gemini/settings.json`, as in [Configure Gemini CLI](#configure-gemini-cli).

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token isn't an active credential. It may be revoked or rotated, or the shell function may have read an empty file. Run `neon credentials list -o yaml` and look for a `revoked_at` field on your `gemini-cli` credential. Start a new `gemini` session after you fix the token.

</details>

<details>
<summary>unknown model "gemini-3.8-flash"</summary>

Start the session with a model ID from [Choose a model](#choose-a-model), either with `-m` or with `model.name`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Google account to use Gemini CLI with Neon AI Gateway?">
No. The `security.auth.selectedType` setting set to `gateway` picks the gateway at startup, and Gemini CLI doesn't open a Google sign-in screen for the gateway type.
</FaqItem>

<FaqItem question="Why doesn't GEMINI_API_KEY work with the Neon token?">
Gemini CLI sends `GEMINI_API_KEY` in the `x-goog-api-key` header. The gateway accepts the token in the `Authorization: Bearer` header or in the `x-api-key` header, so the token goes in `GEMINI_CLI_CUSTOM_HEADERS` instead.
</FaqItem>

<FaqItem question="Can I use Claude or GPT models with Gemini CLI?">
No. Gemini CLI sends only Gemini API requests, and the Gemini endpoint serves only Google models. To use other models, see the [coding agents](/docs/ai-gateway/coding-agents) page.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoint this guide uses, see the [Gemini API](/docs/ai-gateway/gemini) reference.
- For Gemini CLI's settings, headless mode, and approval modes, see the [configuration reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md) and [headless mode](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/headless.md).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
