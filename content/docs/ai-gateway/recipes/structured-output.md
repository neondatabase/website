---
title: Structured output
subtitle: Return typed JSON that matches a schema
summary: >-
  Extract typed JSON from a model with Neon AI Gateway. Use a JSON schema on the
  chat completions endpoint, or the native Anthropic and Gemini formats, and
  parse the response into a typed object.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

Structured output makes a model return JSON that matches a schema, so you can parse the response into typed values instead of describing a format in the prompt and checking the result yourself. On Neon AI Gateway, the [chat completions](/docs/ai-gateway/chat-completions) endpoint accepts an OpenAI `response_format` with a JSON schema. The [Anthropic](/docs/ai-gateway/anthropic-messages) and [Gemini](/docs/ai-gateway/gemini) endpoints have native equivalents.

## Setup

Install the SDKs for the tabs you want to run:

```bash
npm install ai@7 @neon/ai-sdk-provider openai @mastra/core zod
```

```bash
pip install openai anthropic google-genai
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Model support

59 of the 67 released models in the [model catalog](/docs/ai-gateway/models) support structured output. `claude-opus-5-5`, `claude-fable-5-1`, and `claude-fable-5-2` don't. Embedding models and System One decision models are also excluded from the count because they don't generate chat text. Check the `features.structured_output` field on `GET /v1/models` or the catalog entry before you pick a model.

On `/v1/chat/completions`, some models return `message.content` as an array of typed blocks instead of a string. The TypeScript OpenAI SDK example normalizes both shapes with `textOf` before it parses the JSON. The AI SDK returns a parsed object, and the Anthropic and Gemini examples read a single text value, so only the OpenAI SDK example needs the helper.

Gemini models spend thinking tokens from the same `max_tokens` budget as the JSON response. A budget that's too small, such as 150 tokens, can run out before the JSON starts and leave `content` empty or truncated. Omit `max_tokens` or set it high enough for thinking plus the JSON. The chat completions examples set it to 2000.

## Extract a support ticket

This example extracts a support ticket from a customer message. The schema has five fields: `name`, `email`, `issue`, a `priority` enum, and an optional `orderId`. The examples use `gpt-5-mini`. Change the `model` field to another model that supports structured output, such as `claude-sonnet-4-6` or `gemini-3-flash`.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const supportTicket = z.object({
  name: z.string(),
  email: z.string(),
  issue: z.string(),
  priority: z.enum(['low', 'normal', 'high']),
  orderId: z.string().nullable(),
});

const result = await generateText({
  model: neon('gpt-5-mini'),
  system: 'Extract the support ticket fields from the message. Use null when a field is missing.',
  prompt:
    "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  output: Output.object({ schema: supportTicket }),
});

console.log(result.output);
```

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const schema: Record<string, unknown> = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    email: { type: 'string' },
    issue: { type: 'string' },
    priority: { type: 'string', enum: ['low', 'normal', 'high'] },
    orderId: { type: ['string', 'null'] },
  },
  required: ['name', 'email', 'issue', 'priority', 'orderId'],
  additionalProperties: false,
};

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content: 'Extract the support ticket fields from the message. Use null when a field is missing.',
    },
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'support_ticket',
      strict: true,
      schema,
    },
  },
  max_tokens: 2000,
});

// Some models return an array of content blocks instead of a string.
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

type SupportTicket = {
  name: string;
  email: string;
  issue: string;
  priority: 'low' | 'normal' | 'high';
  orderId: string | null;
};

const ticket = JSON.parse(textOf(response.choices[0].message.content)) as SupportTicket;

console.log(ticket);
```

```python shouldWrap
import json
import os
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)


class SupportTicket(BaseModel):
    name: str
    email: str
    issue: str
    priority: Literal['low', 'normal', 'high']
    orderId: str | None


response = client.chat.completions.parse(
    model='gpt-5-mini',
    messages=[
        {
            'role': 'system',
            'content': 'Extract the support ticket fields from the message. Use null when a field is missing.',
        },
        {
            'role': 'user',
            'content': "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
        },
    ],
    response_format=SupportTicket,
    max_tokens=2000,
)

print(response.choices[0].message.parsed)
```

```typescript shouldWrap
import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';
import { z } from 'zod';

const ticketAgent = new Agent({
  id: 'ticket-agent',
  name: 'Ticket agent',
  instructions: 'Extract the support ticket fields from the message. Use null when a field is missing.',
  model: neon('gpt-5-mini'),
});

const result = await ticketAgent.generate(
  "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  {
    structuredOutput: {
      schema: z.object({
        name: z.string(),
        email: z.string(),
        issue: z.string(),
        priority: z.enum(['low', 'normal', 'high']),
        orderId: z.string().nullable(),
      }),
    },
  },
);

console.log(result.object);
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
        "content": "Extract the support ticket fields from the message. Use null when a field is missing."
      },
      {
        "role": "user",
        "content": "Hi, I am Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me."
      }
    ],
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "name": "support_ticket",
        "strict": true,
        "schema": {
          "type": "object",
          "properties": {
            "name": { "type": "string" },
            "email": { "type": "string" },
            "issue": { "type": "string" },
            "priority": { "type": "string", "enum": ["low", "normal", "high"] },
            "orderId": { "type": ["string", "null"] }
          },
          "required": ["name", "email", "issue", "priority", "orderId"],
          "additionalProperties": false
        }
      }
    },
    "max_tokens": 2000
  }'
```

</CodeTabs>

The response puts the JSON in `choices[0].message.content`. With a Pydantic model, `client.chat.completions.parse` validates the response and returns it on `message.parsed`. With the AI SDK, the parsed value is on `result.output`; with Mastra, it's on `result.object`.

## Provider-native SDKs

The native endpoints expose structured output without the OpenAI-compatible wrapper. Anthropic uses `output_config.format`, and Gemini uses `responseMimeType` with `responseSchema`.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const message = await client.messages.create({
  model: 'claude-sonnet-4-6',
  max_tokens: 2000,
  system: 'Extract the support ticket fields from the message. Use null when a field is missing.',
  messages: [
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
  output_config: {
    format: {
      type: 'json_schema',
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          email: { type: 'string' },
          issue: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'normal', 'high'] },
          orderId: { type: ['string', 'null'] },
        },
        required: ['name', 'email', 'issue', 'priority', 'orderId'],
        additionalProperties: false,
      },
    },
  },
});

type SupportTicket = {
  name: string;
  email: string;
  issue: string;
  priority: 'low' | 'normal' | 'high';
  orderId: string | null;
};

const text = message.content
  .filter((block) => block.type === 'text')
  .map((block) => block.text)
  .join('');

const ticket = JSON.parse(text) as SupportTicket;

console.log(ticket);
```

```python shouldWrap
import json
import os

import anthropic

client = anthropic.Anthropic(
    auth_token=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

message = client.messages.create(
    model='claude-sonnet-4-6',
    max_tokens=2000,
    system='Extract the support ticket fields from the message. Use null when a field is missing.',
    messages=[
        {
            'role': 'user',
            'content': "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
        }
    ],
    output_config={
        'format': {
            'type': 'json_schema',
            'schema': {
                'type': 'object',
                'properties': {
                    'name': {'type': 'string'},
                    'email': {'type': 'string'},
                    'issue': {'type': 'string'},
                    'priority': {'type': 'string', 'enum': ['low', 'normal', 'high']},
                    'orderId': {'type': ['string', 'null']},
                },
                'required': ['name', 'email', 'issue', 'priority', 'orderId'],
                'additionalProperties': False,
            },
        },
    },
)

text = ''.join(block.text for block in message.content if block.type == 'text')
print(json.loads(text))
```

```typescript shouldWrap
import { GoogleGenAI, Type } from '@google/genai';

const client = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: {
      Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    },
  },
});

const response = await client.models.generateContent({
  model: 'gemini-3-flash',
  contents:
    "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  config: {
    systemInstruction:
      'Extract the support ticket fields from the message. Use null when a field is missing.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        issue: { type: Type.STRING },
        priority: { type: Type.STRING, enum: ['low', 'normal', 'high'] },
        orderId: { type: Type.STRING, nullable: true },
      },
      required: ['name', 'email', 'issue', 'priority', 'orderId'],
    },
  },
});

type SupportTicket = {
  name: string;
  email: string;
  issue: string;
  priority: 'low' | 'normal' | 'high';
  orderId: string | null;
};

const ticket = JSON.parse(response.text ?? '{}') as SupportTicket;

console.log(ticket);
```

```python shouldWrap
import json
import os

from google import genai
from google.genai import types

client = genai.Client(
    api_key='placeholder',
    http_options=types.HttpOptions(
        api_version='v1beta',
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        headers={'Authorization': f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
    ),
)

response = client.models.generate_content(
    model='gemini-3-flash',
    contents="Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    config=types.GenerateContentConfig(
        system_instruction='Extract the support ticket fields from the message. Use null when a field is missing.',
        response_mime_type='application/json',
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                'name': types.Schema(type=types.Type.STRING),
                'email': types.Schema(type=types.Type.STRING),
                'issue': types.Schema(type=types.Type.STRING),
                'priority': types.Schema(type=types.Type.STRING, enum=['low', 'normal', 'high']),
                'orderId': types.Schema(type=types.Type.STRING, nullable=True),
            },
            required=['name', 'email', 'issue', 'priority', 'orderId'],
        ),
    ),
)

print(json.loads(response.text))
```

</CodeTabs>

## Structured output vs. Decisions

[Decision models](/docs/ai-gateway/decisions) answer a fixed question about text or JSON. You send a state and named questions, and get back probabilities: the chance of a yes, the option a model picked, or a score against a rubric. They're billed on input tokens only. Use them when a yes/no, a choice from a list, or a score is all you need.

Use structured output when the model has to generate new text or extract free-form fields into a schema, as in the support ticket example. A decision model can classify that message as high priority, but it can't return the customer's name, email, and issue in one typed object.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [Tool calling](/docs/ai-gateway/recipes/tool-calling): let a model call your functions
- [Decisions](/docs/ai-gateway/decisions): yes/no, choice, and score questions with input-only billing
- [Model reference](/docs/ai-gateway/models): the full model catalog and `structured_output` support

<NeedHelp/>
