---
title: Use LobeHub with Neon AI Gateway
subtitle: Connect LobeHub's Anthropic provider and a custom OpenAI-format provider to Neon AI Gateway, and chat with Claude, GPT, Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T14:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[LobeHub](https://github.com/lobehub/lobehub) is a self-hosted chat workspace for models, agents, and MCP tools. You run it with Docker and open it in your browser, and it stores your chats, agents, and settings in a Postgres database.

LobeHub reads its model providers from its settings, and this guide uses two of them. The Anthropic provider sends Claude requests to the gateway's [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages). A custom provider in the OpenAI request format sends GPT, Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss requests to the gateway's [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential covers both providers. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to start LobeHub with its required services, add the gateway as two providers, and check a chat. You'll also call a tool from an agent.

## Demo

The tabs below show LobeHub 2.3.11 running through the gateway on Linux, with Docker.

<Tabs labels={["Session", "Models", "Tools", "Provider"]}>

<TabItem>

**Session** shows Kimi K3 replying to a chat prompt with the first 10 prime numbers.

![LobeHub chat showing Kimi K3 replying with the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/lobehub-neon-ai-gateway/lobehub-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the model picker searched for `gpt-5-5`, with the model from the custom OpenAI-format provider listed.

![LobeHub model picker filtered to gpt-5-5, listing gpt-5-5 and gpt-5-5-pro from the custom Neon AI Gateway provider](https://cdn.neonapi.io/public/guides/lobehub-neon-ai-gateway/lobehub-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Tools** shows Claude Sonnet 5.5 calling the Calculator tool and replying with the product of 1234 and 5678.

![LobeHub agent chat with Claude Sonnet 5.5 replying 7006652 after using the calculator tool to multiply 1234 by 5678](https://cdn.neonapi.io/public/guides/lobehub-neon-ai-gateway/lobehub-neon-ai-gateway-tools.png)

</TabItem>

<TabItem>

**Provider** shows the Neon AI Gateway provider settings. The API key is masked, and the API proxy URL is the branch's gateway base URL.

![LobeHub Neon AI Gateway provider settings with the API key masked and the API proxy URL set to the branch gateway host](https://cdn.neonapi.io/public/guides/lobehub-neon-ai-gateway/lobehub-neon-ai-gateway-provider.png)

</TabItem>

</Tabs>

## How LobeHub uses the gateway

The browser sends your message to LobeHub, and LobeHub forwards the request, with the tool definitions for the agent, to the endpoint of the provider that the model belongs to. Claude goes to the Anthropic Messages path, and the other families go to Chat Completions. When the model asks for a tool, LobeHub runs it and sends the result in the next request. LobeHub stores the Neon token in its database, encrypted with the `KEY_VAULTS_SECRET` value you set at the first start. The gateway only receives model requests:

<InlineSvg src="/docs/guides/lobehub-neon-ai-gateway/lobehub-neon-ai-gateway-flow.svg" title="LobeHub runs in a Docker container next to Postgres, Redis, and S3-compatible storage. Its Anthropic and custom providers hold the Neon AI Gateway token in the database. LobeHub sends Claude requests to the branch's /anthropic path and other chat requests to /v1/chat/completions, along with the agent's tool definitions. When the reply is a tool call, LobeHub runs the tool and sends the result in the next request." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), to run the LobeHub image `lobehub/lobehub` from Docker Hub.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir lobehub-neon && cd lobehub-neon
neon link --project-name lobehub --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for LobeHub

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `lobehub` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name lobehub -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name lobehub -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for LobeHub lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           lobehub (winter-field-62706026)
Branch            main (br-polished-sea-bnilk47z)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-polished-sea-bnilk47z-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

LobeHub takes the base URL with the path of each provider. The Anthropic provider uses `base_url` + `/anthropic`, and the custom provider uses `base_url` + `/v1`.

## Start LobeHub with its services

LobeHub stores its data in a Neon Postgres database. Create a database for it on the project's main branch, then print its connection string:

```bash filename="Terminal"
neon databases create --name lobehub
neon connection-string --database-name lobehub
```

The next steps run LobeHub next to two more containers, and they must reach each other by name. Containers on the default Docker network can't resolve each other's names, so create a dedicated network first:

```bash filename="Terminal"
docker network create lobehub
```

The env file below sets the values this guide uses. Save it as `lobehub.env` in the folder you're working in, and keep it readable only to your user:

```text filename="lobehub.env"
APP_URL=http://localhost:3210
DATABASE_URL=postgresql://<user>:<password>@<neon-host>/lobehub?sslmode=require
KEY_VAULTS_SECRET=<output of openssl rand -base64 32>
AUTH_SECRET=<output of openssl rand -base64 32>
JWKS_KEY=<one-line output of the node command below>
ENABLED_LOBEBASE=0
FTS_SEARCH_PROVIDER=pg_like
REDIS_URL=redis://redis:6379
REDIS_TLS=0
S3_ENDPOINT=http://rustfs:9000
S3_BUCKET=lobehub
S3_ACCESS_KEY_ID=<access-key>
S3_SECRET_ACCESS_KEY=<secret-key>
S3_ENABLE_PATH_STYLE=1
S3_SET_ACL=0
RUSTFS_ACCESS_KEY=<access-key>
RUSTFS_SECRET_KEY=<secret-key>
```

Replace each placeholder with your own value, and generate `KEY_VAULTS_SECRET` and `AUTH_SECRET` with `openssl rand -base64 32`. Generate `JWKS_KEY` with the command below, then paste its one-line output after `JWKS_KEY=`. The output holds a private key, so don't share it.

```bash filename="Terminal"
node -e 'const {generateKeyPairSync, randomUUID} = require("node:crypto"); const {privateKey} = generateKeyPairSync("rsa", {modulusLength: 2048}); const jwk = privateKey.export({format: "jwk"}); jwk.kid = randomUUID(); jwk.alg = "RS256"; jwk.use = "sig"; console.log(JSON.stringify({keys: [jwk]}));'
```

LobeHub uses `KEY_VAULTS_SECRET` to encrypt the provider keys that it saves, and changing it later makes the saved keys unreadable, so keep it. `ENABLED_LOBEBASE=0` turns off LobeHub's hosted LobeBase provider, so chats use the providers you add in the next steps. `FTS_SEARCH_PROVIDER=pg_like` is for PostgreSQL databases without the ParadeDB `pg_search` extension, such as this Neon database. Without it, LobeHub stops at startup and prints this fix, which names `pg_like` for managed PostgreSQL. The self-hosting docs list `JWKS_KEY` as required, because LobeHub uses it to sign the internal tokens its services send to each other.

Start Redis and RustFS, an S3-compatible server, on the same network, then create the `lobehub` bucket in RustFS:

```bash filename="Terminal"
docker run -d --name redis --network lobehub redis:7-alpine
docker run -d --name rustfs --network lobehub --env-file lobehub.env rustfs/rustfs:latest /data
docker run --rm --network lobehub --env-file lobehub.env --entrypoint sh rustfs/rc:latest -c 'rc alias set rustfs http://rustfs:9000 "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" && rc mb rustfs/lobehub --ignore-existing'
```

Then start LobeHub with the env file:

```bash filename="Terminal"
docker run -d --name lobehub --network lobehub --env-file lobehub.env -p 3210:3210 lobehub/lobehub:latest
```

On the first start, LobeHub runs its database migrations, which can take a while on a remote database. The log prints `database migration pass` when they finish, and `docker logs lobehub` shows the log if the container stops. Open `http://localhost:3210`, then create an account with your email and a password.

## Create the Anthropic provider

Open **Settings** > **Provider**, then choose **Anthropic**. Paste the token from your credential into the **Anthropic API key** field. Set the API proxy URL to the branch gateway URL with `/anthropic` at the end:

```text filename="Anthropic provider"
https://br-polished-sea-bnilk47z-api.ai.c-10.us-east-2.aws.neon.tech/anthropic
```

Check that the switch at the top of the provider page is on, then click **Check**. When the key and the proxy URL work, the check shows **Check passed**.

## Add the gateway as a custom provider

On the same page, click the **+** button next to the provider search box to open the **Create custom AI provider** dialog. Set **Request format** to **OpenAI**, then fill in these fields:

| Field         | Value                                                                     |
| ------------- | ------------------------------------------------------------------------- |
| Provider ID   | `neon`                                                                    |
| Provider name | `Neon AI Gateway`                                                         |
| Proxy URL     | `https://br-polished-sea-bnilk47z-api.ai.c-10.us-east-2.aws.neon.tech/v1` |
| API key       | Your credential token                                                     |

Click **Create**. On the new provider's page, click **Fetch models**. LobeHub calls the gateway's `/v1/models` endpoint and lists the models it returns, each with a switch.

## Choose a model

These model families work for chat through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                              | Provider in LobeHub      | Endpoint                 |
| --------------------------------------------------- | ------------------------ | ------------------------ |
| Claude                                              | Anthropic                | `/anthropic/v1/messages` |
| GPT, Gemini Pro, Kimi, GLM, Qwen, Grok, and gpt-oss | Neon AI Gateway (custom) | `/v1/chat/completions`   |

Only the Pro models in the Gemini family work through this provider. The model selector at the bottom of a chat shows one icon per provider. Claude models sit under Anthropic, and the other families sit under Neon AI Gateway. If the model you want isn't in the list, click **Fetch models** again. You'll find per-model values such as context window and prices in the [model catalog](/docs/ai-gateway/overview#available-models) and in [`models.json`](https://neon.com/models.json).

## Check the connection

Start a new chat, pick Claude Haiku 5.5 under **Anthropic** in the model selector, and send this prompt:

```text shouldWrap
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29. To check the custom provider as well, pick Kimi K3 under Neon AI Gateway and send the same prompt.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f  Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a  Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b  lobehub                            user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

## Add a tool to an agent

LobeHub calls the tools that an agent has turned on. The built-in agent, Lobe AI, has all of its built-in tools on by default, Calculator included. To check, open the agent's settings from the chat sidebar, choose **Tools & connectors** under **Capabilities**, and check that the **Calculator** switch is on.

Go back to a chat, choose **Claude Sonnet 5.5** in the model selector, and send a prompt that asks for a product, such as `Use the calculator tool to multiply 1234 by 5678. Reply with the number only.` The first time the agent activates a tool, LobeHub shows an approval card. Choose **Approve**, then **Submit**. The reply shows the result, as in the [Tools](#demo) tab.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `lobehub` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and save the new token where your setup reads it:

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

The CLI warns that a replica may briefly accept the previous secret after a rotation. LobeHub keeps the key it saved, so paste the new token into both providers under **Settings** > **Provider**, in the **Anthropic API key** and **API key** fields. A chat that still uses the old key asks for the key again, as listed in [Troubleshooting](#troubleshooting).

To stop LobeHub from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

When you revoke the credential, the gateway returns its authentication error, and a chat on the custom provider in LobeHub shows this prompt instead:

```text
Use custom neon API key
Enter your neon API key to start the session
```

To connect again, create a new credential as in [Create a credential for LobeHub](#create-a-credential-for-lobehub), then paste it into both providers.

</Steps>

## Usage limits

Each chat sends the conversation so far, and an agent sends its tool definitions too. A long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits).

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in the provider, and the credential may be revoked or rotated. Check `neon credentials list -o yaml` for a `revoked_at` field, then paste the current token into the provider under **Settings** > **Provider**.

</details>

<details>
<summary>Use custom Anthropic API key</summary>

When the Anthropic provider has no usable key, LobeHub shows this prompt. Open **Go to settings**, then paste the current token into the **Anthropic API key** field.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a LobeHub account to use LobeHub with Neon AI Gateway?">
No. You create an account on your own LobeHub server with an email and password, and the gateway connection uses your Neon credential. The gateway bills requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Why do I need Redis and S3 storage?">
LobeHub uses Redis for agent tool loops and S3-compatible storage for uploaded files, and LobeHub's self-hosting setup includes both. This guide follows that layout.
</FaqItem>

<FaqItem question="Can I use the OpenAI provider in LobeHub instead of a custom provider?">
LobeHub's built-in OpenAI provider sends requests to the Responses path of the base URL you give it, and this guide uses the custom OpenAI-format provider instead. That provider sends requests to `/v1/chat/completions`.
</FaqItem>

<FaqItem question="Does LobeHub send my chats to the gateway?">
LobeHub sends each chat request, with the conversation so far and any agent tool definitions, to the gateway endpoint of the model. See [AI Gateway data retention](/docs/ai-gateway/data-retention) for how the gateway handles that data.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For LobeHub's provider and environment settings, see the [LobeHub self-hosting docs](https://lobehub.com/docs/self-hosting/start).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
