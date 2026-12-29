---
title: Use NextChat with Neon AI Gateway
subtitle: Run NextChat in Docker with its server-side OpenAI settings pointed at Neon AI Gateway, chat with GPT, Gemini, Kimi, and other Chat Completions models, and call a tool through MCP, all with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:30:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[NextChat](https://github.com/ChatGPTNextWeb/NextChat) is an open source chat app for AI models. You run it yourself in Docker and open it in your browser, and its server sends each chat request to the provider you set.

NextChat reads its provider settings from environment variables when the container starts. For OpenAI-style models, it sends each request to `BASE_URL` plus `/v1/chat/completions`. The [Neon AI Gateway](/docs/ai-gateway/overview) serves that path on each branch of your project, so GPT, Gemini, Kimi, and the other [Chat Completions](/docs/ai-gateway/chat-completions) models share one base URL.

The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to start NextChat with the gateway as its OpenAI provider, lock the app behind an access code, and choose models. You'll also give NextChat a tool through MCP and learn where it keeps your settings.

## Demo

The tabs below show NextChat 2.16.1 running through the gateway on Linux.

<Tabs labels={["Setup", "Session", "Tools"]}>

<TabItem>

**Setup** shows the Settings page with the access code field and the default model, Gemini 3.1 Pro, with the sampling settings for new chats.

![NextChat Settings page with the Access Code field, the Model set to Gemini 3.1 Pro, and the Temperature, Top P, and Max Tokens settings](https://cdn.neonapi.io/public/guides/nextchat-neon-ai-gateway/nextchat-neon-ai-gateway-setup.png)

</TabItem>

<TabItem>

**Session** shows GPT-5.5 replying with the first 10 prime numbers through Neon AI Gateway.

![NextChat chat with GPT-5.5 replying with the first 10 prime numbers](https://cdn.neonapi.io/public/guides/nextchat-neon-ai-gateway/nextchat-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Tools** shows Gemini 3.1 Pro calling the `is_prime` tool through MCP, reading the result, and answering that 91 is not prime.

![NextChat chat with Gemini 3.1 Pro calling the is_prime MCP tool, receiving the result that 91 divides by 7, and answering that 91 is not prime](https://cdn.neonapi.io/public/guides/nextchat-neon-ai-gateway/nextchat-neon-ai-gateway-tools.png)

</TabItem>

</Tabs>

## How NextChat uses the gateway

NextChat keeps the server-side settings in the container's environment, and the browser doesn't see the Neon token. When you send a message, the browser calls NextChat's own server, which checks the access code and forwards the request to the gateway with the Neon token. When the model asks for a tool, NextChat runs the MCP server in the container and sends the result back in the next request.

<InlineSvg src="/docs/guides/nextchat-neon-ai-gateway/nextchat-neon-ai-gateway-flow.svg" title="Flow diagram of NextChat sending chat requests through Neon AI Gateway to the Chat Completions endpoint" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), to run the NextChat image `yidadaa/chatgpt-next-web` from Docker Hub. The steps below use `yidadaa/chatgpt-next-web:v2.16.1`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir nextchat-neon && cd nextchat-neon
neon link --project-name nextchat-neon-ai-gateway --region-id aws-us-east-2
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. It also writes `.env.local` with Postgres connection strings and branch variables that this guide doesn't use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for NextChat

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `nextchat`, and write the token to a `.env` file that only your user can read, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name nextchat -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

The first command writes your branch's gateway URL to `.env`, and `chmod 600` makes the file readable only by your user. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, and the `echo` line appends the token.

A separate credential for NextChat lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

The `.env` file now holds `NEON_AI_GATEWAY_BASE_URL`, so print it to check the host:

```bash filename="Terminal"
grep NEON_AI_GATEWAY_BASE_URL .env
```

```text
NEON_AI_GATEWAY_BASE_URL=https://br-late-fire-bo1jej4v-api.ai.c-11.us-east-2.aws.neon.tech
```

The URL has no `/v1` suffix. Leave it that way, because NextChat adds the endpoint path.

## Configure NextChat

NextChat reads its settings when the container starts. Write them to `nextchat.env`, which copies the token and URL from `.env` without printing them, and sets a random access code. Replace the model list if you want different models, using the IDs from the [model catalog](/docs/ai-gateway/overview#available-models):

```bash filename="Terminal"
(umask 077; cat > nextchat.env <<EOF
OPENAI_API_KEY=$(awk -F= '/^NEON_AI_GATEWAY_TOKEN=/ {print $2}' .env)
BASE_URL=$(awk -F= '/^NEON_AI_GATEWAY_BASE_URL=/ {print $2}' .env)
CODE=$(openssl rand -hex 16)
CUSTOM_MODELS=-all,+gpt-5-5@OpenAI=GPT-5.5,+gpt-6-1-sol@OpenAI=GPT-6.1 Sol,+gemini-3-1-pro@OpenAI=Gemini 3.1 Pro,+kimi-k3@OpenAI=Kimi K3,+glm-5-3@OpenAI=GLM 5.3,+qwen35-122b-a10b@OpenAI=Qwen 3.5 122B,+grok-4-7@OpenAI=Grok 4.7,+llama-4-maverick@OpenAI=Llama 4 Maverick,+gpt-oss-120b@OpenAI=gpt-oss 120B
EOF
)
```

The file has four settings to know:

- `OPENAI_API_KEY` holds the Neon token. NextChat sends it to the gateway for requests that don't carry a key of their own.
- `BASE_URL` is the gateway URL from `.env`.
- `CODE` is the access code. NextChat refuses model requests that don't include it, so people who reach the page can't use your token. Copy the value into the app in the next step.
- `CUSTOM_MODELS` sets the model list. `-all` hides NextChat's built-in models, and each `+id@OpenAI=Name` entry adds one model that goes through the OpenAI provider. The `@OpenAI` part sends the model to `/v1/chat/completions`.

Start the container with the file:

```bash filename="Terminal"
docker run -d --name nextchat -p 3000:3000 --env-file nextchat.env \
  yidadaa/chatgpt-next-web:v2.16.1
```

Open `http://localhost:3000`, then open **Settings**. Under **Access Code**, paste the value of `CODE` from `nextchat.env`. The field stores the code in your browser, so you only enter it once per browser.

Under **Model** in the same Settings page, pick the model that new chats use. Gemini 3.1 Pro works with NextChat's default settings and replies with only the list, so it's a good first choice.

## Check the connection

Start a new chat with Gemini 3.1 Pro selected, and send this message:

```text
List the first 10 prime numbers. Reply with the list only.
```

The reply lists the first 10 primes, from 2 to 29. If the reply shows an error instead, read the [troubleshooting](#troubleshooting) entries below.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-19T06:36:10Z
nak_live_...                               nextchat                           user            ai_gateway:invoke            2026-12-19T06:37:01Z
```

The `nextchat` row is the credential that the container uses. Its token ID starts with `nak_live_`, and the full token doesn't appear in this list.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | NextChat provider | Endpoint               |
| ----------------------------------------- | ----------------- | ---------------------- |
| GPT                                       | OpenAI            | `/v1/chat/completions` |
| Gemini                                    | OpenAI            | `/v1/chat/completions` |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | OpenAI            | `/v1/chat/completions` |

NextChat sends `top_p` in its requests, and `top_k` in its Anthropic requests. Claude 5.5 rejects both, so this guide uses other families. Gemini 3.8 Flash rejects `top_p`, so this guide doesn't include it.

GPT models need a temperature of 1. NextChat's default temperature is 0.5, and the GPT models in this guide reject it. Open **Current Chat Settings** for the chat, which is the first icon in the toolbar, and set **Temperature** to 1 before you send a message.

To add a model, add `+<model-id>@OpenAI=<Display name>` to `CUSTOM_MODELS` in `nextchat.env`, then restart the container. Copy the ID from the [model catalog](/docs/ai-gateway/overview#available-models), and take per-model values, such as the context window, from [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. The container keeps the token it started with, so a rotated token needs a restart. Rotate the credential, and write the new token over the old one in `.env` and `nextchat.env`. The command changes only the token lines, so the access code stays the same:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
OTHER_LINES=$(grep -v '^OPENAI_API_KEY=' nextchat.env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > nextchat.env
[ -n "$TOKEN" ] && echo "OPENAI_API_KEY=$TOKEN" >> nextchat.env
unset CREDENTIAL TOKEN OTHER_LINES
```

Then restart the container, so it reads the new `nextchat.env`:

```bash filename="Terminal"
docker rm -f nextchat
docker run -d --name nextchat -p 3000:3000 --env-file nextchat.env \
  yidadaa/chatgpt-next-web:v2.16.1
```

A chat that still uses the old token shows this error:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

![NextChat chat showing the Oops notice and the gateway error that says the credential is invalid or missing](https://cdn.neonapi.io/public/guides/nextchat-neon-ai-gateway/nextchat-neon-ai-gateway-error.png)

To stop NextChat from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same error. To connect again, create a new credential as in [Create a credential for NextChat](#create-a-credential-for-nextchat), then regenerate `nextchat.env` and restart the container.

</Steps>

## Leave the browser custom endpoint off

Settings has a **Custom Endpoint** switch. When it's on, NextChat's page calls the endpoint you enter with the key you type there instead of the server settings. NextChat keeps that key as plain text in your browser's local storage, under the `access-control` key.

The gateway's responses have no CORS headers, so a browser page on another origin can't call it directly. Keep the Neon token on the server with `OPENAI_API_KEY`, and leave **Custom Endpoint** off.

## Give NextChat a tool through MCP

NextChat's MCP support runs tools that you define in an MCP server. This example uses a small MCP server with one tool, `is_prime`, written in plain Node.js, so the example needs no packages. Save it as `prime-check.mjs`:

```js filename="prime-check.mjs" showLineNumbers
// A minimal MCP server over stdio. It exposes one tool, is_prime.
import readline from "node:readline";

const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");

function isPrime(n) {
  if (!Number.isInteger(n) || n < 2) return { prime: false, divisor: null };
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return { prime: false, divisor: i };
  }
  return { prime: true, divisor: null };
}

const tools = [
  {
    name: "is_prime",
    description: "Check whether a whole number is prime. Returns its smallest divisor when it is not prime.",
    inputSchema: {
      type: "object",
      properties: { n: { type: "integer", description: "The whole number to check." } },
      required: ["n"],
    },
  },
];

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  if (req.id === undefined) return; // notifications get no reply
  switch (req.method) {
    case "initialize":
      send({
        jsonrpc: "2.0",
        id: req.id,
        result: {
          protocolVersion: req.params?.protocolVersion ?? "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "prime-check", version: "1.0.0" },
        },
      });
      break;
    case "ping":
      send({ jsonrpc: "2.0", id: req.id, result: {} });
      break;
    case "tools/list":
      send({ jsonrpc: "2.0", id: req.id, result: { tools } });
      break;
    case "tools/call": {
      const n = Number(req.params?.arguments?.n);
      const r = isPrime(n);
      const text = r.prime
        ? `${n} is prime.`
        : `${n} is not prime. It divides by ${r.divisor}.`;
      send({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text }], isError: false } });
      break;
    }
    default:
      send({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `Method not found: ${req.method}` } });
  }
});
```

Next, register it in a file that NextChat reads from `app/mcp/mcp_config.json`. Save this as `mcp_config.json`:

```json filename="mcp_config.json"
{
  "mcpServers": {
    "prime-check": {
      "command": "node",
      "args": ["/app/prime-check.mjs"]
    }
  }
}
```

Add `ENABLE_MCP=true` to `nextchat.env`, then start the container again with both files mounted at the paths NextChat expects:

```bash filename="Terminal"
docker rm -f nextchat
docker run -d --name nextchat -p 3000:3000 --env-file nextchat.env \
  -v "$PWD/prime-check.mjs:/app/prime-check.mjs:ro" \
  -v "$PWD/mcp_config.json:/app/app/mcp/mcp_config.json" \
  yidadaa/chatgpt-next-web:v2.16.1
```

NextChat doesn't send tools in the request body. It adds the MCP tool list to the system prompt, and the model replies with a JSON block that names the tool and its arguments. NextChat runs the tool in the container, puts the result in the chat, and the model continues from there. The gateway sees ordinary Chat Completions requests.

With MCP on, NextChat adds the tool instructions to each chat. Name the tool in your question, like this:

```text
Use the is_prime tool to check whether 91 is prime. Then reply with the result in one sentence.
```

Gemini 3.1 Pro calls the tool, gets `91 is not prime. It divides by 7.`, and replies in one sentence that 91 isn't prime because it's divisible by 7. With MCP on, Qwen 3.5 122B fails with `Failed to render the request with the model's chat template: System message must be at the beginning.`, so choose another model from the table for this section.

## Usage limits

Each chat sends the conversation so far, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). NextChat shows a failed request as an error in the chat, and you can send the message again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`{"error":true,"msg":"wrong access code"}`</summary>

The access code in the browser doesn't match `CODE`. Copy the value from `nextchat.env` into **Settings** > **Access Code** again. If the field is empty, NextChat returns `"empty access code"` instead.

</details>

<details>
<summary>Unsupported value: 'temperature' does not support 0.5 with this model.</summary>

This error comes from a GPT model at NextChat's default temperature. Set **Temperature** to 1 as described in [Choose a model](#choose-a-model).

</details>

<details>
<summary>`top_p` is deprecated for this model.</summary>

This error comes from a Claude model, and this guide doesn't use Claude. Choose a model from [Choose a model](#choose-a-model) instead.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The gateway rejected the token in `OPENAI_API_KEY`, which happens when the credential is rotated or revoked. Follow [Rotate and revoke the credential](#rotate-and-revoke-the-credential) to give the container a current token.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a NextChat account to use it with Neon AI Gateway?">
No. This guide runs NextChat yourself in Docker. The app stores its settings in the container and in your browser, and the gateway bills the requests to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Where does NextChat keep the access code and the Neon token?">
The token is in the container's environment, in `OPENAI_API_KEY`. The access code is in the environment as `CODE`, and the browser stores the code you enter under the `access-control` key in its local storage.
</FaqItem>

<FaqItem question="Does NextChat send my chats to the gateway?">
Yes. Each chat request goes from the NextChat server to the gateway endpoint of the model you picked. For how the gateway processes that data, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

<FaqItem question="Can someone who reaches the page use their own key?">
Yes, with the settings in this guide. NextChat's server skips the access code for a request that brings its own key, and it uses that key instead of `OPENAI_API_KEY`. Add `HIDE_USER_API_KEY=1` to `nextchat.env` and restart the container to refuse those keys.
</FaqItem>

</Faq>

## Next steps

- The [Chat Completions](/docs/ai-gateway/chat-completions) reference describes the endpoint this guide uses.
- The [NextChat README](https://github.com/ChatGPTNextWeb/NextChat#readme) lists its environment variables and MCP settings.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
