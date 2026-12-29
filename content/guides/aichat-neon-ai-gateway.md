---
title: Use aichat with Neon AI Gateway
subtitle: Connect aichat's REPL, roles, sessions, RAG, agents, and local server to Neon AI Gateway's Chat Completions and Anthropic Messages endpoints, with one Neon credential for Claude, GPT, Gemini, Kimi, and an embedding model.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:40:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[aichat](https://github.com/sigoden/aichat) is an all-in-one LLM command-line tool. It has a chat REPL, one-shot prompts, roles, sessions, RAG over local files, shell command generation, function calling, agents, and a local server with a web playground.

aichat reads each provider from a `config.yaml` file. The `openai-compatible` client type sends requests to a Chat Completions endpoint, and the `claude` client type sends them to an Anthropic Messages endpoint. This guide points both at the gateway, so Claude, GPT, Gemini, Kimi, and an embedding model all use one Neon credential. Requests are billed to the AI Gateway prepaid balance at each provider's list price, with no Neon markup. You rotate or revoke that credential with the Neon CLI.

This guide shows how to install aichat, store the credential, configure the clients, and run prompts, roles, sessions, RAG, and an agent. You'll also start the local server and its playground, then rotate or revoke the credential.

## Demo

The tabs below show aichat 0.30.0 running through the gateway on Linux.

<Tabs labels={["REPL", "RAG", "Playground"]}>

<TabItem>

**A tool call in the REPL.** aichat prints `Call primes` with the arguments when the model calls the tool. The answer below the call comes from the tool's output.

![aichat REPL running a tool call through the gateway](https://cdn.neonapi.io/public/guides/aichat-neon-ai-gateway/aichat-neon-ai-gateway-repl-primes.png)

</TabItem>

<TabItem>

**An answer from a local file.** The `harbor` RAG indexes one Markdown file. The answer gives the code from the file.

![aichat REPL answering a question from a RAG document](https://cdn.neonapi.io/public/guides/aichat-neon-ai-gateway/aichat-neon-ai-gateway-repl-rag.png)

</TabItem>

<TabItem>

**The local playground.** `aichat --serve` runs a web page on your machine. The prompt and reply shown here went through the gateway.

![aichat playground with a prompt and its reply](https://cdn.neonapi.io/public/guides/aichat-neon-ai-gateway/aichat-neon-ai-gateway-playground.png)

</TabItem>

</Tabs>

## How aichat uses the gateway

aichat sends each request to the model entry you pick, such as `neon:claude-haiku-5-5`. The entry names a client that sets the endpoint and reads its token from an environment variable. For a tool call, aichat runs the function on your machine and sends the output back to the model.

<InlineSvg src="/docs/guides/aichat-neon-ai-gateway/aichat-neon-ai-gateway-flow.svg" title="Flow diagram of aichat sending requests through Neon AI Gateway to the Chat Completions and Anthropic Messages endpoints" />

## Prerequisites

- [aichat](https://github.com/sigoden/aichat#install), installed with `brew install aichat` or `cargo install aichat`, or a binary from the [GitHub releases](https://github.com/sigoden/aichat/releases) page
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- For the function calling section, [argc](https://github.com/sigoden/argc), [jq](https://jqlang.org) (which `argc build` uses), and `python3` (which the `primes` tool runs)

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir aichat-neon && cd aichat-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name aichat-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. It also writes `.env.local` with Postgres connection strings and branch variables that this guide doesn't use. AI Gateway is enabled by default on new projects.

## Create a credential for aichat

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details.

aichat reads a `.env` file in its config folder. Find that folder with `aichat --info`, then write the token into the file:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name aichat -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
AICHAT_DIR="$(dirname "$(aichat --info | sed -n 's/^config_file *//p')")"
mkdir -p "$AICHAT_DIR"
touch "$AICHAT_DIR/.env" && chmod 600 "$AICHAT_DIR/.env"
echo "NEON_API_KEY=$TOKEN" >> "$AICHAT_DIR/.env"
echo "NEON_CLAUDE_API_KEY=$TOKEN" >> "$AICHAT_DIR/.env"
unset CREDENTIAL TOKEN
```

The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so the token doesn't appear in your terminal. The `chmod 600` runs before the token goes in, so only your user can read the file. The file holds two variables. aichat reads `<CLIENT>_API_KEY` for each client, where the client name is in uppercase. The `neon` client reads `NEON_API_KEY`, and the `neon_claude` client in the next section reads `NEON_CLAUDE_API_KEY`. The client names use underscores because a hyphen doesn't map to an environment variable name.

New projects also have a `Default AI gateway credential`. A separate credential for aichat lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           aichat-neon-ai-gateway (long-surf-03813993)
Branch            main (br-flat-surf-bo096d85)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-flat-surf-bo096d85-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

The `base_url` is the host that the config below uses. Copy the host name without `https://`, and put it in place of `<branch-host>`.

## Configure aichat

Save this file as `config.yaml` in the config folder, next to `.env`. It sets the default model, turns on tool calls for the `primes` tool from the next step, sets up RAG with an embedding model, keeps sessions, and lists the models under each client:

```yaml filename="config.yaml"
model: neon:claude-haiku-5-5
function_calling: true
use_tools: primes
rag_embedding_model: neon:qwen3-embedding-0-6b
rag_top_k: 3
save_session: true
clients:
  - type: openai-compatible
    name: neon
    api_base: https://<branch-host>/v1
    models:
      - name: claude-haiku-5-5
        supports_function_calling: true
        supports_vision: true
      - name: claude-sonnet-5-5
        supports_function_calling: true
        supports_vision: true
      - name: gpt-5-5
        supports_function_calling: true
        supports_vision: true
      - name: gemini-3-8-flash
        supports_function_calling: true
        supports_vision: true
      - name: kimi-k3
        supports_function_calling: true
      - name: qwen3-embedding-0-6b
        type: embedding
        default_chunk_size: 1500
        max_batch_size: 100
  - type: claude
    name: neon_claude
    api_base: https://<branch-host>/anthropic/v1
    models:
      - name: claude-sonnet-5-5
        max_output_tokens: 4096
        require_max_tokens: true
        supports_function_calling: true
        supports_vision: true
```

The `neon` client uses Chat Completions at `<base>/v1`. aichat's `openai-compatible` client adds `/chat/completions` to `api_base`, so GPT, Gemini, Kimi, and the Claude models in this client all use that path. The `neon_claude` client uses Anthropic Messages. aichat adds `/messages` to its `api_base`, so the base ends in `/anthropic/v1`. Claude Sonnet also needs `max_output_tokens` and `require_max_tokens`. The gateway requires `max_tokens`, and aichat sends it only when `require_max_tokens` is set. The value 4096 is well under the 128000 output limit that `https://neon.com/models.json` lists for `claude-sonnet-5-5`.

## Check the connection

The check uses a function. aichat calls functions from a folder of scripts that [llm-functions](https://github.com/sigoden/llm-functions) builds. Clone it, then add a `primes` tool that returns the prime numbers up to a limit:

```bash filename="Terminal"
git clone https://github.com/sigoden/llm-functions "$HOME/llm-functions"
cd "$HOME/llm-functions"
```

Save this file as `tools/primes.sh`:

```bash filename="tools/primes.sh"
#!/usr/bin/env bash
set -e

# @describe Return the prime numbers up to a limit, separated by spaces.
# @option --limit! <INT> The largest number to check.

# @env LLM_OUTPUT=/dev/stdout The output path

main() {
    python3 -c "
import sys
limit = int(sys.argv[1])
found = []
for n in range(2, limit + 1):
    if all(n % p for p in found if p * p <= n):
        found.append(n)
print(' '.join(str(p) for p in found))
" "${argc_limit}" >> "$LLM_OUTPUT"
}

eval "$(argc --argc-eval "$0" "$@")"
```

Then list the tool in `tools.txt`, build the tool files with `argc build`, and point aichat at the folder:

```bash filename="Terminal"
echo "primes.sh" > tools.txt
argc build
export AICHAT_FUNCTIONS_DIR="$HOME/llm-functions"
```

Now ask for the primes up to 30:

```bash filename="Terminal"
aichat -m neon:claude-haiku-5-5 "Use the primes tool with limit 30, then list the result."
```

```text
The primes up to 30 are: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.
```

aichat sends the tool's description to the model. The model asks for `primes` with `limit` set to 30, aichat runs the script, and the model writes the answer from the output. If the answer lists the primes, the token, the endpoint, and the tool calls all work.

## Choose a model

Each family below ran with the example model in its row. Other models in a family might behave differently, so run the primes check with them before you rely on them. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint                                                 | Example model ID    |
| ------ | -------------------------------------------------------- | ------------------- |
| Claude | Chat Completions, or Anthropic Messages in `neon_claude` | `claude-sonnet-5-5` |
| GPT    | Chat Completions                                         | `gpt-5-5`           |
| Gemini | Chat Completions                                         | `gemini-3-8-flash`  |
| Kimi   | Chat Completions                                         | `kimi-k3`           |

The embedding model `qwen3-embedding-0-6b` runs on the [embeddings endpoint](/docs/ai-gateway/embeddings) for RAG.

To use another model, copy its ID from the model catalog and add an entry with that name under a client in `config.yaml`. Take output limits from `https://neon.com/models.json`.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the token ID in the output of `neon credentials list`. The list also shows revoked credentials. If more than one is named `aichat`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field:

```bash filename="Terminal"
neon credentials list
```

Rotate the credential and write the new token into the two key lines, so the token stays out of your terminal. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "NEON_API_KEY=$TOKEN" > "$AICHAT_DIR/.env"
[ -n "$TOKEN" ] && echo "NEON_CLAUDE_API_KEY=$TOKEN" >> "$AICHAT_DIR/.env"
unset CREDENTIAL TOKEN
```

A request that still uses the old token fails with this error:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (type: authentication_error)
```

To stop aichat from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next request fails with the same `invalid or missing credential` error. To connect again, create a new credential as in [Create a credential for aichat](#create-a-credential-for-aichat).

</Steps>

## Use roles

A role is a Markdown file in the `roles` folder of the config folder. The block at the top sets the model, and the body sets the system prompt. Save this file as `roles/harbor-clerk.md`:

```markdown filename="roles/harbor-clerk.md"
---
model: neon:claude-haiku-5-5
---
You are a clerk for the Harbor test team. Answer in one short sentence.
```

Run a prompt with the role using `-r`:

```bash filename="Terminal"
aichat -r harbor-clerk "Write a one-line status note for the Harbor test team."
```

The role sets the model and the instructions for that run, so you don't pass `-m`.

## Keep a session

A session keeps the messages of one conversation. The `save_session: true` setting in `config.yaml` writes each session to the `sessions` folder. Name a session with `-s`, and the next call with the same name sees the earlier messages:

```bash filename="Terminal"
aichat -s demo "My name is Ada. Remember it."
aichat -s demo "What is my name?"
```

```text
Your name is Ada.
```

Without `save_session: true`, aichat doesn't keep the messages after the process ends, and the second call doesn't know the name.

## Run a shell command

`-e` turns a request into a shell command. aichat prints the command it generates for the request:

```bash filename="Terminal"
aichat -e "list the files in /home/dev/data"
```

```text
ls -la /home/dev/data
```

Read the command before you run it, because the model can pick the wrong path.

## Search files with RAG

RAG lets the model answer from your own files. aichat splits each file into chunks. It sends the chunks to the embedding model on the gateway's `/v1/embeddings` endpoint, and it stores the vectors in the `rags` folder. For each question, aichat sends the closest chunks with the question. The `rag_top_k: 3` setting in `config.yaml` sets how many chunks it sends.

Create a RAG in the REPL. Start aichat with no prompt, then run `.rag` with a name. aichat asks for an embedding model, a chunk size, and the files to index. Save this file as `data/harbor-notes.md` in your project folder:

```markdown filename="data/harbor-notes.md"
# Harbor notes

The Harbor test team keeps its lighthouse code in the blue cabinet. The code is 4471, and the cabinet opens only on Tuesdays.

The team runs its nightly sync at 02:15 local time. The sync writes a summary to the shared folder named reports.
```

Start the REPL and index the file:

```bash filename="Terminal"
aichat -m neon:claude-haiku-5-5
```

```text
.rag harbor
```

Accept the embedding model and the chunk size, then give the path to `data/harbor-notes.md` when aichat asks for documents. Then ask the question:

```text
What code opens the blue cabinet?
```

```text
The code that opens the blue cabinet is 4471. The context says the cabinet opens only on Tuesdays.
```

The answer comes from the file.

## Run an agent

An agent in aichat is a set of instructions plus the tools it can call. Each agent is a folder under the `agents` folder in `AICHAT_FUNCTIONS_DIR`. Save this file as `agents/primes-helper/index.yaml` in the llm-functions folder:

```yaml filename="agents/primes-helper/index.yaml"
name: primes-helper
description: Answers questions about prime numbers with the primes tool.
instructions: You answer prime number questions. Call the primes tool for the list, then answer in one sentence.
tools:
  - primes
```

Run the agent with `-a`:

```bash filename="Terminal"
aichat -a primes-helper "How many primes are there up to 30?"
```

```text
There are 10 primes up to 30: 2, 3, 5, 7, 11, 13, 17, 19, 23, and 29.
```

The agent calls the same `primes` tool as the check above. The `tools` list names the tools the agent can call.

## Start the local server

`aichat --serve` runs an HTTP server on your machine. It serves an OpenAI-compatible Chat Completions API, an embeddings API, and a web playground. The server uses the same config and `.env` file, so it sends requests through the gateway with your credential:

```bash filename="Terminal"
aichat --serve
```

aichat listens on `127.0.0.1:8000` when you don't give an address, and it prints the URLs it serves:

```text
Chat Completions API: http://127.0.0.1:8000/v1/chat/completions
Embeddings API:       http://127.0.0.1:8000/v1/embeddings
Rerank API:           http://127.0.0.1:8000/v1/rerank
LLM Playground:       http://127.0.0.1:8000/playground
LLM Arena:            http://127.0.0.1:8000/arena?num=2
```

Open the playground URL in a browser to chat with a model listed in `config.yaml`. To send a request from another program, post to the Chat Completions API with a model ID such as `neon:claude-haiku-5-5`:

```bash filename="Terminal"
curl http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"neon:claude-haiku-5-5","messages":[{"role":"user","content":"Reply with the single word: pong"}]}'
```

Bind to `127.0.0.1` to keep the server off your network.

## Run aichat in scripts and CI

On a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`. The step copies the secret into the variable that the `neon` client reads, then sends one prompt. The config file holds no token, so the step can read the same `config.yaml` from your repository:

```bash filename="ci-check.sh"
#!/bin/bash
# CI step: the runner passes the Neon token as NEON_AI_GATEWAY_TOKEN.
set -euo pipefail
export NEON_API_KEY="$NEON_AI_GATEWAY_TOKEN"
aichat -m neon:claude-haiku-5-5 "Reply with the single word: pong"
```

With a valid secret, the step prints `pong` and exits with code 0. With an invalid secret, the step prints the `invalid or missing credential` error and exits with code 1.

## Usage limits

Each prompt, each tool call round trip, and each RAG question counts against your AI Gateway prepaid balance. Building a RAG sends the chunks of each file to the embedding model, so a large folder uses more of the balance. A long session also sends its earlier messages with each new prompt, which uses more input tokens over time. The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error: Unknown RAG 'harbor'</summary>

A one-shot prompt can't create a RAG. Start the REPL with `aichat`, run `.rag harbor`, and index the files there, as shown in [Search files with RAG](#search-files-with-rag).

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication (type: authentication_error)</summary>

The token in the environment is old, or the credential was revoked. Rotate the credential and write the new token to `.env`, as shown in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>Error: ai gateway upstream model rejected the request: max_tokens: Field required (type: invalid_request_error)</summary>

The Anthropic Messages client didn't send `max_tokens`. Set `max_output_tokens` and `require_max_tokens: true` on the Claude model entry under `neon_claude`, as in the config above.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does aichat read the token from `.env` instead of `config.yaml`?">
aichat reads each client's key from the environment, and it loads a `.env` file in the config folder at start. Keeping the token in `.env` means the `config.yaml` file can be shared or committed without the token. The file's permissions should allow only your user to read it.
</FaqItem>

<FaqItem question="Why does GPT use Chat Completions and not the Responses endpoint?">
The `openai-compatible` client in aichat calls `/chat/completions` on its `api_base`. aichat doesn't have a client that calls the Responses endpoint, so this guide routes GPT through Chat Completions.
</FaqItem>

<FaqItem question="Why does Claude have its own client?">
The `claude` client type sends the token in an `x-api-key` header and posts to `<api_base>/messages`, which matches the Anthropic Messages endpoint. The `openai-compatible` client sends a Bearer header to Chat Completions, so Claude uses a separate client entry.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), which the entries in this guide call.
- Read the [embeddings endpoint](/docs/ai-gateway/embeddings) for the model that RAG uses.
- Read the [authentication reference](/docs/ai-gateway/authentication) for the credential scopes and the headers that the gateway accepts.
- Read the [aichat wiki](https://github.com/sigoden/aichat/wiki) for roles, macros, and the full list of REPL commands.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
