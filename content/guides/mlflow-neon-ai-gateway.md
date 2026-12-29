---
title: Use MLflow with Neon AI Gateway
subtitle: Trace Python agents that call Neon AI Gateway's Chat Completions, OpenAI Responses, and Anthropic Messages endpoints in MLflow, then score the answers with an LLM judge that runs through the gateway, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:40:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[MLflow](https://mlflow.org/docs/latest/genai/) is an open-source platform for tracing and evaluating LLM applications. Your code turns on autologging for an SDK, and MLflow records each model call as a span inside a trace. A trace shows the inputs, outputs, tool calls, and model names for one run of your agent.

MLflow doesn't call models. Your agents do, through the OpenAI and Anthropic SDKs. Each SDK sends its requests to a gateway endpoint: Chat Completions at `/v1`, OpenAI Responses at `/openai/v1`, and Anthropic Messages at `/anthropic`. The gateway only receives model requests.

One Neon credential covers these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run an MLflow tracking server, trace agents that call the gateway through the OpenAI and Anthropic SDKs, and score their answers with an LLM judge. You'll also read the trace tables, move them to Lakebase Postgres, and rotate the credential.

## Demo

The tabs below show MLflow 3.19.0 with the OpenAI and Anthropic SDKs running through the gateway on Linux.

<Tabs labels={["Run", "Traces", "Trace"]}>

<TabItem>

**Run** shows `agent_chat.py` printing the first 10 prime numbers after the model calls the `first_primes` tool.

![Terminal output of agent_chat.py listing the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/mlflow-neon-ai-gateway/mlflow-neon-ai-gateway-run.png)

</TabItem>

<TabItem>

**Traces** lists the runs in the `neon-ai-gateway-primes` experiment. Each row shows the model name that the script sent and the answer the model returned.

![MLflow traces list for the neon-ai-gateway-primes experiment, with one row per agent run](https://cdn.neonapi.io/public/guides/mlflow-neon-ai-gateway/mlflow-neon-ai-gateway-traces.png)

</TabItem>

<TabItem>

**Trace** opens the `kimi-k3` run. The tree has two `Completions` generations, with the `first_primes` tool span between them.

![MLflow trace detail for primes-task with two Completions spans and a first_primes tool span between them](https://cdn.neonapi.io/public/guides/mlflow-neon-ai-gateway/mlflow-neon-ai-gateway-trace.png)

</TabItem>

</Tabs>

## How MLflow uses the gateway

Your program starts MLflow autologging for the SDK it uses, then creates the SDK client with the gateway base URL and the token from the environment. Each model call that the client makes becomes a span. The functions that you decorate with `@mlflow.trace` add spans for the agent run and for each tool. The tool functions run in your program, so the gateway doesn't receive them.

MLflow keeps the traces in its tracking store. This guide uses a SQLite file in the project folder for that store, and a later step moves it to Postgres on Neon. The judge is a second model call that the evaluation makes, and it goes to the gateway the same way.

<InlineSvg src="/docs/guides/mlflow-neon-ai-gateway/mlflow-neon-ai-gateway-flow.svg" title="Flow diagram of MLflow-traced agents sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, and Chat Completions endpoints" />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python 3.13 and the packages for the agents
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir mlflow-neon && cd mlflow-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name mlflow-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for MLflow

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `mlflow` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name mlflow -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for MLflow without touching the default credential that new projects get.

Add the address of the tracking server to the same file. The server runs on port 5000 in the next step:

```bash filename="Terminal"
echo "MLFLOW_TRACKING_URI=http://127.0.0.1:5000" >> .env
```

## Start the MLflow tracking server

Create the project files and install MLflow, the OpenAI SDK, and the Anthropic SDK. MLflow 3.19.0 is the release this guide uses:

```bash filename="Terminal"
uv init --app --bare --python 3.13
uv add "mlflow[genai]==3.19.0" openai anthropic
```

Start the tracking server. It keeps its tables in `mlflow.db` in this folder, and it stores artifacts in `mlartifacts`:

```bash filename="Terminal"
uv run mlflow server --backend-store-uri sqlite:///mlflow.db --default-artifact-root ./mlartifacts --host 127.0.0.1 --port 5000
```

Leave the server running in its own terminal. Open `http://127.0.0.1:5000` in a browser to see the experiments. The server shows nothing until an agent sends a trace.

## Trace Chat Completions

The first agent calls the Chat Completions endpoint at `/v1`. `mlflow.openai.autolog()` records each `chat.completions.create` call as a `Completions` span. The `@mlflow.trace` decorator on `run` adds the root span, and the decorator on `first_primes` adds the tool span under it. The script uses `kimi-k3`, which accepts tool definitions on this endpoint.

```python filename="agent_chat.py"
import json
import os
import sys

import mlflow
from openai import OpenAI

mlflow.set_tracking_uri(os.environ["MLFLOW_TRACKING_URI"])
mlflow.set_experiment("neon-ai-gateway-primes")
mlflow.openai.autolog()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "first_primes",
            "description": "Return the first `count` prime numbers.",
            "parameters": {
                "type": "object",
                "properties": {"count": {"type": "integer"}},
                "required": ["count"],
            },
        },
    }
]


@mlflow.trace(name="first_primes", span_type="TOOL")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@mlflow.trace(name="primes-task", span_type="AGENT")
def run(model: str, prompt: str) -> str:
    messages = [{"role": "user", "content": prompt}]
    first = client.chat.completions.create(model=model, messages=messages, tools=TOOLS)
    message = first.choices[0].message
    messages.append(message)
    for call in message.tool_calls or []:
        args = json.loads(call.function.arguments)
        messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(first_primes(**args))})
    final = client.chat.completions.create(model=model, messages=messages, tools=TOOLS)
    return final.choices[0].message.content


if __name__ == "__main__":
    model = sys.argv[1] if len(sys.argv) > 1 else "kimi-k3"
    print(run(model, "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_chat.py kimi-k3
```

The script prints the list of primes, which comes from the model's answer after the tool ran. Each run creates one `primes-task` trace in the `neon-ai-gateway-primes` experiment.

## Trace OpenAI Responses

The second agent calls the Responses endpoint at `/openai/v1`. It passes `store=False`, which tells the gateway not to keep the response. The script runs the tool between the two calls and sends the full input again on the second call, so it doesn't chain calls with `previous_response_id`. The script uses `gpt-5-5`.

```python filename="agent_responses.py"
import json
import os
import sys

import mlflow
from openai import OpenAI

mlflow.set_tracking_uri(os.environ["MLFLOW_TRACKING_URI"])
mlflow.set_experiment("neon-ai-gateway-primes")
mlflow.openai.autolog()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

TOOLS = [
    {
        "type": "function",
        "name": "first_primes",
        "description": "Return the first `count` prime numbers.",
        "parameters": {
            "type": "object",
            "properties": {"count": {"type": "integer"}},
            "required": ["count"],
            "additionalProperties": False,
        },
        "strict": True,
    }
]


@mlflow.trace(name="first_primes", span_type="TOOL")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@mlflow.trace(name="primes-task", span_type="AGENT")
def run(model: str, prompt: str) -> str:
    response = client.responses.create(model=model, input=prompt, tools=TOOLS, store=False)
    inputs = [{"role": "user", "content": prompt}, *response.output]
    for item in response.output:
        if item.type == "function_call":
            args = json.loads(item.arguments)
            inputs.append({"type": "function_call_output", "call_id": item.call_id, "output": json.dumps(first_primes(**args))})
    final = client.responses.create(model=model, input=inputs, tools=TOOLS, store=False)
    return final.output_text


if __name__ == "__main__":
    model = sys.argv[1] if len(sys.argv) > 1 else "gpt-5-5"
    print(run(model, "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_responses.py gpt-5-5
```

Each Responses span shows the model as `system.ai.gpt-5-5`, not the ID the script sent. The gateway returns that prefixed name, and MLflow records it.

## Trace Anthropic Messages

The third agent uses the Anthropic SDK. Its base URL ends in `/anthropic`, with no `/v1`, because the SDK adds `/v1/messages` to it. `mlflow.anthropic.autolog()` records each `messages.create` call as a model-call span. The Messages endpoint requires `max_tokens`, so the script sets it. The script uses `claude-sonnet-5-5`.

```python filename="agent_anthropic.py"
import json
import os
import sys

import mlflow
from anthropic import Anthropic

mlflow.set_tracking_uri(os.environ["MLFLOW_TRACKING_URI"])
mlflow.set_experiment("neon-ai-gateway-primes")
mlflow.anthropic.autolog()

client = Anthropic(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

TOOLS = [
    {
        "name": "first_primes",
        "description": "Return the first `count` prime numbers.",
        "input_schema": {
            "type": "object",
            "properties": {"count": {"type": "integer"}},
            "required": ["count"],
        },
    }
]


@mlflow.trace(name="first_primes", span_type="TOOL")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@mlflow.trace(name="primes-task", span_type="AGENT")
def run(model: str, prompt: str) -> str:
    messages = [{"role": "user", "content": prompt}]
    first = client.messages.create(model=model, max_tokens=1024, messages=messages, tools=TOOLS)
    messages.append({"role": "assistant", "content": first.content})
    results = []
    for block in first.content:
        if block.type == "tool_use":
            results.append({"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(first_primes(**block.input))})
    messages.append({"role": "user", "content": results})
    final = client.messages.create(model=model, max_tokens=1024, messages=messages, tools=TOOLS)
    return "".join(block.text for block in final.content if block.type == "text")


if __name__ == "__main__":
    model = sys.argv[1] if len(sys.argv) > 1 else "claude-sonnet-5-5"
    print(run(model, "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_anthropic.py claude-sonnet-5-5
```

Open the experiment in the MLflow UI and select the newest trace. The tree shows the `primes-task` root, two model-call spans, and the `first_primes` tool span between them.

## Check the trace tables

MLflow writes each trace to a set of tables in the tracking store. The query below opens `mlflow.db` in read-only mode, so it can't change anything. It counts the rows in the trace tables and lists the first agent, model, and tool spans:

```python filename="query_trace_tables.py"
import sqlite3

# Read-only connection: the file opens with mode=ro, so the query can't write.
conn = sqlite3.connect("file:mlflow.db?mode=ro", uri=True)
tables = [r[0] for r in conn.execute("select name from sqlite_master where type='table' and (name like 'trace%' or name = 'spans') order by name")]
print("tables:", ", ".join(tables))
for t in tables:
    print(t, conn.execute(f"select count(*) from {t}").fetchone()[0])
print()
query = """
select substr(trace_id, 1, 12), name, type, model_name, status
from spans
where type in ('AGENT', 'CHAT_MODEL', 'TOOL')
order by start_time_unix_nano
limit 8
"""
for row in conn.execute(query):
    print(row)
```

Run the query with:

```bash filename="Terminal"
uv run python query_trace_tables.py
```

The `trace_info` table holds one row per trace, and `spans` holds one row per span. The `type` column tells the span kinds apart: `AGENT` for the root, `CHAT_MODEL` for each model call, and `TOOL` for `first_primes`. The `model_name` column shows the model name on each model call. It's empty on tool spans.

## Evaluate the answers with a judge

MLflow scores each answer with a judge, which is a model call that returns a yes or no verdict and a rationale. This script creates a judge that uses `kimi-k3` through the gateway, runs the `primes-task` agent on two questions, and scores both answers. The judge reads its key from `OPENAI_API_KEY`, so the script copies the gateway token into that variable in memory only.

```python filename="evaluate_primes.py"
import os
import sys

import mlflow
from mlflow.genai import evaluate
from mlflow.genai.judges import make_judge

import agent_chat

mlflow.set_tracking_uri(os.environ["MLFLOW_TRACKING_URI"])
mlflow.set_experiment("neon-ai-gateway-eval")

# The judge reads its key from OPENAI_API_KEY, so copy the gateway token into that variable in memory only.
os.environ["OPENAI_API_KEY"] = os.environ["NEON_AI_GATEWAY_TOKEN"]
judge_model = sys.argv[1] if len(sys.argv) > 1 else "kimi-k3"

judge = make_judge(
    name="primes_correct",
    instructions=(
        "Read the question in {{ inputs }} and the answer in {{ outputs }}. "
        "Answer yes if the answer lists the prime numbers the question asks for, in order, with none missing or wrong. "
        "Otherwise answer no."
    ),
    model=f"openai:/{judge_model}",
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1/chat/completions",
)

data = [
    {"inputs": {"question": "Get the first 5 prime numbers and list them. Use the tool."}},
    {"inputs": {"question": "Get the first 10 prime numbers and list them. Use the tool."}},
]


def predict(question: str) -> str:
    return agent_chat.run("kimi-k3", question)


results = evaluate(data=data, predict_fn=predict, scorers=[judge])
df = results.result_df
print(list(df.columns))
for _, row in df.iterrows():
    print(row["primes_correct/value"])
```

Run the evaluation with:

```bash filename="Terminal"
uv run --env-file .env python evaluate_primes.py kimi-k3
```

MLflow prints the columns of the results table, and `primes_correct/value` holds the verdict for each row. The evaluation also logs a run under the `neon-ai-gateway-eval` experiment.

The judge takes the full chat completions URL in `base_url`. With only the `/v1` part, MLflow first sends a request that returns `404`, then retries at `/v1/chat/completions`. Passing the full URL skips that extra request.

## Store traces in Postgres on Neon

The steps above keep the tracking tables in `mlflow.db`, which needs no setup. To keep them in your Neon database, point the tracking server at that database. Stop the SQLite server first, because the new server also uses port 5000.

Add the direct connection string to `.env`. The command writes the string to the file without printing it:

```bash filename="Terminal"
echo "MLFLOW_BACKEND_STORE_URI=$(neon connection-string --pooled false)" >> .env
uv add "psycopg[binary]"
```

Run the migration on its own, before you start the server:

```bash filename="Terminal"
uv run --env-file .env sh -c 'mlflow db upgrade "$MLFLOW_BACKEND_STORE_URI"'
```

Neon's [connection pooling docs](/docs/connect/connection-pooling) say direct connections are typically used for schema migrations, so the migration uses the direct string. Running it first lets the server start without running the migration. If you skip this step, the server runs it on startup and doesn't answer requests until it finishes.

Start the server on the Neon database. Artifacts still go to `mlartifacts` on your machine:

```bash filename="Terminal"
uv run --env-file .env sh -c 'mlflow server --backend-store-uri "$MLFLOW_BACKEND_STORE_URI" --default-artifact-root ./mlartifacts --host 127.0.0.1 --port 5000 --workers 1'
```

Run the Chat Completions agent again so that its traces go to the Neon database:

```bash filename="Terminal"
uv run --env-file .env python agent_chat.py kimi-k3
```

Save this script as `query_neon_traces.py`. It opens the database in a read-only session, so it can't change the tracking tables:

```python filename="query_neon_traces.py"
import os
import psycopg

conn = psycopg.connect(os.environ["MLFLOW_BACKEND_STORE_URI"])
# Read-only session: the query can't change the tracking tables.
conn.read_only = True
cur = conn.cursor()
cur.execute("select trace_name, status from trace_info order by timestamp_ms")
print("trace_info (trace_name, status):")
for row in cur.fetchall():
    print(row)
cur.execute("""
select name, type, status
from spans
where type in ('AGENT', 'CHAT_MODEL', 'TOOL')
order by start_time_unix_nano
""")
print("spans (name, type, status):")
for row in cur.fetchall():
    print(row)
conn.close()
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python query_neon_traces.py
```

The output lists the `primes-task` trace and its spans. The root span is `AGENT`, the two model calls are `CHAT_MODEL`, and the tool call is `TOOL`:

```text
trace_info (trace_name, status):
('primes-task', 'OK')
spans (name, type, status):
('primes-task', 'AGENT', 'OK')
('Completions', 'CHAT_MODEL', 'OK')
('first_primes', 'TOOL', 'OK')
('Completions', 'CHAT_MODEL', 'OK')
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint           | Example model       |
| ------ | ------------------ | ------------------- |
| Claude | Anthropic Messages | `claude-sonnet-5-5` |
| GPT    | OpenAI Responses   | `gpt-5-5`           |
| Kimi   | Chat Completions   | `kimi-k3`           |

To trace another model, change the model argument when you run a script. The span for each model call shows the model name that the gateway returned. Output limits and cache-read prices for each model are in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `mlflow` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `mlflow`, use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

A script reads `.env` when it starts, so run it again after a rotation. A script that still holds the old token gets a `401` on its next request. The gateway returns this message:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID with `neon credentials list` when a script suddenly fails.

To stop the agents and the judge from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

</Steps>

## Usage limits

Each agent request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>API request to endpoint /api/2.0/mlflow/experiments/get-by-name failed with error code 403 != 200. Response body: 'Invalid Host header - possible DNS rebinding attack detected'</summary>

MLflow rejects requests whose `Host` header isn't on its allow list. This happens when the agent reaches the server through a hostname other than `localhost` or `127.0.0.1`, such as a container's `host.docker.internal`. Restart the server with `--allowed-hosts` and list that hostname, for example `--allowed-hosts host.docker.internal`.

</details>

<details>
<summary>Couldn't load traces. You do not have permission to access this resource.</summary>

The MLflow UI calls its API from a browser origin that the server doesn't allow. Start the server with `--cors-allowed-origins` and list the address that you open in the browser, for example `http://localhost:5000`.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token in `.env` is revoked, rotated, or from another project. Follow [Rotate and revoke the credential](#rotate-and-revoke-the-credential) to write the current token to `.env`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does the trace data contain the gateway token?">
No. The SQLite file and the artifact folder hold no copy of the token, and `MLFLOW_TRACKING_URI` holds only the tracking server address.
</FaqItem>

<FaqItem question="Can the tracking tables be stored in Neon?">
Yes. The [Store traces in Postgres on Neon](#store-traces-in-postgres-on-neon) step moves them to a database in your Neon project.
</FaqItem>

<FaqItem question="Does the judge use the prepaid balance?">
Yes. The judge makes model calls through the same gateway and credential as the agents, so those calls use the same prepaid balance.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references.
- Read the [MLflow tracing docs](https://mlflow.org/docs/latest/genai/tracing/) for autologging and custom spans.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
