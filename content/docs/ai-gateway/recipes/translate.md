---
title: Translate text
subtitle: Translate plain text and UI strings with a chat model
summary: >-
  Translate plain text and JSON UI strings with a chat model on Neon AI Gateway.
  Use a system prompt for tone and glossary terms, and structured output to keep
  JSON keys and {placeholder} variables intact.
enableTableOfContents: true
updatedOn: '2026-12-14T12:26:06.231Z'
---

Translate text with a chat model on Neon AI Gateway. Use a system prompt to control tone and glossary terms, and structured output to keep JSON keys and `{placeholder}` variables intact.

The OpenAI SDK and cURL examples use the [chat completions](/docs/ai-gateway/chat-completions) endpoint. The AI SDK examples use `@neon/ai-sdk-provider`, which picks the endpoint for each model: GPT models go to the [Responses](/docs/ai-gateway/openai-responses) endpoint, Claude models to the [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint, and other models to chat completions. Either way, you can switch to any model in the [model catalog](https://neon.com/ai-gateway#models) by changing the `model` field.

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

## Translate plain text

Tell the model the target language and ask for only the translation so it skips explanations or preamble.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const text =
  'The morning train leaves Central Station at 7:00 a.m. Buy a ticket online to pick your seat.';

const { text: translation } = await generateText({
  model: neon('gpt-6-luna'), // or any catalog model, e.g. 'claude-sonnet-5-5'
  instructions: 'Translate the text to German. Return only the translation, with no notes or preamble.',
  prompt: text,
});

console.log(translation);
```

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const text =
  'The morning train leaves Central Station at 7:00 a.m. Buy a ticket online to pick your seat.';

const response = await client.chat.completions.create({
  model: 'gpt-6-luna', // or any catalog model, e.g. 'claude-sonnet-5-5'
  messages: [
    {
      role: 'system',
      content:
        'Translate the text to German. Return only the translation, with no notes or preamble.',
    },
    { role: 'user', content: text },
  ],
});

console.log(response.choices[0]?.message.content);
```

```python shouldWrap
import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

text = 'The morning train leaves Central Station at 7:00 a.m. Buy a ticket online to pick your seat.'

response = client.chat.completions.create(
    model='gpt-6-luna',  # or any catalog model, e.g. 'claude-sonnet-5-5'
    messages=[
        {
            'role': 'system',
            'content': 'Translate the text to German. Return only the translation, with no notes or preamble.',
        },
        {'role': 'user', 'content': text},
    ],
)

print(response.choices[0].message.content)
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
        "content": "Translate the text to German. Return only the translation, with no notes or preamble."
      },
      {
        "role": "user",
        "content": "The morning train leaves Central Station at 7:00 a.m. Buy a ticket online to pick your seat."
      }
    ]
  }'
```

</CodeTabs>

The response is the translated text:

```text
Der Morgenzug fährt um 7:00 Uhr vom Hauptbahnhof ab. Kaufen Sie ein Ticket online, um Ihren Sitzplatz zu wählen.
```

## Translate UI strings

When translating app copy, send your strings as JSON and enforce the exact keys with [structured output](/docs/ai-gateway/recipes/structured-output). Use the system prompt to keep `{placeholder}` variables unchanged and define any fixed glossary terms.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const source = {
  greeting: 'Hi {name}, your order {orderId} is ready for pickup.',
  reminder: 'Your subscription renews in {days} days.',
  invite: '{inviter} invited you to the {teamName} team.',
};

const localizedStringsSchema = z.object({
  greeting: z.string(),
  reminder: z.string(),
  invite: z.string(),
});

const { output } = await generateText({
  model: neon('gpt-6-luna'), // or any catalog model, e.g. 'claude-sonnet-5-5'
  output: Output.object({ schema: localizedStringsSchema }),
  instructions: `Translate these UI strings from English to Spanish.
Keep every {placeholder} unchanged. Use "pedido" for order and "equipo" for team.`,
  prompt: JSON.stringify(source, null, 2),
});

console.log(output);
```

```typescript shouldWrap
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const source = {
  greeting: 'Hi {name}, your order {orderId} is ready for pickup.',
  reminder: 'Your subscription renews in {days} days.',
  invite: '{inviter} invited you to the {teamName} team.',
};

const localizedStringsSchema = z.object({
  greeting: z.string(),
  reminder: z.string(),
  invite: z.string(),
});

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna', // or any catalog model, e.g. 'claude-sonnet-5-5'
  messages: [
    {
      role: 'system',
      content: `Translate these UI strings from English to Spanish.
Keep every {placeholder} unchanged. Use "pedido" for order and "equipo" for team.`,
    },
    { role: 'user', content: JSON.stringify(source, null, 2) },
  ],
  response_format: zodResponseFormat(localizedStringsSchema, 'localized_strings'),
  max_tokens: 1200,
});

const choice = completion.choices[0];
if (!choice) {
  throw new Error('The model returned no completion choice.');
}
if (choice.message.refusal) {
  throw new Error(choice.message.refusal);
}

console.log(choice.message.parsed);
```

```python shouldWrap
import json
import os

from openai import OpenAI
from pydantic import BaseModel

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

source = {
    'greeting': 'Hi {name}, your order {orderId} is ready for pickup.',
    'reminder': 'Your subscription renews in {days} days.',
    'invite': '{inviter} invited you to the {teamName} team.',
}


class LocalizedStrings(BaseModel):
    greeting: str
    reminder: str
    invite: str


completion = client.chat.completions.parse(
    model='gpt-6-luna',  # or any catalog model, e.g. 'claude-sonnet-5-5'
    messages=[
        {
            'role': 'system',
            'content': """Translate these UI strings from English to Spanish.
Keep every {placeholder} unchanged. Use "pedido" for order and "equipo" for team.""",
        },
        {'role': 'user', 'content': json.dumps(source, indent=2)},
    ],
    response_format=LocalizedStrings,
    max_tokens=1200,
)

print(completion.choices[0].message.parsed)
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
        "content": "Translate these UI strings from English to Spanish. Keep every {placeholder} unchanged. Use \"pedido\" for order and \"equipo\" for team."
      },
      {
        "role": "user",
        "content": "{\"greeting\":\"Hi {name}, your order {orderId} is ready for pickup.\",\"reminder\":\"Your subscription renews in {days} days.\",\"invite\":\"{inviter} invited you to the {teamName} team.\"}"
      }
    ],
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "name": "localized_strings",
        "strict": true,
        "schema": {
          "type": "object",
          "properties": {
            "greeting": { "type": "string" },
            "reminder": { "type": "string" },
            "invite": { "type": "string" }
          },
          "required": ["greeting", "reminder", "invite"],
          "additionalProperties": false
        }
      }
    },
    "max_tokens": 1200
  }'
```

</CodeTabs>

The parsed response keeps every key and placeholder intact:

```json
{
  "greeting": "Hola {name}, tu pedido {orderId} está listo para recoger.",
  "reminder": "Tu suscripción se renueva en {days} días.",
  "invite": "{inviter} te invitó al equipo {teamName}."
}
```

## Next steps

- [Evals](/docs/ai-gateway/recipes/evals): compare translation quality, latency, and cost across models
- [Summarize text](/docs/ai-gateway/recipes/summarize): stream responses and chunk long documents that exceed one prompt
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): retry rate limits and fall back to another provider during batch localization

<NeedHelp/>
