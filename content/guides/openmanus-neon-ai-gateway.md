---
title: Use OpenManus with Neon AI Gateway
subtitle: Point OpenManus at Neon AI Gateway's Chat Completions endpoint and run GPT, Claude, Gemini, Kimi, and other model families with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:20:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[OpenManus](https://github.com/FoundationAgents/OpenManus) is an open-source general agent. It plans a task, calls tools such as a Python runner, a file editor, and a browser, and reports the result in your terminal. It reads the model settings from a single `[llm]` table in `config/config.toml`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). OpenManus can send its requests there with a Neon credential instead of an OpenAI key.

One credential covers the model families listed in this guide. The usage bills to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to install OpenManus, point its `[llm]` table at the gateway, and run a task with its tools. You'll also run the browser tool, the MCP and planning entry points, and a short task that reads a table in Postgres on Neon.

## Demo

The tabs below show OpenManus at commit `3309bf4` running through the gateway on Linux.

<Tabs labels={["Session", "Browser"]}>

<TabItem>

**Session** shows `python main.py` writing and running a script. The lines name each step: the model call, the tool it chose, and the tool's output.

![OpenManus writing and running a primes script through Neon AI Gateway](https://cdn.neonapi.io/public/guides/openmanus-neon-ai-gateway/openmanus-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Browser** shows the page that the browser tool loaded. The prompt asked for a screenshot with `browser_screenshot` and the page title. This image is the screenshot the tool saved.

![Screenshot from the browser tool showing the example.com page](https://cdn.neonapi.io/public/guides/openmanus-neon-ai-gateway/openmanus-neon-ai-gateway-browser.png)

</TabItem>

</Tabs>

## How OpenManus uses the gateway

OpenManus reads `base_url`, `model`, and `api_key` from `config/config.toml` and sends each model request to the gateway's Chat Completions endpoint. Each request carries the tool definitions, and the gateway passes it to the model. When the model asks for a tool, such as the Python runner, OpenManus runs it on your machine and sends the output in the next request. The browser tool runs as a separate process that OpenManus starts over stdio.

<InlineSvg src="/docs/guides/openmanus-neon-ai-gateway/openmanus-neon-ai-gateway-flow.svg" title="Flow diagram of OpenManus sending requests through Neon AI Gateway to the Chat Completions endpoint" />

## Prerequisites

- [Python 3.12](https://www.python.org/downloads/) and [uv](https://docs.astral.sh/uv/getting-started/installation/), the installer that OpenManus's README recommends
- [Git](https://git-scm.com/downloads), to clone the OpenManus repository
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- Chrome or Chromium, only if you want the browser tool. Run `uvx browser-use --doctor` after you install OpenManus to check it.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir openmanus-neon && cd openmanus-neon
neon link --project-name openmanus --region-id aws-us-east-2
```

`neon link` creates a `.neon` file. The later `neon` commands in this folder read the project ID from that file. If your account has more than one organization, add `--org-id <org-id> (see neon orgs list)` to the `neon link` command.

## Create a credential for OpenManus

A Neon AI Gateway credential is a bearer token with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details.

OpenManus reads the API key only from `config/config.toml`. It doesn't read it from an environment variable or a keychain, so the token goes into that file. Save the token to a file that only your user can read first, then use it to write the config in a later step:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name openmanus -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch .neon-ai-gateway-token && chmod 600 .neon-ai-gateway-token
echo "$TOKEN" > .neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The `chmod 600` runs before the token goes in, so only your user can read the file. The token doesn't appear in your terminal or shell history.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           openmanus (noisy-grass-12113248)
Branch            main (br-old-forest-bnc96zk4)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-old-forest-bnc96zk4-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Use the gateway URL with `/v1` added at the end as `base_url`, because OpenManus adds `/chat/completions` to it.

## Install OpenManus

Clone the repository and install the pinned requirements with uv, as the [OpenManus README](https://github.com/FoundationAgents/OpenManus#method-2-using-uv-recommended) describes. Run these commands in the `openmanus-neon` folder:

```bash filename="Terminal"
git clone https://github.com/FoundationAgents/OpenManus.git
cd OpenManus
uv venv --python 3.12
source .venv/bin/activate
uv pip install -r requirements.txt
```

The requirements pull in several large packages, so the install can take some time.

## Configure OpenManus to use the gateway

Write `config/config.toml` from the token file. Replace the `base_url` line with your branch's gateway URL from the previous step, and keep the `/v1` at the end:

```bash filename="Terminal"
mkdir -p config
(umask 077; cat > config/config.toml <<TOML
[llm]
model = "gpt-5-5"
base_url = "https://br-old-forest-bnc96zk4-api.ai.c-10.us-east-2.aws.neon.tech/v1"
api_key = "$(cat ../.neon-ai-gateway-token)"
max_tokens = 4096
temperature = 1.0
api_type = "openai"

[daytona]
daytona_api_key = ""

[mcp]
server_reference = "app.mcp.server"
TOML
)
```

The heredoc writes the token into the file under the same restricted mode. In the settings above:

- `api_type = "openai"` tells OpenManus to use its OpenAI-compatible client. Azure and Bedrock are the other types, and the gateway doesn't need them.
- `temperature = 1.0` works with GPT-5.5, Claude Sonnet 5.5, and Gemini 3.8 Flash. The README example uses `0.0`, which those models reject.
- The `[daytona]` table stays empty because OpenManus stops at startup at this commit without it. The Daytona sandbox stays off.

Check that only your user can read the file:

```bash filename="Terminal"
ls -l config/config.toml
```

The mode shows `-rw-------`.

## Check the connection

Start OpenManus from the `OpenManus` folder with the virtual environment active, then type a task at the prompt:

```bash filename="Terminal"
python main.py
```

```text
Enter your prompt: Write a Python script that prints the first 10 prime numbers, run it, and tell me the output.
```

OpenManus uses the tools in the order the model picks them. A typical run looks like this:

```text
Executing step 1/20
Tools being prepared: ['str_replace_editor']
Tool 'str_replace_editor' completed its mission! Result: File created successfully at: /home/dev/OpenManus/workspace/first_10_primes.py
Executing step 2/20
Tools being prepared: ['python_execute']
Tool 'python_execute' completed its mission! Result: {'observation': '[2, 3, 5, 7, 11, 13, 17, 19, 23, 29]\n', 'success': True}
Tools being prepared: ['terminate']
Request processing completed.
```

Each `Executing step` line is one model call. `Tools being prepared` shows the tool the model picked, and `completed its mission` shows the tool's result. The `observation` is what the tool printed, and the model reads it in the next call. The `terminate` tool is how the agent ends the task. If the run stops at `Authentication failed`, the token in `config/config.toml` isn't valid for this branch.

OpenManus writes its own log file to `logs/` inside the `OpenManus` folder and prints the same lines to the terminal.

## Browse a page

The browser tool is the Browser Use CLI, which OpenManus starts with `uvx browser-use --cli-mcp` when it launches. The tool needs Chrome or Chromium on your `PATH`. Ask OpenManus to open a public page and report what it sees:

```text
Enter your prompt: Open https://example.com in the browser, take a screenshot with browser_screenshot, and tell me the page title.
```

The agent calls `browser_exec` to load the page and read it, then `browser_screenshot` to save an image. Your reply comes from the page text that the tool returned.

The Browser Use server also exposes a `browser_feedback` tool. The model can call it on its own, and the call sends a short report to the Browser Use team. To run without the browser tool, set `OPENMANUS_DISABLE_BROWSER_USE=1` before you start `python main.py`.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Endpoint               |
| ---------------------------------- | ---------------------- |
| Claude                             | `/v1/chat/completions` |
| GPT                                | `/v1/chat/completions` |
| Gemini                             | `/v1/chat/completions` |
| Kimi, GLM, Grok, Qwen, and gpt-oss | `/v1/chat/completions` |

OpenManus sends each model through Chat Completions. It has no Anthropic Messages client, so Claude runs through the same endpoint as the rest.

To switch models, change the `model` line in `config/config.toml` and run the `cat` step again, or edit the line in place. The config keeps one model at a time. Take per-model limits, such as the output size and the reasoning levels, from [`models.json`](https://neon.com/models.json).

Llama 4 Maverick is not on this list because it answers in text and doesn't call the Python tool.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `openmanus` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

Run `neon credentials rotate` with that ID, save the new token to the same file, then run the config step again to write it into `config/config.toml`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ../.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

To stop OpenManus from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A later run fails with the authentication error shown in the troubleshooting section. To connect again, create a new credential as described in [Create a credential for OpenManus](#create-a-credential-for-openmanus).

</Steps>

## Run the MCP server and the planning flow

OpenManus has two more entry points. Both send their model requests through the same `[llm]` table, so they use the gateway with no extra settings.

`run_mcp.py` starts the OpenManus MCP server as a stdio subprocess and calls its tools through MCP. The prompt goes in with `--prompt`:

```bash filename="Terminal"
python run_mcp.py --prompt "Write a Python script that prints the first 10 prime numbers, run it, and tell me the output."
```

```text
Connected to server /home/dev/OpenManus/.venv/bin/python with tools: ['bash', 'str_replace_editor', 'terminate']
```

The list after `tools:` shows the tools the MCP server exposes. Those tools run in the server process, and the model still sends its requests through the gateway.

`run_flow.py` reads the prompt from standard input. A planning agent writes a short plan with steps first, then the Manus agent runs each step in order:

```bash filename="Terminal"
echo "Write a Python script that prints the first 10 prime numbers, run it, and tell me the output." | python run_flow.py
```

```text
Creating initial plan with ID: plan_1798490977
Plan: Write and run Python script for first 10 primes
```

## Store data in Postgres on Neon

The Python tool runs whatever code the model writes, in the same process as OpenManus. The code can query a database if the process has the connection string in its environment.

Install the psycopg driver in the virtual environment:

```bash filename="Terminal"
uv pip install "psycopg[binary]"
```

Pull the connection string from the project. It writes `DATABASE_URL` into `.env` in the `openmanus-neon` folder. Then make the file readable only by your user:

```bash filename="Terminal"
cd ..
neon env pull --env DATABASE_URL --file .env
chmod 600 .env
cd OpenManus
```

The `neon env pull` command writes the value with quotes around it, and the shell strips them when it loads the file. Load the file into the shell before you start OpenManus:

```bash filename="Terminal"
set -a; source ../.env; set +a
```

Create a small table to query. The script below adds three rows the first time it runs, and it doesn't add rows after that:

```python filename="seed_books.py"
import os

import psycopg

with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
    cur.execute(
        "CREATE TABLE IF NOT EXISTS omn_books "
        "(id serial PRIMARY KEY, title text NOT NULL, year int NOT NULL)"
    )
    cur.execute("SELECT count(*) FROM omn_books")
    if cur.fetchone()[0] == 0:
        cur.executemany(
            "INSERT INTO omn_books (title, year) VALUES (%s, %s)",
            [
                ("The Pragmatic Programmer", 1999),
                ("Designing Data-Intensive Applications", 2017),
                ("Database Internals", 2019),
            ],
        )
    conn.commit()
```

```bash filename="Terminal"
python seed_books.py
```

Then give OpenManus a read-only task. The model writes a `SELECT`, and the Python tool runs it against the database on Neon:

```bash filename="Terminal"
python main.py --prompt "Use Python with psycopg and the DATABASE_URL environment variable to run SELECT title, year FROM omn_books ORDER BY year. Only run that SELECT. Then tell me the rows."
```

The tool's output lists the three rows, and the log doesn't show the connection string.

## Set a vision model

The OpenManus README shows an `[llm.vision]` table, but at the commit this guide tests, no code reads it, so this guide leaves it out.

## Run OpenManus in scripts and CI

On a CI runner, OpenManus needs the same `config/config.toml`. Create a separate credential for each runner, store its token as a CI secret named `NEON_AI_GATEWAY_TOKEN`, and write the config from that secret at the start of the job. The config step above works with `cat ../.neon-ai-gateway-token` replaced by `printf '%s' "$NEON_AI_GATEWAY_TOKEN"`.

Before you run agent tasks, check the token and the endpoint with one request. This script reads both values from the environment only:

```bash filename="ci/check-gateway.sh"
#!/bin/bash
# Sends one chat request through Neon AI Gateway and prints the reply.
# Reads NEON_AI_GATEWAY_BASE_URL and NEON_AI_GATEWAY_TOKEN from the environment only.
set -euo pipefail
: "${NEON_AI_GATEWAY_BASE_URL:?set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?set NEON_AI_GATEWAY_TOKEN}"
curl -sS --fail-with-body "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-5-5","messages":[{"role":"user","content":"Reply with only the word pong."}],"max_tokens":200,"temperature":1}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["choices"][0]["message"]["content"].strip())'
```

```bash filename="Terminal"
NEON_AI_GATEWAY_BASE_URL="https://br-old-forest-bnc96zk4-api.ai.c-10.us-east-2.aws.neon.tech" \
NEON_AI_GATEWAY_TOKEN="$NEON_AI_GATEWAY_TOKEN" ./ci/check-gateway.sh
```

```text
pong
```

With a token that the gateway doesn't accept, the script exits with `curl: (22) The requested URL returned error: 401`.

## Usage limits

OpenManus retries a failed model request several times with a growing delay before the run stops. That includes a `401` and a `429`. A long run can reach the AI Gateway usage limits. Add [prepaid credits](/docs/ai-gateway/prepaid-credits) if a long run needs more balance.

## Troubleshooting

<details>
<summary>`Authentication failed. Check API key.`</summary>

The gateway rejected the token in `config/config.toml`. The log line before it shows the gateway message:

```text
OpenAI API error: Error code: 401 - {'error': {'message': 'invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.
```

Check that the `api_key` line holds the token from the current credential. If you revoked the credential, create a new one and run the config step again.

</details>

<details>
<summary>`1 validation error for DaytonaSettings`</summary>

OpenManus stopped at startup with `daytona_api_key Field required`. Add the `[daytona]` table with `daytona_api_key = ""` to `config/config.toml`, as the config step shows.

</details>

<details>
<summary>`Unsupported value: 'temperature' does not support 0.0 with this model`</summary>

The model accepts only the default temperature. Set `temperature = 1.0` in `config/config.toml`, as the config step shows.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Can OpenManus read the token from an environment variable?">
No. At the commit this guide tests, OpenManus reads the `api_key` value only from `config/config.toml`. Keep that file readable only by your user, and keep it out of version control.
</FaqItem>

<FaqItem question="Can OpenManus send Claude requests to the Anthropic Messages endpoint?">
No. OpenManus has no Anthropic client in this version, so Claude goes through Chat Completions with the other models. The `/anthropic` endpoint is not used by this guide.
</FaqItem>

<FaqItem question="Does the browser tool send anything outside my machine?">
Yes, when the model calls `browser_feedback`, which sends a report to the Browser Use team. Set `OPENMANUS_DISABLE_BROWSER_USE=1` to turn the browser tool off.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read the [Chat Completions endpoint reference](/docs/ai-gateway/chat-completions) for the request fields the gateway accepts.
- Read the [AI Gateway authentication guide](/docs/ai-gateway/authentication) for token scopes and rotation.
- Read the [OpenManus README](https://github.com/FoundationAgents/OpenManus) for its agents and tools.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
