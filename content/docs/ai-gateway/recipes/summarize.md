---
title: Summarize text
subtitle: Turn a long document into a summary and a list of key points
summary: >-
  Summarize articles, support threads, and long documents with a chat model on
  Neon AI Gateway. Get a summary and bullets back as structured JSON, stream the
  summary as it's written, and use a map-reduce loop for documents that don't
  fit in one request.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

A chat model can compress a document into a paragraph and pull out the points that matter. This page shows the same task with the AI SDK, the OpenAI SDK in TypeScript and Python, and cURL, then adds streaming and a map-reduce loop for documents that are too long for one request.

Every example uses a model on the [chat completions](/docs/ai-gateway/chat-completions) endpoint, so you can change models by editing the `model` field.

## Setup

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

You can also copy both from the **AI Gateway** tab of the **Connect** panel. Inside Neon Functions they're injected automatically. See [Authentication](/docs/ai-gateway/authentication) for credential scopes and branch binding.

Install the SDK for the examples you plan to run:

- AI SDK: `npm install ai@7 @neon/ai-sdk-provider zod dotenv`
- OpenAI SDK: `npm install openai dotenv`
- Python: `pip install openai python-dotenv`

## Recommended models

| Model              | Notes                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| `gpt-5-mini`       | The examples use this model. Low cost per token for summaries up to a few pages.                             |
| `gemini-3-flash`   | Fast responses, and reachable through the [Gemini endpoint](/docs/ai-gateway/gemini) if you prefer that SDK. |
| `claude-haiku-4-5` | Lower-cost Claude model for high-volume summarization.                                                       |

See [Models](/docs/ai-gateway/models) for rates and the full catalog.

## Summarize and extract key points

Ask for JSON when you need the summary and the bullets as separate fields. With a schema, the response parses into typed values, so you can render the bullets as a list or store them in Postgres without splitting strings.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const article = `Neon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Point-in-time restore rewinds a branch to any timestamp in the retention window. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance. Because storage is shared, a replica sees new writes as soon as they're committed, and the lag comes only from query routing. The connection pooler in transaction mode keeps a small number of server connections open and multiplexes many client connections onto them.`;

const { output } = await generateText({
  model: neon('gpt-5-mini'),
  output: Output.object({
    schema: z.object({
      summary: z.string(),
      bullets: z.array(z.string()),
    }),
  }),
  system:
    'You summarize technical text. Return one summary paragraph of two sentences and three to five bullets. Do not invent details that are not in the text.',
  prompt: `Summarize this text:\n\n${article}`,
});

console.log(output.summary);
for (const bullet of output.bullets) console.log(`- ${bullet}`);
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const article = `Neon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Point-in-time restore rewinds a branch to any timestamp in the retention window. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance. Because storage is shared, a replica sees new writes as soon as they're committed, and the lag comes only from query routing. The connection pooler in transaction mode keeps a small number of server connections open and multiplexes many client connections onto them.`;

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content:
        'You summarize technical text. Return one summary paragraph of two sentences and three to five bullets. Do not invent details that are not in the text.',
    },
    { role: 'user', content: `Summarize this text:\n\n${article}` },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'summary',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'bullets'],
        additionalProperties: false,
      },
    },
  },
  max_tokens: 1200,
});

const { summary, bullets } = JSON.parse(response.choices[0].message.content ?? '{}');

console.log(summary);
for (const bullet of bullets) console.log(`- ${bullet}`);
```

```python shouldWrap
import json
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

article = """Neon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Point-in-time restore rewinds a branch to any timestamp in the retention window. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance. Because storage is shared, a replica sees new writes as soon as they're committed, and the lag comes only from query routing. The connection pooler in transaction mode keeps a small number of server connections open and multiplexes many client connections onto them."""

response = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": "You summarize technical text. Return one summary paragraph of two sentences and three to five bullets. Do not invent details that are not in the text.",
        },
        {"role": "user", "content": f"Summarize this text:\n\n{article}"},
    ],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "summary",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string"},
                    "bullets": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["summary", "bullets"],
                "additionalProperties": False,
            },
        },
    },
    max_tokens=1200,
)

result = json.loads(response.choices[0].message.content or "{}")
print(result["summary"])
for bullet in result["bullets"]:
    print(f"- {bullet}")
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5-mini",
    "messages": [
      {
        "role": "system",
        "content": "You summarize technical text. Return one summary paragraph of two sentences and three to five bullets. Do not invent details that are not in the text."
      },
      {
        "role": "user",
        "content": "Summarize this text:\n\nNeon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance."
      }
    ],
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "name": "summary",
        "strict": true,
        "schema": {
          "type": "object",
          "properties": {
            "summary": { "type": "string" },
            "bullets": { "type": "array", "items": { "type": "string" } }
          },
          "required": ["summary", "bullets"],
          "additionalProperties": false
        }
      }
    },
    "max_tokens": 1200
  }'
```

</CodeTabs>

Keep `max_tokens` high enough for the summary and the model's reasoning. With `gpt-5-mini`, a budget of a few hundred tokens or more is enough for this task, while a value like `100` can end the response before the JSON arrives.

## Stream a summary

Streaming sends the summary as the model writes it, which keeps a UI responsive on long documents. The stream here returns plain text instead of JSON, because partial JSON isn't useful until the last brace arrives.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const article = `Neon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Point-in-time restore rewinds a branch to any timestamp in the retention window. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance. Because storage is shared, a replica sees new writes as soon as they're committed, and the lag comes only from query routing. The connection pooler in transaction mode keeps a small number of server connections open and multiplexes many client connections onto them.`;

const stream = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    { role: 'system', content: 'Summarize the text in two sentences.' },
    { role: 'user', content: article },
  ],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

```python shouldWrap
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

article = """Neon separates storage and compute. Each project stores data in a shared storage layer, and each branch runs its own compute instance that attaches to that data when a query arrives. Creating a branch copies no data: the new branch starts at the same point in the write-ahead log and diverges only as writes arrive. Compute scales to zero after five minutes without activity, and the next connection wakes it. Point-in-time restore rewinds a branch to any timestamp in the retention window. Read replicas share the same storage layer and serve read-only traffic from a separate compute instance. Because storage is shared, a replica sees new writes as soon as they're committed, and the lag comes only from query routing. The connection pooler in transaction mode keeps a small number of server connections open and multiplexes many client connections onto them."""

with client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {"role": "system", "content": "Summarize the text in two sentences."},
        {"role": "user", "content": article},
    ],
    stream=True,
) as stream:
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            print(chunk.choices[0].delta.content, end="", flush=True)
```

</CodeTabs>

Deltas arrive in `chunk.choices[0].delta.content`. Some providers end the stream with a chunk that has no choices and carries usage only, so check for an empty list before you read index `0`, as the Python example does.

## Summarize a document longer than the context window

Split the document into chunks, summarize each chunk (the map step), then summarize the notes (the reduce step). Chunk on paragraph boundaries so a sentence stays intact, and send the map requests in parallel.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const document = `Q3 platform migration notes. Prepared by Alex Lopez for the platform review on October 14.

Background. The billing service ran on a single Postgres instance in us-east-1 with a 2 TB volume. Read traffic from the reporting service doubled in Q2, and the instance spent most of the working day above 80 percent CPU. Dana Smith proposed moving reporting reads to a replica and giving each engineer their own branch for schema work.

Approach. Zhang Kai split the work into three phases. In phase one, the team moved the primary to Neon and kept the connection string in a single secret named BILLING_DATABASE_URL. In phase two, the reporting service moved to a read replica in the same region. In phase three, each engineer got a branch created from main at the start of a task, and continuous integration created a branch per pull request.

Results. P95 latency for the reporting queries dropped from 4.2 seconds to 900 milliseconds. The primary instance CPU average fell to 45 percent. Branch creation took about one second, and the team deleted 212 branches in the quarter without a restore. Storage grew by 18 percent because branches retained old pages for the length of the retention window.

Problems. Two migrations failed because the branch was created before the previous schema change was merged, which left the branch without a required column. The team added a check to the migration runner that compares the branch parent with main before applying a migration. One reporting query regressed after the replica was added because the query planner chose a sequential scan on a large table. Adding a composite index on account_id and created_at brought the query back under one second.

Recommendations. Keep branch lifetimes short during schema work and delete them when the task ships. Run the schema check before every migration. Review replica query plans after moving read traffic, since the planner assumptions differ from the primary. The next step is to move the analytics warehouse off the nightly export and read directly from a dedicated replica.`;

const CHUNK_WORDS = 120;

function chunkByParagraph(text: string, maxWords: number): string[] {
  const chunks: string[] = [];
  let current: string[] = [];
  let words = 0;

  for (const paragraph of text.split(/\n{2,}/)) {
    const count = paragraph.split(/\s+/).length;
    if (words + count > maxWords && current.length > 0) {
      chunks.push(current.join('\n\n'));
      current = [];
      words = 0;
    }
    current.push(paragraph);
    words += count;
  }

  if (current.length > 0) chunks.push(current.join('\n\n'));
  return chunks;
}

async function summarizeChunk(chunk: string): Promise<string> {
  const response = await client.chat.completions.create({
    model: 'gpt-5-mini',
    messages: [
      {
        role: 'system',
        content:
          'Extract the key facts from this section as a short list of notes. Keep names, numbers, and dates.',
      },
      { role: 'user', content: chunk },
    ],
  });
  return response.choices[0].message.content ?? '';
}

const chunks = chunkByParagraph(document, CHUNK_WORDS);
console.log(`Split the document into ${chunks.length} chunks.`);

const notes = await Promise.all(chunks.map(summarizeChunk));

const final = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content:
        'You write final summaries. Merge the notes into one summary of no more than 150 words, then list three action items.',
    },
    {
      role: 'user',
      content: notes.map((note, index) => `Section ${index + 1}:\n${note}`).join('\n\n'),
    },
  ],
});

console.log(final.choices[0].message.content);
```

```python shouldWrap
import os
from concurrent.futures import ThreadPoolExecutor

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

document = """Q3 platform migration notes. Prepared by Alex Lopez for the platform review on October 14.

Background. The billing service ran on a single Postgres instance in us-east-1 with a 2 TB volume. Read traffic from the reporting service doubled in Q2, and the instance spent most of the working day above 80 percent CPU. Dana Smith proposed moving reporting reads to a replica and giving each engineer their own branch for schema work.

Approach. Zhang Kai split the work into three phases. In phase one, the team moved the primary to Neon and kept the connection string in a single secret named BILLING_DATABASE_URL. In phase two, the reporting service moved to a read replica in the same region. In phase three, each engineer got a branch created from main at the start of a task, and continuous integration created a branch per pull request.

Results. P95 latency for the reporting queries dropped from 4.2 seconds to 900 milliseconds. The primary instance CPU average fell to 45 percent. Branch creation took about one second, and the team deleted 212 branches in the quarter without a restore. Storage grew by 18 percent because branches retained old pages for the length of the retention window.

Problems. Two migrations failed because the branch was created before the previous schema change was merged, which left the branch without a required column. The team added a check to the migration runner that compares the branch parent with main before applying a migration. One reporting query regressed after the replica was added because the query planner chose a sequential scan on a large table. Adding a composite index on account_id and created_at brought the query back under one second.

Recommendations. Keep branch lifetimes short during schema work and delete them when the task ships. Run the schema check before every migration. Review replica query plans after moving read traffic, since the planner assumptions differ from the primary. The next step is to move the analytics warehouse off the nightly export and read directly from a dedicated replica."""

CHUNK_WORDS = 120


def chunk_by_paragraph(text: str, max_words: int) -> list[str]:
    chunks = []
    current = []
    words = 0

    for paragraph in text.split("\n\n"):
        count = len(paragraph.split())
        if words + count > max_words and current:
            chunks.append("\n\n".join(current))
            current = []
            words = 0
        current.append(paragraph)
        words += count

    if current:
        chunks.append("\n\n".join(current))
    return chunks


def summarize_chunk(chunk: str) -> str:
    response = client.chat.completions.create(
        model="gpt-5-mini",
        messages=[
            {
                "role": "system",
                "content": "Extract the key facts from this section as a short list of notes. Keep names, numbers, and dates.",
            },
            {"role": "user", "content": chunk},
        ],
    )
    return response.choices[0].message.content or ""


chunks = chunk_by_paragraph(document, CHUNK_WORDS)
print(f"Split the document into {len(chunks)} chunks.")

with ThreadPoolExecutor(max_workers=4) as pool:
    notes = list(pool.map(summarize_chunk, chunks))

final = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": "You write final summaries. Merge the notes into one summary of no more than 150 words, then list three action items.",
        },
        {
            "role": "user",
            "content": "\n\n".join(
                f"Section {index + 1}:\n{note}" for index, note in enumerate(notes)
            ),
        },
    ],
)

print(final.choices[0].message.content)
```

</CodeTabs>

Set `CHUNK_WORDS` from the model's context window and the length of your prompt. The example uses 120 words so it finishes quickly on a short document.

If the parallel requests hit an upstream rate limit, lower the concurrency or retry after the interval in the `Retry-After` header. [Rate limits](/docs/ai-gateway/models#rate-limits) lists the headers the gateway forwards.

If you send the same long document again with different questions, the Anthropic endpoint can cache it and bill repeat requests at the cache rate. Put the document in a `cache_control` block as shown in [Prompt caching](/docs/ai-gateway/anthropic-messages#prompt-caching).

## Gateway notes

- Any chat model in the [catalog](/docs/ai-gateway/models) works with these examples. Change `model` and leave the rest of the code alone.
- Request bodies are capped at 32 MiB before and after decompression, so chunk on your own side before you reach that limit.
- A few Claude and Gemini models return `message.content` as an array of blocks instead of a string. [Content shape varies by model](/docs/ai-gateway/models#which-endpoint-to-use) lists them and shows how to read plain text.

## Next steps

- [Task recipes](/docs/ai-gateway/recipes): more recipes for common tasks
- [Classify text](/docs/ai-gateway/recipes/classify): route text into categories instead of summarizing it
- [Chat completions](/docs/ai-gateway/chat-completions): the endpoint reference
- [Models](/docs/ai-gateway/models): model catalog, rate limits, and pricing

<NeedHelp/>
