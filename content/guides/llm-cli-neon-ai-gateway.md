---
title: Use the llm CLI with Neon AI Gateway
subtitle: Connect the llm command-line tool to Neon AI Gateway's Chat Completions and Responses endpoints, run Claude, GPT, Gemini, and Kimi models with one Neon credential, and keep each prompt in llm's SQLite log.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[llm](https://llm.datasette.io) is a command-line tool for prompts, chat, tools, and embeddings, written by Simon Willison. It stores each prompt and response in a SQLite database, so you can read your history with `llm logs`.

llm reads extra OpenAI-compatible endpoints from a file named `extra-openai-models.yaml`. Each entry sets a base URL, a model ID, and the name of a stored key. This guide points those entries at the gateway's Chat Completions endpoint for Claude, GPT, Gemini, and Kimi, and at the Responses endpoint for GPT. All of them use one Neon credential, which is billed to the AI Gateway prepaid balance at each provider's list price with no Neon markup. You rotate or revoke that credential with the Neon CLI.

This guide shows how to install llm, store the credential, add gateway models, and run prompts, chat, tools, schemas, and images. You'll also read the SQLite log, create an alias, and rotate or revoke the credential.

## Demo

The tabs below show llm 0.38 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Logs", "Chat"]}>

<TabItem>

**A tool call.** After the model calls the `primes` function with `limit` set to 30, it answers with the list that the function returned.

![llm running a tool call through the gateway](https://cdn.neonapi.io/public/guides/llm-cli-neon-ai-gateway/llm-cli-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**The gateway models.** `llm models` lists each entry from `extra-openai-models.yaml` under its endpoint type, with the alias you set in the entry.

![llm models list with the gateway entries](https://cdn.neonapi.io/public/guides/llm-cli-neon-ai-gateway/llm-cli-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**The last prompt in the log.** `llm logs -n 1 -s` prints the model, the time, and the tool result from the last prompt.

![llm logs output for the last prompt](https://cdn.neonapi.io/public/guides/llm-cli-neon-ai-gateway/llm-cli-neon-ai-gateway-logs.png)

</TabItem>

<TabItem>

**A chat with a follow-up.** After `llm chat` answers the first question, the follow-up "Double that number." uses the earlier answer.

![llm chat with a follow-up question that uses the earlier answer](https://cdn.neonapi.io/public/guides/llm-cli-neon-ai-gateway/llm-cli-neon-ai-gateway-chat.png)

</TabItem>

</Tabs>

## How llm uses the gateway

llm sends each prompt to the model entry that you choose with `-m`. The entry tells llm which endpoint to call, which model ID to send, and which stored key to read. For a tool call, llm runs your Python function, sends the result back to the model, and writes the whole exchange to the log.

<InlineSvg src="/docs/guides/llm-cli-neon-ai-gateway/llm-cli-neon-ai-gateway-flow.svg" title="Flow diagram of llm sending prompts through Neon AI Gateway to the Chat Completions and Responses endpoints" />

## Prerequisites

- [llm](https://llm.datasette.io/en/stable/setup.html), installed with `uv tool install llm` or `pipx install llm`
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir llm-neon && cd llm-neon
neon link --project-name llm-cli-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Create a credential for llm

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `llm` and pipe its token straight into llm, so the token never appears in your terminal or in a file:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name llm -o yaml | awk '/^api_token:/ {print $2}' | llm keys set neon
```

llm stores the token in its keys file under the name `neon`, and the entries below refer to that name. llm reads the gateway token from its keys file, not from an environment variable, and it refuses to add an entry that names a key you haven't stored.

New projects also have a `Default AI gateway credential`, but a separate credential for llm lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           llm-cli-neon-ai-gateway (polished-art-64613802)
Branch            main (br-young-bonus-boa5kg5b)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-young-bonus-boa5kg5b-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

llm's base URL is `base_url` with `/v1` at the end. llm adds `/chat/completions` to it, so don't include that part. The Responses entry uses `/openai/v1` instead.

## Add the gateway models

Each `llm openai endpoint add` command writes one entry to `extra-openai-models.yaml`. Run this command for Claude Haiku 5.5, Claude Sonnet 5.5, GPT-5.5, Gemini 3.8 Flash, and Kimi K3:

```bash filename="Terminal"
llm openai endpoint add https://<branch-host>/v1 -m claude-haiku-5-5 --id neon-haiku --key neon --supports-tools --vision
llm openai endpoint add https://<branch-host>/v1 -m claude-sonnet-5-5 --id neon-sonnet --key neon --supports-tools --vision
llm openai endpoint add https://<branch-host>/v1 -m gpt-5-5 --id neon-gpt --key neon --supports-tools --vision --reasoning --supports-schema
llm openai endpoint add https://<branch-host>/v1 -m gemini-3-8-flash --id neon-gemini --key neon --supports-tools --vision
llm openai endpoint add https://<branch-host>/v1 -m kimi-k3 --id neon-kimi --key neon --supports-tools
```

Replace `<branch-host>` with the host name from the `base_url` in the `neon api` output, without `https://`. The GPT entry adds `--supports-schema`, so `--schema` works with it. Add the same flag to an entry for a model that lists structured output in the catalog. llm writes one block for each entry. The Claude Haiku and GPT entries look like this:

```yaml filename="extra-openai-models.yaml"
- model_id: neon-haiku
  model_name: claude-haiku-5-5
  api_base: https://<branch-host>/v1
  api_key_name: neon
  supports_tools: true
  vision: true
- model_id: neon-gpt
  model_name: gpt-5-5
  api_base: https://<branch-host>/v1
  api_key_name: neon
  supports_tools: true
  supports_schema: true
  vision: true
  reasoning: true
```

Each option does one thing:

- `model_id` is the name you pass to `-m`. llm also records it in the log.
- `model_name` is the model ID that the gateway receives. Copy it from the [model catalog](/docs/ai-gateway/overview#available-models).
- `api_base` is the base URL. llm adds `/chat/completions` to it. For the Responses endpoint, add `--responses`, and set the base URL to `<base>/openai/v1`.
- `api_key_name` is the name of a key you stored with `llm keys set`. The YAML file never holds the token, because llm keeps the token in its keys file.
- `supports_tools` turns on tool calls, so `--functions` works with the entry.
- `supports_schema` turns on structured output, so `--schema` works with the entry.
- `vision` lets the entry accept images, so `-a` works with the entry.

To add another model, copy its ID from the [model catalog](/docs/ai-gateway/overview#available-models) and run the same `llm openai endpoint add` command with that ID as `-m`. Take output limits and reasoning levels from `https://neon.com/models.json`.

## Check the connection

Run a prompt with a tool. The `primes` function is a Python function that llm passes to the model as a tool. Save this code as `primes_tool.py`:

```python filename="primes_tool.py"
def primes(limit: int) -> str:
    """Return the prime numbers up to limit, separated by spaces."""
    found = []
    for n in range(2, limit + 1):
        if all(n % p for p in found if p * p <= n):
            found.append(n)
    return " ".join(str(p) for p in found)
```

Then pass the file to `--functions` and ask for the primes up to 30:

```bash filename="Terminal"
llm -m neon-haiku --functions "$(cat primes_tool.py)" "Use the primes tool with limit 30, then list the result."
```

```text
The primes up to 30 are: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29.
```

llm sends the function's signature and docstring to the model. The model answers with a tool call, llm runs `primes(30)`, and the model writes the answer from the function's output. If the answer lists the primes, the credential, the base URL, and the tool support all work.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint                       | Example model ID    |
| ------ | ------------------------------ | ------------------- |
| Claude | Chat Completions               | `claude-sonnet-5-5` |
| GPT    | Chat Completions, or Responses | `gpt-5-5`           |
| Gemini | Chat Completions               | `gemini-3-8-flash`  |
| Kimi   | Chat Completions               | `kimi-k3`           |

Other catalog models that support tools on Chat Completions follow the same entry format.

Pass the entry's `--id` to `-m` to choose a model for a prompt, for example `llm -m neon-sonnet "..."`. Use `llm models` to list the entries.

## Rotate and revoke the credential

When you rotate the credential, Neon generates a new token and keeps the same token ID, `nak_live_...`. Find the token ID in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

Rotate the credential and pipe the new token into llm in the same step, so the token never appears in your terminal or in a file:

```bash filename="Terminal"
neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}' | llm keys set neon
```

llm keeps the old token in its keys file until you run that pipe. A prompt that still uses the old token fails with this error:

```text
Error: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop llm from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

The next prompt fails with the same `invalid or missing credential` error. To connect again, create a new credential as in [Create a credential for llm](#create-a-credential-for-llm).

</Steps>

## Run prompts and chat

A prompt sends one message and prints the reply. Add `-s` for a system prompt. Add `-f` with a file path to send that file as a fragment:

```bash filename="Terminal"
llm -m neon-haiku -s "Answer in one lowercase word." "What color is the sky on a clear day?"
llm -m neon-haiku -f primes_tool.py "Name the function in the attached file."
```

llm stores each fragment by its hash, and `llm fragments` lists the stored fragments. Use `llm chat` for a back-and-forth conversation. Each reply sees the earlier turns, so a follow-up can refer to an earlier answer. Type `exit` to leave the chat:

```bash filename="Terminal"
llm chat -m neon-haiku
```

The [demo](#demo) shows a follow-up question that refers to the earlier answer.

## Save a template

A template keeps a prompt, a system prompt, and a model under one name. Save a template with `--save`, and run it with `-t`:

```bash filename="Terminal"
llm -m neon-haiku -s "Answer in one lowercase word." --save oneword
llm -t oneword "What color is grass?"
```

## Get structured output

`--schema` asks the model to return JSON that matches a schema. The entry needs `supports_schema: true`, so run this command with `neon-gpt`:

```bash filename="Terminal"
llm -m neon-gpt --schema "name, capital" "Give the capital of France."
```

```json
{"name":"France","capital":"Paris"}
```

The `name, capital` short form describes two fields.

## Send an image

An entry with `vision: true` accepts images. Pass a file with `-a`, and llm sends the image with the prompt:

```bash filename="Terminal"
llm -m neon-haiku -a sample.png "Describe this image in five words or fewer."
```

Add `--vision` only to an entry for a model that accepts image input.

## Use the Responses endpoint for GPT

Add a second entry for GPT with `--responses`, and point its base URL at `/openai/v1`. llm then calls the Responses endpoint for this model ID and keeps the Chat Completions entry for other prompts:

```bash filename="Terminal"
llm openai endpoint add https://<branch-host>/openai/v1 -m gpt-5-5 --id neon-gpt-responses --key neon --responses --supports-tools
```

```yaml filename="extra-openai-models.yaml"
- model_id: neon-gpt-responses
  model_name: gpt-5-5
  api_base: https://<branch-host>/openai/v1
  api_key_name: neon
  responses: true
  supports_tools: true
```

The Responses entry runs the same `--functions` tool call as the Chat Completions entries.

## Create an alias

An alias is a short name for an entry. Set one with `llm aliases set`, and you pass the alias to `-m`:

```bash filename="Terminal"
llm aliases set gw-haiku neon-haiku
llm -m gw-haiku "Reply with the single word: pong"
```

## Read the log

llm writes each prompt and response to a SQLite database. Show the last prompt with `-n 1`, and use `-s` for a short form that includes tool results:

```bash filename="Terminal"
llm logs -n 1 -s
```

The output lists the model, the time, and the tool results. Each line of the tool results shows a function name followed by its return value, which lets you see what the model received. Use `llm logs list` to see the conversation IDs.

## Run llm in scripts and CI

On a CI runner, store the token as a secret named `NEON_AI_GATEWAY_TOKEN`. The step reads the secret from the environment, stores it with `llm keys set neon`, and sends one prompt:

```bash filename="ci-check.sh"
#!/bin/bash
# CI step: the runner passes the Neon token as NEON_AI_GATEWAY_TOKEN.
set -euo pipefail
printf '%s' "$NEON_AI_GATEWAY_TOKEN" | llm keys set neon >/dev/null
llm -m neon-haiku "Reply with the single word: pong"
```

If the secret is valid, the step prints `pong` and exits with code 0. If the secret is invalid, the prompt fails with the `invalid or missing credential` error, and the script exits with a non-zero code.

## Usage limits

Each prompt counts against your AI Gateway prepaid balance and the limits in the [AI Gateway overview](/docs/ai-gateway/overview). A long conversation or a large attached file sends more input with each request, so it uses more of the balance.

## Troubleshooting

<details>
<summary>No stored key named 'missing-name' - run 'llm keys set missing-name' first</summary>

llm checks that the `api_key_name` in an entry exists before it saves the entry. Run `llm keys set <name>` with the same name you pass to `--key`.

</details>

<details>
<summary>Error: Unknown embedding model: neon-haiku</summary>

`llm embed` only runs the embedding models that plugins register. The `extra-openai-models.yaml` file adds chat models, so `llm embed -m` doesn't accept a gateway entry. Run `llm embed-models` to list the models that work with `llm embed`. For embeddings from your code, use the gateway's [embeddings endpoint](/docs/ai-gateway/embeddings).

</details>

<details>
<summary>Error: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The stored key is old, or the credential was revoked. Rotate the credential and pipe the new token into `llm keys set neon` as shown in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). If you revoked it, create a new one with the steps in [Create a credential for llm](#create-a-credential-for-llm).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does llm read the key from its keys file instead of an environment variable?">
An entry that has its own base URL ignores the environment variables that llm reads for the built-in OpenAI provider. The entry reads only the key named by `api_key_name`, and llm refuses to save an entry for a key that isn't stored. Storing the token once with `llm keys set neon` keeps it out of your shell environment.
</FaqItem>

<FaqItem question="Can llm use the Anthropic Messages endpoint for Claude?">
The [llm-anthropic](https://llm.datasette.io/en/stable/plugins/directory.html) plugin reads `ANTHROPIC_BASE_URL`, but its model list has no Claude 5.5 entries, so the Claude examples here use Chat Completions.
</FaqItem>

<FaqItem question="Can llm use Gemini through the gateway?">
Not with the llm-gemini plugin. That plugin calls Google's API directly with an `x-goog-api-key` header, and it has no setting for a base URL. This guide sends Gemini through a Chat Completions entry instead.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [Chat Completions endpoint](/docs/ai-gateway/chat-completions) and the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), which the entries in this guide call.
- Read the [authentication reference](/docs/ai-gateway/authentication) for the credential scopes and the header that the gateway accepts.
- Read the [llm documentation](https://llm.datasette.io) for the full list of commands, including `llm templates` and `llm logs`.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
