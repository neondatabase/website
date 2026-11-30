---
title: Translate text
subtitle: Translate prose and UI strings without breaking placeholders
summary: >-
  Translate prose and UI strings with a chat model on Neon AI Gateway. Use
  structured JSON output to keep keys, {placeholders}, and glossary terms
  intact when you localize an app.
enableTableOfContents: true
updatedOn: '2026-11-30T08:59:09.307Z'
---

Chat models translate text without extra setup. For prose, a prompt with the target language is enough. For UI strings, the translation is the easy part: the response also has to keep JSON keys, `{placeholder}` tokens, and glossary terms exactly as your app expects them. Structured JSON output enforces that shape.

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

| Model               | Notes                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `gpt-5-mini`        | The examples use this model. Fast and low cost for batches of strings.                                          |
| `gemini-3-flash`    | Fast alternative for high-volume translation, also available on the [Gemini endpoint](/docs/ai-gateway/gemini). |
| `claude-sonnet-4-6` | Use when translation quality matters more than latency or cost.                                                 |

Quality varies by language pair and by domain. Test a sample of strings with the model you plan to use before you localize a full catalog.

## Translate prose

Name the target language and tell the model what to leave alone. Product names, code identifiers, and numbers usually stay as they are, and a short list of exceptions works better than a long style guide.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const text = `Neon branches let you create a copy of your database in about a second. Run migrations on the branch, test the change, and merge it when the checks pass. Compute scales to zero when nobody is connected, so a branch you forget about costs only storage.`;

const { text: translation } = await generateText({
  model: neon('gpt-5-mini'),
  system:
    'You translate product and developer documentation. Return only the translated text, with no notes or preamble. Keep product names, code identifiers, and numbers unchanged.',
  prompt: `Translate from English to German.\n\n${text}`,
});

console.log(translation);
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const text = `Neon branches let you create a copy of your database in about a second. Run migrations on the branch, test the change, and merge it when the checks pass. Compute scales to zero when nobody is connected, so a branch you forget about costs only storage.`;

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content:
        'You translate product and developer documentation. Return only the translated text, with no notes or preamble. Keep product names, code identifiers, and numbers unchanged.',
    },
    { role: 'user', content: `Translate from English to German.\n\n${text}` },
  ],
  max_tokens: 1200,
});

console.log(response.choices[0].message.content);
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

text = """Neon branches let you create a copy of your database in about a second. Run migrations on the branch, test the change, and merge it when the checks pass. Compute scales to zero when nobody is connected, so a branch you forget about costs only storage."""

response = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": "You translate product and developer documentation. Return only the translated text, with no notes or preamble. Keep product names, code identifiers, and numbers unchanged.",
        },
        {"role": "user", "content": f"Translate from English to German.\n\n{text}"},
    ],
    max_tokens=1200,
)

print(response.choices[0].message.content)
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
        "content": "You translate product and developer documentation. Return only the translated text, with no notes or preamble. Keep product names, code identifiers, and numbers unchanged."
      },
      {
        "role": "user",
        "content": "Translate from English to German.\n\nNeon branches let you create a copy of your database in about a second. Run migrations on the branch, test the change, and merge it when the checks pass. Compute scales to zero when nobody is connected, so a branch you forget about costs only storage."
      }
    ],
    "max_tokens": 1200
  }'
```

</CodeTabs>

For a formal or informal register, say which one you want and give one example sentence. "Use formal address" alone leaves the model to guess whether that means the pronoun, the verb forms, or both.

## Translate UI strings

Send the source as JSON and ask for the same keys back. The response schema lists every key, so a key the model skips or renames fails the parse instead of shipping a blank label.

Source strings:

```json
{
  "greeting": "Hi {name}, your branch {branchId} is ready.",
  "trial": "Your trial ends in {days} days.",
  "invite": "{inviter} invited you to the {workspace} workspace."
}
```

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const source = {
  greeting: 'Hi {name}, your branch {branchId} is ready.',
  trial: 'Your trial ends in {days} days.',
  invite: '{inviter} invited you to the {workspace} workspace.',
};

const { output } = await generateText({
  model: neon('gpt-5-mini'),
  output: Output.object({
    schema: z.object({
      strings: z.object({
        greeting: z.string(),
        trial: z.string(),
        invite: z.string(),
      }),
    }),
  }),
  system: `You localize UI strings from English to Spanish (es).
Keep every key in the JSON object and every {placeholder} exactly as it appears.
Use this glossary: Neon stays "Neon", branch is "rama", workspace is "espacio de trabajo", trial is "prueba".
Return only the localized strings.`,
  prompt: JSON.stringify(source, null, 2),
});

console.log(output.strings);
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const source = {
  greeting: 'Hi {name}, your branch {branchId} is ready.',
  trial: 'Your trial ends in {days} days.',
  invite: '{inviter} invited you to the {workspace} workspace.',
};

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content: `You localize UI strings from English to Spanish (es).
Keep every key in the JSON object and every {placeholder} exactly as it appears.
Use this glossary: Neon stays "Neon", branch is "rama", workspace is "espacio de trabajo", trial is "prueba".
Return only the localized strings.`,
    },
    { role: 'user', content: JSON.stringify(source, null, 2) },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'localized_strings',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          strings: {
            type: 'object',
            properties: {
              greeting: { type: 'string' },
              trial: { type: 'string' },
              invite: { type: 'string' },
            },
            required: ['greeting', 'trial', 'invite'],
            additionalProperties: false,
          },
        },
        required: ['strings'],
        additionalProperties: false,
      },
    },
  },
  max_tokens: 1200,
});

const { strings } = JSON.parse(response.choices[0].message.content ?? '{}');

console.log(strings);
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

source = {
    "greeting": "Hi {name}, your branch {branchId} is ready.",
    "trial": "Your trial ends in {days} days.",
    "invite": "{inviter} invited you to the {workspace} workspace.",
}

response = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": """You localize UI strings from English to Spanish (es).
Keep every key in the JSON object and every {placeholder} exactly as it appears.
Use this glossary: Neon stays "Neon", branch is "rama", workspace is "espacio de trabajo", trial is "prueba".
Return only the localized strings.""",
        },
        {"role": "user", "content": json.dumps(source, indent=2)},
    ],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "localized_strings",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "strings": {
                        "type": "object",
                        "properties": {
                            "greeting": {"type": "string"},
                            "trial": {"type": "string"},
                            "invite": {"type": "string"},
                        },
                        "required": ["greeting", "trial", "invite"],
                        "additionalProperties": False,
                    }
                },
                "required": ["strings"],
                "additionalProperties": False,
            },
        },
    },
    max_tokens=1200,
)

strings = json.loads(response.choices[0].message.content or "{}")["strings"]

print(strings)
```

</CodeTabs>

Check the result before you ship it. Compare the placeholders in each value with the source, and compare the key sets as well:

```typescript
function placeholders(value: string): string[] {
  return [...value.matchAll(/{(\w+)}/g)].map((match) => match[1]).sort();
}

function checkTranslation(
  source: Record<string, string>,
  translated: Record<string, string>
): void {
  const sourceKeys = Object.keys(source).sort().join(',');
  const translatedKeys = Object.keys(translated).sort().join(',');

  if (sourceKeys !== translatedKeys) {
    throw new Error(`Keys changed: expected ${sourceKeys}, got ${translatedKeys}`);
  }

  for (const [key, value] of Object.entries(source)) {
    if (placeholders(value).join(',') !== placeholders(translated[key]).join(',')) {
      throw new Error(`Placeholders changed in "${key}"`);
    }
  }
}

checkTranslation(source, strings);
```

A glossary keeps one term for one concept across the app. Put it in the system prompt and let the model apply it: for Spanish, `branch` becomes `rama` and `workspace` becomes `espacio de trabajo`. Keep the list short, because it counts as input tokens on every request. For a fixed glossary that doesn't change, prompt caching on the [Anthropic endpoint](/docs/ai-gateway/anthropic-messages#prompt-caching) removes the repeat cost.

Translated strings can be longer than the English source, so check the layout with the longest translated label rather than the English one.

## Gateway notes

- Batches of strings share one request, so send a whole file at a time. The model sees every string together and keeps terminology consistent within the batch.
- Request bodies are capped at 32 MiB before and after decompression. Split very large catalogs into several requests.
- A JSON response that gets cut off fails to parse. Leave room in `max_tokens` for the translated text, which is often longer than the source.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): every recipe on one page
- [Summarize text](/docs/ai-gateway/recipes/summarize): the same structured output pattern for summaries
- [Prompt caching](/docs/ai-gateway/anthropic-messages#prompt-caching): reuse a glossary or style guide across requests
- [Models](/docs/ai-gateway/models): model catalog, rate limits, and pricing

<NeedHelp/>
