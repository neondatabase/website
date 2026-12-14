---
title: Summarize text
subtitle: Turn a long document into a summary and key points
summary: >-
  Summarize articles, support threads, and long documents with a chat model on
  Neon AI Gateway. Return a typed summary and bullet points with structured
  output and stream plain-text summaries.
enableTableOfContents: true
updatedOn: '2026-12-14T12:26:06.231Z'
---

This recipe covers three summarization patterns: structured output when you need separate fields for storage or UI rendering, streaming for responsive interfaces, and chunked map-reduce for documents that don't fit in one prompt.

The OpenAI SDK and cURL examples use the [chat completions](/docs/ai-gateway/chat-completions) endpoint. The AI SDK examples use `@neon/ai-sdk-provider`, which picks the endpoint for each model: GPT models go to the [Responses](/docs/ai-gateway/openai-responses) endpoint, Claude models to the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint, and other models to chat completions. Either way, you can swap in any model from the [model catalog](https://neon.com/ai-gateway#models) by changing the `model` field.

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```bash
npm install ai@7 @neon/ai-sdk-provider zod
```

```bash
npm install openai zod
```

```bash
pip install openai pydantic
```

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Summarize and extract key points

Use structured output when you need the summary paragraph and bullet points as separate fields. The schema returns typed values you can render as a list or store in Postgres without splitting strings.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const article = `Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight.`;

const summarySchema = z.object({
  summary: z.string().describe('Two-sentence summary, 40 words or fewer'),
  bullets: z.array(z.string()).describe('Exactly three key takeaways, each 15 words or fewer'),
});

const { output } = await generateText({
  model: neon('gpt-6-luna'), // or any catalog model, e.g. 'glm-5-3-flash'
  output: Output.object({ schema: summarySchema }),
  instructions:
    'You summarize technical text. Do not invent details that are not present in the source text.',
  prompt: `Summarize this text:\n\n${article}`,
});

console.log(output.summary);
for (const bullet of output.bullets) console.log(`- ${bullet}`);
```

```typescript shouldWrap
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const article = `Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight.`;

const summarySchema = z.object({
  summary: z.string().describe('Two-sentence summary, 40 words or fewer'),
  bullets: z.array(z.string()).describe('Exactly three key takeaways, each 15 words or fewer'),
});

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna', // or any catalog model, e.g. 'glm-5-3-flash'
  messages: [
    {
      role: 'system',
      content:
        'You summarize technical text. Do not invent details that are not present in the source text.',
    },
    { role: 'user', content: `Summarize this text:\n\n${article}` },
  ],
  response_format: zodResponseFormat(summarySchema, 'summary'),
  max_tokens: 1200,
});

const choice = completion.choices[0];
if (!choice) {
  throw new Error('The model returned no completion choice.');
}
if (choice.message.refusal) {
  throw new Error(choice.message.refusal);
}

const result = choice.message.parsed!;
console.log(result.summary);
for (const bullet of result.bullets) console.log(`- ${bullet}`);
```

```python shouldWrap
import os

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

article = """Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight."""


class ArticleSummary(BaseModel):
    summary: str = Field(description='Two-sentence summary, 40 words or fewer')
    bullets: list[str] = Field(description='Exactly three key takeaways, each 15 words or fewer')


completion = client.chat.completions.parse(
    model='gpt-6-luna',  # or any catalog model, e.g. 'glm-5-3-flash'
    messages=[
        {
            'role': 'system',
            'content': 'You summarize technical text. Do not invent details that are not present in the source text.',
        },
        {'role': 'user', 'content': f'Summarize this text:\n\n{article}'},
    ],
    response_format=ArticleSummary,
    max_tokens=1200,
)

result = completion.choices[0].message.parsed
print(result.summary)
for bullet in result.bullets:
    print(f'- {bullet}')
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-6-luna",
    "messages": [
      {
        "role": "system",
        "content": "You summarize technical text. Do not invent details that are not present in the source text."
      },
      {
        "role": "user",
        "content": "Summarize this text:\n\nSunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue."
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
            "summary": { "type": "string", "description": "Two-sentence summary, 40 words or fewer" },
            "bullets": {
              "type": "array",
              "items": { "type": "string" },
              "description": "Exactly three key takeaways, each 15 words or fewer"
            }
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

The parsed response looks like this:

```json
{
  "summary": "Sunlight scatters off nitrogen and oxygen molecules, and blue light scatters more strongly than red. This makes the sky blue overhead, while sunlight crossing more atmosphere at sunset leaves orange and red.",
  "bullets": [
    "Blue light scatters about six times more than red light in air.",
    "At sunset, light travels farther through the atmosphere, so most blue is scattered away.",
    "The Moon has almost no atmosphere, so its daytime sky is black."
  ]
}
```

Keep `max_tokens` high enough for both reasoning and output. Reasoning models such as `gpt-6-luna` spend part of `max_tokens` on internal thinking, so a low cap like `100` can truncate the response before the JSON finishes.

## Stream a summary

Streaming sends tokens as the model writes them, keeping a UI responsive on longer inputs. Stream plain text rather than JSON, because partial JSON can't be parsed until the closing brace arrives.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { streamText } from 'ai';

const article = `Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight.`;

const result = streamText({
  model: neon('gpt-6-luna'), // or any catalog model, e.g. 'glm-5-3-flash'
  instructions: 'Summarize the text in 40 words or fewer.',
  prompt: article,
});

for await (const chunk of result.textStream) {
  process.stdout.write(chunk);
}
```

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const article = `Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight.`;

const stream = await client.chat.completions.create({
  model: 'gpt-6-luna', // or any catalog model, e.g. 'glm-5-3-flash'
  messages: [
    { role: 'system', content: 'Summarize the text in 40 words or fewer.' },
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

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

article = """Sunlight looks white, but it contains every color in the visible spectrum. When that light enters the atmosphere, it scatters off nitrogen and oxygen molecules that are much smaller than the wavelength of visible light. This produces Rayleigh scattering, which redirects short wavelengths far more strongly than long ones. Blue light at roughly 450 nanometers scatters about six times as much as red light at 700 nanometers. On a clear day, that scattered blue light reaches your eyes from every direction, so the sky appears blue. Near sunset, sunlight travels a much longer path through the atmosphere because the sun is low on the horizon. Most of the blue light is scattered away before it reaches you, leaving the direct light dominated by orange and red. The same effect explains why distant mountains look hazy and blue, and why the sky above the Moon, which has almost no atmosphere, is black even in daylight."""

with client.chat.completions.create(
    model='gpt-6-luna',  # or any catalog model, e.g. 'glm-5-3-flash'
    messages=[
        {'role': 'system', 'content': 'Summarize the text in 40 words or fewer.'},
        {'role': 'user', 'content': article},
    ],
    stream=True,
) as stream:
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            print(chunk.choices[0].delta.content, end='', flush=True)
```

</CodeTabs>

## Summarize a long document

When a document exceeds a model's context window or gets too expensive to pass at once, use a map-reduce loop:

1. Split the text on paragraph boundaries so sentences stay intact.
2. Summarize each chunk in parallel into concise notes (the map step).
3. Merge the notes into one final summary and list of action items (the reduce step).

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const document = `Q3 migration notes. Prepared by Alex Lopez for the October 14 review.

Background. The billing service ran on a single Postgres server in us-east-1 with a 2 TB volume. Read traffic from the reporting service doubled in Q2, and CPU stayed above 80 percent during business hours. Dana Smith proposed moving reporting reads to a read replica and giving each engineer a branch for schema work.

Approach. Zhang Kai split the work into three phases. In phase one, the team moved the primary database to Neon and stored the connection string in a secret named BILLING_DATABASE_URL. In phase two, reporting traffic moved to a read replica in the same region. In phase three, engineers created a branch from main for each task, and Continuous Integration created a branch per pull request.

Results. P95 latency for reporting queries dropped from 4.2 seconds to 900 milliseconds. Primary CPU fell to 45 percent on average. Branch creation took about one second, and the team deleted 212 branches in the quarter without needing a restore. Storage grew by 18 percent because branches retained history for the length of the retention window.

Problems. Two migrations failed because a branch was created before an earlier schema change merged, leaving the branch without a required column. The team added a check to the migration runner that compares the branch parent with main before applying a migration. One reporting query regressed on the read replica because the planner chose a sequential scan on a large table. Adding a composite index on account_id and created_at brought it back under one second.

Recommendations. Keep branch lifetimes short during schema work and delete branches when a task ships. Run the schema check before every migration. Review read replica query plans after moving read traffic, since planner assumptions can differ from the primary. Next, move the analytics warehouse off the nightly export and read directly from a dedicated read replica.`;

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

const model = neon('gpt-6-luna'); // or any catalog model, e.g. 'glm-5-3-flash'

const chunks = chunkByParagraph(document, CHUNK_WORDS);
console.log(`Split the document into ${chunks.length} chunks.`);

const notes = await Promise.all(
  chunks.map(async (chunk) => {
    const { text } = await generateText({
      model,
      instructions:
        'Extract the key facts from this section as a short list of notes. Keep names, numbers, and dates.',
      prompt: chunk,
    });
    return text;
  }),
);

const { text: finalSummary } = await generateText({
  model,
  instructions:
    'Merge these section notes into one summary of no more than 75 words, then list three action items.',
  prompt: notes.map((note, index) => `Section ${index + 1}:\n${note}`).join('\n\n'),
});

console.log(finalSummary);
```

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const document = `Q3 migration notes. Prepared by Alex Lopez for the October 14 review.

Background. The billing service ran on a single Postgres server in us-east-1 with a 2 TB volume. Read traffic from the reporting service doubled in Q2, and CPU stayed above 80 percent during business hours. Dana Smith proposed moving reporting reads to a read replica and giving each engineer a branch for schema work.

Approach. Zhang Kai split the work into three phases. In phase one, the team moved the primary database to Neon and stored the connection string in a secret named BILLING_DATABASE_URL. In phase two, reporting traffic moved to a read replica in the same region. In phase three, engineers created a branch from main for each task, and Continuous Integration created a branch per pull request.

Results. P95 latency for reporting queries dropped from 4.2 seconds to 900 milliseconds. Primary CPU fell to 45 percent on average. Branch creation took about one second, and the team deleted 212 branches in the quarter without needing a restore. Storage grew by 18 percent because branches retained history for the length of the retention window.

Problems. Two migrations failed because a branch was created before an earlier schema change merged, leaving the branch without a required column. The team added a check to the migration runner that compares the branch parent with main before applying a migration. One reporting query regressed on the read replica because the planner chose a sequential scan on a large table. Adding a composite index on account_id and created_at brought it back under one second.

Recommendations. Keep branch lifetimes short during schema work and delete branches when a task ships. Run the schema check before every migration. Review read replica query plans after moving read traffic, since planner assumptions can differ from the primary. Next, move the analytics warehouse off the nightly export and read directly from a dedicated read replica.`;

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
    model: 'gpt-6-luna', // or any catalog model, e.g. 'glm-5-3-flash'
    messages: [
      {
        role: 'system',
        content:
          'Extract the key facts from this section as a short list of notes. Keep names, numbers, and dates.',
      },
      { role: 'user', content: chunk },
    ],
  });
  return response.choices[0]?.message.content ?? '';
}

const chunks = chunkByParagraph(document, CHUNK_WORDS);
console.log(`Split the document into ${chunks.length} chunks.`);

const notes = await Promise.all(chunks.map(summarizeChunk));

const final = await client.chat.completions.create({
  model: 'gpt-6-luna',
  messages: [
    {
      role: 'system',
      content:
        'Merge these section notes into one summary of no more than 75 words, then list three action items.',
    },
    {
      role: 'user',
      content: notes.map((note, index) => `Section ${index + 1}:\n${note}`).join('\n\n'),
    },
  ],
});

console.log(final.choices[0]?.message.content);
```

```python shouldWrap
import os
from concurrent.futures import ThreadPoolExecutor

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

document = """Q3 migration notes. Prepared by Alex Lopez for the October 14 review.

Background. The billing service ran on a single Postgres server in us-east-1 with a 2 TB volume. Read traffic from the reporting service doubled in Q2, and CPU stayed above 80 percent during business hours. Dana Smith proposed moving reporting reads to a read replica and giving each engineer a branch for schema work.

Approach. Zhang Kai split the work into three phases. In phase one, the team moved the primary database to Neon and stored the connection string in a secret named BILLING_DATABASE_URL. In phase two, reporting traffic moved to a read replica in the same region. In phase three, engineers created a branch from main for each task, and Continuous Integration created a branch per pull request.

Results. P95 latency for reporting queries dropped from 4.2 seconds to 900 milliseconds. Primary CPU fell to 45 percent on average. Branch creation took about one second, and the team deleted 212 branches in the quarter without needing a restore. Storage grew by 18 percent because branches retained history for the length of the retention window.

Problems. Two migrations failed because a branch was created before an earlier schema change merged, leaving the branch without a required column. The team added a check to the migration runner that compares the branch parent with main before applying a migration. One reporting query regressed on the read replica because the planner chose a sequential scan on a large table. Adding a composite index on account_id and created_at brought it back under one second.

Recommendations. Keep branch lifetimes short during schema work and delete branches when a task ships. Run the schema check before every migration. Review read replica query plans after moving read traffic, since planner assumptions can differ from the primary. Next, move the analytics warehouse off the nightly export and read directly from a dedicated read replica."""

CHUNK_WORDS = 120


def chunk_by_paragraph(text: str, max_words: int) -> list[str]:
    chunks = []
    current = []
    words = 0

    for paragraph in text.split('\n\n'):
        count = len(paragraph.split())
        if words + count > max_words and current:
            chunks.append('\n\n'.join(current))
            current = []
            words = 0
        current.append(paragraph)
        words += count

    if current:
        chunks.append('\n\n'.join(current))
    return chunks


def summarize_chunk(chunk: str) -> str:
    response = client.chat.completions.create(
        model='gpt-6-luna',  # or any catalog model, e.g. 'glm-5-3-flash'
        messages=[
            {
                'role': 'system',
                'content': 'Extract the key facts from this section as a short list of notes. Keep names, numbers, and dates.',
            },
            {'role': 'user', 'content': chunk},
        ],
    )
    return response.choices[0].message.content or ''


chunks = chunk_by_paragraph(document, CHUNK_WORDS)
print(f'Split the document into {len(chunks)} chunks.')

with ThreadPoolExecutor(max_workers=4) as pool:
    notes = list(pool.map(summarize_chunk, chunks))

final = client.chat.completions.create(
    model='gpt-6-luna',
    messages=[
        {
            'role': 'system',
            'content': 'Merge these section notes into one summary of no more than 75 words, then list three action items.',
        },
        {
            'role': 'user',
            'content': '\n\n'.join(
                f'Section {index + 1}:\n{note}' for index, note in enumerate(notes)
            ),
        },
    ],
)

print(final.choices[0].message.content)
```

</CodeTabs>

Size `CHUNK_WORDS` to fit your model's context window with room for the system prompt and output, and keep each request body below the 32 MiB gateway cap. The example uses 120 words for demonstration.

If parallel map calls trigger `429` rate limits, lower concurrency or retry after the `Retry-After` header. See [Rate limits](/docs/ai-gateway/models#rate-limits) and [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback) for retry patterns.

## Next steps

- [Structured output](/docs/ai-gateway/recipes/structured-output): schema helpers and provider-native support across endpoints
- [Vision, PDF, and audio input](/docs/ai-gateway/recipes/multimodal-input): summarize PDFs, images, and audio files directly
- [Per-user cost and rate limits](/docs/ai-gateway/recipes/per-user-cost-rate-limits): track token spend and enforce budgets on multi-chunk summarization jobs

<NeedHelp/>
