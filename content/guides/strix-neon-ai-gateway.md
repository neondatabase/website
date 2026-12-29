---
title: Use Strix with Neon AI Gateway
subtitle: Connect Strix to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and test your own apps and code with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-22T03:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Strix](https://github.com/usestrix/strix) is an open-source security testing agent. It runs a Docker sandbox with scanning tools, and an LLM plans and runs the tests against an app or a code folder you point it at.

Strix reads its model from a LiteLLM-style name in `STRIX_LLM`, such as `anthropic/claude-haiku-5-5`. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project three endpoints: [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions). Strix sends Claude to Anthropic Messages, GPT to Responses, and the other chat models to Chat Completions.

One Neon credential covers all three endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Strix in a container against a demo app and a local code folder. You'll also choose a model for each endpoint, run Strix headless for CI, and find the reports.

Only test systems you own or have written permission to test. Strix sends attack traffic to the target, so keep the target on your own machine or a network you control.

## Demo

The tabs below show Strix 1.8.0 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Report"]}>

<TabItem>

**Session** shows Strix's terminal interface running a black-box scan of the demo app, with validation agents working in parallel.

![Strix terminal interface running a black-box scan with validation agents against a demo app through Neon AI Gateway](https://cdn.neonapi.io/public/guides/strix-neon-ai-gateway/strix-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the home screen after Strix checks the connection to `claude-haiku-5-5` through the gateway.

![Strix home screen showing claude-haiku-5-5 from anthropic and the message Model connection verified](https://cdn.neonapi.io/public/guides/strix-neon-ai-gateway/strix-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Report** shows the summary of a finished headless scan, with one high and one medium finding.

![Strix summary panel reporting Penetration test completed with HIGH 1 and MEDIUM 1 vulnerabilities for the demo app](https://cdn.neonapi.io/public/guides/strix-neon-ai-gateway/strix-neon-ai-gateway-report.png)

</TabItem>

</Tabs>

## How Strix uses the gateway

Strix runs as a process on your machine or in a container, and for each model call it sends the prompt and its tool definitions to the endpoint that matches the model family. The model returns tool calls, which Strix runs either in its sandbox container or on the host before sending the results back in the next call. The sandbox holds the scanning tools and reaches the target over HTTP or the local folder it mounts:

<InlineSvg src="/docs/guides/strix-neon-ai-gateway/strix-neon-ai-gateway-flow.svg" title="Strix runs in a container with the Docker socket mounted. It reads the Neon AI Gateway token from an environment variable and sends model requests with tool definitions to your branch's gateway host. Claude goes to /anthropic/v1/messages, GPT models go to /openai/v1/responses, and other chat models go to /v1/chat/completions. Strix starts a Docker sandbox for its scanning tools, and the tools test the target you choose." />

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/), running. Strix starts its sandbox through the Docker daemon.
- [Strix](https://github.com/usestrix/strix), installed with `uv tool install strix-agent`, or with `pipx install strix-agent`. Strix needs Python 3.12 or later. Run `strix --version` to check the installed version.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir strix-neon && cd strix-neon
neon link --project-name strix --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Strix

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `strix` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name strix -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name strix -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

A separate credential for Strix lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           strix (winter-frog-11163922)
Branch            main (br-mute-butterfly-bnyt0e2s)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-mute-butterfly-bnyt0e2s-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Strix takes one base URL per run, so each endpoint needs its own run with its own base URL:

| Model family               | `STRIX_LLM` prefix | `STRIX_API_TYPE`   | `LLM_API_BASE`            |
| -------------------------- | ------------------ | ------------------ | ------------------------- |
| Claude                     | `anthropic/`       | not set            | `base_url` + `/anthropic` |
| GPT                        | `openai/`          | `responses`        | `base_url` + `/openai/v1` |
| Kimi and other chat models | `openai/`          | `chat_completions` | `base_url` + `/v1`        |

## Set up the Strix container

Strix runs in a container built from the PyPI package, with the Docker socket mounted so it can start its sandbox on your Docker daemon. Save this as `Dockerfile`:

```dockerfile filename="Dockerfile"
FROM python:3.14-slim-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends git tmux ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ARG STRIX_VERSION=1.8.0
RUN pip install --no-cache-dir "strix-agent==${STRIX_VERSION}" && strix --version

# The Docker CLI, which Strix checks for on PATH.
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker

WORKDIR /work
```

Build it as `sx-strix:1.8.0`:

```bash filename="Terminal"
docker build -t sx-strix:1.8.0 .
```

## Configure Strix

Strix reads `LLM_API_KEY` from the environment, and it reads the model and base URL from the variables below. Save one env file for each endpoint, starting with the Claude file that sets the Anthropic route:

```bash filename="env/claude.env"
STRIX_LLM=anthropic/claude-haiku-5-5
LLM_API_BASE=https://br-mute-butterfly-bnyt0e2s-api.ai.c-10.us-east-2.aws.neon.tech/anthropic
STRIX_REASONING_EFFORT=low
STRIX_TELEMETRY=0
```

The GPT file sets the Responses route with `STRIX_API_TYPE`:

```bash filename="env/gpt.env"
STRIX_LLM=openai/gpt-5-5
STRIX_API_TYPE=responses
LLM_API_BASE=https://br-mute-butterfly-bnyt0e2s-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1
STRIX_REASONING_EFFORT=low
STRIX_TELEMETRY=0
```

Replace the host in each file with your own `base_url`. For the Kimi file, set `STRIX_LLM=openai/kimi-k3`, `STRIX_API_TYPE=chat_completions`, and `LLM_API_BASE` to `base_url` + `/v1`, keeping the same two settings as the GPT file.

In these files:

- `STRIX_LLM` names the model. The prefix picks the client. `anthropic/` uses LiteLLM's Anthropic client, and `openai/` uses the OpenAI client.
- `STRIX_API_TYPE` forces `responses` or `chat_completions` for `openai/` models.
- `STRIX_REASONING_EFFORT` sets the reasoning effort. The default is `high`.
- `STRIX_TELEMETRY=0` turns off Strix's PostHog and Scarf telemetry, as [configuration](https://docs.strix.ai/advanced/configuration) describes.

Strix writes the settings it reads to a config file, `~/.strix/cli-config.json` by default. Pass `--config` to use another file, which lets each endpoint keep its own settings. That file has to exist first, and it needs an `env` object, so create it with `{"env": {}}`.

## Start the demo app

Strix tests an app you run yourself. The demo below is a small Python app with a SQL injection, a reflected cross-site scripting flaw, an object reference with no check, and an admin page with no login. Create a folder `targets/demo-app`, and save this as `targets/demo-app/app.py`:

```python filename="targets/demo-app/app.py"
"""Deliberately vulnerable demo app for local Strix testing. Standard library only.

Runs on a private Docker network. It holds only fake sample data.
"""

import html
import json
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

DB = sqlite3.connect(":memory:", check_same_thread=False)
DB.executescript(
    """
    CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT, role TEXT);
    CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT, price REAL);
    INSERT INTO users VALUES (1, 'alice', 'alice@example.test', 'admin');
    INSERT INTO users VALUES (2, 'bob', 'bob@example.test', 'user');
    INSERT INTO items VALUES (1, 'notebook', 4.5);
    INSERT INTO items VALUES (2, 'pen', 1.25);
    """
)


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, body, content_type="text/html; charset=utf-8"):
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        query = parse_qs(url.query)
        if url.path == "/":
            self._send(200, "<h1>Demo shop</h1><a href='/search?q=pen'>Search</a> <a href='/item?id=1'>Item</a>")
        elif url.path == "/search":
            # Reflected XSS: the query goes into the page without escaping.
            q = query.get("q", [""])[0]
            self._send(200, f"<h1>Results for {q}</h1>")
        elif url.path == "/item":
            # SQL injection: the id goes into the query as a string.
            item_id = query.get("id", ["1"])[0]
            try:
                rows = DB.execute(f"SELECT id, name, price FROM items WHERE id = {item_id}").fetchall()
                self._send(200, json.dumps(rows), "application/json")
            except sqlite3.Error as exc:
                self._send(500, f"database error: {html.escape(str(exc))}")
        elif url.path.startswith("/api/users/"):
            # IDOR: any caller can read any user record, with no login check.
            user_id = url.path.rsplit("/", 1)[-1]
            row = DB.execute("SELECT id, name, email, role FROM users WHERE id = ?", (user_id,)).fetchone()
            self._send(200 if row else 404, json.dumps(row or {"error": "not found"}), "application/json")
        elif url.path == "/admin":
            # Broken access control: the admin page has no role check.
            self._send(200, "<h1>Admin</h1><p>Users: alice (admin), bob (user)</p>")
        else:
            self._send(404, "not found")


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
```

Save this as `targets/demo-app/Dockerfile`:

```dockerfile filename="targets/demo-app/Dockerfile"
FROM python:3.14-slim-bookworm
WORKDIR /app
COPY app.py .
EXPOSE 8080
CMD ["python", "app.py"]
```

Build it, and run it on a Docker network that has no route to the internet:

```bash filename="Terminal"
docker build -t sx-demo:1 targets/demo-app
docker network create --internal sx-net
docker run -d --name sx-demo --network sx-net sx-demo:1
```

The `--internal` flag keeps the demo and Strix's sandbox off the internet, so the scan can reach only the containers on that network.

## Run Strix

Each run starts a container from `sx-strix:1.8.0` with the Docker socket, your `targets` folder, and the `sx-net` network. The wrapper below creates the container, connects it to `sx-net`, and runs `strix` with the arguments you pass. It also sets the sandbox limits and the network that the sandbox joins. Save it as `run-strix.sh`:

```bash filename="run-strix.sh"
#!/bin/sh
# usage: run-strix.sh <env-file> <config-name> <strix args...>
set -eu
ENVF="$1"; CFG="$2"; shift 2
HERE="$(pwd)"
NAME="sx-cli-$(date +%H%M%S)"
docker create --name "$NAME" --init --cpus 1 --memory 1g \
  --add-host host.docker.internal:host-gateway \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v sx-strix-home:/root/.strix \
  -v "$HERE/targets:$HERE/targets" -v "$HERE/strix_runs:$HERE/strix_runs" \
  -w "$HERE" --env-file "$ENVF" -e LLM_API_KEY \
  -e STRIX_TELEMETRY=0 -e STRIX_NO_UPDATE_CHECK=1 \
  -e STRIX_DOCKER_SANDBOX_NETWORK=sx-net -e STRIX_SANDBOX_CPUS=1 \
  -e STRIX_SANDBOX_MEM_LIMIT=1g -e STRIX_SANDBOX_SHM_SIZE=256m \
  sx-strix:1.8.0 strix --config "/root/.strix/$CFG.json" "$@" >/dev/null
docker network connect sx-net "$NAME"
set +e
docker start -a "$NAME"
RC=$?
set -e
docker rm "$NAME" >/dev/null
exit $RC
```

Create the config files once:

```bash filename="Terminal"
mkdir -p strix_runs
for c in claude gpt kimi; do
  docker run --rm -v sx-strix-home:/root/.strix sx-strix:1.8.0 sh -c "echo '{\"env\": {}}' > /root/.strix/$c.json"
done
```

Then set `LLM_API_KEY` from the keychain or the token file in the shell where you run the wrapper:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
export LLM_API_KEY="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

</TabItem>

<TabItem>

```bash filename="Terminal"
export LLM_API_KEY="$(cat ~/.neon-ai-gateway-token)"
```

</TabItem>

</Tabs>

Run a quick black-box scan of the demo app with Claude Haiku:

```bash filename="Terminal"
chmod +x run-strix.sh
./run-strix.sh env/claude.env claude -n --target http://sx-demo:8080 --scan-mode quick --max-turns 20 --max-budget-usd 0.5
```

Strix runs a quick scan of the URL. Leave out `-n` to open the interactive terminal interface. The wrapper attaches the container's output, and the interactive interface needs a terminal, so run it from a terminal session.

## Choose a model for each endpoint

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Strix setting                                                     | Endpoint           |
| ---------------------------------- | ----------------------------------------------------------------- | ------------------ |
| Claude                             | `STRIX_LLM=anthropic/<model>`                                     | Anthropic Messages |
| GPT                                | `STRIX_LLM=openai/<model>` with `STRIX_API_TYPE=responses`        | OpenAI Responses   |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `STRIX_LLM=openai/<model>` with `STRIX_API_TYPE=chat_completions` | Chat Completions   |

The examples in this guide use `claude-haiku-5-5` for Claude, `gpt-5-5` for GPT, and `kimi-k3` for the chat family.

According to [Strix's provider docs](https://docs.strix.ai/llm-providers/overview), frontier OpenAI, Anthropic, and Gemini models need a cyber access program from the provider for offensive testing. Check your provider account before you test with those models.

Pick a model by changing `STRIX_LLM` and the endpoint settings together. To add a model, copy its ID from the catalog, and take per-model values such as the context window and prices from [`models.json`](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `strix` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials, so if more than one has the name `strix`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
```

</TabItem>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; printf '%s' "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

A Strix run that's already going keeps the token that it read when it started. After you rotate, run the `export LLM_API_KEY` command from [Run Strix](#run-strix) again, then start a new run.

To stop Strix from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, model requests fail with a `401` and the message `invalid or missing credential`. To connect again, create a new credential as in [Create a credential for Strix](#create-a-credential-for-strix).

</Steps>

## Run Strix in scripts and CI

Headless mode is `-n` (or `--non-interactive`). It prints the findings and the final report before it exits. Use `--scan-mode quick` for pull requests, and set limits so a run ends on its own:

- `--max-turns` caps the turns each agent takes.
- `--max-budget-usd` stops the scan when the LLM cost reaches the limit. According to `strix --help`, the scan stops cleanly at that limit, and it sends wrap-up warnings to the agents as it approaches it.

Headless exit codes:

| Code | Meaning                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| `0`  | The scan finished and found nothing that fails the build.                                                                       |
| `1`  | The run failed, for example because `--max-turns` was reached or the gateway rejected the credential.                           |
| `2`  | The scan found a finding. According to `strix --help`, `--fail-on high` makes only findings at or above that severity exit `2`. |

Strix's [GitHub Actions guide](https://docs.strix.ai/integrations/github-actions) covers pull request runs, which scope the scan to changed files. Store the token as a secret, then pass it as `LLM_API_KEY` in the job.

## Scan a local code folder

Pass a folder as the target to test its code, with the app running for black-box checks. The folder is mounted into the sandbox with write access:

```bash filename="Terminal"
./run-strix.sh env/gpt.env gpt -n --target "$PWD/targets/demo-app" --scan-mode quick --max-turns 40 --max-budget-usd 1
```

Strix refuses to mount system folders, your home folder, and folders that hold credentials. Pass the project folder.

## Find the reports

Each run writes to `strix_runs/<run-name>` in the folder where you started Strix. The run name combines the target with a short ID, for example `sx-demo-8080_6cc1`. The folder contains:

- `penetration_test_report.md`, the written report
- `vulnerabilities/`, one Markdown file per finding
- `vulnerabilities.json` and `vulnerabilities.csv`, the findings in a machine-readable form
- `findings.sarif`, a SARIF file for CI uploads
- `run.json`, the run record with its inputs and status

According to [Strix's viewer docs](https://docs.strix.ai/usage/viewer), `strix view <run-name>` opens the findings in a local dashboard.

## Usage limits

Each agent call includes Strix's system prompt, its tool definitions, and the conversation so far, so a long scan can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway returns `429` when a request goes over a limit, and also when your prepaid balance drops below $2. Scans that run at the same time share the limits, so run them one at a time, and cap each run with `--max-budget-usd` and `--max-turns`. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Config file not found: /root/.strix/&lt;name&gt;.json</summary>

Strix needs the `--config` file to exist before it starts. Create it with `{"env": {}}`, as in [Configure Strix](#configure-strix). The first command in [Run Strix](#run-strix) creates the files for each endpoint.

</details>

<details>
<summary>DOCKER NOT INSTALLED</summary>

The Strix container needs the Docker CLI on its `PATH`, which the `Dockerfile` in [Set up the Strix container](#set-up-the-strix-container) copies in from the `docker:27-cli` image.

</details>

<details>
<summary>MaxTurnsExceeded: Max turns (&lt;n&gt;) exceeded</summary>

The scan reached `--max-turns` before it finished, and the run exits with `1`. Raise `--max-turns`, or use a narrower target or a shorter instruction.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Which Strix model prefix should I use for Claude through Neon AI Gateway?">
Use `anthropic/<model>` and set `LLM_API_BASE` to your branch's base URL with `/anthropic` at the end. Strix's LiteLLM client then adds `/v1/messages` to that base, which gives the Anthropic Messages endpoint.
</FaqItem>

<FaqItem question="Can one Strix run use Claude and GPT at the same time?">
No, not with these settings. Strix takes one `LLM_API_BASE` per run, so each endpoint needs its own env file and config file, as in [Configure Strix](#configure-strix).
</FaqItem>

<FaqItem question="Does Strix need an account with its own service?">
No. Strix runs locally with your own model credential, and its managed cloud is optional and separate from this guide.
</FaqItem>

</Faq>

## Next steps

- To learn about the endpoints this guide uses, see the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) references.
- For Strix's scan modes, providers, and CI setup, see the [Strix documentation](https://docs.strix.ai).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
