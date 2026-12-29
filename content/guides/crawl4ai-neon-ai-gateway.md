---
title: Use Crawl4AI with Neon AI Gateway
subtitle: Connect Crawl4AI's LLM extraction to Neon AI Gateway's Anthropic Messages and Chat Completions endpoints, with one Neon credential, and store the extracted records in Postgres on Neon.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:25:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Crawl4AI](https://github.com/unclecode/crawl4ai) is an open source Python library for crawling web pages with a headless browser. It turns each page into clean Markdown, and it can ask a language model to pull structured data out of that Markdown. The project also includes a Docker server that exposes crawling over HTTP.

Crawl4AI sends each model request through a provider string such as `anthropic/claude-sonnet-5-5` or `openai/kimi-k3`, plus a base URL. Claude models use the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint, and the other families in this guide use the `openai/` prefix with [Chat Completions](/docs/ai-gateway/chat-completions). Point the base URL at your branch host, and each extraction call goes to the gateway.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to crawl a page to Markdown and extract records with a schema or a plain instruction. You'll also filter Markdown with a model and generate a schema that later runs without one. You'll also run the Crawl4AI Docker server with the gateway, and store the records in Postgres on Neon.

## Demo

The tabs below show Crawl4AI 0.9.7 running through the gateway on Linux.

<Tabs labels={["Crawl", "Schema extraction", "Playground"]}>

<TabItem>

**Crawl** shows a headless browser loading a Neon docs page and printing its Markdown. The script selects the `main` element and drops the navigation.

![Crawl4AI crawling a Neon docs page to Markdown](https://cdn.neonapi.io/public/guides/crawl4ai-neon-ai-gateway/crawl4ai-neon-ai-gateway-crawl.png)

</TabItem>

<TabItem>

**Schema extraction** shows Claude reading the same page and returning sections that validate as a Pydantic model.

![Crawl4AI schema extraction with Claude through Neon AI Gateway returning Pydantic sections](https://cdn.neonapi.io/public/guides/crawl4ai-neon-ai-gateway/crawl4ai-neon-ai-gateway-extract.png)

</TabItem>

<TabItem>

**Playground** shows the Crawl4AI Docker server's built-in request builder, which runs at `/playground`.

![Crawl4AI Docker server playground page](https://cdn.neonapi.io/public/guides/crawl4ai-neon-ai-gateway/crawl4ai-neon-ai-gateway-playground.png)

</TabItem>

</Tabs>

## How Crawl4AI uses the gateway

Your script starts a headless browser, loads the page, and converts the page to Markdown on your machine. For an extraction, Crawl4AI sends the Markdown and your schema or instruction to the model. The gateway forwards each request to the provider and returns the model's JSON, which Crawl4AI parses into records. The browser and the page parsing stay on your machine, but the page text goes to the model in each request.

<InlineSvg src="/docs/guides/crawl4ai-neon-ai-gateway/crawl4ai-neon-ai-gateway-flow.svg" title="Flow diagram of Crawl4AI sending extraction requests through Neon AI Gateway to the Anthropic Messages and Chat Completions endpoints" />

## Prerequisites

You need Python 3.12 or later with [uv](https://docs.astral.sh/uv/), a Neon account with AI Gateway prepaid credits, and the Neon CLI. On Linux, the browser also needs system libraries, which the install step covers.

```bash filename="Terminal"
npm i -g neon@latest
```

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir crawl4ai-neon && cd crawl4ai-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name crawl4ai --region-id aws-us-east-2
```

`neon link` creates a `.neon` file, so the following commands know which project and branch to use. The scripts in this guide read `.env`, so you can leave the `.env.local` file that `neon link` writes alone.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file, and `chmod` makes the file readable by your user only:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`, with no `/v1` at the end. Crawl4AI needs `/v1` for Chat Completions and `/anthropic` for Claude, so the scripts add the path themselves.

## Create a credential for Crawl4AI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `crawl4ai` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name crawl4ai -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for Crawl4AI without affecting the `Default AI gateway credential` that new projects get.

## Install Crawl4AI

Create the project file with uv, then add the packages. `psycopg` is used only by the Postgres step, and Pydantic is used by the schema examples:

```bash filename="Terminal"
uv init --app --bare
uv add crawl4ai pydantic "psycopg[binary]"
```

On Debian or Ubuntu, the browser needs `libatomic1` before the setup runs. Install it, then run the setup, which downloads the Chromium build that Crawl4AI uses:

```bash filename="Terminal"
sudo apt-get install -y libatomic1
uv run crawl4ai-setup
uv run crawl4ai-doctor
```

The doctor command loads a page and reports whether the browser works. If the browser still doesn't start, the setup prints a `patchright install-deps` command for the remaining system libraries. The `libatomic1` line applies to Linux only.

## Connect Crawl4AI to the gateway

Crawl4AI reads the model settings from an `LLMConfig` object. The script below builds one from the two gateway variables. The `provider` string names the model in the form `<prefix>/<model-id>`, and `base_url` is the endpoint path for that family.

```python filename="neon_llm.py"
import os

from crawl4ai import LLMConfig

PAGE_URL = "https://neon.com/docs/introduction/branching"


def gateway_llm_config(provider: str, path: str = "/v1") -> LLMConfig:
    """Build an LLMConfig that sends requests to the Neon AI Gateway."""
    return LLMConfig(
        provider=provider,
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}{path}",
        api_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    )
```

The helper takes two arguments. `anthropic/` with `/anthropic` sends Claude requests to the Anthropic Messages endpoint, which adds `/v1/messages` to the path. `openai/` with `/v1` sends the other families to Chat Completions. The `openai/` prefix sets the request format here, and the model ID after it is a gateway model ID.

## Check the connection

Crawl the page without a model first. This step checks the browser and the Markdown before any model is involved:

```python filename="crawl_basic.py"
import asyncio

from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig


async def main() -> None:
    browser_config = BrowserConfig(headless=True, verbose=False)
    run_config = CrawlerRunConfig(
        css_selector="main",
        excluded_tags=["nav", "header", "footer", "aside"],
    )
    url = "https://neon.com/docs/introduction/branching"

    async with AsyncWebCrawler(config=browser_config) as crawler:
        result = await crawler.arun(url=url, config=run_config)

    print("success:", result.success)
    print(result.markdown.raw_markdown[:600])


asyncio.run(main())
```

The `css_selector` option limits the output to the `main` element, and `excluded_tags` removes the navigation, header, footer, and sidebar. Run the script with:

```bash filename="Terminal"
uv run python crawl_basic.py
```

The first line is `success: True`, and the Markdown follows. Its opening lines look like this:

```text
success: True
[](https://neon.com/docs)/[Postgres](https://neon.com/docs/postgres/overview)/About branching
# Branching
Branch your data the same way you branch your code
```

The Markdown is what a model receives in an extraction. Each model step below sends this kind of text to the model with a schema or an instruction.

## Choose a model

These model families work with Crawl4AI's extraction through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                          | Provider prefix | Base path    | Endpoint           |
| ----------------------------------------------- | --------------- | ------------ | ------------------ |
| Claude                                          | `anthropic/`    | `/anthropic` | Anthropic Messages |
| GPT, Gemini, Kimi, GLM, Qwen, Grok, and gpt-oss | `openai/`       | `/v1`        | Chat Completions   |

To use another model, change the provider string to `<prefix>/<model-id>` and keep the base path for its family. Take `max_tokens` and context limits from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `crawl4ai` token ID in the output of `neon credentials list`. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

A script that still holds the old token prints `FAIL` with an authentication error on its next model call. The message from a revoked token looks like this:

```text
litellm.AuthenticationError: AuthenticationError: OpenAIException - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop Crawl4AI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Crawl4AI](#create-a-credential-for-crawl4ai).

</Steps>

## Extract records into a Pydantic model

Schema extraction asks the model to return one JSON object per item that matches your schema. The schema here comes from a Pydantic class, so the records you get back are typed objects in your code. The example asks for the sections of the page, one object for each heading:

```python filename="extract_schema.py"
import asyncio
import json
import sys

from crawl4ai import (
    AsyncWebCrawler,
    BrowserConfig,
    CrawlerRunConfig,
    LLMExtractionStrategy,
)
from pydantic import BaseModel, Field

from neon_llm import PAGE_URL, gateway_llm_config


class Section(BaseModel):
    heading: str = Field(description="The heading text of the section")
    summary: str = Field(description="One sentence that says what the section covers")


async def main() -> None:
    provider, path = sys.argv[1], sys.argv[2]
    strategy = LLMExtractionStrategy(
        llm_config=gateway_llm_config(provider, path),
        schema=Section.model_json_schema(),
        extraction_type="schema",
        instruction="Extract each section of the page as one object.",
        apply_chunking=False,
    )
    run_config = CrawlerRunConfig(
        css_selector="main",
        excluded_tags=["nav", "header", "footer", "aside"],
        extraction_strategy=strategy,
    )
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=PAGE_URL, config=run_config)

    items = json.loads(result.extracted_content)
    errors = [item["content"] for item in items if item.get("error")]
    if errors or not items:
        print("FAIL", provider, errors[0] if errors else result.error_message)
        return
    sections = [Section.model_validate(item) for item in items]
    print("PASS", provider, len(sections), "sections")
    for section in sections[:2]:
        print(repr(section))


asyncio.run(main())
```

`model_json_schema()` turns the Pydantic class into the schema that Crawl4AI sends with the page. `Section.model_validate` then checks each returned object against the same class. The script prints `FAIL` with the error text when a call fails, because Crawl4AI returns errors as items in the result rather than raising them. Run it with a Claude model:

```bash filename="Terminal"
uv run --env-file .env python extract_schema.py anthropic/claude-sonnet-5-5 /anthropic
```

The first line is `PASS anthropic/claude-sonnet-5-5` followed by the number of sections, and the next lines show two `Section` objects. The same script works with a Chat Completions model, so run it with `openai/kimi-k3 /v1` to check that path.

## Extract records with an instruction only

Without a schema, Crawl4AI asks the model to answer a plain instruction and returns blocks of text with tags. Use this when you want a summary or a list and don't need fixed fields:

```python filename="extract_instruction.py"
import asyncio
import json
import sys

from crawl4ai import (
    AsyncWebCrawler,
    BrowserConfig,
    CrawlerRunConfig,
    LLMExtractionStrategy,
)

from neon_llm import PAGE_URL, gateway_llm_config


async def main() -> None:
    provider, path = sys.argv[1], sys.argv[2]
    strategy = LLMExtractionStrategy(
        llm_config=gateway_llm_config(provider, path),
        instruction="List the use cases for branching that the page describes. Give each one a short name.",
        extraction_type="block",
    )
    run_config = CrawlerRunConfig(
        css_selector="main",
        excluded_tags=["nav", "header", "footer", "aside"],
        extraction_strategy=strategy,
    )
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=PAGE_URL, config=run_config)

    items = json.loads(result.extracted_content or "[]")
    errors = [item["content"] for item in items if item.get("error")]
    if errors or not items:
        print("FAIL", provider, errors[0] if errors else result.error_message)
        return
    blocks = items
    print("PASS", provider, len(blocks), "blocks")
    print(json.dumps(blocks[:2], indent=2))


asyncio.run(main())
```

Each block holds the `index`, the `tags` the model chose, and the `content` it kept. The shape is not fixed, so check the tags before you rely on them in code. Run it with:

```bash filename="Terminal"
uv run --env-file .env python extract_instruction.py openai/kimi-k3 /v1
```

## Filter the Markdown with a model

`LLMContentFilter` gives the model the page and an instruction, and keeps only the text that the model marks as relevant. The filtered text goes to `fit_markdown`, and the full text stays in `raw_markdown`. This is useful before you send a page to a second model, because the second call gets less text:

```python filename="content_filter.py"
import asyncio

from crawl4ai import (
    AsyncWebCrawler,
    BrowserConfig,
    CrawlerRunConfig,
    DefaultMarkdownGenerator,
    LLMContentFilter,
)

from neon_llm import PAGE_URL, gateway_llm_config


async def main() -> None:
    content_filter = LLMContentFilter(
        llm_config=gateway_llm_config("anthropic/claude-sonnet-5-5", "/anthropic"),
        instruction="Keep only the text that explains what a branch is and how it is used. Drop navigation and marketing text.",
    )
    run_config = CrawlerRunConfig(
        css_selector="main",
        excluded_tags=["nav", "header", "footer", "aside"],
        markdown_generator=DefaultMarkdownGenerator(content_filter=content_filter),
    )
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=PAGE_URL, config=run_config)

    print(result.markdown.fit_markdown[:800])


asyncio.run(main())
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python content_filter.py
```

The output is a shorter version of the page that keeps the section about what a branch is.

## Generate a schema once, then extract without a model

A CSS schema describes where each field sits in the page, such as the `h2` for a title and the `a` for a link. Crawl4AI can ask a model to write that schema once, and then the same schema extracts records with no model call. Use this when the pages you crawl share one layout, such as a list of cards or a table.

The generator call below reads the guides index page and asks the model for a schema that describes one guide card. It saves the schema to `schema.json`:

```python filename="generate_schema.py"
import asyncio
import json
import sys

from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig, JsonCssExtractionStrategy

from neon_llm import gateway_llm_config

LIST_PAGE_URL = "https://neon.com/guides"


async def main() -> None:
    provider, path = sys.argv[1], sys.argv[2]
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=LIST_PAGE_URL, config=CrawlerRunConfig(css_selector="main"))

    schema = JsonCssExtractionStrategy.generate_schema(
        html=result.html,
        schema_type="CSS",
        query="Each guide card, with the guide title and its link",
        llm_config=gateway_llm_config(provider, path),
    )
    with open("schema.json", "w", encoding="utf-8") as handle:
        json.dump(schema, handle, indent=2)
    print("PASS", provider, "schema written to schema.json")
    print(json.dumps(schema, indent=2)[:1200])


asyncio.run(main())
```

Run it once with a model:

```bash filename="Terminal"
uv run --env-file .env python generate_schema.py anthropic/claude-haiku-5-5 /anthropic
```

The schema holds a `baseSelector` for each card and one field per value. You can open `schema.json` and edit the selector directly if a field comes back empty.

The extraction below loads the saved schema. It needs no gateway variables, so the file doesn't read `.env`:

```python filename="extract_css.py"
import asyncio
import json

from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig, JsonCssExtractionStrategy

LIST_PAGE_URL = "https://neon.com/guides"


async def main() -> None:
    with open("schema.json", encoding="utf-8") as handle:
        schema = json.load(handle)

    run_config = CrawlerRunConfig(
        css_selector="main",
        extraction_strategy=JsonCssExtractionStrategy(schema),
    )
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=LIST_PAGE_URL, config=run_config)

    records = json.loads(result.extracted_content)
    print("PASS", len(records), "records")
    print(json.dumps(records[:2], indent=2))


asyncio.run(main())
```

Run it with:

```bash filename="Terminal"
uv run python extract_css.py
```

The schema costs a model call once, when you generate it. A schema breaks when the site changes its layout, so regenerate it when the records start to come back empty.

## Run the Crawl4AI Docker server

The official Docker image runs the same crawler behind an HTTP API. The server reads its model settings from environment variables. It needs a token of its own, which callers send in an `Authorization` header, so set one. The file below holds that token, the Kimi model, and the gateway base URL and credential, with the credential written under the name the OpenAI client expects:

```bash filename="Terminal"
{
  printf 'CRAWL4AI_API_TOKEN=%s\n' "$(openssl rand -hex 32)"
  printf 'LLM_PROVIDER=openai/kimi-k3\n'
  grep '^NEON_AI_GATEWAY_BASE_URL=' .env | sed 's/^NEON_AI_GATEWAY_BASE_URL=/OPENAI_BASE_URL=/; s#$#/v1#'
  grep '^NEON_AI_GATEWAY_TOKEN=' .env | sed 's/^NEON_AI_GATEWAY_TOKEN=/OPENAI_API_KEY=/'
} > server.env
chmod 600 server.env
```

The server sends requests to the base URL that `OPENAI_BASE_URL` sets, with the key from `OPENAI_API_KEY`. Start the container with the file, and bind the port to your own machine only:

```bash filename="Terminal"
docker run -d --name crawl4ai --init --shm-size=1g -p 127.0.0.1:11235:11235 --env-file server.env unclecode/crawl4ai:0.9.7
```

Check that the server is up with the health route, which doesn't need the token:

```bash filename="Terminal"
curl -s http://127.0.0.1:11235/health
```

The other routes need the token. Write it to a header file, so it stays off the command line:

```bash filename="Terminal"
{ printf 'Authorization: Bearer '; grep '^CRAWL4AI_API_TOKEN=' server.env | cut -d= -f2-; } > auth.header
chmod 600 auth.header
```

For an LLM step, call `/md` with `f` set to `llm`. The server builds the model call on its side. The request sends the page and your question, and the model answers from the page text:

```bash filename="Terminal"
curl -s -X POST http://127.0.0.1:11235/md -H @auth.header -H "Content-Type: application/json" \
  -d '{"url": "https://neon.com/docs/introduction/branching", "f": "llm", "q": "In two sentences, what is a Neon branch?"}'
```

The JSON reply has a `markdown` field with the model's answer and a `success` field set to `true`. The server sends this call to the gateway as a Chat Completions request for `openai/kimi-k3`.

For extraction without a model, send the schema from the previous step to `/crawl`. The request body wraps `schema.json` in the form the server expects, and the server returns the records in `extracted_content`. Save this script in the project folder and run it once to write the body:

```python filename="build_crawl_request.py"
import json

schema = json.load(open("schema.json", encoding="utf-8"))
body = {
    "urls": ["https://neon.com/guides"],
    "crawler_config": {
        "type": "CrawlerRunConfig",
        "params": {
            "css_selector": "main",
            "extraction_strategy": {
                "type": "JsonCssExtractionStrategy",
                "params": {"schema": {"type": "dict", "value": schema}},
            },
        },
    },
}
json.dump(body, open("crawl-css.json", "w", encoding="utf-8"))
```

```bash filename="Terminal"
uv run python build_crawl_request.py
curl -s -X POST http://127.0.0.1:11235/crawl -H @auth.header -H "Content-Type: application/json" --data-binary @crawl-css.json
```

The `/crawl` route rejects an `LLMExtractionStrategy` in the request body, because the server doesn't let request bodies set up model connections. Use `/md` for the model step, as shown above.

To try requests in a browser, open `http://127.0.0.1:11235/playground`. Paste the token from `server.env` into the **API token** box at the top right. The playground builds the JSON for each route, and it shows the Python and cURL versions of the same request.

## Store extracted records in Postgres on Neon

Store the records in a table on your Neon project so other programs can query them. Pull the connection string into `.env`, which adds `DATABASE_URL` and keeps the gateway variables:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
```

The script below runs the Claude extraction again, validates each section, and inserts the rows into a table called `crawl4ai_sections`, which it creates on the first run:

```python filename="store_sections.py"
import asyncio
import json
import os
import sys

import psycopg
from crawl4ai import (
    AsyncWebCrawler,
    BrowserConfig,
    CrawlerRunConfig,
    LLMExtractionStrategy,
)
from pydantic import BaseModel, Field

from neon_llm import PAGE_URL, gateway_llm_config


class Section(BaseModel):
    heading: str = Field(description="The heading text of the section")
    summary: str = Field(description="One sentence that says what the section covers")


async def extract_sections(provider: str, path: str) -> list[Section]:
    strategy = LLMExtractionStrategy(
        llm_config=gateway_llm_config(provider, path),
        schema=Section.model_json_schema(),
        extraction_type="schema",
        instruction="Extract each section of the page as one object.",
        apply_chunking=False,
    )
    run_config = CrawlerRunConfig(
        css_selector="main",
        excluded_tags=["nav", "header", "footer", "aside"],
        extraction_strategy=strategy,
    )
    async with AsyncWebCrawler(config=BrowserConfig(headless=True, verbose=False)) as crawler:
        result = await crawler.arun(url=PAGE_URL, config=run_config)
    items = json.loads(result.extracted_content or "[]")
    errors = [item["content"] for item in items if item.get("error")]
    if errors or not items:
        raise SystemExit(f"FAIL {provider}: {errors[0] if errors else result.error_message}")
    return [Section.model_validate(item) for item in items]


def save(sections: list[Section]) -> int:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS crawl4ai_sections (
                id bigserial PRIMARY KEY,
                url text NOT NULL,
                heading text NOT NULL,
                summary text NOT NULL,
                extracted_at timestamptz NOT NULL DEFAULT now()
            )
            """
        )
        cur.executemany(
            "INSERT INTO crawl4ai_sections (url, heading, summary) VALUES (%s, %s, %s)",
            [(PAGE_URL, s.heading, s.summary) for s in sections],
        )
    return len(sections)


async def main() -> None:
    provider, path = sys.argv[1], sys.argv[2]
    sections = await extract_sections(provider, path)
    print("saved", save(sections), "rows from", provider)


asyncio.run(main())
```

Run it, then read the rows with a query that can't change data. The query script opens the connection as read-only and prints the newest five rows:

```python filename="query_sections.py"
import os

import psycopg

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    conn.read_only = True
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT heading, left(summary, 60) AS summary, extracted_at
            FROM crawl4ai_sections
            ORDER BY id DESC
            LIMIT 5
            """
        )
        for heading, summary, extracted_at in cur.fetchall():
            print(f"{extracted_at:%Y-%m-%d %H:%M}  {heading}  |  {summary}")
```

```bash filename="Terminal"
uv run --env-file .env python store_sections.py anthropic/claude-sonnet-5-5 /anthropic
uv run --env-file .env python query_sections.py
```

Each row has the heading, the start of its summary, and the time it was saved. The `read_only` flag makes Postgres reject any write from that connection, so the query script can't change the table.

## Run Crawl4AI in scripts and CI

A CI job doesn't need a `.env` file. Set the two gateway variables in the job's secret store, and the scripts read them from the environment. A CI job can run the same command directly with `uv run python extract_schema.py ...` from the project folder. The `run-extract.sh` script runs one extraction with no `.env` file:

```bash filename="ci/run-extract.sh"
#!/bin/sh
uv run python extract_schema.py anthropic/claude-haiku-5-5 /anthropic
```

With a valid token, the script prints the `PASS` line. With a revoked or mistyped token, it prints `FAIL` and the error, and the job should exit with a non-zero code. The script above exits with `0` either way, so add a check on the `PASS` line if your CI system needs a failing exit code.

## Usage limits

Crawl4AI sends one model request for each chunk of a long page, and a long page can split into several chunks. Set `apply_chunking=False`, as the examples do, to send the page in one request when the page fits the model's context window. A long crawl with a model step uses the same prepaid balance as any other request.

The gateway returns `429` when a limit applies to your credential. `LLMConfig` accepts `backoff_max_attempts` and `backoff_base_delay`, which set how many times Crawl4AI retries a failed request and how long it waits between tries. Set them when you run many pages in one job.

## Troubleshooting

The browser needs `libatomic1` on Linux. If the doctor fails with a loader error, install `libatomic1`, then run the setup again:

<details>
<summary>`.../driver/node: error while loading shared libraries: libatomic.so.1: cannot open shared object file: No such file or directory`</summary>

Install the library with `sudo apt-get install -y libatomic1`, then run `uv run crawl4ai-doctor` again.

</details>

A rotated or revoked token makes model calls fail, and the script prints `FAIL` with the error:

<details>
<summary>`litellm.AuthenticationError: AuthenticationError: OpenAIException - invalid or missing credential`</summary>

Check the token ID with `neon credentials list`. A revoked credential and a rotated token that did not reach `.env` give the same message. Rotate the credential again, or revoke it and use the steps above.

</details>

Crawl4AI prints a notice about Crawl4AI Cloud in some runs. The library and the Docker server run without an account, and the notice doesn't affect the output. Set `CRAWL4AI_NO_CLOUD_NOTICE=1` to hide it.

## Frequently asked questions

<Faq>

<FaqItem question="Do I need a Crawl4AI Cloud account?">
No. The library and the Docker server run without an account. Crawl4AI Cloud is a separate hosted service, and this guide doesn't use it.
</FaqItem>

<FaqItem question="Which endpoint does the model step use in the Docker server?">
The `/md` route with `f` set to `llm` sends a Chat Completions request for the model in `LLM_PROVIDER`. The `/crawl` route runs schema extraction without a model.
</FaqItem>

<FaqItem question="What does the gateway see from my pages?">
Each model request contains the page text, your schema or instruction, and the model's reply goes back to Crawl4AI. Don't send pages that contain data you can't share with the model provider.
</FaqItem>

<FaqItem question="Why generate a schema and then extract without a model?">
Generating a schema takes a model call. Extracting with the saved schema doesn't call a model. Use the generated schema while the page layout stays the same, and regenerate it when the records come back empty.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [chat completions](/docs/ai-gateway/chat-completions) and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references for the request formats this guide uses.
- Read the [Crawl4AI documentation](https://docs.crawl4ai.com/) for more extraction strategies and browser options.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
