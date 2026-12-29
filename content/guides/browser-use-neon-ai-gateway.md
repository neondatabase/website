---
title: Use Browser Use with Neon AI Gateway
subtitle: Connect Browser Use's Python agent to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:15:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Browser Use](https://github.com/browser-use/browser-use) is a Python library for browser agents. The model writes short Python cells that control a Chromium browser, and you can register your own functions as tools next to those cells. Its `ChatOpenAI` class takes a `base_url`, so it can send Chat Completions requests to the gateway. `ChatAnthropic` and `ChatGoogle` take no base URL in version 1.0.12, so for Claude and Gemini you pass a Pydantic AI model whose provider has the gateway URL.

Each model family uses the endpoint that suits it. Kimi, GLM, and Grok go through Chat Completions at `/v1`, GPT through OpenAI Responses at `/openai/v1`, Claude through Anthropic Messages at `/anthropic`, and Gemini through `/gemini/v1beta`. Your script picks the endpoint from the model you choose.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run a browser agent through the gateway and read the steps it takes. You'll also turn vision on and off, give the agent a custom tool, get structured output, save each run to Postgres on Neon, and turn off telemetry.

## Demo

The tabs below show Browser Use 1.0.12 running through the gateway on Linux, in a Docker container with Debian's Chromium.

<Tabs labels={["Session", "Browser view"]}>

<TabItem>

**Session** shows the agent opening a Neon docs page, reading the first heading with a JavaScript call, and printing the answer.

![Browser Use agent steps and final answer through Neon AI Gateway](https://cdn.neonapi.io/public/guides/browser-use-neon-ai-gateway/browser-use-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Browser view** shows the page as the browser rendered it. The agent took this screenshot with `screenshot()` during a run with vision on.

![Neon docs page in the headless Chromium that Browser Use controls](https://cdn.neonapi.io/public/guides/browser-use-neon-ai-gateway/browser-use-neon-ai-gateway-browser.jpg)

</TabItem>

</Tabs>

## How Browser Use uses the gateway

Your script creates a model object that holds the gateway base URL and the token from the environment. It passes that object to an `Agent` with a task. On each step, Browser Use sends the conversation and the tool definitions to the endpoint. The model answers with a Python cell or a call to a tool, and Browser Use runs the cell in a Python session that controls Chromium through the DevTools protocol. It sends the output back in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/browser-use-neon-ai-gateway/browser-use-neon-ai-gateway-flow.svg" title="Flow diagram of Browser Use sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, Chat Completions, and Gemini endpoints" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. Use Python 3.12 or a later 3.x release.
- Chromium installed and on your PATH. The scripts start it with `Browser("chromium")`.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir browser-use-neon && cd browser-use-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name browser-use --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. It also writes a `.env.local` file with the project's variables. The scripts in this guide read `.env`, so you can leave `.env.local` alone.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to a `.env` file, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The scripts add the endpoint path to it, so the base URL has no `/v1` at the end.

## Create a credential for Browser Use

A Neon AI Gateway credential is a bearer token with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `browser-use` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name browser-use -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for Browser Use without touching the `Default AI gateway credential` that new projects get.

## Install Browser Use

Create the project file with uv, then add the library and the Postgres driver that the storage step uses:

```bash filename="Terminal"
uv init --app --bare
uv add browser-use "psycopg[binary]"
```

The package is `browser-use`, and the code imports it as `browser_use`. Every script in this guide runs with `uv run --env-file .env python <file>`. The `--env-file` flag loads the two gateway variables into the process, so the scripts read them with `os.environ`, and no key appears in the code.

## Connect Browser Use to the gateway

Browser Use's default `Browser()` starts a Browser Use Cloud browser. The scripts below use `Browser("chromium", headless=True)` instead, so the browser runs on your machine.

The model needs a different class for each family. Save this file as `common.py`. It builds the model for one family, and each script calls it with the family name and a model ID:

```python filename="common.py"
import os

from browser_use import Browser


def gateway():
    base = os.environ["NEON_AI_GATEWAY_BASE_URL"].rstrip("/")
    token = os.environ["NEON_AI_GATEWAY_TOKEN"]
    return base, token


def local_browser():
    return Browser("chromium", headless=True)


def build_llm(family: str, model: str):
    base, token = gateway()
    if family == "openai-chat":
        from browser_use import ChatOpenAI

        return ChatOpenAI(model=model, base_url=f"{base}/v1", api_key=token)
    if family == "openai-responses":
        from pydantic_ai.models.openai import OpenAIResponsesModel
        from pydantic_ai.providers.openai import OpenAIProvider

        return OpenAIResponsesModel(model, provider=OpenAIProvider(base_url=f"{base}/openai/v1", api_key=token))
    if family == "anthropic":
        from pydantic_ai.models.anthropic import AnthropicModel
        from pydantic_ai.providers.anthropic import AnthropicProvider

        return AnthropicModel(model, provider=AnthropicProvider(base_url=f"{base}/anthropic", api_key=token))
    if family == "gemini":
        from google import genai
        from google.genai import types
        from pydantic_ai.models.google import GoogleModel
        from pydantic_ai.providers.google import GoogleProvider

        client = genai.Client(
            api_key="unused",
            http_options=types.HttpOptions(
                base_url=f"{base}/gemini",
                api_version="v1beta",
                headers={"Authorization": f"Bearer {token}"},
            ),
        )
        return GoogleModel(model, provider=GoogleProvider(client=client))
    raise SystemExit(f"unknown family {family}")
```

The `openai-chat` branch uses `ChatOpenAI`, the class Browser Use provides for OpenAI-compatible servers. The other branches build Pydantic AI models. The Gemini branch sends the token as a bearer header because the gateway doesn't accept the `x-goog-api-key` header that the Google client sends.

## Check the connection

Save this file as `browse.py`. It opens a page in the local browser, lets the model read it, and prints the answer. The family and the model come from environment variables so the same file runs against each endpoint:

```python filename="browse.py"
import os

from browser_use import Agent

from common import build_llm, local_browser

family = os.environ.get("FAMILY", "openai-chat")
model = os.environ.get("MODEL", "kimi-k3")
vision = os.environ.get("VISION", "1") == "1"
task = os.environ.get(
    "TASK",
    "Open https://neon.com/docs/introduction and tell me the text of the first heading on the page.",
)

agent = Agent(
    task=task,
    llm=build_llm(family, model),
    browser=local_browser(),
    judge=False,
    workspace=os.environ.get("WORKSPACE"),
    **({} if vision else {"use_vision": False}),
)
result = agent.run_sync(max_steps=8)
print("STATUS:", result.status, "| steps:", result.number_of_steps(), "| errors:", result.errors())
print("FINAL:", result.final_result())
```

Run it with Kimi K3 through Chat Completions:

```bash filename="Terminal"
uv run --env-file .env python browse.py
```

```text
STATUS: completed | steps: 3 | errors: []
FINAL: The first heading on the page is an H1 with the text: "Neon Docs"
```

The `STATUS` line tells you whether the run finished, and the `errors` list holds any error the agent hit. `FINAL` is the text the model returned when it called `finish`. To try another family, set `FAMILY` and `MODEL`, for example `FAMILY=anthropic MODEL=claude-sonnet-5-5 uv run --env-file .env python browse.py`.

The agent also logs one line for each step to standard error. A step line shows the Python cell or tool the model called:

```text
INFO     [browser_use.agent.loop] step 1: new_tab("https://neon.com/docs/introduction")
INFO     [browser_use.agent.loop] step 2: js("""(() => { ... })()""")
```

The first step opens the page in a new tab. The next steps read the page, and the model stops when it calls `finish` with the answer.

To see the credential on the Neon side, run `neon credentials list`. The output includes the default credential and the one you made:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               browser-use                        user            ai_gateway:invoke            2026-12-28T14:20:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models              | Class                                        | Example model       | Endpoint           |
| ------------------- | -------------------------------------------- | ------------------- | ------------------ |
| Claude              | `AnthropicModel` with `AnthropicProvider`    | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                 | `OpenAIResponsesModel` with `OpenAIProvider` | `gpt-5-5`           | OpenAI Responses   |
| Gemini              | `GoogleModel` with a `genai` client          | `gemini-3-8-flash`  | Gemini             |
| Kimi, GLM, and Grok | `ChatOpenAI`                                 | `kimi-k3`           | Chat Completions   |

To use another model, change the `MODEL` value to its ID in the catalog, and keep the family for its provider. Take context and output limits from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `browser-use` token ID in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `browser-use`, use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

A run that still holds the old token fails on its first model request with this error:

```text
ModelAuthenticationError: status_code: 401, model_name: kimi-k3, body: {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication', 'recovery_url': 'https://neon.com/docs/ai-gateway/authentication'}
```

The message is the same for a revoked credential, so check the token ID when a run fails this way. To stop Browser Use from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Browser Use](#create-a-credential-for-browser-use).

</Steps>

## Turn vision on or off

Browser Use sends screenshots to the model when the agent calls `screenshot()` and vision is on. Vision is on by default. Set `use_vision=False` on the `Agent` to keep images out of the model's requests. The `browse.py` script reads a `VISION` variable for this, so you can compare the two modes:

```bash filename="Terminal"
VISION=0 uv run --env-file .env python browse.py
```

With vision on, a request made after a `screenshot()` call carries the image that the Claude, GPT on Responses, Gemini, and Kimi families accept. GLM 5.3 rejects that request, so run GLM with vision off. Grok 4.7 is text-only in the [model catalog](https://neon.com/models.json), so run it with vision off too.

With vision off, the requests carry no image. The screenshot is still saved in the workspace, though, and the agent can open that file in a Python cell. In the final re-run, Kimi K3 and GLM 5.3 both read the pixel values from the saved file. Don't rely on vision off to hide page content from the agent.

## Give the agent a tool

A tool is a Python function that the model can call next to the browser cells. You register it with `Tools` and the `@tools.action` decorator. Browser Use sends the description in the decorator to the model and checks that the function name matches `[a-zA-Z0-9_-]{1,64}`. The function runs in your process and returns a value to the model.

Save this file as `tools_primes.py`. It opens a page, then calls a function that returns the first prime numbers:

```python filename="tools_primes.py"
import os

from browser_use import Agent, Tools

from common import build_llm, local_browser

tools = Tools()


@tools.action("Return the first N prime numbers, starting at 2, as a list of integers")
def first_primes(count: int) -> list[int]:
    print(f"TOOL first_primes(count={count}) called", flush=True)
    primes: list[int] = []
    candidate = 2
    while len(primes) < count:
        if all(candidate % p for p in primes if p * p <= candidate):
            primes.append(candidate)
        candidate += 1
    return primes


family = os.environ.get("FAMILY", "openai-chat")
model = os.environ.get("MODEL", "kimi-k3")
task = (
    "Open https://example.com and read the page title. Then call the first_primes action "
    "with count 10. Reply with the page title and the list of primes."
)
agent = Agent(task=task, llm=build_llm(family, model), browser=local_browser(), tools=tools, judge=False)
result = agent.run_sync(max_steps=8)
print("STATUS:", result.status, "| steps:", result.number_of_steps(), "| errors:", result.errors())
print("FINAL:", result.final_result())
```

```bash filename="Terminal"
uv run --env-file .env python tools_primes.py
```

The `TOOL first_primes(count=10) called` line comes from your function, so it proves the model made the call. Browser Use logs browser cells as steps, but it doesn't log tool calls, so the print line is the check. The families in the model table make the call.

## Get structured output

Pass a Pydantic model as `output_model_schema`, and the agent's final answer fills that model. Browser Use asks the model to fill the schema, then returns the filled object. Save this file as `structured.py`:

```python filename="structured.py"
import os

from pydantic import BaseModel, Field

from browser_use import Agent

from common import build_llm, local_browser


class PageFacts(BaseModel):
    title: str = Field(description="The page title from the browser tab")
    first_heading: str = Field(description="The text of the first heading on the page")
    link_count: int = Field(description="How many links the page has")


family = os.environ.get("FAMILY", "openai-chat")
model = os.environ.get("MODEL", "kimi-k3")
agent = Agent(
    task="Open https://neon.com/docs/introduction and fill in the PageFacts fields for that page.",
    llm=build_llm(family, model),
    browser=local_browser(),
    output_model_schema=PageFacts,
    judge=False,
)
result = agent.run_sync(max_steps=8)
print("STATUS:", result.status, "| steps:", result.number_of_steps(), "| errors:", result.errors())
print("STRUCTURED:", repr(result.structured_output))
```

```bash filename="Terminal"
uv run --env-file .env python structured.py
```

```text
STRUCTURED: PageFacts(title='Neon documentation - Neon Docs', first_heading='Neon Docs', link_count=221)
```

`result.structured_output` returns the object, so your code reads `.title` and `.first_heading` instead of parsing text. The Kimi, Claude, and GPT families fill the model in this example.

## Save each run to Postgres on Neon

Each run's transcript holds the tool calls the model made. The script below saves the task, the final answer, and the tool calls to a table in Postgres on Neon. It reads the connection string from `.env`, so the database and the gateway use the same project.

Pull the connection string into `.env`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
```

Save this file as `save_run.py`. It runs one task, creates the `browser_runs` table if it doesn't exist, inserts the run, and prints the five newest rows:

```python filename="save_run.py"
import json
import os

import psycopg
from pydantic_ai.messages import ModelResponse, ToolCallPart

from browser_use import Agent

from common import build_llm, local_browser

family = os.environ.get("FAMILY", "openai-chat")
model = os.environ.get("MODEL", "kimi-k3")
task = os.environ.get(
    "TASK", "Open https://neon.com/docs/introduction and tell me the text of the first heading on the page."
)

agent = Agent(task=task, llm=build_llm(family, model), browser=local_browser(), judge=False)
result = agent.run_sync(max_steps=8)

steps = []
for message in result.messages:
    if isinstance(message, ModelResponse):
        for part in message.parts:
            if isinstance(part, ToolCallPart):
                steps.append({"tool": part.tool_name, "args": part.args_as_dict()})

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS browser_runs (
                id bigserial PRIMARY KEY,
                created_at timestamptz NOT NULL DEFAULT now(),
                family text NOT NULL,
                model text NOT NULL,
                task text NOT NULL,
                status text NOT NULL,
                final_answer text,
                steps jsonb NOT NULL
            )
            """
        )
        cur.execute(
            "INSERT INTO browser_runs (family, model, task, status, final_answer, steps) "
            "VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
            (family, model, task, result.status, result.final_result(), json.dumps(steps, default=str)),
        )
        run_id = cur.fetchone()[0]
        print("SAVED run id", run_id, "| steps saved", len(steps), "| status", result.status)
        cur.execute(
            "SELECT id, model, status, left(final_answer, 60) AS answer "
            "FROM browser_runs ORDER BY id DESC LIMIT 5"
        )
        for row in cur.fetchall():
            print("ROW", row)
```

```bash filename="Terminal"
uv run --env-file .env python save_run.py
```

```text
SAVED run id 1 | steps saved 2 | status completed
ROW (1, 'gpt-5-5', 'completed', 'Neon Docs')
```

The `steps` column holds one JSON object per tool call, including the tool name and its arguments.

## Turn off telemetry

Browser Use sends anonymous usage events by default. Set `ANONYMIZED_TELEMETRY=false` to turn that off. According to the library's source, with the variable set, no telemetry thread starts, no network connection opens, and no telemetry file is written.

Add the variable to `.env`:

```bash filename="Terminal"
echo "ANONYMIZED_TELEMETRY=false" >> .env
```

To check the setting, run `browser-use telemetry status` with the variable set. The output reports `"enabled": false` and `"disabled_by_env": true`, and the install ID is `null`.

## Run Browser Use in scripts and CI

A CI job doesn't need a `.env` file. It can pass the two gateway variables as environment variables. The script below runs one task with Kimi K3 and exits with a non-zero code when the run doesn't finish. Save it as `ci_check.py`:

```python filename="ci_check.py"
import os
import sys

from browser_use import Agent, ChatOpenAI

from common import local_browser

base_url = os.environ["NEON_AI_GATEWAY_BASE_URL"].rstrip("/")
agent = Agent(
    task="Open https://example.com and reply with the page title.",
    llm=ChatOpenAI(model="kimi-k3", base_url=f"{base_url}/v1", api_key=os.environ["NEON_AI_GATEWAY_TOKEN"]),
    browser=local_browser(),
    judge=False,
)
result = agent.run_sync(max_steps=3)
print("STATUS:", result.status, "| steps:", result.number_of_steps())
for error in result.errors():
    print("ERROR:", error)
print("FINAL:", result.final_result())
sys.exit(0 if result.status == "completed" else 1)
```

In a CI job, set `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` as secrets or variables for the job, then run `python ci_check.py`. A good token prints `STATUS: completed` and exits with code 0. A bad or revoked token prints the 401 error and exits with code 1.

## Usage limits

Each step of a Browser Use run is a model request. With the default `judge=True`, Browser Use sends one more request to the same model after the run, to check whether the task was done. The scripts in this guide set `judge=False` to keep each run to the agent's own requests. A long browser session can reach the AI Gateway usage limits. Set `max_steps` on `run_sync()` to cap the number of model requests.

## Troubleshooting

<details>
<summary>`ModelAuthenticationError: status_code: 401`</summary>

The token is wrong, rotated, or revoked. Check the value in `.env` or in the CI variables, and run `neon credentials list` to find the token ID. Replace the token if the credential was revoked.

</details>

<details>
<summary>`ModelRequestRejectedError: status_code: 400, model_name: glm-5-3`</summary>

The request failed after the agent took a screenshot with vision on. The gateway returned `Image input is not supported for this model.` With `VISION=0`, the same GLM 5.3 run completes.

</details>

<details>
<summary>`TypeError: Agent(page_extraction_llm=...) was removed in browser-use 1.0`</summary>

Browser Use 1.0 has no page-extraction or planner model setting, so remove the argument. The agent reads pages with Python cells.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI, Anthropic, or Google account to use Browser Use with Neon AI Gateway?">
No. The scripts send each request to the gateway with your Neon credential. The gateway bills the requests to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Why does the Claude model use a Pydantic AI class and not ChatAnthropic?">
In Browser Use 1.0.12, `ChatAnthropic` takes no base URL, so it can't reach the gateway. `AnthropicModel` with an `AnthropicProvider` takes one, and Browser Use accepts that model directly as the `llm`.
</FaqItem>

<FaqItem question="Does the browser need to run in a window?">
No. The scripts set `headless=True`, which runs Chromium without a window.
</FaqItem>

<FaqItem question="Does the browser-use CLI use the gateway?">
No. The CLI doesn't call a model, so it has no model or base URL setting. The coding agent that drives the CLI makes the model requests.
</FaqItem>

<FaqItem question="Does the agent send my pages to the model?">
The agent sends the page text that its Python cells print, and it sends screenshots when vision is on. Read the gateway's [data retention](/docs/ai-gateway/data-retention) page for how the gateway and the model providers keep that data.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [Browser Use documentation](https://github.com/browser-use/browser-use) for its other options, such as `workspace`.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
