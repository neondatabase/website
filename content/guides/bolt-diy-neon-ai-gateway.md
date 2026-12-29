---
title: Use bolt.diy with Neon AI Gateway
subtitle: Run bolt.diy in Docker, send its Anthropic and OpenAI-compatible requests to Neon AI Gateway, and build a page from a prompt with Claude, GPT, and Kimi on one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:10:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[bolt.diy](https://github.com/stackblitz-labs/bolt.diy) is an open-source, self-hosted AI app builder. You describe an app in a chat, and bolt.diy writes its files and runs them in a preview in your browser.

bolt.diy reads model providers from its settings and from environment variables. This guide uses two of them. The Anthropic provider calls the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) of [Neon AI Gateway](/docs/ai-gateway/overview). The OpenAI-like provider calls the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) for the other models.

One Neon credential covers both providers. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run bolt.diy in Docker with the gateway configured in a `.env` file. You'll also build a page from a prompt, check the model picker, enter a key in the UI, and rotate or revoke the credential.

## Demo

The tabs below show bolt.diy 1.0.4 running through the gateway on Linux in Docker.

<Tabs labels={["Build", "Preview", "Models", "Provider"]}>

<TabItem>

**Build** shows the tool steps in the chat. bolt.diy lists the project, then creates `package.json`, `index.html`, `src/main.js`, and `src/style.css` as the model writes them.

![bolt.diy building a prime number page through Neon AI Gateway, with the project files listed in the chat](https://cdn.neonapi.io/public/guides/bolt-diy-neon-ai-gateway/bolt-diy-neon-ai-gateway-build.png)

</TabItem>

<TabItem>

**Preview** shows the page that the build started in the preview pane. The page computes the first 30 prime numbers in the browser.

![bolt.diy preview of a grid of the first 30 prime numbers](https://cdn.neonapi.io/public/guides/bolt-diy-neon-ai-gateway/bolt-diy-neon-ai-gateway-preview.png)

</TabItem>

<TabItem>

**Models** shows the composer with the OpenAI-like provider selected and `kimi-k3` picked from the model list. The list comes from the gateway's `/v1/models` endpoint.

![bolt.diy composer with the OpenAI-like provider and the kimi-k3 model selected](https://cdn.neonapi.io/public/guides/bolt-diy-neon-ai-gateway/bolt-diy-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Provider** shows the Anthropic provider, with `claude-sonnet-4-6` selected.

![bolt.diy composer with the Anthropic provider, Claude Sonnet 4.6, and an API key set through an environment variable](https://cdn.neonapi.io/public/guides/bolt-diy-neon-ai-gateway/bolt-diy-neon-ai-gateway-provider.png)

</TabItem>

</Tabs>

## How bolt.diy uses the gateway

bolt.diy runs in Docker as a web app. Your browser talks to the bolt.diy server, and the server sends each model request to your branch's gateway host. The Anthropic provider sends Claude requests to `/anthropic/v1/messages`, and the OpenAI-like provider sends requests for the other models to `/v1/chat/completions`. The model answers with file changes and tool requests, which bolt.diy runs against the project in the browser. The gateway only receives model requests:

<InlineSvg src="/docs/guides/bolt-diy-neon-ai-gateway/bolt-diy-neon-ai-gateway-flow.svg" title="Flow diagram of bolt.diy sending requests through Neon AI Gateway to the Anthropic Messages and Chat Completions endpoints" />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), with the Docker Engine running
- [Git](https://git-scm.com/downloads), to clone bolt.diy
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir bolt-diy-neon && cd bolt-diy-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name bolt-diy --region-id aws-us-east-2
```

The `neon link` command writes a `.neon` file that later commands read for the project and branch. AI Gateway is enabled by default for new projects.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           bolt-diy (falling-union-32908585)
Branch            main (br-nameless-hill-bn90hncj)
```

Then use `neon api` to get the gateway URL for the branch:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-nameless-hill-bn90hncj-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

The OpenAI-like provider needs the base URL with `/v1` at the end. The Anthropic provider needs `/anthropic/v1`, because the client adds `/messages` to that base URL.

## Create a credential for bolt.diy

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `bolt-diy`, and write the `.env` file with its token, so both providers use one credential. Replace the base URL with the one from `neon api`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name bolt-diy -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch .env && chmod 600 .env
echo "OPENAI_LIKE_API_BASE_URL=https://br-nameless-hill-bn90hncj-api.ai.c-10.us-east-2.aws.neon.tech/v1" > .env
echo "ANTHROPIC_BASE_URL=https://br-nameless-hill-bn90hncj-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1" >> .env
echo "OPENAI_LIKE_API_KEY=$TOKEN" >> .env
echo "ANTHROPIC_API_KEY=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so the token doesn't appear in your terminal or shell history. The `.env` file ends up with these four variables:

```text filename=".env"
OPENAI_LIKE_API_BASE_URL=https://br-nameless-hill-bn90hncj-api.ai.c-10.us-east-2.aws.neon.tech/v1
ANTHROPIC_BASE_URL=https://br-nameless-hill-bn90hncj-api.ai.c-10.us-east-2.aws.neon.tech/anthropic/v1
OPENAI_LIKE_API_KEY=nt_live_...
ANTHROPIC_API_KEY=nt_live_...
```

The `chmod 600` runs before the token goes in, so only your user can read `.env`. The Neon project also has a `Default AI gateway credential`, but a separate credential for bolt.diy lets you rotate or revoke it without affecting the default or your app credentials.

## Start bolt.diy in Docker

Clone bolt.diy into the same folder, then save the Dockerfile below as `Dockerfile.dev` in the bolt.diy folder. The README asks for pnpm 9.15.9 or later, but the repository's `Dockerfile` installs 9.15.9, which fails at `pnpm install` on this release. The Dockerfile below installs pnpm 12.21.0, the version that `package.json` names:

```bash filename="Terminal"
git clone https://github.com/stackblitz-labs/bolt.diy.git bolt-diy
cp .env bolt-diy/.env
```

```dockerfile filename="bolt-diy/Dockerfile.dev"
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates git curl \
 && rm -rf /var/lib/apt/lists/*
ENV HUSKY=0 CI=true
RUN npm i -g pnpm@12.21.0 && pnpm --version
WORKDIR /app
COPY . ./
RUN pnpm install --frozen-lockfile
ENV RUNNING_IN_DOCKER=true VITE_LOG_LEVEL=debug DEFAULT_NUM_CTX=65536
EXPOSE 5173
CMD ["pnpm", "run", "dev", "--host", "0.0.0.0"]
```

Build the image and run it with your `.env` file mounted into the container:

```bash filename="Terminal"
cd bolt-diy
docker build -f Dockerfile.dev -t bolt-diy .
docker run -d --name bolt-diy -p 5173:5173 \
  -v "$PWD/.env:/app/.env:ro" \
  bolt-diy
```

The `.env` file has to sit at `/app/.env`, because bolt.diy's dev server reads provider keys from that file. Without it, the OpenAI-like provider lists no models.

Open [http://localhost:5173](http://localhost:5173). On first run, bolt.diy shows a setup dialog. Your name is optional, so you can continue without one.

## Check the connection

Open **Settings** > **Providers**, and turn on the provider you want. Then open the chat composer and pick the provider and the model. The key line reads `Set via environment variable` when bolt.diy reads the key from `.env`.

In an empty project, turn off **Automatic template selection** in **Settings** > **Features** before you send the first prompt. With it on, the first build fails, as the [Troubleshooting](#troubleshooting) section shows.

To check the whole path, send a build prompt. This prompt makes bolt.diy write files, which runs the tool requests that the gateway model sends back:

```text
Build a small web page that lists the first 30 prime numbers in a grid.
```

With **Ask For All** selected in the composer, bolt.diy asks before it runs each tool. The chat lists the files as they're created, and the preview pane shows the page when the dev server starts. Click **Accept** each time bolt.diy asks, until the chat stops asking.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Provider in bolt.diy | Endpoint                 |
| ------ | -------------------- | ------------------------ |
| Claude | OpenAI-like          | `/v1/chat/completions`   |
| Claude | Anthropic            | `/anthropic/v1/messages` |
| GPT    | OpenAI-like          | `/v1/chat/completions`   |
| Kimi   | OpenAI-like          | `/v1/chat/completions`   |

Use the OpenAI-like provider for the Claude 5.5 models. The Anthropic provider's built-in list doesn't include them. bolt.diy also refreshes that list from `api.anthropic.com` rather than the gateway, so the container logs an error when that fails, and the built-in list still works. The OpenAI-like provider lists the models that `/v1/models` returns, so you can pick a model ID from the catalog there. For output limits, reasoning levels, and cache-read prices for each model, see [`neon.com/models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the ID with `neon credentials list`, then rotate it and write the new token into both key lines in `.env`. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -Ev '^(OPENAI_LIKE_API_KEY|ANTHROPIC_API_KEY)=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "OPENAI_LIKE_API_KEY=$TOKEN" >> .env
[ -n "$TOKEN" ] && echo "ANTHROPIC_API_KEY=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Then restart the container with `docker restart bolt-diy`. The Neon CLI warns that a replica may briefly accept the previous token after a rotation.

To revoke a credential, run `neon credentials revoke`. After a revoke, the old token stops working, and the chat shows the error below:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

```text
Error Details: Custom error: Invalid or missing API key. Please check your API key configuration.
```

</Steps>

## Enter a key in the UI

bolt.diy also accepts a key from the chat composer. Click the pencil next to the provider's key line, paste the token, and click **Save API Key**. The line then reads `Set via UI`, and the UI key takes priority over the value in `.env`.

bolt.diy stores a UI key in a browser cookie named `apiKeys`. The cookie isn't `HttpOnly`, which lets scripts on the page read it. On a shared browser, another user of the same browser profile can read the key, so use the `.env` file there instead.

## Troubleshooting

<details>
<summary>Error Details: Custom error: The AI provider request failed</summary>

The first prompt in an empty project fails with this message when **Automatic template selection** is on. bolt.diy imports a starter template in that case, and the request fails before it reaches the gateway. Turn the setting off in **Settings** > **Features**, then send the prompt again.

</details>

<details>
<summary>Error Details: Custom error: Invalid or missing API key. Please check your API key configuration.</summary>

The gateway rejected the token with `401 invalid or missing credential`. The token was revoked or rotated, or the line in `.env` holds an old value. Check that `.env` has the current token, or enter a new key in the composer, and restart the container after you change `.env`.

</details>

## Usage limits

A build can send several requests per prompt, and a long session can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, wait for the limit to reset and send the prompt again. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Frequently asked questions

<Faq>

<FaqItem question="Does this setup need a database on Neon?">
No. The gateway only receives model requests. This guide doesn't create a database, and the generated page doesn't use one.
</FaqItem>

<FaqItem question="Why does the Anthropic provider need a base URL?">
bolt.diy doesn't pass a base URL to the Anthropic provider. The provider's `@ai-sdk/anthropic` package reads the `ANTHROPIC_BASE_URL` variable instead, so the variable points requests at the gateway's `/anthropic/v1` path.
</FaqItem>

<FaqItem question="Can I use a key from the UI instead of the .env file?">
Yes. Enter the key from the composer, as described above. The key then sits in a browser cookie, not in the container.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read [Anthropic Messages](/docs/ai-gateway/anthropic-messages) and [Chat Completions](/docs/ai-gateway/chat-completions) for the request formats that the two providers use.
- Read [AI Gateway authentication](/docs/ai-gateway/authentication) for credential scopes and rotation.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
