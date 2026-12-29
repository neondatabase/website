---
title: Use Langfuse with Neon AI Gateway
subtitle: Trace Python and TypeScript agents that call Neon AI Gateway's Chat Completions, OpenAI Responses, and Anthropic Messages endpoints, with Langfuse's configuration in Lakebase Postgres and one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T05:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Langfuse](https://langfuse.com/docs) is an open-source platform for tracing LLM applications. Your code wraps the OpenAI or Anthropic client, and Langfuse records each model call as a generation. A generation shows its input, output, tool calls, token usage, and cost, nested under the run that made it.

Langfuse doesn't call models. Your agents do, through the OpenAI and Anthropic SDKs. Each SDK sends its requests to a gateway endpoint: Chat Completions at `/v1`, OpenAI Responses at `/openai/v1`, and Anthropic Messages at `/anthropic`. The gateway only receives those model requests.

One Neon credential covers these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run a self-hosted Langfuse with Postgres on Neon, trace Python and TypeScript agents that call the gateway, and price the model names that the gateway returns. You'll also rotate the credential and check what Langfuse stores.

## Demo

The tabs below show Langfuse 4.106.0, with the langfuse 5.3.0 Python SDK, recording the agent from this guide while it runs through the gateway on Linux.

<Tabs labels={["Run", "Trace", "Generation"]}>

<TabItem>

**Run** shows `agent_chat.py` printing the first 10 prime numbers after the model calls the `first_primes` tool.

![Terminal output of agent_chat.py listing the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/langfuse-neon-ai-gateway/langfuse-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Trace** shows the `primes-task` trace in Langfuse. The tree has two OpenAI generations, with the `first_primes` span between them.

![Langfuse trace detail for primes-task with two OpenAI generations and a first_primes span between them](https://cdn.neonapi.io/public/guides/langfuse-neon-ai-gateway/langfuse-neon-ai-gateway-trace.png)

</TabItem>

<TabItem>

**Generation** opens the first generation. It shows the `kimi-k3` model, the cost, the token counts, and the `first_primes` tool call that the model made.

![Langfuse generation detail for kimi-k3 with cost, token usage, and a first_primes tool call](https://cdn.neonapi.io/public/guides/langfuse-neon-ai-gateway/langfuse-neon-ai-gateway-generation.png)

</TabItem>

</Tabs>

## How Langfuse uses the gateway

Your program starts a trace with a decorator and calls the gateway through a wrapped SDK client. The client takes the base URL and the token from the environment. Each model call becomes a generation inside the trace, and each Python function you decorate becomes a span. The tool functions run in your program, so the gateway doesn't receive them.

Langfuse stores the trace in two places. Its server keeps the trace events in ClickHouse and the configuration, such as projects, API keys, and model prices, in Postgres. Compose runs ClickHouse, Redis, and MinIO for you.

<InlineSvg src="/docs/guides/langfuse-neon-ai-gateway/langfuse-neon-ai-gateway-flow.svg" title="A Python or TypeScript agent on your machine calls the Neon AI Gateway endpoints through Langfuse-wrapped SDK clients, and a self-hosted Langfuse server stores the traces in ClickHouse and its configuration in Lakebase Postgres." />

## Prerequisites

- [Docker](https://docs.docker.com/get-started/) with a Docker Compose version that supports the `!override` merge tag, to run the self-hosted Langfuse stack. These steps were tested with Docker Compose 5.8.1.
- [Git](https://git-scm.com/downloads), to clone the Langfuse repository
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python 3.14 for the Python agents
- [Node.js 22](https://nodejs.org/) or later with npm, for the TypeScript agent
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir langfuse-neon && cd langfuse-neon
neon link --project-name langfuse-agents --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it. The agents and Langfuse both use the default branch of this project.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for the agents

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `langfuse` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name langfuse -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for the agents without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Run Langfuse with Postgres on Neon

Clone the Langfuse repository at the release this guide uses:

```bash filename="Terminal"
git clone --depth 1 --branch v4.106.0 https://github.com/langfuse/langfuse.git langfuse
cd langfuse
```

Langfuse's Compose file starts its own Postgres container by default. This guide replaces it with the default branch of your Neon project. The Compose file stays as it is, and you add a second file next to it, named `docker-compose.override.yml`. Compose reads that file automatically and merges it with `docker-compose.yml`.

Create `.env` with the secrets that the Compose file needs. The MinIO password is also the secret key for the S3 settings, so the snippet uses one value for both:

```bash filename="Terminal"
MINIO_SECRET=$(openssl rand -hex 24)
cat > .env <<EOF
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=$(openssl rand -hex 32)
SALT=$(openssl rand -hex 32)
ENCRYPTION_KEY=$(openssl rand -hex 32)
CLICKHOUSE_PASSWORD=$(openssl rand -hex 24)
REDIS_AUTH=$(openssl rand -hex 24)
MINIO_ROOT_PASSWORD=$MINIO_SECRET
LANGFUSE_S3_EVENT_UPLOAD_SECRET_ACCESS_KEY=$MINIO_SECRET
LANGFUSE_S3_MEDIA_UPLOAD_SECRET_ACCESS_KEY=$MINIO_SECRET
LANGFUSE_S3_BATCH_EXPORT_SECRET_ACCESS_KEY=$MINIO_SECRET
EOF
chmod 600 .env
```

Then add the Neon connection string. `neon connection-string` returns the direct connection string unless you pass `--pooled`. Use the project ID from `neon status`:

```bash filename="Terminal"
echo "DATABASE_URL=$(neon connection-string --project-id <project-id>)" >> .env
```

Now create the override file. It moves the `postgres` service into a profile named `local-postgres`, so `docker compose up` doesn't start it. It also takes the Postgres container out of the start order of the web and worker services:

```yaml filename="docker-compose.override.yml"
services:
  postgres:
    profiles: ["local-postgres"]
  langfuse-web:
    depends_on: !override
      minio:
        condition: service_healthy
      redis:
        condition: service_healthy
      clickhouse:
        condition: service_healthy
  langfuse-worker:
    depends_on: !override
      minio:
        condition: service_healthy
      redis:
        condition: service_healthy
      clickhouse:
        condition: service_healthy
```

Start the stack. Compose uses the override file without any flag:

```bash filename="Terminal"
docker compose up -d
```

The first start applies Langfuse's database migrations to the Neon branch, so the web service takes longer to become ready than on later starts. Check the health endpoint until it returns `200`:

```bash filename="Terminal"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/public/health
```

Watch out for the database URL. If `DATABASE_URL` still points at the `postgres` host, the web service has no database to reach, because Compose doesn't start that container.

Open `http://localhost:3000` and create a local account. The setup steps then ask for an organization and a project. After that, open Project Settings, choose API Keys, and select Create new API keys. Enter a name and select Create API key, then copy the public and secret keys from the dialog. Add the keys to the `.env` file in your `langfuse-neon` folder. Put them next to the gateway variables, with the base URL of the local server:

```text
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_BASE_URL=http://localhost:3000
```

The public key starts with `pk-lf-` and the secret key starts with `sk-lf-`.

## Install the agent dependencies

Set up the Python project with uv, and add Langfuse with the OpenAI and Anthropic SDKs. The examples use Langfuse 5, and its decorator and OpenAI wrapper come from that release:

```bash filename="Terminal"
cd ../langfuse-neon
uv init --app --bare --python 3.14
uv add "langfuse==5.3.0" openai anthropic
```

Set up the TypeScript agent in the same folder. The package needs `"type": "module"` for top-level `await`, and `npm pkg set` adds that field. Pin the OpenTelemetry SDK at `0.223.3`. The newest release doesn't satisfy the peer range that `@langfuse/otel` asks for:

```bash filename="Terminal"
npm init -y
npm pkg set type=module
npm install @langfuse/openai@6.2.0 @langfuse/otel@6.2.0 @langfuse/tracing@6.2.0 @opentelemetry/api @opentelemetry/sdk-node@0.223.3 openai tsx
```

## Connect the agents to the gateway

Each tab below is a complete script for one endpoint. Each script reads the base URL and the token from the environment, and Langfuse records each model call. The `@observe` decorator on `run` creates the root trace, and the decorator on `first_primes` adds the tool as a span under it.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages"]}>

<TabItem>

`langfuse.openai.OpenAI` takes the place of the OpenAI client and keeps the same method names, so the call sites look the same. Each `chat.completions.create` call becomes a generation, and the base URL ends in `/v1`. The example uses `kimi-k3`, and the script defines one tool that returns the first prime numbers.

```python filename="agent_chat.py"
import json
import os

from langfuse import observe
from langfuse.openai import OpenAI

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


@observe(name="first_primes")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@observe(name="primes-task")
def run(model: str, prompt: str) -> str:
    messages = [{"role": "user", "content": prompt}]
    first = client.chat.completions.create(model=model, messages=messages, tools=TOOLS)
    message = first.choices[0].message
    messages.append(message)
    for call in message.tool_calls or []:
        args = json.loads(call.function.arguments)
        result = first_primes(**args)
        messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
    final = client.chat.completions.create(model=model, messages=messages, tools=TOOLS)
    return final.choices[0].message.content


if __name__ == "__main__":
    import sys
    print(run(sys.argv[1] if len(sys.argv) > 1 else "kimi-k3", "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_chat.py kimi-k3
```

</TabItem>

<TabItem>

The Responses endpoint takes requests from the same wrapper, at a base URL that ends in `/openai/v1`. The example uses `gpt-5-5`, and the loop doesn't chain calls with `previous_response_id`. The second call sends the full input again, with the tool result in it.

```python filename="agent_responses.py"
import json
import os

from langfuse import observe
from langfuse.openai import OpenAI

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


@observe(name="first_primes")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@observe(name="primes-task")
def run(model: str, prompt: str) -> str:
    response = client.responses.create(model=model, input=prompt, tools=TOOLS)
    inputs = [{"role": "user", "content": prompt}, *response.output]
    for item in response.output:
        if item.type == "function_call":
            args = json.loads(item.arguments)
            inputs.append({"type": "function_call_output", "call_id": item.call_id, "output": json.dumps(first_primes(**args))})
    final = client.responses.create(model=model, input=inputs, tools=TOOLS)
    return final.output_text


if __name__ == "__main__":
    import sys
    print(run(sys.argv[1] if len(sys.argv) > 1 else "gpt-5-5", "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_responses.py gpt-5-5
```

</TabItem>

<TabItem>

The Anthropic client sends Messages requests to a base URL that ends in `/anthropic`, with no `/v1`, because the client adds `/v1/messages` to it. The Langfuse Python SDK records calls made with that client, so the script doesn't need a second instrumentation package. Adding `opentelemetry-instrumentation-anthropic` records each call a second time.

```python filename="agent_anthropic.py"
import json
import os

from anthropic import Anthropic  # noqa: E402
from langfuse import observe  # noqa: E402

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


@observe(name="first_primes")
def first_primes(count: int) -> list[int]:
    primes: list[int] = []
    n = 2
    while len(primes) < count:
        if all(n % p for p in primes):
            primes.append(n)
        n += 1
    return primes


@observe(name="primes-task")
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
    import sys
    print(run(sys.argv[1] if len(sys.argv) > 1 else "claude-sonnet-5-5", "Get the first 10 prime numbers and list them. Use the tool."))
```

Run the script with:

```bash filename="Terminal"
uv run --env-file .env python agent_anthropic.py claude-sonnet-5-5
```

</TabItem>

</Tabs>

## Check the connection

Run the Chat Completions script with `kimi-k3`. The model asks for the `first_primes` tool, the script runs the function, and the model answers with the list:

```bash filename="Terminal"
uv run --env-file .env python agent_chat.py kimi-k3
```

The reply lists the first 10 primes. The model could list primes from memory, so the trace is the better check that the tool ran. The reply can also end with a sentence of its own, which depends on the model. The sample below shows only the list:

```text
Here are the first 10 prime numbers:

1. 2
2. 3
3. 5
4. 7
5. 11
6. 13
7. 17
8. 19
9. 23
10. 29
```

Open `http://localhost:3000`, go to Tracing, and open the newest `primes-task` trace. The tree shows the two generations and the `first_primes` span, as the Demo shows. Each generation has the model name and the tool definitions that the request sent.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint                              | Example model       |
| ------ | ------------------------------------- | ------------------- |
| Claude | Anthropic Messages                    | `claude-sonnet-5-5` |
| GPT    | Chat Completions and OpenAI Responses | `gpt-5-5`           |
| Kimi   | Chat Completions                      | `kimi-k3`           |

To trace another model, change the model argument, then add a Langfuse model definition for it as described in [Price the model names the gateway returns](#price-the-model-names-the-gateway-returns). Output limits and cache-read prices for each model are in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `langfuse` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `langfuse`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request. The gateway returns this message:

```text
invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID with `neon credentials list` when a script suddenly fails.

To stop the agents from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect the agents again, create a new credential as in [Create a credential for the agents](#create-a-credential-for-the-agents).

</Steps>

## Trace a TypeScript agent

The TypeScript agent uses the same gateway endpoint as the Python Chat Completions script. `tracing.ts` starts the OpenTelemetry SDK with the Langfuse span processor, so the spans reach your Langfuse server. The file runs once when the agent starts, and the agent imports it first.

```ts filename="tracing.ts"
import { NodeSDK } from "@opentelemetry/sdk-node";
import { LangfuseSpanProcessor } from "@langfuse/otel";

export const langfuseSpanProcessor = new LangfuseSpanProcessor();

const sdk = new NodeSDK({
  spanProcessors: [langfuseSpanProcessor],
});

sdk.start();
```

`agent_chat.ts` wraps the OpenAI client with `observeOpenAI` and opens a span for the run with `startActiveObservation`. The script flushes the span processor at the end. The last spans then reach Langfuse before the process exits:

```ts filename="agent_chat.ts"
import "./tracing.ts";
import OpenAI from "openai";
import { observeOpenAI } from "@langfuse/openai";
import { startActiveObservation } from "@langfuse/tracing";
import { langfuseSpanProcessor } from "./tracing.ts";

const client = observeOpenAI(
  new OpenAI({
    apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
    baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
  }),
);

const tools: OpenAI.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "first_primes",
      description: "Return the first `count` prime numbers.",
      parameters: {
        type: "object",
        properties: { count: { type: "integer" } },
        required: ["count"],
      },
    },
  },
];

function firstPrimes(count: number): number[] {
  const primes: number[] = [];
  for (let n = 2; primes.length < count; n++) {
    if (primes.every((p) => n % p !== 0)) primes.push(n);
  }
  return primes;
}

const model = process.argv[2] ?? "kimi-k3";
const prompt = "Get the first 10 prime numbers and list them. Use the tool.";

const reply = await startActiveObservation("primes-task", async () => {
  const messages: OpenAI.ChatCompletionMessageParam[] = [{ role: "user", content: prompt }];
  const first = await client.chat.completions.create({ model, messages, tools });
  const message = first.choices[0].message;
  messages.push(message);
  for (const call of message.tool_calls ?? []) {
    if (call.type !== "function") continue;
    const args = JSON.parse(call.function.arguments);
    messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(firstPrimes(args.count)) });
  }
  const final = await client.chat.completions.create({ model, messages, tools });
  return final.choices[0].message.content;
});

console.log(reply);
await langfuseSpanProcessor.forceFlush();
```

Run the script with:

```bash filename="Terminal"
npx tsx --env-file=.env agent_chat.ts kimi-k3
```

The output lists the first 10 primes, as the Python script does. In Langfuse, the new trace has a generation with the `kimi-k3` model name, as the Python run does.

This guide doesn't cover the Responses endpoint from TypeScript. The Langfuse wrapper stores no input token count for those calls, so the generation shows only output tokens.

## Price the model names the gateway returns

Langfuse calculates a generation's cost from the model name in the response. The gateway returns some models under a `system.ai.` prefix, such as `system.ai.claude-sonnet-5-5`, and Langfuse doesn't price those names by default. Without a definition, a generation shows a cost of zero, which is what the GPT generations in this guide show.

Add a model definition for each model you trace. In the Langfuse UI, open Project Settings, choose Model Definitions, and click Add Model Definition. In the Create Model dialog, enter the model name and the match pattern, set the usage type names to `input` and `output`, enter each price under Prices, and click Submit. Use a match pattern that accepts both forms of the name. The pattern for `claude-sonnet-5-5` is `(?i)^(system\.ai\.)?claude-sonnet-5-5$`, and the pattern for `kimi-k3` is `(?i)^(system\.ai\.)?kimi-k3$`. Take the input and output prices per token from the [model catalog file](https://neon.com/models.json).

Watch out for the unit. The catalog lists prices per million tokens, so divide each value by a million before you enter it. Add a definition for `gpt-5-5` the same way, with the pattern `(?i)^(system\.ai\.)?gpt-5-5$`.

## Check what Langfuse stores

Langfuse doesn't store request headers. A search of the ClickHouse trace events and of the Neon database found no copy of the gateway token.

The traces do show the prompts and the model replies.

## Run the agents in scripts and CI

A CI job can skip the `.env` file and set the variables in its environment. Store the gateway token and the Langfuse keys as secrets, and set the base URL and the Langfuse host as variables for the job. The job then runs the script with the variables in the environment:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
export LANGFUSE_PUBLIC_KEY="$CI_LANGFUSE_PUBLIC_KEY"
export LANGFUSE_SECRET_KEY="$CI_LANGFUSE_SECRET_KEY"
export LANGFUSE_BASE_URL="https://langfuse.example.com"
uv run python agent_chat.py kimi-k3
```

Use `uv run python` without `--env-file` in this case, because the variables are already set. Langfuse must be reachable from the runner, or the traces don't reach the server. A script with a valid token exits with code 0. With a revoked token, the script stops with the `401` error from [Rotate and revoke the credential](#rotate-and-revoke-the-credential), so the job fails.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token in `.env` is revoked, rotated, or from another project. Run `neon credentials list` to check that the `langfuse` credential still exists, then rotate it or create a new one as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). Restart the script after you update `.env`.

</details>

<details>
<summary>npm error ERESOLVE could not resolve</summary>

The newest `@opentelemetry/sdk-node` doesn't match the peer range of `@langfuse/otel` 6.2.0, so npm stops before it installs anything. Install `@opentelemetry/sdk-node@0.223.3`, as the install step shows, and run the install again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Langfuse see the gateway token?">
No. Langfuse doesn't store request headers, and a search found no copy of the token in the trace events or the Neon database.
</FaqItem>

<FaqItem question="Why doesn't the TypeScript example trace the Responses endpoint?">
The TypeScript wrapper leaves the input counts out of the usage it records for Responses calls. The Python Responses example keeps them, so trace that endpoint from Python.
</FaqItem>

<FaqItem question="Does Langfuse need its own Neon credential?">
Langfuse doesn't need a gateway credential. It connects to Postgres with the connection string in `langfuse/.env`, and the gateway token goes only to the agents.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint references.
- Read the [Langfuse docs](https://langfuse.com/docs) for tracing, self-hosting, and model definitions.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
