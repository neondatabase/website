---
title: Use marimo with Neon AI Gateway
subtitle: Connect marimo's chat panel, generated cells, and inline completion to the Anthropic Messages, OpenAI Responses, and Chat Completions endpoints of Neon AI Gateway, with Claude, GPT, Gemini, and Kimi models on one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T15:15:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[marimo](https://marimo.io) is an open-source Python notebook that keeps each notebook in a plain `.py` file. When you edit a cell, marimo reruns the cells that depend on it. It also has built-in AI features: a chat panel, cell generation and edits, and inline code completion.

Those features call the model providers you set in `marimo.toml`. This guide points them at [Neon AI Gateway](/docs/ai-gateway/overview). Claude models go to the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), GPT models go to the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and Gemini and Kimi models go to the [Chat Completions endpoint](/docs/ai-gateway/chat-completions).

One Neon credential covers all of them. Neon bills usage against your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at the provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect marimo's AI settings to the gateway. You'll also build a chat UI in a notebook with `mo.ui.chat`, and query Postgres on Neon from a SQL cell.

## Demo

The tabs below show marimo 0.26.1 running through the gateway on Linux.

<Tabs labels={["Settings", "Chat", "Generate", "SQL"]}>

<TabItem>

**Settings** shows the AI features in user settings. The chat model and the edit model are both Claude Sonnet 5.5, which is routed through the Anthropic Messages endpoint.

![marimo user settings showing the AI features tab with Claude Sonnet 5.5 as the chat model and the edit model](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-settings.png)

</TabItem>

<TabItem>

**Chat** shows the chat panel answering a short question on Claude Sonnet 5.5.

![marimo chat panel with Claude Sonnet 5.5 replying through Neon AI Gateway](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-chat.png)

</TabItem>

<TabItem>

**Generate** shows a new cell generated from a prompt. marimo shows the generated code as a change that you keep or revert.

![marimo cell generated from the prompt Write code that prints the first 10 prime numbers, with Keep change and Revert change buttons](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-generate.png)

</TabItem>

<TabItem>

**SQL** shows a SQL cell that queries a `sales` table in Postgres on Neon. The result appears as a table you can search and export.

![marimo SQL cell querying the sales table in Postgres on Neon and showing the rows in a table](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-sql.png)

</TabItem>

</Tabs>

## How marimo uses the gateway

marimo picks a provider from the prefix of each model name. A name like `anthropic/claude-sonnet-5-5` uses the Anthropic settings, and `neon/kimi-k3` uses a custom provider named `neon` that you define. Each request carries your notebook code and the conversation so far. The chat panel also sends tool definitions, so the model can read cell outputs and propose edits to cells. Generated cells and inline completions use the same provider settings, with the model each feature is set to use. The gateway only receives model requests:

<InlineSvg src="/docs/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-flow.svg" title="Flow diagram of marimo sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, and Chat Completions endpoints" />

## Prerequisites

- [marimo](https://docs.marimo.io/getting_started/installation/), installed with `pip install "marimo[recommended]"` on Python 3.11 or later. This guide also uses the `openai` and `anthropic` packages for the provider settings, and `sqlalchemy`, `psycopg`, and `pandas` for the SQL cell.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

```bash filename="Terminal"
pip install "marimo[recommended]" openai anthropic sqlalchemy "psycopg[binary]" pandas
```

<Steps>

## Create a Neon project

Create a folder for the notebook, then link it to a new project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
mkdir marimo-neon && cd marimo-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name marimo --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. It also writes `.env.local` with Postgres connection strings and branch variables. The next steps write the gateway settings to `.env`.

## Create a credential for marimo

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. Create one named `marimo`, and write its token and the gateway base URL to a `.env` file that only your user can read:

```bash filename="Terminal" shouldWrap
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name marimo -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

The `CREDENTIAL` and `TOKEN` lines take the token from the CLI output, and the `echo` line writes it into `.env`, so the token stays out of your terminal output and shell history. `NEON_AI_GATEWAY_BASE_URL` holds the gateway host for your branch. Each branch has its own host, and the token works on that branch and the branches created from it.

New projects also have a `Default AI gateway credential`. A separate credential for marimo lets you rotate or revoke it without affecting the default.

## Configure the gateway in marimo

marimo reads its settings from `marimo.toml`. Run `marimo config show` to see where that file is, since the path is printed at the top of the output. Then write the AI settings to the file:

```toml filename="marimo.toml"
[ai]
mode = "agent"

[ai.models]
chat_model = "anthropic/claude-sonnet-5-5"
edit_model = "anthropic/claude-sonnet-5-5"
autocomplete_model = "anthropic/claude-sonnet-5-5"
custom_models = ["openai/gpt-5-5", "neon/kimi-k3"]

[ai.open_ai]
api_key = "env:NEON_AI_GATEWAY_TOKEN"
base_url = "https://br-icy-hall-bnkm87d0-api.ai.c-10.us-east-2.aws.neon.tech/openai/v1"

[ai.anthropic]
api_key = "env:NEON_AI_GATEWAY_TOKEN"

[ai.custom_providers.neon]
api_key = "env:NEON_AI_GATEWAY_TOKEN"
base_url = "https://br-icy-hall-bnkm87d0-api.ai.c-10.us-east-2.aws.neon.tech/v1"

[completion]
copilot = "custom"
```

Replace the host in both `base_url` lines with the `NEON_AI_GATEWAY_BASE_URL` value from your `.env` file.

The `[ai.models]` section sets the model for each feature. `chat_model` drives the chat panel, `edit_model` drives generated cells and edits, and `autocomplete_model` drives inline completion. The `env:` prefix tells marimo to read the token from the environment. Keep the token in `.env`, not in this file.

marimo loads the `.env` file in the notebook's folder, so the token and the base URL come from there. The Anthropic settings take only an API key, so set the Anthropic base URL in the environment that starts marimo.

## Start marimo

Export the Anthropic base URL from your `.env` file, then start marimo on a notebook:

```bash filename="Terminal"
export ANTHROPIC_BASE_URL="$(grep '^NEON_AI_GATEWAY_BASE_URL=' .env | cut -d= -f2)/anthropic"
marimo edit notebook.py
```

The Anthropic SDK reads `ANTHROPIC_BASE_URL` when it starts, so marimo's Claude requests go to the Anthropic Messages endpoint of your branch. Start marimo from the same shell each time so the variable is set.

## Check the connection

Open the chat panel from the sidebar, leave the model as Claude Sonnet 5.5, and send a short message:

```text
Reply with the single word ok.
```

The reply appears in the panel. If the panel shows an error instead, check the token in `.env` and the base URL in `marimo.toml`.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models       | marimo setting          | Endpoint                                    |
| ------------ | ----------------------- | ------------------------------------------- |
| Claude       | `anthropic/`            | Anthropic Messages (`<base_url>/anthropic`) |
| GPT          | `openai/`               | OpenAI Responses (`<base_url>/openai/v1`)   |
| Gemini, Kimi | `neon/` custom provider | Chat Completions (`<base_url>/v1`)          |

Pick a model in the chat panel, or set the default for each feature in `[ai.models]`. To use another model, add its ID to `custom_models` with the matching prefix, and copy the ID from the model catalog.

## Rotate and revoke the credential

Rotate the credential when you think the token leaked. Rotating replaces the token and keeps the same token ID. The old token stops working straight away.

Rotate the credential, then write the new token to `.env` in place of the old line. This command keeps the other lines in `.env`:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate nak_live_... -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Then restart marimo. A marimo session that started before the rotation still holds the old token, so its chat returns the error shown in the troubleshooting section below.

To remove the credential, revoke it by its token ID:

```bash filename="Terminal"
neon credentials revoke nak_live_...
```

The revoked token fails the same way as a rotated one. Run `neon credentials list` to find the token ID of each credential. The list also shows revoked credentials, so use the one without a `revoked_at` field if more than one is named `marimo`.

</Steps>

## Generate a cell with AI

Add a Python cell with the **PYTHON** button at the bottom of the notebook, and click it. Then press `Ctrl-Shift-E` on Linux or `Cmd-Shift-E` on macOS. marimo's docs list both keys for AI edits. marimo opens a prompt box in the cell. Type a request, such as `Write code that prints the first 10 prime numbers.`, and press `Enter`. The generated code appears in the cell as a change. Keep the change to run it, or revert it.

The shortcut uses the `edit_model` setting, so the endpoint depends on that model's family, as the table in [Choose a model](#choose-a-model) shows.

## Complete code inline

With `copilot = "custom"` and an `autocomplete_model` set, marimo shows a grey suggestion as you type in a cell.

![marimo cell with a grey inline suggestion for an is_prime function, generated through Neon AI Gateway](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-complete.png)

marimo sends the text before and after the cursor as a chat message, with fill-in-the-middle markers in it. The request uses the normal chat endpoint for the model, so the gateway needs no separate completions endpoint for this feature. This guide checks inline completion with Claude Sonnet 5.5.

## Build a chat UI with mo.ui.chat

`mo.ui.chat` turns a model into a chat box inside a notebook. Pass it one of marimo's model helpers, which takes the model ID, your token, and the base URL. The example below uses the OpenAI helper with a GPT model and the Chat Completions base URL:

```python filename="chat.py"
import os

import marimo as mo

chat_model = mo.ai.llm.openai(
    "gpt-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)
chat = mo.ui.chat(chat_model, prompts=["Name the first five prime numbers."])
chat
```

The helper reads both values from the environment. The `NEON_AI_GATEWAY_BASE_URL` value in `.env` has no `/v1` at the end, so the code adds it. Put the notebook in the folder that holds `.env`, because marimo loads that file for the notebook. Calling the helper with a message returns the model's reply as text, through the Chat Completions endpoint.

The helper sends plain chat requests with no tools. The chat panel sends tool definitions, as described in [How marimo uses the gateway](#how-marimo-uses-the-gateway).

## Query Postgres on Neon in a SQL cell

marimo's SQL cells run queries through a SQLAlchemy engine. Add the database connection string to `.env` with the Neon CLI, which keeps the lines you already have:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

Then create the engine in a Python cell and query the table in a SQL cell. The example assumes a `sales` table with `region`, `product`, and `amount` columns:

```python filename="sql.py"
import os

import marimo as mo
import sqlalchemy

engine = sqlalchemy.create_engine(
    os.environ["DATABASE_URL"].replace("postgresql://", "postgresql+psycopg://", 1)
)
sales = mo.sql(
    "SELECT region, product, amount FROM sales ORDER BY amount DESC",
    engine=engine,
)
sales
```

The `replace` call switches the connection string to the `psycopg` driver, which the `psycopg` package provides. Once the cell runs, ask the chat panel a question about `sales`. The chat panel reads the query result from the notebook and answers in the chat. Ask something like `Which region has the highest total amount in the sales table?`

## Run marimo in scripts and CI

The helper reads the token and base URL from the environment, so a script doesn't need `marimo.toml`. This script sends one request and prints the reply:

```python filename="check_gateway.py"
import os
import sys

import marimo as mo
from marimo._ai._types import ChatMessage, ChatModelConfig

model = mo.ai.llm.openai(
    "gpt-5-5",
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)
try:
    messages = [ChatMessage(role="user", content="Reply with the single word ok.")]
    text = "".join(str(c) for c in model(messages, ChatModelConfig()))
    print("OK", text[:80].replace("\n", " "))
except Exception as e:
    print("FAILED", type(e).__name__, str(e)[:300])
    sys.exit(1)
```

Set `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` in the environment, for example from your CI secrets, and run the script. It prints `OK` followed by the reply. A bad token prints a 401 error and exits with status 1.

## Usage limits

Each reply in a chat session reads the earlier messages, so a long session can reach the AI Gateway usage limits. Start a new chat with the **New chat** button in the chat panel to begin with an empty conversation.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.`</summary>

The chat panel shows `status_code: 401` and this message after you rotate or revoke the credential, or when the token in `.env` is wrong. Write the current token to `.env`, restart marimo, and send the message again.

![marimo chat panel showing a 401 error with the message about an invalid or missing credential, and a Retry button](https://cdn.neonapi.io/public/guides/marimo-neon-ai-gateway/marimo-neon-ai-gateway-rotate-error.png)

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the Anthropic setting need an environment variable for the base URL?">
The `[ai.anthropic]` section in marimo's settings takes only an API key. The Anthropic SDK reads `ANTHROPIC_BASE_URL` from the environment, so marimo sends Claude requests to whichever base URL that variable names.
</FaqItem>

<FaqItem question="Does the chat panel change my notebook without asking?">
No. In this guide's setup, the chat panel shows **Suggest edits**, so the assistant proposes cell changes for you to review. The **Notebook access** selector also offers **Read only** and **Full access**. marimo's docs warn that Full access can change notebook cells and runtime state without review.
</FaqItem>

<FaqItem question="Which endpoint does inline completion call?">
Inline completion sends its request to the endpoint for the `autocomplete_model`. This guide uses a Claude model, so the request goes to the Anthropic Messages endpoint. marimo sends the fill-in-the-middle prompt as a chat message, so it doesn't need a separate completions endpoint.
</FaqItem>

<FaqItem question="Can I use a model from a provider marimo doesn't list?">
marimo's LLM providers guide documents custom providers with `[ai.custom_providers.<name>]`. Set the gateway base URL and the token there, and use `<name>/<model-id>` for the model. Gemini and Kimi models in this guide use a custom provider named `neon`.
</FaqItem>

</Faq>

## Next steps

- Read the marimo [LLM providers guide](https://docs.marimo.io/guides/configuration/llm_providers/) for the other providers marimo supports.
- Read the [marimo AI assistant guide](https://docs.marimo.io/guides/editor_features/ai_completion/) for the chat panel's notebook access levels and the custom rules setting.
- Read the [AI Gateway authentication reference](/docs/ai-gateway/authentication) for credential scopes and token rules.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
