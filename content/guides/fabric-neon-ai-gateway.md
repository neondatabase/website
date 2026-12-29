---
title: Use Fabric with Neon AI Gateway
subtitle: Connect Fabric, the prompt pattern CLI, to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:35:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Fabric](https://github.com/danielmiessler/fabric) is a command-line tool for prompt patterns, written in Go by Daniel Miessler. A pattern is a Markdown file that holds a system prompt, such as `summarize`. You pipe text into a pattern, and Fabric sends the prompt and your text to the model you choose.

Fabric picks a vendor for each model, and each vendor reads its own base URL and key. This guide uses three vendors. The Anthropic vendor sends Claude models to the Anthropic Messages endpoint, and the OpenAI vendor sends GPT models to the Responses endpoint. The LM Studio vendor sends the other model families to Chat Completions. It's Fabric's generic OpenAI-compatible vendor, and this guide uses it without the LM Studio app. Its API URL setting accepts any server that speaks Chat Completions, so the guide points it at the gateway.

One Neon credential works for all three vendors. The gateway bills that usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to install Fabric, store the credential and gateway URLs in Fabric's `.env` file, and run patterns. You'll also stream replies, keep sessions and contexts, write a custom pattern, and serve patterns over Fabric's REST API.

## Demo

The tabs below show Fabric 1.4.683 running through the gateway on Linux.

<Tabs labels={["Pattern", "Models", "Stream", "Session"]}>

<TabItem>

**A pattern run.** `fabric -p summarize` reads the text from stdin and prints a summary from Claude Sonnet 5.5.

![Fabric running the summarize pattern through the gateway](https://cdn.neonapi.io/public/guides/fabric-neon-ai-gateway/fabric-neon-ai-gateway-pattern.png)

</TabItem>

<TabItem>

**The model list.** `fabric -L` lists the models from each vendor that has a base URL and a key. The asterisk marks the default model.

![Fabric listing models from the Anthropic and LM Studio vendors](https://cdn.neonapi.io/public/guides/fabric-neon-ai-gateway/fabric-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**A streamed reply.** `--stream` prints the reply as the model writes it, instead of waiting for the whole answer.

![Fabric printing a streamed reply from Claude Haiku 5.5](https://cdn.neonapi.io/public/guides/fabric-neon-ai-gateway/fabric-neon-ai-gateway-stream.png)

</TabItem>

<TabItem>

**A session.** The second command answers from the first turn, so the model returns the code word from the first command.

![Two Fabric commands in one session, where the second answers from the first](https://cdn.neonapi.io/public/guides/fabric-neon-ai-gateway/fabric-neon-ai-gateway-session.png)

</TabItem>

</Tabs>

## How Fabric uses the gateway

Fabric reads the base URL and key for each vendor from `~/.config/fabric/.env`. When you run a pattern, Fabric builds the request from the pattern file and your input. It sends the request to the vendor that serves the model you chose with `-m` or `-V`. It prints the reply when the model finishes, or as the model writes it when you pass `--stream`.

The gateway only receives model requests:

- Claude models go to `/anthropic`, and Fabric adds `/v1/messages` (Anthropic Messages).
- GPT models go to `/openai/v1`, and Fabric adds `/responses` (OpenAI Responses).
- Gemini, Kimi, and the other families go to `/v1`, and Fabric adds `/chat/completions` (Chat Completions).

<InlineSvg src="/docs/guides/fabric-neon-ai-gateway/fabric-neon-ai-gateway-flow.svg" title="Flow diagram of Fabric reading one Neon credential and three vendor entries, then sending model requests through Neon AI Gateway to the Anthropic Messages, Responses, and Chat Completions endpoints" />

## Prerequisites

- [Fabric](https://github.com/danielmiessler/fabric/releases/latest), release 1.4.683. The steps below use its Linux archive.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Install Fabric

Download the Linux archive and its checksum file, check the archive, and copy the `fabric` binary into `~/.local/bin`:

```bash filename="Terminal"
curl -LO https://github.com/danielmiessler/fabric/releases/download/v1.4.683/fabric_Linux_x86_64.tar.gz
curl -LO https://github.com/danielmiessler/fabric/releases/download/v1.4.683/fabric_1.4.683_checksums.txt
sha256sum --ignore-missing -c fabric_1.4.683_checksums.txt
tar -xzf fabric_Linux_x86_64.tar.gz fabric
mkdir -p ~/.local/bin && install -m 755 fabric ~/.local/bin/fabric
fabric --version
```

The checksum line ends in `OK` when the archive matches the release. The [Fabric README](https://github.com/danielmiessler/fabric#installation) lists other install methods. If `fabric --version` isn't found, add `~/.local/bin` to your `PATH`.

## Create a Neon project

Link a new folder to a project in a [region that supports AI Gateway](/docs/ai-gateway/overview). The Neon CLI writes the project ID to a `.neon` file, so the commands in this folder use that project. If you haven't logged in yet, run `neon login` first:

```bash filename="Terminal"
mkdir fabric-neon && cd fabric-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name fabric-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. It also writes `.env.local` with Postgres connection strings and branch variables that this guide doesn't use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Fabric

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details.

Create one named `fabric`, and write its token into Fabric's `.env` file, so the token doesn't appear in your terminal or shell history. The file gets three lines with the same token, because each vendor reads its own key variable:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name fabric -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
mkdir -p ~/.config/fabric
touch ~/.config/fabric/.env && chmod 600 ~/.config/fabric/.env
echo "ANTHROPIC_API_KEY=$TOKEN" >> ~/.config/fabric/.env
echo "OPENAI_API_KEY=$TOKEN" >> ~/.config/fabric/.env
echo "LM_STUDIO_API_KEY=$TOKEN" >> ~/.config/fabric/.env
unset CREDENTIAL TOKEN
```

The `chmod 600` runs before the token is written, so only your user can read the file. New projects also have a `Default AI gateway credential`, but a separate credential for Fabric lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. In the project folder, pull the branch's gateway URL into a `.env` file. Then read it into `BASE_URL`, and append Fabric's base URLs and defaults to Fabric's `.env` file:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
BASE_URL=$(grep '^NEON_AI_GATEWAY_BASE_URL=' .env | cut -d= -f2)
cat >> ~/.config/fabric/.env <<EOF
ANTHROPIC_API_BASE_URL=$BASE_URL/anthropic
OPENAI_API_BASE_URL=$BASE_URL/openai/v1
LM_STUDIO_API_URL=$BASE_URL/v1
DEFAULT_VENDOR=Anthropic
DEFAULT_MODEL=claude-sonnet-5-5
EOF
```

Each base URL ends at the path that its vendor adds to. Fabric sends Claude to `/anthropic`, GPT to `/openai/v1`, and the other families to `/v1`. `DEFAULT_VENDOR` and `DEFAULT_MODEL` choose the model when you don't pass `-m`.

## Configure Fabric

Run setup once to download Fabric's default patterns and strategies. Setup asks where to download them from. Press Enter each time it asks, which accepts the default repository and folder:

```bash filename="Terminal"
fabric --setup
```

Setup asks four times, twice for the patterns and twice for the strategies. It ends with this summary, which confirms the provider entries that you wrote to `.env`:

```text
Configuration Status:
  ✓ AI Provider configured
  ✓ Default vendor/model set: Anthropic/claude-sonnet-5-5
  ✓ Patterns downloaded
  ✓ Strategies downloaded

✓ All required components configured!
```

Setup keeps your keys and URLs, but it rewrites `.env` and adds quotes around each value. Fabric reads quoted values, so you don't need to change them.

## Check the connection

Pipe a sentence into the `summarize` pattern. The `-p` flag picks the pattern, and Fabric sends it to the default model:

```bash filename="Terminal"
echo "A database branch is an isolated copy of a database. Teams create one for each feature and delete it after the merge." | fabric -p summarize
```

```text
# ONE SENTENCE SUMMARY:

A database branch is an isolated database copy that teams create for each feature and delete once merged.

# MAIN POINTS:
...
```

The `# ONE SENTENCE SUMMARY:` heading comes from the pattern's instructions. The rest of the output, after the one-sentence summary, lists the main points and takeaways that the pattern asks for. If the command fails, the [troubleshooting](#troubleshooting) section lists the messages you might see.

## Choose a model

These model families work with Fabric through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Fabric vendor | Endpoint           | Example model ID              |
| ------------------------------------------------- | ------------- | ------------------ | ----------------------------- |
| Claude                                            | Anthropic     | Anthropic Messages | `claude-sonnet-5-5`           |
| GPT                                               | OpenAI        | Responses          | `gpt-5-5`                     |
| Gemini, Kimi, GLM, Grok, Qwen, gpt-oss, and Llama | LM Studio     | Chat Completions   | `gemini-3-8-flash`, `kimi-k3` |

Pass the model with `-m`. Fabric looks up the vendors that list the model. Some models appear under two vendors, such as `claude-sonnet-5-5` (Anthropic and LM Studio) and `gpt-5-5` (OpenAI and LM Studio). In that case Fabric prints a warning that names both vendors, and it uses one of them. Pass `-V` to choose the vendor, which also removes the warning:

```bash filename="Terminal"
echo "Name one database branching benefit in five words." | fabric -V "LM Studio" -m gpt-5-5
```

```text
Isolated development without production impact
```

That run sends `gpt-5-5` to Chat Completions. Without `-V "LM Studio"`, the same command uses the OpenAI vendor and the Responses endpoint.

List the models that each vendor serves with `-L`:

```bash filename="Terminal"
fabric -L
```

The list is long. The first entries come from the Anthropic vendor, and the rest come from the other vendors that have a base URL and a key. The asterisk marks the default model. Take output limits and reasoning levels for each model from [neon.com/models.json](https://neon.com/models.json), because the catalog page doesn't list them.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the token ID in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

```text
Token ID                 Name     Principal Type  Scopes             Created At
nak_live_...             fabric   user            ai_gateway:invoke  2026-12-28T16:04:19Z
```

The list also shows revoked credentials. If more than one is named `fabric`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into the three key lines. `unset` clears the variables when you finish:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -Ev '^(ANTHROPIC_API_KEY|OPENAI_API_KEY|LM_STUDIO_API_KEY)=' ~/.config/fabric/.env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > ~/.config/fabric/.env
[ -n "$TOKEN" ] && echo "ANTHROPIC_API_KEY=$TOKEN" >> ~/.config/fabric/.env
[ -n "$TOKEN" ] && echo "OPENAI_API_KEY=$TOKEN" >> ~/.config/fabric/.env
[ -n "$TOKEN" ] && echo "LM_STUDIO_API_KEY=$TOKEN" >> ~/.config/fabric/.env
unset CREDENTIAL TOKEN OTHER_LINES
```

The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID. A run that still has the old token in `.env` fails with this error:

```text
anthropic: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (path: /anthropic/v1/messages, type: authentication_error)
```

To stop Fabric from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Each later run fails with a `401` error like the one above. To connect again, create a new credential with the steps in [Create a credential for Fabric](#create-a-credential-for-fabric).

</Steps>

## Run a pattern on a file

Fabric reads its input from stdin, so you can pipe a file into a pattern with `cat` or with `<`. This section uses `branching.txt`, a text file with a few paragraphs of your own. Add `-o` to save the reply to a file instead of printing it:

```bash filename="Terminal"
cat branching.txt | fabric -p summarize
fabric -p summarize -o summary.md < branching.txt
```

Fabric writes the reply to `summary.md` and prints nothing. The `-o` flag helps in scripts, because the next command can read the file.

## Stream the reply

Add `--stream` (or `-s`) to print the reply as the model writes it. Without it, Fabric waits for the whole reply before it prints anything:

```bash filename="Terminal"
fabric --stream -V Anthropic -m claude-haiku-5-5 "Explain in four sentences what a database branch is."
```

Streaming changes only how Fabric prints the reply. The request, the model, and the vendor stay the same.

## Set a model for one pattern

Set `FABRIC_MODEL_<PATTERN>` in `.env` to run one pattern on a different model. The pattern name goes in uppercase, with dashes changed to underscores. The value is `vendor|model`:

```bash filename="Terminal"
echo 'FABRIC_MODEL_SUMMARIZE="LM Studio|kimi-k3"' >> ~/.config/fabric/.env
fabric -p summarize < branching.txt
```

The `summarize` pattern now runs on Kimi K3 through Chat Completions. Pass `-m` on a command to override the setting for that command. For example, `fabric -p summarize -V Anthropic -m claude-haiku-5-5 < branching.txt` runs Claude Haiku 5.5 through the Anthropic vendor, even though the setting names Kimi.

## Change the reasoning effort

Add `--thinking` with a level, such as `low`, to ask the model to reason before it answers:

```bash filename="Terminal"
fabric --thinking=low -V Anthropic -m claude-sonnet-5-5 -p summarize < branching.txt
```

## Attach an image

Pass an image with `-a` and ask about it in the prompt. The image goes to the model with the text:

```bash filename="Terminal"
fabric -a diagram.png -V Anthropic -m claude-sonnet-5-5 "Describe this image in one sentence."
```

The image has to be a file that the model accepts, such as a PNG or a JPEG. Check the input modalities for each model in [neon.com/models.json](https://neon.com/models.json).

## Search the web with Claude

Add `--search` to give a Claude model Anthropic's web search tool. The model decides when to search and writes the answer from the results:

```bash filename="Terminal"
fabric --search -V Anthropic -m claude-haiku-5-5 "Search the web for the Neon docs page about branching and reply with its page title only."
```

```text
Branching - Neon Docs

## Sources
...
```

The answer ends with a list of the pages that the model read. The OpenAI Responses endpoint rejects the web search tool that Fabric sends to the OpenAI vendor, so use `--search` with Claude models.

## Use a strategy

A strategy adds an instruction before the pattern. Fabric stores strategies in `~/.config/fabric/strategies`, and setup downloads them. List them with `--liststrategies`, and pass one with `--strategy`. The `cot` strategy asks the model to think step by step:

```bash filename="Terminal"
fabric --liststrategies
fabric --strategy cot -p summarize < branching.txt
```

The list shows each strategy's name and description.

## Keep a context

A context is text that Fabric adds to the system prompt of each run that uses it. Save the text in `~/.config/fabric/contexts`, using the context name as the file name. The file has no extension:

```bash filename="Terminal"
mkdir -p ~/.config/fabric/contexts
printf '%s\n' 'Write for a reader who is new to databases. Use short sentences and plain words.' > ~/.config/fabric/contexts/plain-english
fabric -C plain-english -p summarize < branching.txt
```

List your contexts with `fabric -x`, and print one with `fabric --printcontext plain-english`. Use a context for instructions that you want on each run, and a pattern for the task.

## Keep a session

A session keeps the messages of a conversation on disk. Give each command the same `--session` name, and Fabric sends the earlier messages with each new one:

```bash filename="Terminal"
fabric --session neon-demo -V Anthropic -m claude-haiku-5-5 "Remember this code word: amber fox. Reply with OK."
fabric --session neon-demo -V Anthropic -m claude-haiku-5-5 "What was the code word? Answer in two words."
```

The first command prints `Creating new session: neon-demo`, because the session didn't exist. Fabric stores the session as JSON in `~/.config/fabric/sessions`. List the sessions with `fabric -X`, and print one with `fabric --printsession neon-demo`.

## Write a custom pattern

A pattern is a folder with a `system.md` file inside it. The folder name is the pattern name. This pattern asks for a headline, and it has one variable, `{{tone}}`, that you set on each run:

```bash filename="Terminal"
mkdir -p ~/.config/fabric/patterns/neon_headline
cat > ~/.config/fabric/patterns/neon_headline/system.md <<'EOF'
# IDENTITY and PURPOSE

You write one headline for the text you receive. You name the single idea a reader should remember.

# STEPS

1. Read the text.
2. Pick the one idea a reader should remember.
3. Write the headline in a {{tone}} tone, in fewer than twelve words.

# OUTPUT INSTRUCTIONS

- Output one line.
- Output no quotation marks.

# INPUT

INPUT:
EOF
fabric -p neon_headline -v tone:calm < branching.txt
```

Pass each variable with `-v name:value`. Add `--print-prompt` to print the system prompt and the input without calling a model. That shows what the model would receive, and it makes no model call:

```bash filename="Terminal"
fabric -p neon_headline -v tone:calm --print-prompt < branching.txt
```

## Serve patterns over the REST API

Run `fabric --serve` to expose patterns, contexts, sessions, and chat over HTTP. Set an API key so that only your clients can call the server. The server listens on `127.0.0.1:8080` by default:

```bash filename="Terminal"
export FABRIC_API_KEY=$(python3 -c 'import secrets; print(secrets.token_hex(16))')
fabric --serve --api-key "$FABRIC_API_KEY"
```

In another terminal, send the key in the `X-API-Key` header. A request without the key gets a `401` response:

```bash filename="Terminal"
curl -s -H "X-API-Key: $FABRIC_API_KEY" http://127.0.0.1:8080/patterns/names
curl -N -X POST http://127.0.0.1:8080/chat \
  -H "X-API-Key: $FABRIC_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompts":[{"userInput":"Say hello in five words or fewer.","vendor":"Anthropic","model":"claude-haiku-5-5"}]}'
```

The first command prints the pattern names as a JSON list. The second command streams the reply. Each event is a `data:` line, and the `content` events carry the text of the reply.

## Run Fabric in scripts and CI

On a CI runner, you can skip the `.env` file and set the same variables in the job. Fabric still needs the file to exist, so the script creates an empty one. The script reads the token from a secret and the gateway URL from a variable:

```bash filename="ci-check.sh"
#!/bin/bash
# CI step: the runner passes the Neon token as NEON_AI_GATEWAY_TOKEN and the gateway URL as NEON_GATEWAY_URL.
set -euo pipefail
mkdir -p ~/.config/fabric && touch ~/.config/fabric/.env
export ANTHROPIC_API_KEY="$NEON_AI_GATEWAY_TOKEN"
export ANTHROPIC_API_BASE_URL="$NEON_GATEWAY_URL/anthropic"
echo "Reply with the single word: pong" | fabric -V Anthropic -m claude-haiku-5-5
```

If the token is valid, the script prints `pong` and exits with code 0. If the token is invalid or revoked, Fabric prints the `401` error from the [troubleshooting](#troubleshooting) section and exits with code 1.

## Usage limits

Each run counts against your AI Gateway prepaid balance, and a long input sends more tokens with each request, so it uses more of the balance. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

The gateway also applies per-minute token limits and a daily spend limit. See [rate limits](/docs/ai-gateway/models#rate-limits) for the values.

## Troubleshooting

<details>
<summary>error loading .env file: open /home/dev/.config/fabric/.env: no such file or directory</summary>

Fabric reads its settings from `~/.config/fabric/.env` and stops when the file is missing. Run `mkdir -p ~/.config/fabric && touch ~/.config/fabric/.env`, then add the lines from [Create a credential for Fabric](#create-a-credential-for-fabric) and [Get the gateway URL](#get-the-gateway-url). The path in the message uses the home folder of the user who ran Fabric.

</details>

<details>
<summary>anthropic: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (path: /anthropic/v1/messages, type: authentication_error)</summary>

The key in `.env` is an old token, or the credential was revoked. The vendor name at the start of the line shows which entry failed. If you rotated the credential, rewrite the key lines with the commands in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). If you revoked it, create a new credential with the steps in [Create a credential for Fabric](#create-a-credential-for-fabric).

</details>

<details>
<summary>OpenAI API error: 404 Not Found</summary>

The `--disable-responses-api` flag sends the request to `/chat/completions` under the OpenAI base URL. The base URL in `OPENAI_API_BASE_URL` ends in `/openai/v1`, and Chat Completions is served at `/v1`. Pass the `/v1` base URL for that command only, as the FAQ below shows, or use the LM Studio vendor.

</details>

<details>
<summary>no strategies found. Please run 'fabric --setup' to download strategies</summary>

Fabric has no strategy files yet. Run `fabric --setup`, press Enter at each prompt, and wait for the strategies to download.

</details>

<details>
<summary>could not get pattern neon_headline: missing required variable: tone</summary>

The pattern has a `{{tone}}` variable, and the run didn't pass a value for it. Pass each variable with `-v name:value`, with no `#` before the name, for example `-v tone:calm`.

</details>

<details>
<summary>could not find context plain-english: could not load plain-english: open /home/dev/.config/fabric/contexts/plain-english: no such file or directory</summary>

The context file has an extension, such as `plain-english.md`. Fabric uses the file name as the context name, so rename the file to `plain-english` with no extension.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the setup need three vendor entries?">
Each Fabric vendor reads one base URL and one key. The gateway serves Claude, GPT, and the other families at three different paths, so each path needs its own entry. All three entries use the same token.
</FaqItem>

<FaqItem question="Can GPT models use Chat Completions too?">
Yes. The LM Studio vendor sends `gpt-5-5` to Chat Completions, as the [Choose a model](#choose-a-model) section shows. You can also set the OpenAI base URL to the `/v1` path for one command, and add `--disable-responses-api`:

```bash filename="Terminal"
OPENAI_API_BASE_URL="$BASE_URL/v1" fabric --disable-responses-api -V OpenAI -m gpt-5-5 -p summarize < branching.txt
```

An environment variable overrides the value in `.env`, so the `.env` file keeps the `/openai/v1` path for Responses.
</FaqItem>

<FaqItem question="Can Fabric use the gateway's Gemini endpoint?">
No. According to Fabric's source, the Gemini vendor reads only an API key, and it has no setting for a base URL. The guide sends Gemini models through the LM Studio vendor on Chat Completions instead.
</FaqItem>

<FaqItem question="Does --search work with other models?">
No. `--search` turns on Anthropic's web search tool, so use it with Claude models.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) endpoint references for the paths that Fabric uses.
- Read the [authentication reference](/docs/ai-gateway/authentication) for the headers that the gateway accepts.
- Read the [Fabric REST API reference](https://github.com/danielmiessler/fabric/blob/main/docs/rest-api.md) for the endpoints that `--serve` exposes.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
