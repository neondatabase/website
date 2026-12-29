---
title: Use GPT Researcher with Neon AI Gateway
subtitle: Run GPT Researcher reports with Chat Completions, Responses, and Anthropic Messages models through Neon AI Gateway, with one Neon credential and reports saved to Postgres on Neon.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:40:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[GPT Researcher](https://github.com/assafelovic/gpt-researcher) is an open source Python package that researches a question on the web and writes a cited report. It plans the search, reads the sources, and asks a language model to write each part of the report.

GPT Researcher reads each role as a `provider:model` pair. The `openai` provider sends requests to a base URL you set, so it can reach [Neon AI Gateway](/docs/ai-gateway/overview) at its Chat Completions endpoint or its Responses endpoint. The `anthropic` provider reads a base URL too, so Claude models go to the Anthropic Messages endpoint. The same Neon credential covers all of them, and the embeddings for research come from the [embeddings endpoint](/docs/ai-gateway/embeddings).

You pay for model usage out of your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, without any Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run GPT Researcher from Python, with its Claude role on Anthropic Messages and its GPT and open model roles on Chat Completions. You'll also run three report types and save each report to a table in Postgres on Neon.

## Demo

The tabs below show GPT Researcher, installed from the `gpt-researcher` package version 0.17.0, running through the gateway on Linux:

<Tabs labels={["Check", "Report", "Database"]}>

<TabItem>

**Check** runs the three model roles and one tool call. Each role replies through the gateway, and the tool call returns `first_primes` with `n` set to 10.

![Terminal output of check.py showing the fast, smart, and strategic roles replying OK and a tool call to first_primes](https://cdn.neonapi.io/public/guides/gpt-researcher-neon-ai-gateway/gpt-researcher-neon-ai-gateway-check.png)

</TabItem>

<TabItem>

**Report** runs `research.py` with the `research_report` type and `RETRIEVER=arxiv`. The output shows the `Wrote` line with the saved report path, the start of the report, and four arXiv source URLs from the sources file.

![Terminal output of research.py run with RETRIEVER=arxiv, showing the saved report path, the start of the report, and four arXiv source URLs](https://cdn.neonapi.io/public/guides/gpt-researcher-neon-ai-gateway/gpt-researcher-neon-ai-gateway-report.png)

</TabItem>

<TabItem>

**Database** runs `read_reports.py`, a read-only query over the reports table in Postgres on Neon. Each row shows the report type, the retriever, and how many sources the report kept.

![Terminal output of read_reports.py listing rows from the gpr_reports table in Postgres on Neon](https://cdn.neonapi.io/public/guides/gpt-researcher-neon-ai-gateway/gpt-researcher-neon-ai-gateway-database.png)

</TabItem>

</Tabs>

## How GPT Researcher uses the gateway

Your script loads the gateway base URL, the token, and the role settings from a `.env` file. When it starts a report, GPT Researcher sends each model request to the endpoint for that role's provider. A request for a Claude role goes to `/anthropic/v1/messages`, and a request for a GPT or other open model role goes to `/v1/chat/completions`. Embeddings go to `/v1/embeddings`. When a model is asked to call a tool, the request carries the tool definitions, and the tool call comes back in the reply. The requests carry the research question and the source text that GPT Researcher collects. Read the gateway's [data retention](/docs/ai-gateway/data-retention) page for how the gateway and the model providers keep that data.

The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/gpt-researcher-neon-ai-gateway/gpt-researcher-neon-ai-gateway-flow.svg" title="Flow diagram of GPT Researcher sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, Chat Completions, and embeddings endpoints" />

## Prerequisites

- [Python 3.12](https://www.python.org/downloads/) or later and [uv](https://docs.astral.sh/uv/getting-started/installation/)
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir gpt-researcher && cd gpt-researcher
neon link --project-name gpt-researcher --region-id aws-us-east-2
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. It also writes the Postgres connection string to `.env.local`.

## Create a credential for GPT Researcher

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `gpt-researcher` and write its token to `.env` without printing it:

```bash filename="Terminal" shouldWrap
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name gpt-researcher -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

The first command writes the gateway base URL for your branch to `.env`. The `chmod` command makes the file readable only by your user. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, and the `echo` line adds the token to `.env`.

It doesn't have access to Object Storage or Neon Functions, and it's not connected to the credentials that your apps use, so you can revoke or rotate it without affecting them.

## Get the gateway URL

`neon env pull` already wrote the base URL. To see the branch it came from, run `neon status`:

```bash filename="Terminal"
neon status
```

```text
Project           gpt-researcher (crimson-recipe-27094180)
Branch            main (br-winter-field-bnms33ff)
```

The base URL in `.env` is the branch's gateway host. The config below adds the endpoint paths, so keep the base URL without a path.

## Configure GPT Researcher

Add the provider settings and role settings to the same `.env` file. The variables that point at the gateway reuse the token and base URL from the previous step. Append this block to `.env`:

```text filename=".env"
OPENAI_API_KEY=${NEON_AI_GATEWAY_TOKEN}
OPENAI_BASE_URL=${NEON_AI_GATEWAY_BASE_URL}/v1
ANTHROPIC_API_KEY=${NEON_AI_GATEWAY_TOKEN}
ANTHROPIC_API_URL=${NEON_AI_GATEWAY_BASE_URL}/anthropic
FAST_LLM=anthropic:claude-haiku-5-5
SMART_LLM=openai:gpt-5-5
STRATEGIC_LLM=openai:kimi-k3
EMBEDDING=openai:qwen3-embedding-0-6b
EMBEDDING_KWARGS='{"check_embedding_ctx_length": false}'
RETRIEVER=duckduckgo
MAX_ITERATIONS=1
MAX_SUBTOPICS=2
MAX_SEARCH_RESULTS_PER_QUERY=3
FAST_TOKEN_LIMIT=8000
SMART_TOKEN_LIMIT=8000
STRATEGIC_TOKEN_LIMIT=8000
```

`FAST_LLM`, `SMART_LLM`, and `STRATEGIC_LLM` take the `provider:model` form. In the package's defaults, `SMART_LLM` is the model for long responses and `STRATEGIC_LLM` is the reasoning model for planning. The `openai` provider uses `OPENAI_BASE_URL`, and the `anthropic` provider uses `ANTHROPIC_API_URL`, so each one reaches the gateway endpoint for its family.

The `EMBEDDING_KWARGS` line turns off a client-side token check. Without it, the embeddings request sends token arrays, which the embedding endpoint rejects.

The settings above keep report sizes small so a run finishes quickly. For a full-length report, raise the limits and the `MAX_` values.

## Install GPT Researcher

Create a uv project and add the packages. The `langchain-anthropic` package is needed for the `anthropic` provider. The `ddgs` package is the search library behind the DuckDuckGo retriever:

```bash filename="Terminal"
uv init --bare --name gpt-researcher-guide
uv add gpt-researcher langchain-anthropic ddgs python-dotenv "psycopg[binary]"
```

`uv add` picks the newest `gpt-researcher` release that your package index serves.

## Check the connection

Save this file as `check.py`. It asks each role's model for a reply. Then it binds a `first_primes` tool to the smart role's model and reads the tool call:

```python filename="check.py"
import asyncio
import json
import os

from dotenv import load_dotenv
from gpt_researcher.utils.llm import create_chat_completion, get_llm

load_dotenv()

PRIMES_TOOL = {
    "type": "function",
    "function": {
        "name": "first_primes",
        "description": "Return the first N prime numbers.",
        "parameters": {
            "type": "object",
            "properties": {"n": {"type": "integer"}},
            "required": ["n"],
        },
    },
}


async def check_chat(role: str) -> None:
    provider, model = os.environ[role].split(":", 1)
    reply = await create_chat_completion(
        messages=[{"role": "user", "content": "Reply with the word OK only."}],
        model=model,
        llm_provider=provider,
        max_tokens=2000,
    )
    # Responses calls return a list of content blocks; Chat Completions returns a string.
    text = reply if isinstance(reply, str) else " ".join(b.get("text", "") for b in reply if isinstance(b, dict))
    print(f"{role:13s} {model:20s} replied {text.strip()!r}")


def check_tool(role: str) -> None:
    provider, model = os.environ[role].split(":", 1)
    extra = json.loads(os.environ.get("LLM_KWARGS") or "{}")
    llm = get_llm(provider, model=model, max_tokens=2000, **extra).llm
    msg = llm.bind_tools([PRIMES_TOOL]).invoke("Call first_primes with n=10. Do not answer in text.")
    call = msg.tool_calls[0]
    print(f"{role:13s} {model:20s} tool call {call['name']} {json.dumps(call['args'])}")


async def main() -> None:
    for role in ("FAST_LLM", "SMART_LLM", "STRATEGIC_LLM"):
        await check_chat(role)
    check_tool("SMART_LLM")


asyncio.run(main())
```

Run it with the `.env` file loaded:

```bash filename="Terminal"
uv run --env-file .env python check.py
```

Each role replies `OK`, and the last line shows the tool call with `n` set to 10. The tool call comes from the smart role's model, so it shows that the tool definitions reached the gateway.

## Run a report

Save this file as `research.py`. It runs one report and writes the Markdown and a JSON file with the source URLs:

```python filename="research.py"
import asyncio
import json
import sys
from pathlib import Path

from dotenv import load_dotenv
from gpt_researcher import GPTResearcher

load_dotenv()

USAGE = "Usage: uv run --env-file .env python research.py <report_type> <query...>"


async def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(USAGE)
    report_type, query = sys.argv[1], " ".join(sys.argv[2:])

    researcher = GPTResearcher(query=query, report_type=report_type, report_source="web", verbose=False)
    await researcher.conduct_research()
    report = await researcher.write_report()

    out = Path("reports")
    out.mkdir(exist_ok=True)
    slug = "-".join(query.lower().split()[:6]).replace("?", "").replace("/", "")
    prefix = out / f"{report_type}-{slug}"
    prefix.with_suffix(".md").write_text(report, encoding="utf-8")
    sources = [
        {"url": s.get("url"), "title": s.get("title")}
        for s in researcher.get_research_sources()
    ]
    prefix.with_name(prefix.name + "-sources.json").write_text(
        json.dumps({"query": query, "report_type": report_type, "source_urls": researcher.get_source_urls(), "sources": sources}, indent=2),
        encoding="utf-8",
    )
    print(f"Wrote {prefix.with_suffix('.md')} ({len(report.split())} words, {len(sources)} sources)")


asyncio.run(main())
```

Run it with a question as the argument:

```bash filename="Terminal"
uv run --env-file .env python research.py research_report What is Neon serverless Postgres and how does branching work?
```

The script prints a `Wrote` line with the report path. Open the Markdown file to read the report, and open the JSON file next to it to see the source URLs that GPT Researcher used.

GPT Researcher searches the web with the DuckDuckGo retriever, which doesn't need an account or a key. Its results depend on the search service, so a lookup can fail during a run. The screenshot used arXiv instead, which returns papers without any key. To run the same report with arXiv, set the retriever on the command line:

```bash filename="Terminal"
RETRIEVER=arxiv uv run --env-file .env python research.py research_report retrieval augmented generation evaluation methods
```

## Save reports to Postgres on Neon

Add the connection string to `.env` with the Neon CLI. The `--env` flag adds one variable, and the file keeps the gateway settings:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

Save this file as `save_report.py`. It creates a `gpr_reports` table on first use and inserts one report, with its query, report type, Markdown, and sources:

```python filename="save_report.py"
"""Saves one report run to Postgres on Neon and prints the new row id.

Usage: python save_report.py <out_prefix>   (reads <prefix>.md and <prefix>-sources.json)
Creates the reports table on first run. Errors print the exception class and a redacted message only.
"""
import json, os, re, sys
import psycopg

DDL = """
CREATE TABLE IF NOT EXISTS gpr_reports (
    id bigserial PRIMARY KEY,
    query text NOT NULL,
    report_type text NOT NULL,
    retriever text NOT NULL,
    markdown text NOT NULL,
    sources jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
"""

def redact(text):
    return re.sub(r"postgres(ql)?://\S+", "postgresql://***", text)

prefix = sys.argv[1]
try:
    markdown = open(f"{prefix}.md", encoding="utf-8").read()
    meta = json.load(open(f"{prefix}-sources.json", encoding="utf-8"))
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.execute(DDL)
            cur.execute(
                "INSERT INTO gpr_reports (query, report_type, retriever, markdown, sources) "
                "VALUES (%s, %s, %s, %s, %s::jsonb) RETURNING id",
                (meta["query"], meta["report_type"], os.environ.get("RETRIEVER", "duckduckgo"),
                 markdown, json.dumps(meta["sources"])),
            )
            print("saved row", cur.fetchone()[0], "report_type", meta["report_type"])
except Exception as e:
    print("save FAILED", type(e).__name__, redact(str(e))[:200])
    sys.exit(1)
```

Save the report from the previous step. Use the path of the Markdown file without the `.md` extension:

```bash filename="Terminal"
uv run --env-file .env python save_report.py reports/research_report-what-is-neon-serverless-postgres-and
```

Save this second file as `read_reports.py`. It opens the connection in read-only mode, so it can only read the table:

```python filename="read_reports.py"
"""Read-only check: lists saved reports, their report types, and how many sources each one kept."""
import os, psycopg
with psycopg.connect(os.environ["DATABASE_URL"], options="-c default_transaction_read_only=on") as conn, conn.cursor() as cur:
    cur.execute("""
        SELECT id, report_type, retriever, left(query, 60) AS query,
               jsonb_array_length(sources) AS sources, created_at
        FROM gpr_reports ORDER BY id
    """)
    cols = [d.name for d in cur.description]
    print(" | ".join(cols))
    for row in cur.fetchall():
        print(" | ".join(str(v) for v in row))
```

Run the read-only query to see the saved rows:

```bash filename="Terminal"
uv run --env-file .env python read_reports.py
```

Each row is one report run. The `sources` column counts the source URLs that the run kept, and the `query` column is cut to 60 characters.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                | Provider setting    | Endpoint                                                           |
| ------------------------------------- | ------------------- | ------------------------------------------------------------------ |
| Claude                                | `anthropic:`        | `<base>/anthropic`                                                 |
| GPT                                   | `openai:`           | `<base>/v1` for Chat Completions, `<base>/openai/v1` for Responses |
| Kimi, GLM, Qwen, Grok, gpt-oss, Llama | `openai:`           | `<base>/v1`                                                        |
| Gemini                                | `openai:`           | `<base>/v1`, with the temperature setting turned off               |
| Qwen3 embedding                       | `EMBEDDING=openai:` | `<base>/v1/embeddings`                                             |

Replace `<base>` with the `NEON_AI_GATEWAY_BASE_URL` value from `.env`. Other versions of a listed family may work with the same settings, so check each one with `check.py` first. To add a model, copy its ID from the model catalog, and take per-model values such as output limits from [neon.com/models.json](https://neon.com/models.json).

The Gemini model rejects the temperature value that GPT Researcher sends by default. Set `LLM_KWARGS` to `{"temperature": null}` in `.env` when a Gemini model is in any role. The other models in the table accept the default.

## Use GPT through Responses

The `openai` provider sends GPT models to Chat Completions by default. To send them to the Responses endpoint, point `OPENAI_BASE_URL` at `/openai/v1` and turn on `use_responses_api`. Use a separate env file for this run, because that base URL doesn't serve Chat Completions:

```text filename=".env.responses"
OPENAI_API_KEY=${NEON_AI_GATEWAY_TOKEN}
OPENAI_BASE_URL=${NEON_AI_GATEWAY_BASE_URL}/openai/v1
FAST_LLM=openai:gpt-5-5
SMART_LLM=openai:gpt-5-5
STRATEGIC_LLM=openai:gpt-5-5
EMBEDDING=openai:qwen3-embedding-0-6b
EMBEDDING_KWARGS='{"check_embedding_ctx_length": false}'
RETRIEVER=duckduckgo
LLM_KWARGS='{"use_responses_api": true}'
```

Run `check.py` with this file to check the connection:

```bash filename="Terminal"
uv run --env-file .env.responses python check.py
```

The `use_responses_api` setting applies to all `openai` roles in the run, so keep the Claude role out of this file. Without the setting, a GPT-6 model with tools goes to the Responses path by default, and the request fails when the base URL is `/v1`.

## Check the gateway in scripts and CI

The check doesn't need the Python package. This script reads two environment variables only, and it exits with `1` when the gateway doesn't answer with `200`. Save it as `check-gateway.sh`:

```bash filename="check-gateway.sh"
#!/usr/bin/env sh
# CI check: reads NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN from the environment only.
# Exit 0 when the gateway answers a short Chat Completions request, 1 otherwise.
set -eu
: "${NEON_AI_GATEWAY_BASE_URL:?set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?set NEON_AI_GATEWAY_TOKEN}"
status=$(curl -s -o /tmp/gateway-check.json -w '%{http_code}' \
  -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"kimi-k3","messages":[{"role":"user","content":"Reply with the word OK only."}],"max_tokens":400}')
if [ "$status" = "200" ]; then
  echo "gateway check passed (HTTP $status)"
  exit 0
fi
echo "gateway check failed (HTTP $status)"
python3 -c 'import json,sys; print(json.load(open("/tmp/gateway-check.json")).get("error",{}).get("message","")[:160])' 2>/dev/null || true
exit 1
```

In a CI job, pass the two variables from your secret store and run the script:

```bash filename="Terminal"
sh check-gateway.sh
```

Keep the values in the CI secret store, not on the command line. A job that runs `research.py` needs the same variables that `.env` holds.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `gpt-researcher` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `gpt-researcher`, use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

The `[ -n "$TOKEN" ]` check keeps the old token in `.env` if the rotation fails. Once the rotation works, the old token stops working. The gateway answers a request with the old token with `401`:

```text
HTTP 401
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To revoke a credential, run `neon credentials revoke <token-id>`. A revoked token gets the same `401` response on its next request.

</Steps>

## Usage limits

GPT Researcher retries a failed model call, with a short wait between attempts. A long report makes many model calls, so a run can reach the gateway's usage limits. Lower the `MAX_` values in `.env` to make a shorter run. The gateway also returns `429` when your [prepaid balance](/docs/ai-gateway/prepaid-credits) drops below $2.

## Troubleshooting

<details>
<summary>`Failed to get response from openai API`</summary>

GPT Researcher prints this when its retries run out. Run `check.py` again, and read the line above it. For a Gemini model, the line says `Model gemini-3.8-flash does not support the temperature parameter`. Set `LLM_KWARGS` to `{"temperature": null}` in `.env`, as described in [Choose a model](#choose-a-model).

</details>

<details>
<summary>`Parameter 'input' must be a string or a list of strings for embeddings models.`</summary>

The embeddings request sends token arrays by default. Add `EMBEDDING_KWARGS='{"check_embedding_ctx_length": false}'` to `.env`.

</details>

<details>
<summary>`OpenAIModelNotFoundError: Error code: 404`</summary>

The `openai` role sent a Responses request to a base URL that doesn't serve Responses. Set `OPENAI_BASE_URL` as described in [Use GPT through Responses](#use-gpt-through-responses).

</details>

<details>
<summary>`DNSError: ... wt.wikipedia.org ... Failed fetching sources. Resulting in empty response.`</summary>

The search service failed a Wikipedia lookup for this query, and the run still writes the report. If a run returns no sources, set `RETRIEVER=arxiv`, which searches papers and needs no key.

</details>

<details>
<summary>`invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.`</summary>

The token in `.env` was rotated or revoked, or the variable is empty. Check `NEON_AI_GATEWAY_TOKEN` in `.env`, then run `uv run --env-file .env sh check-gateway.sh`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Which report types does the package offer?">
The package's report type list also includes `resource_report`, `custom_report`, and `subtopic_report`, which this guide doesn't cover. The guide runs `research_report`, `outline_report`, and `deep`. Pass `deep` with `DEEP_RESEARCH_BREADTH`, `DEEP_RESEARCH_DEPTH`, and `DEEP_RESEARCH_CONCURRENCY` set to 1 for the smallest run. `detailed_report` isn't in the package's prompt table, so the package falls back to `research_report` and prints a warning.
</FaqItem>

<FaqItem question="Can I use a model family that isn't in the table?">
Yes, if its model ID works on the endpoint for its family. Check it with `check.py` before you rely on it in a report. Copy the ID from the model catalog.
</FaqItem>

<FaqItem question="Why does one run need a separate env file for Responses?">
The `openai` provider uses one base URL for the whole run. Chat Completions runs under `/v1`, and Responses runs under `/openai/v1`, so a run that mixes the two needs two base URLs.
</FaqItem>

</Faq>

## Next steps

- Read [AI Gateway authentication](/docs/ai-gateway/authentication) to learn how credentials are scoped.
- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [OpenAI Responses](/docs/ai-gateway/openai-responses) endpoint references.
- Read the [embeddings endpoint](/docs/ai-gateway/embeddings) reference for the embedding models.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
