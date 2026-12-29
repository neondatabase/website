---
title: Use Agent Zero with Neon AI Gateway
subtitle: Connect Agent Zero's model slots to Neon AI Gateway's Anthropic Messages and Chat Completions endpoints, and run Claude, GPT, and Kimi models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:25:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Agent Zero](https://github.com/agent0ai/agent-zero) is a self-hosted agent that runs inside a Docker container with a web UI. It writes and runs code in its own Linux workspace, and it can save and recall memories.

Agent Zero reads each model slot from a preset. The main model runs chat, the utility model runs smaller jobs such as naming a chat, and the embedding model turns text into vectors for memory. Each slot picks a provider, so you can send Claude to [Anthropic Messages](/docs/ai-gateway/anthropic-messages) and the other models to [Chat Completions](/docs/ai-gateway/chat-completions). Embeddings go to the [embeddings endpoint](/docs/ai-gateway/embeddings).

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Agent Zero in Docker and point its model slots at the gateway. You'll also run a task that writes and runs code, save a memory, and rotate or revoke the credential.

## Demo

The tabs below show Agent Zero v2.16 running through the gateway in Docker on Linux.

<Tabs labels={["Models", "Chat", "Memory"]}>

<TabItem>

**Models** shows the Models section of Agent Zero's settings. The main model is Claude Sonnet 5.5 on Anthropic, the utility model is Claude Haiku 5.5 on Anthropic, and the embedding model is `qwen3-embedding-0-6b` on an OpenAI-compatible provider.

![Agent Zero settings listing Claude Sonnet 5.5 as the main model, Claude Haiku 5.5 as the utility model, and qwen3-embedding-0-6b as the embedding model](https://cdn.neonapi.io/public/guides/agent-zero-neon-ai-gateway/agent-zero-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Chat** shows Agent Zero writing `prime_demo.py`, running it in its container with `python3`, and printing the first 10 prime numbers.

![Agent Zero chat that creates prime_demo.py, runs it with python3 in the container, and reports the output 2, 3, 5, 7, 11, 13, 17, 19, 23, 29](https://cdn.neonapi.io/public/guides/agent-zero-neon-ai-gateway/agent-zero-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Memory** shows a new chat that recalls a codename saved to memory in an earlier chat.

![Agent Zero answering with the saved codename in a new chat after the codename was saved to memory](https://cdn.neonapi.io/public/guides/agent-zero-neon-ai-gateway/agent-zero-neon-ai-gateway-memory.png)

</TabItem>

</Tabs>

## How Agent Zero uses the gateway

Agent Zero sends each chat turn to the provider of the main model, with its system prompt and the conversation so far. It doesn't send a tool list. Instead, the prompt describes Agent Zero's tools, and the model replies with JSON that names the tool to run. Agent Zero parses that JSON, runs the tool inside its container, and sends the output in the next turn. Any chat model that follows this JSON format can drive Agent Zero. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/agent-zero-neon-ai-gateway/agent-zero-neon-ai-gateway-flow.svg" title="Flow diagram of Agent Zero sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), with the `agent0ai/agent-zero` image from Docker Hub. Agent Zero's [installation guide](https://github.com/agent0ai/agent-zero/blob/main/docs/setup/installation.md) lists the other ways to run it.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir agent-zero && cd agent-zero
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name agent-zero --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default.

## Create a credential for Agent Zero

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `agent-zero`, and write it to the file that Agent Zero reads for its API keys, in a data folder next to the project folder:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name agent-zero -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
mkdir -p ../agent-zero-data/usr
touch ../agent-zero-data/usr/.env && chmod 600 ../agent-zero-data/usr/.env
echo "API_KEY_OTHER=$TOKEN" >> ../agent-zero-data/usr/.env
echo "API_KEY_ANTHROPIC=$TOKEN" >> ../agent-zero-data/usr/.env
unset CREDENTIAL TOKEN
```

The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so the token doesn't appear in your terminal. The `chmod 600` runs before the token goes into `usr/.env`, so only your user can read the file. The two `echo` lines write one key for the Other OpenAI compatible provider and one for Anthropic. Agent Zero reads `API_KEY_<PROVIDER>` lines from this file. The keys stay in plain text in this file on the Docker volume, and the preset file doesn't store them.

A separate credential for Agent Zero lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Run `neon status` to see the project and branch IDs:

```bash filename="Terminal"
neon status
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-rapid-hill-bn6jomnn-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Agent Zero needs two base URLs. The Other OpenAI compatible provider takes the base URL with `/v1` added, and the Anthropic provider takes the base URL with `/anthropic` added.

## Start Agent Zero

Run the official image with the data folder mounted at `/a0/usr`. The data folder holds `usr/.env`, your presets, and your memories, so it survives a container restart:

```bash filename="Terminal"
docker run -d --name agent-zero -p 127.0.0.1:5080:80 \
  --mount type=bind,source="$PWD/../agent-zero-data/usr",target=/a0/usr \
  agent0ai/agent-zero
```

Open `http://localhost:5080` in your browser. The `-p 127.0.0.1:5080:80` flag makes the web UI available on your computer only.

## Set the model slots

Open **Settings**, then **Agent Config**, then **Edit Presets**. The Default preset has a Main, a Utility, and an Embedding model. Each slot has a **Provider**, a **Model name**, and an **API base URL** under **Advanced Settings**.

Set the slots like this, with the base URL from the previous step in place of the example host:

| Slot      | Provider                | Model name             | API base URL                      |
| --------- | ----------------------- | ---------------------- | --------------------------------- |
| Main      | Anthropic               | `claude-sonnet-5-5`    | `https://<branch-host>/anthropic` |
| Utility   | Anthropic               | `claude-haiku-5-5`     | `https://<branch-host>/anthropic` |
| Embedding | Other OpenAI compatible | `qwen3-embedding-0-6b` | `https://<branch-host>/v1`        |

Leave the API key field empty for these providers. Agent Zero uses the key from `usr/.env`. Click **Save** in the preset editor, then **Save** in Settings. The **Models** section then lists the three slots, as in the [Models](#demo) tab.

## Check the connection

Open a new chat and send Agent Zero a task that needs code, like this one:

```text shouldWrap
Create prime_demo.py that prints the first 10 prime numbers, run it with python3, and tell me the output.
```

Agent Zero writes the file, runs it, and reports the output. The chat shows each step as a line with a tag. `EXE` marks a command that ran in the container, and `TXT` marks a file that Agent Zero wrote. The final reply shows the output, the first 10 primes ending in 29, as in the [Chat](#demo) tab.

## Choose a model

Change the main model in **Edit Presets**. These model families work as the main model in Agent Zero through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models       | Provider in Agent Zero  | Endpoint           |
| ------------ | ----------------------- | ------------------ |
| Claude       | Anthropic               | Anthropic Messages |
| GPT and Kimi | Other OpenAI compatible | Chat Completions   |

Use `gpt-5-5` in the Other OpenAI compatible provider, and `claude-sonnet-5-5` in the Anthropic provider. Each slot takes one model at a time, so add a preset to switch between models for different jobs. Output limits and reasoning levels for each model are in [`https://neon.com/models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `agent-zero` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to the same file. The `[ -n "$TOKEN" ]` check keeps your saved keys if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "API_KEY_OTHER=$TOKEN" > ../agent-zero-data/usr/.env
[ -n "$TOKEN" ] && echo "API_KEY_ANTHROPIC=$TOKEN" >> ../agent-zero-data/usr/.env
unset CREDENTIAL TOKEN
```

The rotation command warns that a replica may briefly accept the previous secret. Agent Zero reads its keys when the container starts, so restart the container to pick up the new token:

```bash filename="Terminal"
docker restart agent-zero
```

Until you restart the container, requests with the old token fail, and the chat shows this error:

```text
litellm.exceptions.AuthenticationError: ... AnthropicException - {"type":"error","error":{"type":"authentication_error","message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication",...}}
```

To stop Agent Zero from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `authentication_error` message. To connect again, create a new credential as in [Create a credential for Agent Zero](#create-a-credential-for-agent-zero).

</Steps>

## Save and recall memory

Agent Zero keeps long-term memory in its data folder. It turns each memory into a vector with the embedding model, so the embedding requests go to `/v1/embeddings` on the gateway. Ask Agent Zero to remember something, then start a new chat and ask for it:

```text shouldWrap
Remember this for later: my test codename is teal-otter. Save it to memory and confirm.
```

Agent Zero writes a `Saving memory` line to the chat. In a new chat, send this:

```text shouldWrap
What test codename did I ask you to remember? Check your memory and answer with the codename only.
```

The reply is `teal-otter`, as in the [Memory](#demo) tab. According to Agent Zero's [memory guide](https://github.com/agent0ai/agent-zero/blob/main/docs/guides/memory.md), the **Memory** section lists saved entries, and you can edit or delete them there.

## Run the gateway check in scripts and CI

Scripts and CI can check the token without starting Agent Zero. This script reads the base URL and the token from environment variables and sends one short request to the Anthropic Messages endpoint:

```bash filename="ci/check-gateway.sh"
#!/usr/bin/env bash
# Checks that the gateway accepts the token for Anthropic Messages.
# Reads NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN from the environment only.
set -euo pipefail
: "${NEON_AI_GATEWAY_BASE_URL:?set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?set NEON_AI_GATEWAY_TOKEN}"

body=$(mktemp)
trap 'rm -f "$body"' EXIT
status=$(curl -s -o "$body" -w '%{http_code}' \
  "$NEON_AI_GATEWAY_BASE_URL/anthropic/v1/messages" \
  -H "x-api-key: $NEON_AI_GATEWAY_TOKEN" \
  -H "anthropic-version: 2023-06-01" \
  -H "content-type: application/json" \
  -d '{"model":"claude-haiku-5-5","max_tokens":16,"messages":[{"role":"user","content":"Reply with the word ok."}]}')
echo "HTTP $status"
if [ "$status" = "200" ]; then
  echo "gateway accepted the token"
else
  python3 -c 'import json,sys; e=json.load(open(sys.argv[1])).get("error",{}); print(e.get("type",""), "-", e.get("message",""))' "$body" 2>/dev/null || true
  exit 1
fi
```

Pass the token from the env file without printing it, then run the script:

```bash filename="Terminal"
env NEON_AI_GATEWAY_BASE_URL="https://<branch-host>" \
  NEON_AI_GATEWAY_TOKEN="$(awk -F= '/^API_KEY_ANTHROPIC=/{print $2}' ../agent-zero-data/usr/.env)" \
  ./ci/check-gateway.sh
```

The script prints `HTTP 200` and `gateway accepted the token` with a valid token. With a revoked or invalid token, it prints `HTTP 401` and the `authentication_error` message, then exits with status 1.

## Usage limits

Each chat turn sends Agent Zero's system prompt and the conversation so far, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). Agent Zero shows errors from the provider in the chat, and it retries some of them.

The gateway also returns an error when your prepaid balance is low. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>litellm.exceptions.AuthenticationError: AnthropicException - authentication_error</summary>

The gateway rejected the token. The credential may be revoked, or the token in `usr/.env` may be the old one after a rotation. Run `neon credentials list` to check for a `revoked_at` field, write a valid token to `usr/.env`, then run `docker restart agent-zero`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Where does Agent Zero store the Neon token?">
In the `usr/.env` file in the data folder that you mount at `/a0/usr`. The file holds one `API_KEY_<PROVIDER>` line for each provider, and Agent Zero reads it when the container starts. The preset file doesn't store the token.
</FaqItem>

<FaqItem question="Do I need to set a UI password for Agent Zero?">
No. In this setup, the web UI on `127.0.0.1` opens without a login. The port binds to your computer only.
</FaqItem>

<FaqItem question="Why do the Anthropic and Other OpenAI compatible slots use different base URLs?">
Each provider builds its request paths from the base URL. The Anthropic provider sent its requests to `/anthropic/v1/messages`, so its base URL ends in `/anthropic`. The Other OpenAI compatible provider sent chat and embedding requests to `/v1/chat/completions` and `/v1/embeddings`, so its base URL ends in `/v1`.
</FaqItem>

<FaqItem question="Can Agent Zero use the other models in the catalog?">
Models on the same endpoint should work in the same slot, but this guide only runs the models in the table. Copy the model ID from the [model catalog](/docs/ai-gateway/overview#available-models) into the slot, and check its output limits and reasoning levels in [`https://neon.com/models.json`](https://neon.com/models.json).
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [Chat Completions](/docs/ai-gateway/chat-completions), and [Embeddings](/docs/ai-gateway/embeddings) references.
- For Agent Zero's settings, presets, and memory, see the [Agent Zero documentation](https://github.com/agent0ai/agent-zero/tree/main/docs).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
