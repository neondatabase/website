---
title: Structured output
subtitle: Return typed JSON that matches a schema
summary: >-
  Extract typed JSON from a model with Neon AI Gateway. Send a JSON schema on the
  Responses API, the Anthropic Messages API, or the Gemini API, and get a typed
  object back from the official SDK helpers.
enableTableOfContents: true
updatedOn: '2026-12-22T17:05:18.254Z'
---

Structured output makes a model return JSON that matches a schema you provide.

## How it works

You provide a JSON Schema alongside your request. The schema defines the expected fields, their data types, and which fields are required. You can use `description` to guide the model on what each field should contain, and `enum` to restrict a field to a predefined set of values.

Neon AI Gateway supports structured output across multiple providers. The [chat completions](/docs/ai-gateway/chat-completions) endpoint accepts an OpenAI-compatible `response_format` containing a JSON Schema, and the [Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoints offer their own native equivalents.

For example, the following schema could define a support ticket containing a customer's name, email, issue description, priority, and order number. Given a natural-language message, the LLM can extract the relevant information and return it in the expected structure, ready to be parsed into a typed object.

```json
{
  "name": "Alex Lopez",
  "email": "alex@example.com",
  "issue": "Order A-1042 arrived with a cracked screen and needs a replacement",
  "priority": "high",
  "orderId": "A-1042"
}
```

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)", "Mastra"]}>

```bash
npm install ai@7 @neon/ai-sdk-provider zod
```

```bash
npm install openai zod
```

```bash
pip install openai pydantic
```

```bash
npm install @anthropic-ai/sdk zod
```

```bash
pip install anthropic pydantic
```

```bash
npm install @google/genai
```

```bash
pip install google-genai
```

```bash
npm install @mastra/core @neon/ai-sdk-provider zod
```

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Extract a support ticket

The following examples show how to extract a support ticket from a natural-language message using structured output with various SDKs.

### OpenAI Responses API

The following examples use the OpenAI Responses API, which supports most OpenAI models. See [Models](/docs/ai-gateway/models#which-endpoint-to-use) for the complete list.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const ticketSchema = z.object({
  name: z.string().describe('Customer name, or an empty string when the message does not include one'),
  email: z.string().describe('The email address of the customer'),
  issue: z.string().describe('What the customer needs help with, in one sentence'),
  priority: z.enum(['low', 'normal', 'high']).describe('How urgent the request is'),
  orderId: z.string().nullable().describe('Order number, or null when the message has no order number'),
});

const response = await client.responses.parse({
  model: 'gpt-6-astra', // or another OpenAI model, e.g. 'gpt-6-1-terra'
  instructions: 'Extract the support ticket fields from the message.',
  input:
    "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  text: {
    format: zodTextFormat(ticketSchema, 'support_ticket'),
  },
});

console.log(response.output_parsed);
```

```python shouldWrap
import os
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)


class SupportTicket(BaseModel):
    name: str = Field(
        description='Customer name, or an empty string when the message does not include one'
    )
    email: str = Field(description='The email address of the customer')
    issue: str = Field(description='What the customer needs help with, in one sentence')
    priority: Literal['low', 'normal', 'high'] = Field(description='How urgent the request is')
    orderId: str | None = Field(
        description='Order number, or null when the message has no order number'
    )


response = client.responses.parse(
    model='gpt-6-astra',  # or another OpenAI model, e.g. 'gpt-6-1-terra'
    instructions='Extract the support ticket fields from the message.',
    input="Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    text_format=SupportTicket,
)

print(response.output_parsed)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-6-astra",
    "instructions": "Extract the support ticket fields from the message.",
    "input": "Hi, I am Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    "text": {
      "format": {
        "type": "json_schema",
        "name": "support_ticket",
        "strict": true,
        "schema": {
          "type": "object",
          "properties": {
            "name": { "type": "string", "description": "Customer name, or an empty string when the message does not include one" },
            "email": { "type": "string", "description": "The email address of the customer" },
            "issue": { "type": "string", "description": "What the customer needs help with, in one sentence" },
            "priority": { "type": "string", "enum": ["low", "normal", "high"], "description": "How urgent the request is" },
            "orderId": { "type": ["string", "null"], "description": "Order number, or null when the message has no order number" }
          },
          "required": ["name", "email", "issue", "priority", "orderId"],
          "additionalProperties": false
        }
      }
    }
  }'
```

</CodeTabs>

### OpenAI Chat Completions

The following examples use the OpenAI-compatible Chat Completions API, which supports most models in the [catalog](/docs/ai-gateway/overview#available-models). See [Models](/docs/ai-gateway/models#which-endpoint-to-use) for the complete list.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "TypeScript (raw JSON Schema)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const ticketSchema = z.object({
  name: z.string().describe('Customer name, or an empty string when the message does not include one'),
  email: z.string().describe('The email address of the customer'),
  issue: z.string().describe('What the customer needs help with, in one sentence'),
  priority: z.enum(['low', 'normal', 'high']).describe('How urgent the request is'),
  orderId: z.string().nullable().describe('Order number, or null when the message has no order number'),
});

const result = await generateText({
  model: neon('glm-5-3-flash'), // or any catalog model, e.g. 'gpt-6-luna'
  output: Output.object({ schema: ticketSchema }),
  instructions: 'Extract the support ticket fields from the message.',
  messages: [
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
});

console.log(result.output);
```

```typescript shouldWrap
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const ticketSchema = z.object({
  name: z.string().describe('Customer name, or an empty string when the message does not include one'),
  email: z.string().describe('The email address of the customer'),
  issue: z.string().describe('What the customer needs help with, in one sentence'),
  priority: z.enum(['low', 'normal', 'high']).describe('How urgent the request is'),
  orderId: z.string().nullable().describe('Order number, or null when the message has no order number'),
});

const completion = await client.chat.completions.parse({
  model: 'glm-5-3-flash', // or any catalog model, e.g. 'gemini-3-8-flash'
  messages: [
    { role: 'system', content: 'Extract the support ticket fields from the message.' },
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
  response_format: zodResponseFormat(ticketSchema, 'support_ticket'),
  max_tokens: 2000,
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

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

// The same JSON Schema works for every provider.
const schema = {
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
  model: 'glm-5-3-flash', // or any catalog model, e.g. 'gemini-3-8-flash'
  messages: [
    { role: 'system', content: 'Extract the support ticket fields from the message.' },
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: { name: 'support_ticket', strict: true, schema },
  },
  max_tokens: 2000,
});

const choice = response.choices[0];
if (!choice) {
  throw new Error('The model returned no completion choice.');
}
if (choice.message.refusal) {
  throw new Error(choice.message.refusal);
}

const raw = choice.message.content;
const text =
  typeof raw === 'string'
    ? raw
    : ((raw ?? []) as { type: string; text?: string }[])
        .filter((block) => block.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('');

const ticket = JSON.parse(text) as SupportTicket;

type SupportTicket = {
  name: string;
  email: string;
  issue: string;
  priority: 'low' | 'normal' | 'high';
  orderId: string | null;
};

console.log(ticket);
```

```python shouldWrap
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
    model='glm-5-3-flash',  # or any catalog model, e.g. 'gemini-3-8-flash'
    messages=[
        {'role': 'system', 'content': 'Extract the support ticket fields from the message.'},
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
  instructions: 'Extract the support ticket fields from the message.',
  model: neon('glm-5-3-flash'), // or any catalog model, e.g. 'gpt-6-luna'
});

const result = await ticketAgent.generate(
  "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  {
    structuredOutput: {
      schema: z.object({
        name: z.string().describe('Customer name, or an empty string when the message does not include one'),
        email: z.string().describe('The email address of the customer'),
        issue: z.string().describe('What the customer needs help with, in one sentence'),
        priority: z.enum(['low', 'normal', 'high']).describe('How urgent the request is'),
        orderId: z.string().nullable().describe('Order number, or null when the message has no order number'),
      }),
    },
  },
);

console.log(result.object);
```

</CodeTabs>

Each example prints the same object, with different wording in `issue`:

```json
{
  "name": "Alex Lopez",
  "email": "alex@example.com",
  "issue": "Order A-1042 arrived with a cracked screen and needs a replacement",
  "priority": "high",
  "orderId": "A-1042"
}
```

The parsed object is in `result.output` with the AI SDK, `choice.message.parsed` with OpenAI SDK on chat completions, `output_parsed` with `responses.parse`, `parsed_output` with `messages.parse`, and `result.object` with Mastra.

### Provider-native SDKs

The native SDKs for Anthropic and Gemini also support structured output.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const ticketSchema = z.object({
  name: z.string().describe('Customer name, or an empty string when the message does not include one'),
  email: z.string().describe('The email address of the customer'),
  issue: z.string().describe('What the customer needs help with, in one sentence'),
  priority: z.enum(['low', 'normal', 'high']).describe('How urgent the request is'),
  orderId: z.string().nullable().describe('Order number, or null when the message has no order number'),
});

const message = await client.messages.parse({
  model: 'claude-sonnet-5-5', // or another Claude model, e.g. 'claude-haiku-5-5'
  max_tokens: 2000,
  system: 'Extract the support ticket fields from the message.',
  messages: [
    {
      role: 'user',
      content:
        "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    },
  ],
  output_config: {
    format: zodOutputFormat(ticketSchema),
  },
});

console.log(message.parsed_output);
```

```python shouldWrap
import os
from typing import Literal

import anthropic
from pydantic import BaseModel, Field

client = anthropic.Anthropic(
    auth_token=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)


class SupportTicket(BaseModel):
    name: str = Field(
        description='Customer name, or an empty string when the message does not include one'
    )
    email: str = Field(description='The email address of the customer')
    issue: str = Field(description='What the customer needs help with, in one sentence')
    priority: Literal['low', 'normal', 'high'] = Field(description='How urgent the request is')
    orderId: str | None = Field(
        description='Order number, or null when the message has no order number'
    )


message = client.messages.parse(
    model='claude-sonnet-5-5',  # or another Claude model, e.g. 'claude-haiku-5-5'
    max_tokens=2000,
    system='Extract the support ticket fields from the message.',
    messages=[
        {
            'role': 'user',
            'content': "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
        }
    ],
    output_format=SupportTicket,
)

print(message.parsed_output)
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
  model: 'gemini-3-8-flash', // or another Gemini model, e.g. 'gemini-4-carbon'
  contents:
    "Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
  config: {
    systemInstruction: 'Extract the support ticket fields from the message.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Customer name, or an empty string when the message does not include one' },
        email: { type: Type.STRING, description: 'The email address of the customer' },
        issue: { type: Type.STRING, description: 'What the customer needs help with, in one sentence' },
        priority: { type: Type.STRING, enum: ['low', 'normal', 'high'], description: 'How urgent the request is' },
        orderId: {
          // A union type such as ['string', 'null'] works too, but the Type enum only names single types.
          type: Type.STRING,
          nullable: true,
          description: 'Order number, or null when the message has no order number',
        },
      },
      required: ['name', 'email', 'issue', 'priority', 'orderId'],
    },
  },
});

const ticket = JSON.parse(response.text ?? '{}');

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
    model='gemini-3-8-flash',  # or another Gemini model, e.g. 'gemini-4-carbon'
    contents="Hi, I'm Alex Lopez. My email is alex@example.com. My order A-1042 arrived with a cracked screen and I need a replacement. This is urgent for me.",
    config=types.GenerateContentConfig(
        system_instruction='Extract the support ticket fields from the message.',
        response_mime_type='application/json',
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                'name': types.Schema(
                    type=types.Type.STRING,
                    description='Customer name, or an empty string when the message does not include one',
                ),
                'email': types.Schema(
                    type=types.Type.STRING, description='The email address of the customer'
                ),
                'issue': types.Schema(
                    type=types.Type.STRING,
                    description='What the customer needs help with, in one sentence',
                ),
                'priority': types.Schema(
                    type=types.Type.STRING,
                    enum=['low', 'normal', 'high'],
                    description='How urgent the request is',
                ),
                'orderId': types.Schema(
                    type=types.Type.STRING,
                    nullable=True,
                    description='Order number, or null when the message has no order number',
                ),
            },
            required=['name', 'email', 'issue', 'priority', 'orderId'],
        ),
    ),
)

print(json.loads(response.text))
```

</CodeTabs>

The Anthropic endpoint serves the models in its [supported list](/docs/ai-gateway/anthropic-messages#supported-models), and the Gemini endpoint serves Google models only. Sending a model that the endpoint doesn't serve returns `400`.

## Model support

Most chat models in the [model catalog](https://neon.com/ai-gateway#models) support structured output. Check the top-level `structured_output` boolean for each model in [`neon.com/models.json`](https://neon.com/models.json) (under `neon.models.<id>.structured_output`) before you pick a model, since support can differ by model and endpoint.

## Next steps

- [Classify text](/docs/ai-gateway/recipes/classify): route support tickets and messages using schemas or System One decision models
- [Invoice and receipt extraction](/docs/ai-gateway/recipes/invoice-extraction): extract structured line items from PDFs and images and validate the totals
- [Tool calling](/docs/ai-gateway/recipes/tool-calling): define typed tool arguments and run multi-step function loops

<NeedHelp/>
