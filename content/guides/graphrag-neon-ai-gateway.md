---
title: Use GraphRAG with Neon AI Gateway
subtitle: Point Microsoft GraphRAG's settings.yaml at Neon AI Gateway's Chat Completions and embeddings endpoints, index a short text, and query it, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:35:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[GraphRAG](https://microsoft.github.io/graphrag/) is a Python library and command line tool from Microsoft Research. It reads your text, asks a language model to pull out entities and the relationships between them, groups those into communities, and writes a summary for each community. You then ask questions against that index.

GraphRAG reads its model settings from `settings.yaml`. Each model entry takes an `api_base`, so you point the chat model and the embedding model at the [Neon AI Gateway](/docs/ai-gateway/overview) endpoints of your branch. GraphRAG 3.3.0 sends chat requests through the Chat Completions endpoint at `/v1`, and it sends embeddings to `/v1/embeddings`. Claude models use the Anthropic Messages endpoint at `/anthropic` in the same file.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to point GraphRAG at the gateway, build an index from a short text, and run its four query methods. You'll also check which model families can build the index, tune the prompts, and run indexing in a script.

## Demo

The tabs below show GraphRAG 3.3.0 running through the gateway on Linux.

<Tabs labels={["Index", "Query", "Prompt tuning"]}>

<TabItem>

**Index** shows `graphrag index` building the index from a short text file. The last lines list the files the index wrote to `output/`.

![GraphRAG index run through Neon AI Gateway](https://cdn.neonapi.io/public/guides/graphrag-neon-ai-gateway/graphrag-neon-ai-gateway-index.png)

</TabItem>

<TabItem>

**Query** shows a global search answer built from the community reports in the index.

![GraphRAG global query answered through Neon AI Gateway](https://cdn.neonapi.io/public/guides/graphrag-neon-ai-gateway/graphrag-neon-ai-gateway-query.png)

</TabItem>

<TabItem>

**Prompt tuning** shows `graphrag prompt-tune` rewriting the entity types in the extraction prompt to match the input.

![GraphRAG prompt tuning through Neon AI Gateway](https://cdn.neonapi.io/public/guides/graphrag-neon-ai-gateway/graphrag-neon-ai-gateway-prompt-tune.png)

</TabItem>

</Tabs>

## How GraphRAG uses the gateway

GraphRAG runs in your terminal, and the model calls come from its own process. The process reads the base URL and the token from the `.env` file in the project folder. Each request goes to the endpoint in `settings.yaml`, and the gateway returns the model's reply. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/graphrag-neon-ai-gateway/graphrag-neon-ai-gateway-flow.svg" title="Flow diagram of GraphRAG sending indexing and query requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. GraphRAG 3.3.0 requires Python 3.11 through 3.13.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in with `neon login` if you haven't yet. Then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new folder to it:

```bash filename="Terminal"
mkdir graphrag-neon && cd graphrag-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name graphrag --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project to use. It also writes a `.env.local` file with database variables. GraphRAG 3.3.0 has no Postgres store, so this guide doesn't use those variables.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to a `.env` file, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The settings below add `/v1` or `/anthropic` to it, so the base URL has no path at the end.

## Create a credential for GraphRAG

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `graphrag` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name graphrag -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for GraphRAG without affecting the `Default AI gateway credential` that new projects get.

## Install GraphRAG

Create the project with uv, then add GraphRAG. The `--python` flag pins Python 3.13, which GraphRAG 3.3.0 supports:

```bash filename="Terminal"
uv init --app --bare --python 3.13
uv add graphrag
```

## Initialize the project

`graphrag init` writes the default settings, a `prompts` folder, and an `input` folder. The `.env` file from the previous steps stays as it is:

```bash filename="Terminal"
uv run graphrag init --root . --model gpt-5-4-nano --embedding qwen3-embedding-0-6b
```

The `--model` and `--embedding` flags set the default model names in `settings.yaml`. The next step points both models at the gateway.

## Point the models at the gateway

Open `settings.yaml` and replace the `completion_models` and `embedding_models` blocks with the ones below. Each block takes `api_base` and `api_key`. Both values come from `.env`, and GraphRAG reads that file from the project folder when it starts:

```yaml filename="settings.yaml"
completion_models:
  default_completion_model:
    model_provider: openai
    model: gpt-5-4-nano
    auth_method: api_key # or azure_managed_identity
    api_base: ${NEON_AI_GATEWAY_BASE_URL}/v1
    api_key: ${NEON_AI_GATEWAY_TOKEN}
    retry:
      type: exponential_backoff

embedding_models:
  default_embedding_model:
    model_provider: openai
    model: qwen3-embedding-0-6b
    auth_method: api_key
    api_base: ${NEON_AI_GATEWAY_BASE_URL}/v1
    api_key: ${NEON_AI_GATEWAY_TOKEN}
    retry:
      type: exponential_backoff
```

The `model_provider: openai` setting makes GraphRAG use the OpenAI-compatible request format. The gateway accepts that format at `/v1`, so the same block works for each family in the table below. The `retry` block sets how GraphRAG retries a failed request.

## Add a text to index

Save a page or two of plain text as a `.txt` file in the `input` folder. Any text works, but the query examples in this guide assume that the text describes a survey company. Your answers will differ.

```bash filename="Terminal"
cp ~/Downloads/company-history.txt input/
```

Keep the input short, because indexing sends every chunk to the model.

## Check the connection

A dry run sends a small test request to the chat model and one to the embedding model, then stops before it builds anything. A wrong token or base URL fails here, before a long index build starts:

```bash filename="Terminal"
uv run graphrag index --root . --dry-run
```

On success, the command exits with status `0`. Check the status with `echo $?` if you run it in a script.

## Build the index

`graphrag index` reads the text, splits it into chunks, and asks the chat model to list the entities and relationships in each chunk. It then groups the entities into communities, asks the chat model to write a report for each community, and embeds the text and the entities. The steps print as they run:

```bash filename="Terminal"
uv run graphrag index --root .
```

When the index finishes, the `output` folder holds the results. The `entities.parquet` and `relationships.parquet` files hold the graph. The `community_reports.parquet` file holds the community summaries, and `text_units.parquet` holds the chunks. The `lancedb` folder holds the vectors for the search methods:

```text
communities.parquet        context.json       entities.parquet  relationships.parquet  text_units.parquet
community_reports.parquet  documents.parquet  lancedb           stats.json
```

Indexing makes many model calls, and the cost grows with the size of the input. Each chunk and each community report is a separate request, and the requests bill to your prepaid balance.

## Query the index

GraphRAG has four query methods. `global` answers questions about the whole dataset from the community reports. `local` answers from the entities and relationships near the question. `drift` starts from the local search and adds community context. `basic` finds the text chunks closest to the question and answers from those.

```bash filename="Terminal"
uv run graphrag query --root . --method local "What does Harbor Survey Works do now, and who runs it?"
uv run graphrag query --root . --method global "What does Harbor Survey Works do now, and who runs it?"
uv run graphrag query --root . --method drift "What does Harbor Survey Works do now, and who runs it?"
uv run graphrag query --root . --method basic "What does Harbor Survey Works do now, and who runs it?"
```

Each command prints an answer in Markdown. The `[Data: ...]` tags point to the reports, entities, or text chunks the answer used. The `basic` method gives a short answer from the chunks. The start of a `basic` answer looks like this:

```text
## What Harbor Survey Works does now
Harbor Survey Works currently focuses on **flood warnings and wetland monitoring for municipalities across Atlantic Canada**. [Data: Sources (0)]
```

Replace `Harbor Survey Works` in the questions with a name from your text.

## Choose a model

These model families build an index through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                               | Provider in `settings.yaml` | Endpoint         |
| ------------------------------------ | --------------------------- | ---------------- |
| GPT, Gemini, Kimi, Qwen, and gpt-oss | `openai`                    | Chat Completions |

To use another model, change `model` in `settings.yaml` to its ID in the catalog. Keep `model_provider: openai` for these families. The index step needs structured output from the model, so pick a model from a family above. Output limits, reasoning levels, and cache prices are in [neon.com/models.json](https://neon.com/models.json).

Claude models don't build the index in GraphRAG 3.3.0 through the gateway, so use one of the families above for indexing. Claude can answer queries, as shown in [Use Claude to answer queries](#use-claude-to-answer-queries).

## Use Claude to answer queries

GraphRAG uses the same `completion_models` entry for the index and for queries. To answer queries with Claude, change that entry, keep the index you built, and set the Anthropic base URL. The embedding model stays as it is:

```yaml filename="settings.yaml"
completion_models:
  default_completion_model:
    model_provider: anthropic
    model: claude-haiku-5-5
    auth_method: api_key
    api_base: ${NEON_AI_GATEWAY_BASE_URL}/anthropic
    api_key: ${NEON_AI_GATEWAY_TOKEN}
    retry:
      type: exponential_backoff
```

Run `local`, `global`, or `basic` as before. The `drift` method doesn't finish with Claude in GraphRAG 3.3.0, so use another family for `drift`.

## Tune the prompts

`graphrag prompt-tune` reads a sample of your text and rewrites the extraction prompts for the subject. On a short input, the default random sample fails, so this guide uses `--selection-method all`, which uses every chunk. Copy the prompts first, because the command overwrites the files in `prompts`:

```bash filename="Terminal"
cp -R prompts prompts-default
uv run graphrag prompt-tune --root . --domain "regional survey company history" --selection-method all --limit 2
grep -n "entity_type: One" prompts/extract_graph.txt | cut -c1-200
```

The `grep` line shows the entity types in the tuned prompt. The types now match the subject of the text, such as `survey contract` and `client/customer org`. Run `graphrag index --root .` again to build the index with the new prompts.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `graphrag` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `graphrag`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

GraphRAG reads `.env` when it starts, so run the next command again after a rotation. A revoked credential and a stale token give the same authentication error, listed in [Troubleshooting](#troubleshooting). To stop GraphRAG from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential and write its token into `.env` in place of the old line:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name graphrag -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
printf '%s\n' "$OTHER_LINES" > .env
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

</Steps>

## Run indexing in a script

Store the two variables as secrets in your CI system. The script reads them from the environment, so it doesn't need a `.env` file. The script runs the dry run first, then the index build, and it stops at the first failure:

```bash filename="ci/index.sh"
#!/bin/bash
# Checks the gateway connection, then builds the index. Reads the base URL and token from the environment only.
set -euo pipefail
: "${NEON_AI_GATEWAY_BASE_URL:?NEON_AI_GATEWAY_BASE_URL is not set}"
: "${NEON_AI_GATEWAY_TOKEN:?NEON_AI_GATEWAY_TOKEN is not set}"
uv run graphrag index --root . --dry-run
uv run graphrag index --root .
```

Run the script from a folder that has `pyproject.toml`, `uv.lock`, `settings.yaml`, `prompts`, and `input`, with no `.env` file. With a wrong token, the dry run fails, and the script exits with status `1` before it builds anything.

## Usage limits

GraphRAG retries a failed model request according to the `retry` block in each model entry. An index build sends many requests, so a long run can reach the AI Gateway [usage limits](/docs/ai-gateway/overview). If a run stops on a rate limit, wait and run `graphrag index --root .` again. The default `cache` setting in `settings.yaml` stores model responses in the `cache` folder.

## Troubleshooting

<details>
<summary>ValueError: Cannot take a larger sample than population when 'replace=False'</summary>

`prompt-tune` samples chunks at random by default, and a short input has too few chunks for the default sample size. Add `--selection-method all` to the command, as in [Tune the prompts](#tune-the-prompts).

</details>

<details>
<summary>AuthenticationError: AuthenticationError: OpenAIException - invalid or missing credential.</summary>

The token in `.env` is revoked, rotated, or wrong. Check the token ID with `neon credentials list`, then write a current token to `.env` as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>WARNING - graphrag.index.validate_config - Embedding model produces 1024-dimensional vectors but vector_size is configured as 3072.</summary>

GraphRAG reads the vector size from the embedding model and overrides the default, so the index builds. The warning goes to `logs/indexing-engine.log`, and you can ignore it.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Can GraphRAG store the index in Postgres on Neon?">
No. GraphRAG 3.3.0 has three vector store types: LanceDB, Azure AI Search, and Azure Cosmos DB. This guide uses the default LanceDB store, which keeps the index in files in the `output` folder.
</FaqItem>

<FaqItem question="Do I need an OpenAI account to use GraphRAG with Neon AI Gateway?">
No. GraphRAG sends its requests to the gateway with your Neon credential. The `openai` provider name only sets the request format.
</FaqItem>

<FaqItem question="Why does indexing cost more than a single chat request?">
Indexing makes a request for each chunk of text and for each community report. The number of requests grows with the size of the input, and each one bills to your prepaid balance at the provider's list price.
</FaqItem>

<FaqItem question="Which query method should I use?">
Use `global` for questions about the whole dataset, and `local` for questions about one entity and its neighbors. Use `drift` when you want both, and `basic` when you want an answer from the source text.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions) and [embeddings](/docs/ai-gateway/embeddings) endpoint references, and the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) reference for the Claude endpoint.
- Read the [GraphRAG documentation](https://microsoft.github.io/graphrag/) for the settings reference and the other index methods.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
