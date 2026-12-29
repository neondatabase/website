---
title: Use Langflow with Neon AI Gateway
subtitle: Run Langflow in Docker with Lakebase Postgres as its database, and send its OpenAI, Anthropic, and embedding components through Neon AI Gateway with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:55:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Langflow](https://docs.langflow.org) is an open-source visual builder for AI flows and agents. You place components on a canvas, connect them, and run the flow in the Playground or through an API. The OpenAI component sends Chat Completions requests, the Anthropic component sends Anthropic Messages requests, and the Embedding Model component sends embedding requests. Each one accepts a base URL, so you point it at the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch.

Langflow stores its flows, users, and global variables in Lakebase Postgres. This guide runs Langflow in Docker and points that database at Lakebase Postgres on Neon.

One Neon credential covers these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to run Langflow with its database on Neon and connect its model components to the gateway. You'll also build an agent that calls a Python tool and a RAG flow that stores its vectors in Lakebase Postgres with the PGVector component. Then you'll call a flow through the API, a script, and MCP.

## Demo

The tabs below show Langflow 1.14.1 running through the gateway on Linux in Docker.

<Tabs labels={["Global variables", "Canvas", "Playground"]}>

<TabItem>

**Global variables** lists the gateway token in Langflow's settings. Langflow masks the value, and the flows refer to the variable by name.

![Langflow Global Variables page with the NEON_AI_GATEWAY_TOKEN and NEON_DATABASE_URL credentials masked](https://cdn.neonapi.io/public/guides/langflow-neon-ai-gateway/langflow-neon-ai-gateway-global-variables.png)

</TabItem>

<TabItem>

**Canvas** shows the Basic Prompting flow with its OpenAI component. The OpenAI API Key field holds the NEON_AI_GATEWAY_TOKEN variable, so the token doesn't appear in the flow.

![Langflow canvas with the OpenAI component using the NEON_AI_GATEWAY_TOKEN global variable as its API key](https://cdn.neonapi.io/public/guides/langflow-neon-ai-gateway/langflow-neon-ai-gateway-canvas.png)

</TabItem>

<TabItem>

**Playground** shows the RAG chat flow answering from a table in Lakebase Postgres. The question and answer pass through the gateway, and the embeddings for the search come from the gateway too.

![Langflow Playground answering a question from a PGVector table in Lakebase Postgres through Neon AI Gateway](https://cdn.neonapi.io/public/guides/langflow-neon-ai-gateway/langflow-neon-ai-gateway-playground.png)

</TabItem>

</Tabs>

## How Langflow uses the gateway

The Langflow server runs in your container. It runs each flow when you press Playground or call the API, and it runs the tool components on the server too. Model components make the model requests. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/langflow-neon-ai-gateway/langflow-neon-ai-gateway-flow.svg" title="Flow diagram of Langflow sending requests through Neon AI Gateway to the Anthropic Messages, Chat Completions, and embeddings endpoints, with its data in Postgres on Neon" />

## Prerequisites

- [Docker](https://docs.docker.com/get-started/), to run the Langflow image.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- A web browser, to build and run flows

This guide uses the `langflowai/langflow-all` image, which includes the PGVector component that the RAG flow needs. The default image doesn't include PGVector.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir langflow-neon && cd langflow-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name langflow --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`, with no `/v1` at the end. Langflow's fields take the base URL with an endpoint path added to it. The OpenAI component uses `<base>/v1`, and the Anthropic component uses `<base>/anthropic`.

## Create a credential for Langflow

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `langflow` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name langflow -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for Langflow without affecting the `Default AI gateway credential` that new projects get.

## Point Langflow at Postgres on Neon

Langflow reads its database from `LANGFLOW_DATABASE_URL`. The string from `neon connection-string` starts with `postgresql://` and already includes `sslmode=require`. Langflow creates its tables the first time it starts.

The Basic Prompting and RAG flows also read the same string as a global variable, `NEON_DATABASE_URL`, so the PGVector component can connect without the password in the flow:

```bash filename="Terminal"
echo "NEON_DATABASE_URL=$(neon connection-string)" >> .env
echo "LANGFLOW_DATABASE_URL=$(grep '^NEON_DATABASE_URL=' .env | cut -d= -f2-)" >> .env
```

## Configure Langflow

Add the Langflow settings to the same `.env` file. The secret key encrypts the global variables that Langflow stores, and the superuser password is what you use to sign in:

```bash filename="Terminal"
cat >> .env <<EOF
DO_NOT_TRACK=True
LANGFLOW_AUTO_LOGIN=false
LANGFLOW_SUPERUSER_PASSWORD=$(openssl rand -hex 16)
LANGFLOW_SECRET_KEY=$(openssl rand -base64 32 | tr '+/' '-_')
LANGFLOW_VARIABLES_TO_GET_FROM_ENVIRONMENT=NEON_AI_GATEWAY_TOKEN,NEON_DATABASE_URL
LANGFLOW_PROVIDER_CREDENTIAL_ALLOWED_HOSTS=$(grep '^NEON_AI_GATEWAY_BASE_URL=' .env | sed 's#.*://##')
EOF
chmod 600 .env
```

`DO_NOT_TRACK=True` turns off Langflow's anonymous usage telemetry, as described in [Langflow's telemetry docs](https://docs.langflow.org/contributing-telemetry). `LANGFLOW_AUTO_LOGIN=false` makes Langflow ask for the superuser sign-in. The superuser username is `langflow`.

The secret key has to be a Fernet key, which is 32 bytes encoded as URL-safe base64 with padding. The command above produces one. Don't use `token_urlsafe(32)` from the Langflow docs for this value, because Fernet rejects the string it returns.

`LANGFLOW_VARIABLES_TO_GET_FROM_ENVIRONMENT` makes Langflow create a global variable for each name in the list, with the Credential type. Langflow reads these values when the container starts.

Langflow doesn't send a key from its server environment to any host unless that host is on `LANGFLOW_PROVIDER_CREDENTIAL_ALLOWED_HOSTS`. The line above adds your branch host to that list.

## Run Langflow in Docker

Start the container with the `.env` file. The Langflow UI and API listen on port 7860:

```bash filename="Terminal"
docker run -d --name langflow --env-file .env -p 7860:7860 langflowai/langflow-all:latest
```

The first start creates Langflow's tables in your Neon branch and runs its migrations, so the server takes a while to answer. Follow the log while the server starts:

```bash filename="Terminal"
docker logs -f langflow
```

When the health check returns `200`, Langflow is ready:

```bash filename="Terminal"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:7860/health
```

Open `http://localhost:7860` and sign in with the username `langflow` and the password from `LANGFLOW_SUPERUSER_PASSWORD` in `.env`.

Docker reads `.env` only when it creates a container. If you change a value in `.env` later, remove the container and run the `docker run` command again. `docker restart` keeps the old values.

## Check the global variables

Open your profile menu, select **Settings**, then select **Global Variables**. `NEON_AI_GATEWAY_TOKEN` and `NEON_DATABASE_URL` appear with the Credential type, and their values are masked.

The flows refer to the token by name, so you don't paste the token into a component.

## Swap the model in the Basic Prompting flow

The Basic Prompting flow has a Chat Input, a Prompt Template, a Language Model, and a Chat Output component. Open it from the **Starter Project** folder. This guide replaces the Language Model with the OpenAI component, so the model call goes to the gateway's Chat Completions endpoint.

Delete the Language Model component. Then open **Models & Agents**, drag an **OpenAI** component onto the canvas, and connect the components in this order:

- The Chat Input output to the Prompt Template.
- The Prompt Template output to the OpenAI component's **Input**.
- The OpenAI component's **Model Response** output to the Chat Output's **Inputs**.

Open the OpenAI component's advanced settings and set **OpenAI API Base** to your base URL with `/v1` added. Use the `NEON_AI_GATEWAY_BASE_URL` value from `.env`, with `/v1` at the end.

Set **Model Name** to `kimi-k3`. Then click the **OpenAI API Key** field and select `NEON_AI_GATEWAY_TOKEN`. The field shows the variable name as a chip, and Langflow uses the token from the variable when the flow runs.

Keep the Temperature at its default for this model.

## Check the connection

Open the Playground and send a question, such as `What are the first 10 prime numbers? Answer with the list.` The reply comes from `kimi-k3` through the gateway.

The Basic Prompting template tells the model to answer as a pirate, so the reply reads like one. Change the text in the Prompt Template if you want a plain answer.

Watch out for an error box in the Playground. Langflow shows the message from the gateway there, so read the message before you change the flow.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models              | Langflow component | Endpoint                                 |
| ------------------- | ------------------ | ---------------------------------------- |
| Claude              | Anthropic          | Anthropic Messages at `<base>/anthropic` |
| GPT                 | OpenAI             | Chat Completions at `<base>/v1`          |
| Kimi, GLM, and Grok | OpenAI             | Chat Completions at `<base>/v1`          |

Some GPT models reject tool calls on Chat Completions, so try a GPT model with a tool before you rely on it.

To use another model, copy its ID from the catalog into the Model Name field. Take per-model values, such as the context window or prices, from [neon.com/models.json](https://neon.com/models.json).

## Use the Anthropic component for Claude

Create a second flow for Claude, or replace the OpenAI component in the Basic Prompting flow. Drag an **Anthropic** component onto the canvas from **Models & Agents**, and connect the Chat Input to its **Input** and its **Text** output to the Chat Output.

Set **Anthropic API URL** to your base URL with `/anthropic` added. Set **Model Name** to `claude-sonnet-5-5`, and select `NEON_AI_GATEWAY_TOKEN` for **Anthropic API Key**. Clear the **Temperature** field. Claude models reject a `temperature` value, and when the field is empty, Langflow doesn't send one.

The Anthropic component calls `<base>/anthropic/v1/messages`, so the URL in the field ends at `/anthropic`.

## Give the agent a Python tool

An agent asks the model what to do, runs a tool, and sends the result back to the model. The agent in this guide uses a Python REPL tool to compute the primes.

The agent flow has a Chat Input, an Agent, a Python REPL tool named `python_repl`, an OpenAI component, and a Chat Output. The OpenAI component's model output feeds the Agent's **Language Model** input, with `kimi-k3` as its model and `NEON_AI_GATEWAY_TOKEN` as its key. Each model request from the agent carries the `python_repl` tool definition, so the model can ask Langflow to run the code.

In Langflow 1.14.1, the canvas doesn't accept a connection from the OpenAI component to the Agent's **Language Model** input. The agent flow was created through the Langflow API, and the Workflow API call in the next section runs it. The [Langflow docs](https://docs.langflow.org) describe building agents on the canvas.

## Build a RAG flow with PGVector

The RAG flow has two parts. The load flow reads a file, splits it into chunks, embeds each chunk, and writes the chunks to a table in Postgres on Neon. The chat flow embeds the question, finds the closest chunks, and asks the model to answer from them.

For the load flow, drag a **Read File** component, a **Split Text** component, an **Embedding Model** component, and a **PGVector** component onto the canvas. Connect them in that order, with the Embedding Model's output going to the PGVector component's **Embedding** input. Select your document in the Read File component. Set Split Text's **Clean Output** option on, so the chunks don't carry the file's metadata into the table.

In the PGVector component, select `NEON_DATABASE_URL` for **PostgreSQL Server Connection String**, and set **Table** to `neon_gateway_docs`. Run the load flow once. The PGVector component creates the table if it doesn't exist.

For the chat flow, drag a **Chat Input**, a **PGVector** component, an **Embedding Model** component, a **Parser** component, a **Prompt Template** component, an OpenAI component, and a **Chat Output** component. Give the PGVector component the same connection string and table as the load flow. Connect the Chat Input to the PGVector component's **Search Query** input. Connect the PGVector **Search Results** output to the Parser. Connect the Parser output to the Prompt Template's `context` field, and the Chat Input to its `question` field. Connect the Prompt Template to the OpenAI component's **Input**, and the OpenAI component to the Chat Output.

Set the Embedding Model's **Embedding Model** to `qwen3-embedding-0-6b` on the OpenAI Compatible provider. That provider needs a base URL and an API key. Use your base URL with `/v1` added and `NEON_AI_GATEWAY_TOKEN` as the key. For the setup screens, see [Langflow's model provider docs](https://docs.langflow.org).

Set the chat flow's OpenAI component to Model Name `kimi-k3` and API key `NEON_AI_GATEWAY_TOKEN`, as in the Basic Prompting flow. Open the Playground on the chat flow and ask a question about your document. The answer comes from the chunks that the PGVector search returned.

## Call the flow from the API

Create a Langflow API key for your user in **Settings** > **Langflow API Keys**. Copy the key, then export it in the terminal where you run the calls:

```bash filename="Terminal"
export LANGFLOW_API_KEY="<your-langflow-api-key>"
```

Open the agent flow and copy its ID from the browser address, the part after `/flow/`. Send a request to the Workflow API. The agent run makes its model request through the gateway's Chat Completions endpoint:

```bash filename="Terminal"
curl -X POST "http://localhost:7860/api/v2/workflows" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -d '{
    "flow_id": "<flow-id>",
    "input_value": "Use Python to print the first 10 prime numbers, then tell me the list."
  }'
```

A completed run returns one JSON object. The reply is in `output.text`, and `status` is `completed` when the run finished:

```json filename="Response"
{
  "status": "completed",
  "output": {
    "text": "..."
  },
  ...
}
```

## Run flows in scripts and CI

A script or a CI job needs only the Langflow URL, the API key, and the flow ID. Store them as environment variables and keep the key out of the script. The script below sends the primes request and prints the reply:

```bash filename="ci/run-primes.sh"
#!/usr/bin/env bash
set -euo pipefail

: "${LANGFLOW_API_KEY:?Set LANGFLOW_API_KEY to a Langflow API key}"
: "${LANGFLOW_FLOW_ID:?Set LANGFLOW_FLOW_ID to the flow ID}"
LANGFLOW_URL="${LANGFLOW_URL:-http://localhost:7860}"

curl -sS -X POST "$LANGFLOW_URL/api/v2/workflows" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -d "{\"flow_id\": \"$LANGFLOW_FLOW_ID\", \"input_value\": \"Use Python to print the first 10 prime numbers, then tell me the list.\"}" \
  | python3 -c '
import json, sys
d = json.load(sys.stdin)
if d.get("status") != "completed":
    sys.exit(json.dumps(d))
print(d["output"]["text"])
'
```

Run it with the variables set in the same command:

```bash filename="Terminal"
LANGFLOW_FLOW_ID="<flow-id>" LANGFLOW_API_KEY="$LANGFLOW_API_KEY" ./ci/run-primes.sh
```

A valid key prints the reply and exits with `0`. A wrong key makes the script print the error from Langflow and exit with `1`, so a CI job fails on the first bad key.

## Expose a flow as an MCP tool

Langflow runs an MCP server for each project, and the server lists each flow that you turn on as a tool. According to the Langflow MCP docs, you turn a flow on from **Share**, then **MCP Server**, then **Edit Tools**. Give the tool a name and a description that say what the flow does, because the MCP client reads them.

Replace `<project-id>` with the ID of the project that holds the flow. The MCP docs describe where to find it. List the tools:

```bash filename="Terminal"
curl -s -X POST "http://localhost:7860/api/v1/mcp/project/<project-id>/streamable" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}'
```

Call the tool by its name with `tools/call`, and pass the input in `arguments`:

```bash filename="Terminal"
curl -s -X POST "http://localhost:7860/api/v1/mcp/project/<project-id>/streamable" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "primes_agent", "arguments": {"input_value": "Use Python to print the first 10 prime numbers, then tell me the list."}}}'
```

The reply carries the text of the agent's answer in `result.content`.

## Rotate and revoke the credential

List the token IDs to find the one for Langflow. The token ID is the `nak_live_...` value in the first column. The list also shows revoked credentials, so if more than one is named `langflow`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field:

```bash filename="Terminal"
neon credentials list
```

Rotating replaces the token and keeps the same token ID. Use the token ID from the list above. The command writes the new token into `.env` in place of the old line. If the rotation fails, `.env` keeps the old token:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Langflow keeps its own copy of the token in the `NEON_AI_GATEWAY_TOKEN` global variable. Update that variable with the value from `.env`, as the [Langflow global variables docs](https://docs.langflow.org/configuration-global-variables) describe, so the flows use the new token.

To revoke the credential, run this command:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After the revoke, a run fails with the 401 error listed in Troubleshooting.

</Steps>

## Usage limits

A long flow run or a long chat history sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`Refusing to send a server-provisioned API credential to the non-default endpoint`</summary>

Langflow blocks a key from the server environment when the base URL points at a host that isn't on the allowlist. Check that `LANGFLOW_PROVIDER_CREDENTIAL_ALLOWED_HOSTS` in `.env` has your branch host, without `https://`, and recreate the container.

</details>

<details>
<summary>`Fernet key must be 32 url-safe base64-encoded bytes.`</summary>

The `LANGFLOW_SECRET_KEY` value in `.env` isn't a Fernet key. Generate a new value with the command in the Configure Langflow section, then recreate the container. Change the key only before Langflow stores any global variables, because the stored values can't be read with a new key.

</details>

<details>
<summary>terminating connection due to idle-in-transaction timeout</summary>

On the first start on a new Neon database, the server stopped with this error during a migration. Run `docker start langflow`. The restart resumed the migrations, and they finished on that start.

</details>

<details>
<summary>`Object of type Properties is not JSON serializable`</summary>

The Split Text component passed the file's message metadata to the PGVector component. Turn on **Clean Output** in the Split Text component, then run the load flow again.

</details>

<details>
<summary>`{"detail": "Invalid API key"}`</summary>

The API key in `x-api-key` doesn't match a Langflow API key for your user. Create a key in **Settings** > **Langflow API Keys**, and export it again.

</details>

<details>
<summary>Error code: 401 - invalid or missing credential.</summary>

The token that Langflow uses was revoked. Create a new credential with `neon credentials create`, then write its token to `.env` and to the `NEON_AI_GATEWAY_TOKEN` global variable in **Settings** > **Global Variables**.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does this guide need a DataStax or Langflow cloud account?">
No. Langflow runs on your machine in Docker, and you sign in with the local superuser. The flows and the Playground run without any account on Langflow's side.
</FaqItem>

<FaqItem question="Why is there an OpenAI component and an Anthropic component?">
They call different endpoints. The OpenAI component sends Chat Completions requests to `<base>/v1`. The Anthropic component sends Anthropic Messages requests to `<base>/anthropic`, and Claude models work through that endpoint.
</FaqItem>

<FaqItem question="Why does the guide use the extended image?">
The default image has no PGVector component, and the RAG flow can't run without it.
</FaqItem>

<FaqItem question="Where does Langflow keep the token?">
Langflow keeps it as a global variable in the database at `LANGFLOW_DATABASE_URL`, encrypted with `LANGFLOW_SECRET_KEY`. The `.env` file holds the value that Langflow reads when the container starts, so keep that file private.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

Read the [AI Gateway overview](/docs/ai-gateway/overview) for the endpoints and the model catalog. Read the [Langflow documentation](https://docs.langflow.org) for the components and flow features that aren't covered here.

- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
