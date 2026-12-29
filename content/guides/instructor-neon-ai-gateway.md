---
title: Use Instructor with Neon AI Gateway
subtitle: Connect Instructor's structured-output clients to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T11:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Instructor](https://python.useinstructor.com) is a Python library for getting structured data out of a model. You describe the result as a Pydantic class, and Instructor asks the model to fill it. It checks the reply against the class and asks again when the check fails. Its clients wrap the OpenAI, Anthropic, and Google GenAI SDKs. Each SDK takes a base URL, so each client sends its requests to the matching [Neon AI Gateway](/docs/ai-gateway/overview) endpoint of your branch.

The OpenAI client uses [Chat Completions](/docs/ai-gateway/chat-completions) at `/v1` for Kimi, GLM, Qwen, Grok, Llama, and gpt-oss, and [OpenAI Responses](/docs/ai-gateway/openai-responses) at `/openai/v1` for GPT. The Anthropic client uses [Anthropic Messages](/docs/ai-gateway/anthropic-messages) at `/anthropic` for Claude, and the Google GenAI client uses [Gemini](/docs/ai-gateway/gemini) at `/gemini` for Gemini models.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Instructor to each endpoint and how to check the connection with a structured reply. You'll also stream partial objects, retry a reply that fails validation, send an image, run parallel tool calls, and store the extracted objects in Lakebase Postgres.

## Demo

These tabs show Instructor 1.18.0 running through the gateway on Linux.

<Tabs labels={["Structured reply", "Streaming", "Validation retry", "Postgres"]}>

<TabItem>

**Structured reply** shows the primes check printing the list that Instructor parsed into a Pydantic model.

![Terminal running check_connection.py and printing the first 10 primes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/instructor-neon-ai-gateway/instructor-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Streaming** shows a story arriving one paragraph at a time, then the names extracted from a sentence.

![Terminal running stream.py with partial paragraph counts and three extracted people](https://cdn.neonapi.io/public/guides/instructor-neon-ai-gateway/instructor-neon-ai-gateway-stream.png)

</TabItem>

<TabItem>

**Validation retry** shows the first reply rejected by a validator, followed by the second request and the list in the order the validator accepts.

![Terminal running validation.py with a validation error message and a second request](https://cdn.neonapi.io/public/guides/instructor-neon-ai-gateway/instructor-neon-ai-gateway-retry.png)

</TabItem>

<TabItem>

**Postgres** shows the tickets that Instructor extracted from two emails, read back from a `tickets` table in Neon.

![Terminal running store_tickets.py and query_tickets.py with rows from the tickets table](https://cdn.neonapi.io/public/guides/instructor-neon-ai-gateway/instructor-neon-ai-gateway-neon.png)

</TabItem>

</Tabs>

## How Instructor uses the gateway

Your Python script creates a client, and the client holds the gateway base URL and the token from the environment. When the script calls `create`, Instructor adds the Pydantic schema to the request. It sends the schema as a tool definition or as a JSON schema, and the SDK posts the request to the endpoint for that client. The model replies with the fields, Instructor parses them into your class, and the script gets a Python object back. If the reply fails validation, Instructor sends the error in the next request.

<InlineSvg src="/docs/guides/instructor-neon-ai-gateway/instructor-neon-ai-gateway-flow.svg" title="A Python script reads the gateway base URL and token from a .env file. Instructor sends each request with its Pydantic schema to the endpoint that matches the client, and the gateway returns the model's reply. Instructor parses the reply into a Pydantic object, and the script stores the object in a Lakebase Postgres table." />

## Prerequisites

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python and the packages for this project. Instructor requires Python 3.10 or later.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir instructor-neon && cd instructor-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name instructor --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. Each client adds its own endpoint path, so the base URL in `.env` has no `/v1` at the end.

## Create a credential for Instructor

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `instructor` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name instructor -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Instructor without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install Instructor

Create the project file with uv, then add Instructor with the Google GenAI extra, the OpenAI and Anthropic SDKs, and the Postgres driver. The Google GenAI extra adds the `jsonref` package that Gemini structured output needs:

```bash filename="Terminal"
uv init --app --bare
uv add "instructor[google-genai]" openai anthropic "psycopg[binary]"
```

Run each script in this guide with `uv run --env-file .env python <file>`. The `--env-file` flag loads both gateway variables into the process, so the scripts read them with `os.environ`, and the token doesn't appear in the code.

## Connect Instructor to the gateway

Each tab below is a complete script for one endpoint. The scripts differ in the SDK client, the base URL path, and the Instructor mode.

<Tabs labels={["Chat Completions", "OpenAI Responses", "Anthropic Messages", "Gemini"]}>

<TabItem>

The OpenAI SDK sends Chat Completions requests to `/v1`. `instructor.from_openai` wraps that client, and `Mode.TOOLS` makes Instructor send the schema as a tool and read the tool call's arguments. This example uses `kimi-k3`. Kimi, GLM, Qwen, Grok, Llama, and gpt-oss use this endpoint too.

```python filename="chat_completions.py"
import os

import instructor
from openai import OpenAI
from pydantic import BaseModel, Field


class Primes(BaseModel):
    numbers: list[int] = Field(description="The first 10 prime numbers, starting at 2")


client = instructor.from_openai(
    OpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)

primes = client.chat.completions.create(
    model="kimi-k3",
    response_model=Primes,
    max_completion_tokens=1024,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print(primes.numbers)
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python chat_completions.py
```

</TabItem>

<TabItem>

The OpenAI SDK sends OpenAI Responses requests to `/openai/v1`. Pass the schema as `response_model` and the text as `input`. `Mode.RESPONSES_TOOLS` tells Instructor to use the Responses tool format. The example uses `gpt-5-5`, which is the GPT model in the model table.

```python filename="responses.py"
import os

import instructor
from openai import OpenAI
from pydantic import BaseModel


class Primes(BaseModel):
    numbers: list[int]


client = instructor.from_openai(
    OpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.RESPONSES_TOOLS,
)

primes = client.responses.create(
    model="gpt-5-5",
    response_model=Primes,
    input="Return the first 10 prime numbers.",
)
print(primes.numbers)
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python responses.py
```

</TabItem>

<TabItem>

`instructor.from_anthropic` wraps the Anthropic SDK client. The SDK adds `/v1/messages` to the base URL, so the base URL ends in `/anthropic` with no `/v1`. The example uses `claude-sonnet-5-5`.

```python filename="anthropic_messages.py"
import os

import instructor
from anthropic import Anthropic
from pydantic import BaseModel


class Primes(BaseModel):
    numbers: list[int]


client = instructor.from_anthropic(
    Anthropic(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)

primes = client.messages.create(
    model="claude-sonnet-5-5",
    response_model=Primes,
    max_tokens=1024,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print(primes.numbers)
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python anthropic_messages.py
```

</TabItem>

<TabItem>

`instructor.from_genai` wraps the Google GenAI client. The gateway expects `Authorization: Bearer` and doesn't read the `x-goog-api-key` header that the SDK sends for `api_key`. The example sets the token as an explicit header, passes a placeholder as `api_key` because the SDK requires a value, and sets `api_version` to `v1beta`, which the gateway serves. The example uses `gemini-3-8-flash`.

```python filename="gemini.py"
import os

import instructor
from google import genai
from google.genai import types
from pydantic import BaseModel


class Primes(BaseModel):
    numbers: list[int]


genai_client = genai.Client(
    api_key="unused",
    http_options=types.HttpOptions(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        api_version="v1beta",
        headers={"Authorization": f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
    ),
)
client = instructor.from_genai(genai_client, mode=instructor.Mode.TOOLS)

primes = client.create(
    model="gemini-3-8-flash",
    response_model=Primes,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print(primes.numbers)
```

Run it with:

```bash filename="Terminal"
uv run --env-file .env python gemini.py
```

</TabItem>

</Tabs>

## Check the connection

Run the Chat Completions script with `check_connection.py`. It asks `kimi-k3` for the first 10 primes and prints the numbers from the parsed object. If the output lists the primes, Instructor parsed the reply into the `Primes` class:

```python filename="check_connection.py"
import os

import instructor
from openai import OpenAI
from pydantic import BaseModel, Field


class Primes(BaseModel):
    numbers: list[int] = Field(description="The first 10 prime numbers, starting at 2")


client = instructor.from_openai(
    OpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)

primes = client.chat.completions.create(
    model="kimi-k3",
    response_model=Primes,
    max_completion_tokens=1024,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print("Primes:", ", ".join(str(n) for n in primes.numbers))
```

```bash filename="Terminal"
uv run --env-file .env python check_connection.py
```

```text
Primes: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

To see the credential on the Neon side, run `neon credentials list`. Each credential appears with its scope:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               instructor                         user            ai_gateway:invoke            2026-12-29T13:00:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Client and mode                       | Endpoint           |
| ----------------------------------------- | ------------------------------------- | ------------------ |
| Claude                                    | `from_anthropic`, `Mode.TOOLS`        | Anthropic Messages |
| GPT                                       | `from_openai`, `Mode.RESPONSES_TOOLS` | OpenAI Responses   |
| Gemini                                    | `from_genai`, `Mode.TOOLS`            | Gemini             |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `from_openai`, `Mode.TOOLS`           | Chat Completions   |

To use another model, change `model` to its ID in the catalog and keep the client for its family. Take `max_tokens` and `max_completion_tokens` limits from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json). Claude goes through the Anthropic client because the Chat Completions endpoint rejects the forced tool choice that `Mode.TOOLS` sends for `claude-sonnet-5-5`.

Instructor has other modes too. This table lists the family and endpoint pairs that passed for each mode:

| Mode                   | Used with                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Mode.TOOLS`           | Claude on Anthropic Messages, Gemini on Gemini, GPT, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss on Chat Completions |
| `Mode.JSON`            | Kimi on Chat Completions, Claude on Anthropic Messages, Gemini on Gemini                                           |
| `Mode.MD_JSON`         | Kimi on Chat Completions                                                                                           |
| `Mode.JSON_SCHEMA`     | GPT on Chat Completions, Claude on Anthropic Messages                                                              |
| `Mode.TOOLS_STRICT`    | GPT on Chat Completions                                                                                            |
| `Mode.PARALLEL_TOOLS`  | GPT on Chat Completions, Claude on Anthropic Messages                                                              |
| `Mode.RESPONSES_TOOLS` | GPT on OpenAI Responses                                                                                            |

Use `Mode.TOOLS` unless a family needs a different mode.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `instructor` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `instructor`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request, and the error ends with a message like this one:

```text
instructor.v2.core.errors.InstructorRetryException: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop Instructor from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Instructor](#create-a-credential-for-instructor).

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

</Steps>

## Stream partial objects and lists

Streaming in Instructor yields objects as the reply arrives. `create_partial` yields a Pydantic object that fills in field by field, so the script can read the fields that have arrived. `create_iterable` yields one object for each item in the reply. The script below uses `claude-haiku-5-5` through the Anthropic client. It prints each paragraph count as it grows, then prints the final title, the paragraph count, and the people extracted from a sentence:

```python filename="stream.py"
import os

import instructor
from anthropic import Anthropic
from pydantic import BaseModel, Field


class Story(BaseModel):
    title: str
    paragraphs: list[str] = Field(description="Exactly two short paragraphs")


class Person(BaseModel):
    name: str
    role: str


client = instructor.from_anthropic(
    Anthropic(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)
messages = [{"role": "user", "content": "Write a title and two short paragraphs about tide pools."}]

paragraphs_seen = 0
for story in client.messages.create_partial(
    model="claude-haiku-5-5", response_model=Story, max_tokens=1024, messages=messages
):
    if len(story.paragraphs or []) != paragraphs_seen:
        paragraphs_seen = len(story.paragraphs or [])
        print(f"paragraphs received: {paragraphs_seen}")
print(f"title: {story.title}")
print(f"paragraphs: {len(story.paragraphs)}")

people_text = "Ada is the lead engineer. Grace manages the docs team. Linus maintains the kernel."
for person in client.messages.create_iterable(
    model="claude-haiku-5-5",
    response_model=Person,
    max_tokens=1024,
    messages=[{"role": "user", "content": f"Extract each person: {people_text}"}],
):
    print(f"{person.name}: {person.role}")
```

```bash filename="Terminal"
uv run --env-file .env python stream.py
```

Each `paragraphs received` line shows a paragraph arriving in the partial object. The final object is complete, so the last field lines show the full title and the count after the loop ends. The people lines come from `create_iterable`, one line for each object.

## Validate and retry

Instructor runs the Pydantic validators on each reply. When a validator raises an error, Instructor sends the error text back to the model and asks again, up to `max_retries` times. The example below asks for the first 10 primes in descending order. A model can list them in ascending order first, which the validator rejects, and then the second request carries the error message.

The script registers two hooks with `client.on`. The `parse:error` hook runs when validation fails, and the `completion:kwargs` hook runs before each request is sent:

```python filename="validation.py"
import os

import instructor
from anthropic import Anthropic
from pydantic import BaseModel, field_validator


class DescendingPrimes(BaseModel):
    numbers: list[int]

    @field_validator("numbers")
    @classmethod
    def largest_first(cls, value: list[int]) -> list[int]:
        if value != sorted(value, reverse=True):
            raise ValueError("numbers must be in descending order, largest first")
        return value


client = instructor.from_anthropic(
    Anthropic(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)
client.on("parse:error", lambda error: print(f"validation failed, retrying: {error}"))
client.on("completion:kwargs", lambda *args, **kwargs: print("sending a request"))

primes = client.messages.create(
    model="claude-haiku-5-5",
    response_model=DescendingPrimes,
    max_tokens=1024,
    max_retries=3,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print(primes.numbers)
```

```bash filename="Terminal"
uv run --env-file .env python validation.py
```

The output shows `sending a request` before each request, so a retry shows up as a second line. The validation line is the error text that Instructor sent back to the model. The last list is the reply that passed the validator.

## Send an image

Instructor's `Image` class reads a file from disk and sends it as an image part in the message. Put the image in the message content next to the text, and set the response model for the fields you want back. The example asks `claude-sonnet-5-5` for the main shape and its color. Pass the path to a PNG file:

```python filename="multimodal.py"
import os
import sys

import instructor
from anthropic import Anthropic
from instructor.processing.multimodal import Image
from pydantic import BaseModel


class Shape(BaseModel):
    shape: str
    color: str


client = instructor.from_anthropic(
    Anthropic(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)

shape = client.messages.create(
    model="claude-sonnet-5-5",
    response_model=Shape,
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Describe the main shape in this image."},
                Image.from_path(sys.argv[1]),
            ],
        }
    ],
)
print(shape.shape, shape.color)
```

```bash filename="Terminal"
uv run --env-file .env python multimodal.py photo.png
```

The output is the shape and the color on one line, in the order of the `Shape` fields.

## Run parallel tool calls

`Mode.PARALLEL_TOOLS` lets the model make several tool calls in one reply. Use `Iterable[Union[...]]` as the response model, with one class for each tool. Instructor yields one object for each call, and the example prints the class name and the fields of each call. The example uses `claude-sonnet-5-5`:

```python filename="parallel.py"
import os
from typing import Iterable, Union

import instructor
from anthropic import Anthropic
from pydantic import BaseModel


class Weather(BaseModel):
    city: str


class Convert(BaseModel):
    celsius: float


client = instructor.from_anthropic(
    Anthropic(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.PARALLEL_TOOLS,
)

calls = client.messages.create(
    model="claude-sonnet-5-5",
    response_model=Iterable[Union[Weather, Convert]],
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": "What is the weather in Paris, and convert 21 Celsius to Fahrenheit? Use the tools.",
        }
    ],
)
for call in calls:
    print(type(call).__name__, call.model_dump())
```

```bash filename="Terminal"
uv run --env-file .env python parallel.py
```

Each output line starts with the class name of one call, such as `Weather`, and shows the fields the model filled in.

## Store extracted objects in Postgres on Neon

The objects Instructor returns are plain Pydantic objects, so the script can write them to any database. This example extracts one ticket for each email with `create_iterable` and `kimi-k3`, then inserts each ticket into a `tickets` table in your Neon project. The script creates the table the first time it runs. Use the connection string that `neon env pull` writes to `.env`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

```python filename="store_tickets.py"
import os

import instructor
import psycopg
from openai import OpenAI
from pydantic import BaseModel


class Ticket(BaseModel):
    customer: str
    priority: str
    summary: str


client = instructor.from_openai(
    OpenAI(
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
        api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    ),
    mode=instructor.Mode.TOOLS,
)

emails = """
Dana Park from Lumen Labs says the export job failed twice this morning. It is urgent.
Sam Ortiz at Brightwell asks how to rotate an API key. Not urgent.
"""
tickets = list(
    client.chat.completions.create_iterable(
        model="kimi-k3",
        response_model=Ticket,
        max_completion_tokens=1024,
        messages=[{"role": "user", "content": f"Extract one ticket per email:\n{emails}"}],
    )
)

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS tickets (
                id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                customer text NOT NULL,
                priority text NOT NULL,
                summary text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            )
            """
        )
        for ticket in tickets:
            cur.execute(
                "INSERT INTO tickets (customer, priority, summary) VALUES (%s, %s, %s)",
                (ticket.customer, ticket.priority, ticket.summary),
            )
    conn.commit()

print(f"stored {len(tickets)} tickets")
```

Run the script, then read the rows back with the query script:

```python filename="query_tickets.py"
import os
import psycopg

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    for row in conn.execute("SELECT id, customer, priority, summary FROM tickets ORDER BY id"):
        print(row)
```

```bash filename="Terminal"
uv run --env-file .env python store_tickets.py
uv run --env-file .env python query_tickets.py
```

Each row in the output has an ID, the customer, the priority, and the summary that the model extracted.

## Use from_provider with environment variables

`instructor.from_provider` takes a `provider/model` string and returns a client for that provider. It reads the base URL and key from the environment variables the SDK already uses. The OpenAI SDK reads `OPENAI_BASE_URL` and `OPENAI_API_KEY`, so the script below sets them from the gateway variables before it calls `from_provider`. The model string `openai/gpt-5-5` returns a Chat Completions client, so this script sends its request to `/v1/chat/completions`:

```python filename="from_provider.py"
import os

import instructor
from pydantic import BaseModel, Field


class Primes(BaseModel):
    numbers: list[int] = Field(description="The first 10 prime numbers, starting at 2")


os.environ.setdefault("OPENAI_BASE_URL", f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1")
os.environ.setdefault("OPENAI_API_KEY", os.environ["NEON_AI_GATEWAY_TOKEN"])

client = instructor.from_provider("openai/gpt-5-5")
primes = client.chat.completions.create(
    response_model=Primes,
    max_completion_tokens=1024,
    messages=[{"role": "user", "content": "Return the first 10 prime numbers."}],
)
print(primes.numbers)
```

```bash filename="Terminal"
uv run --env-file .env python from_provider.py
```

Use `from_provider` when you want one line to pick the provider. Use `from_openai`, `from_anthropic`, or `from_genai` with an explicit SDK client when you need the Responses endpoint, the Gemini header, or a different base URL.

## Run Instructor in scripts and CI

A CI job should read the base URL and token from its secret store, not from a `.env` file. The script below checks that both variables are set, then runs the connection check. Its exit code is `0` when the check succeeds, and it is nonzero when the gateway rejects the token. Store the token as a CI secret, and create a separate credential for the job so you can revoke it on its own:

```bash filename="ci-check.sh"
#!/bin/bash
# Runs the connection check with credentials from the environment only.
set -euo pipefail
: "${NEON_AI_GATEWAY_BASE_URL:?set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?set NEON_AI_GATEWAY_TOKEN}"
uv run python check_connection.py
```

```bash filename="Terminal"
NEON_AI_GATEWAY_BASE_URL="https://<branch-host>" NEON_AI_GATEWAY_TOKEN="<token>" ./ci-check.sh
```

A bad token makes the script exit with the same 401 error that the rotate section shows.

## Usage limits

Each request carries the messages, the schema, and the retry messages from earlier attempts. A long chat history or a validator that keeps rejecting a reply sends a larger request each time, so a run can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. The `max_retries` argument limits how many times Instructor asks again after a failed validation.

## Troubleshooting

<details>
<summary>ConfigurationError: The 'jsonref' package is required for Gemini structured output. Install it with: pip install 'instructor[google-genai]'</summary>

The `instructor` package was installed without the Google GenAI extra. Install it with `uv add "instructor[google-genai]"`, then run the script again.

</details>

<details>
<summary>instructor.v2.core.errors.InstructorRetryException: Error code: 401 - invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The token in `.env` is revoked, rotated, or from another project. Run `neon credentials list` to check that the `instructor` credential still exists, then rotate it or create a new one as described in [Rotate and revoke the credential](#rotate-and-revoke-the-credential). Restart the script after you update `.env`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use Instructor with Neon AI Gateway?">
No. Each script sends its requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Which client should I use for each model family?">
Use `from_anthropic` for Claude and `from_genai` for Gemini. For GPT, use `from_openai` with the Responses base URL. For Kimi, GLM, Qwen, Grok, Llama, and gpt-oss, use `from_openai` with the Chat Completions base URL. The model table lists each family.
</FaqItem>

<FaqItem question="Which Instructor mode should I pick?">
Start with `Mode.TOOLS`. Switch to a JSON mode only when a family rejects tool calls for your schema. The mode table in the model step lists the families that accepted each mode in this guide.
</FaqItem>

<FaqItem question="Should the app and the extraction jobs use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. Create each one with `neon credentials create`.
</FaqItem>

<FaqItem question="What happens to the text my scripts send?">
Your scripts send the prompts, the schemas, and the text you extract from. For information on what Databricks and the model providers may retain, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [Instructor documentation](https://python.useinstructor.com) for the other modes, hooks, and providers.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
