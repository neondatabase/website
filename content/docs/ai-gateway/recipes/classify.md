---
title: Classify text
subtitle: Route text into categories with a chat model or a decision model
summary: >-
  Classify support tickets, messages, and documents on Neon AI Gateway. Use a
  chat model with structured output when you need labels plus extra extracted
  fields, or a System One decision model when you need calibrated probabilities
  and input-only token billing.
enableTableOfContents: true
updatedOn: '2026-12-06T06:04:24.839Z'
---

You have two ways to classify text on AI Gateway. Use a chat model with [structured output](/docs/ai-gateway/recipes/structured-output) when you want typed labels alongside extracted text like a summary or rationale. Use a [System One decision model](/docs/ai-gateway/decisions) when you want calibrated probabilities on fixed questions and billing on input tokens only.

Both sections below classify the same support ticket so you can compare the request shape and output side by side.

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)"]}>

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
npm install @typesafe-ai/sdk
```

```bash
pip install typesafe-sdk
```

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Classify with a chat model

Define an `enum` or `boolean` for each field in your schema so the model can only return allowed values. Add explicit criteria in field descriptions or the system prompt so the model knows where each boundary sits.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const classificationSchema = z.object({
  department: z
    .enum(['billing', 'platform', 'general'])
    .describe(
      'billing for invoices and charges, platform for database and connection issues, general for anything else',
    ),
  priority: z
    .enum(['low', 'normal', 'urgent'])
    .describe(
      'urgent when the customer is blocked or has a deadline within two days, normal when a workaround exists, low for general questions',
    ),
  needsEscalation: z
    .boolean()
    .describe('true when the customer asks for a fix by a specific deadline'),
});

const { output } = await generateText({
  model: neon('gpt-6-luna'), // or any catalog model, e.g. 'glm-5-3-flash'
  output: Output.object({ schema: classificationSchema }),
  instructions: 'Classify the support ticket according to the schema definitions.',
  prompt: ticket,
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

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const classificationSchema = z.object({
  department: z
    .enum(['billing', 'platform', 'general'])
    .describe(
      'billing for invoices and charges, platform for database and connection issues, general for anything else',
    ),
  priority: z
    .enum(['low', 'normal', 'urgent'])
    .describe(
      'urgent when the customer is blocked or has a deadline within two days, normal when a workaround exists, low for general questions',
    ),
  needsEscalation: z
    .boolean()
    .describe('true when the customer asks for a fix by a specific deadline'),
});

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna', // or any catalog model, e.g. 'glm-5-3-flash'
  messages: [
    { role: 'system', content: 'Classify the support ticket according to the schema definitions.' },
    { role: 'user', content: ticket },
  ],
  response_format: zodResponseFormat(classificationSchema, 'ticket_classification'),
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
import os
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

ticket = """Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then."""


class TicketClassification(BaseModel):
    department: Literal['billing', 'platform', 'general'] = Field(
        description='billing for invoices and charges, platform for database and connection issues, general for anything else'
    )
    priority: Literal['low', 'normal', 'urgent'] = Field(
        description='urgent when the customer is blocked or has a deadline within two days, normal when a workaround exists, low for general questions'
    )
    needsEscalation: bool = Field(
        description='true when the customer asks for a fix by a specific deadline'
    )


completion = client.chat.completions.parse(
    model='gpt-6-luna',  # or any catalog model, e.g. 'glm-5-3-flash'
    messages=[
        {'role': 'system', 'content': 'Classify the support ticket according to the schema definitions.'},
        {'role': 'user', 'content': ticket},
    ],
    response_format=TicketClassification,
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
        "content": "Classify the support ticket according to the schema definitions."
      },
      {
        "role": "user",
        "content": "Subject: Charged twice for the Team plan\n\nHi, I am Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then."
      }
    ],
    "response_format": {
      "type": "json_schema",
      "json_schema": {
        "name": "ticket_classification",
        "strict": true,
        "schema": {
          "type": "object",
          "properties": {
            "department": {
              "type": "string",
              "enum": ["billing", "platform", "general"],
              "description": "billing for invoices and charges, platform for database and connection issues, general for anything else"
            },
            "priority": {
              "type": "string",
              "enum": ["low", "normal", "urgent"],
              "description": "urgent when the customer is blocked or has a deadline within two days, normal when a workaround exists, low for general questions"
            },
            "needsEscalation": {
              "type": "boolean",
              "description": "true when the customer asks for a fix by a specific deadline"
            }
          },
          "required": ["department", "priority", "needsEscalation"],
          "additionalProperties": false
        }
      }
    },
    "max_tokens": 1200
  }'
```

</CodeTabs>

The parsed result is a JSON object you can route on or store:

```json
{
  "department": "billing",
  "priority": "urgent",
  "needsEscalation": true
}
```

## Classify with a decision model

A System One decision model doesn't generate text. You send the ticket as `state` alongside named questions, and it returns probabilities: the chosen option with per-option probabilities, a score on an ordered rubric, or the probability of a yes.

Neon AI Gateway serves `typesafeai-jev-1-14-0` (Jev 1.14) and `openjev-qwen35-4b` (OpenJev) on `/typesafe/v1/systemone`, and both bill on **input tokens only**. See [Decisions](/docs/ai-gateway/decisions) for the full endpoint reference.

<CodeTabs labels={["AI SDK", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)", "cURL"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { experimental_decide as decide } from 'ai';

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const { answers } = await decide({
  model: neon.decisionModel('typesafeai-jev-1-14-0'), // or 'openjev-qwen35-4b'
  state: ticket,
  questions: {
    department: {
      type: 'choice',
      instructions: 'Which team should handle this ticket?',
      criteria: {
        billing: 'Invoices, charges, and plan changes',
        platform: 'Database connections and limits',
        general: 'Product questions',
      },
    },
    priority: {
      type: 'score',
      instructions: 'How urgent is this ticket?',
      criteria: ['Low', 'Normal', 'Urgent'],
    },
    needsEscalation: {
      type: 'boolean',
      instructions: 'Is the customer asking for a fix before a specific deadline?',
    },
  },
});

console.log(answers.department.choice); // billing
console.log(answers.department.probabilities); // { billing: 1, platform: 0, general: 0 }
console.log(answers.priority.score); // 1.95
console.log(answers.needsEscalation.probability); // 0.97
```

```typescript shouldWrap
import { choice, noul, score, TypeSafeClient } from '@typesafe-ai/sdk';

const client = new TypeSafeClient({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/typesafe`,
  defaultModel: 'typesafeai-jev-1-14-0', // or 'openjev-qwen35-4b'
});

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const { answers } = await client.systemOne({
  state: ticket,
  questions: {
    department: choice('Which team should handle this ticket?', {
      billing: 'Invoices, charges, and plan changes',
      platform: 'Database connections and limits',
      general: 'Product questions',
    }),
    priority: score('How urgent is this ticket?', ['Low', 'Normal', 'Urgent']),
    needsEscalation: noul('Is the customer asking for a fix before a specific deadline?'),
  },
});

console.log(answers.department.choice); // billing
console.log(answers.department.confidence); // 1
console.log(answers.department.probabilities); // { billing: 1, platform: 0, general: 0 }
console.log(answers.priority.score); // 1.96
console.log(answers.needsEscalation.noul); // 0.97
```

```python shouldWrap
import os

from typesafe_sdk import Choice, Noul, Score, TypeSafeClient

ticket = """Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then."""

with TypeSafeClient(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/typesafe",
    model='typesafeai-jev-1-14-0',  # or 'openjev-qwen35-4b'
) as client:
    response = client.system_one(
        state=ticket,
        questions={
            'department': Choice(
                instructions='Which team should handle this ticket?',
                criteria={
                    'billing': 'Invoices, charges, and plan changes',
                    'platform': 'Database connections and limits',
                    'general': 'Product questions',
                },
            ),
            'priority': Score(
                instructions='How urgent is this ticket?',
                criteria=['Low', 'Normal', 'Urgent'],
            ),
            'needsEscalation': Noul(
                instructions='Is the customer asking for a fix before a specific deadline?'
            ),
        },
    )

department = response.answers['department']
print(department.choice)  # billing
print(department.confidence)  # 1.0
print(department.probabilities)  # {'billing': 1.0, 'platform': 0.0, 'general': 0.0}
print(response.answers['priority'].score)  # 1.96
print(response.answers['needsEscalation'].noul)  # 0.97
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/typesafe/v1/systemone" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "typesafeai-jev-1-14-0",
    "state": "Subject: Charged twice for the Team plan\n\nHi, I am Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.",
    "questions": {
      "department": {
        "type": "choice",
        "instructions": "Which team should handle this ticket?",
        "criteria": {
          "billing": "Invoices, charges, and plan changes",
          "platform": "Database connections and limits",
          "general": "Product questions"
        }
      },
      "priority": {
        "type": "score",
        "instructions": "How urgent is this ticket?",
        "criteria": ["Low", "Normal", "Urgent"]
      },
      "needsEscalation": {
        "type": "noul",
        "instructions": "Is the customer asking for a fix before a specific deadline?"
      }
    }
  }'
```

</CodeTabs>

The answers for this ticket look like this, with minor variations between runs:

```json
{
  "department": {
    "type": "choice",
    "choice": "billing",
    "confidence": 1.0,
    "probabilities": { "billing": 1.0, "platform": 0.0, "general": 0.0 }
  },
  "priority": {
    "type": "score",
    "score": 1.95,
    "legend": { "0": "Low", "1": "Normal", "2": "Urgent" }
  },
  "needsEscalation": {
    "type": "noul",
    "noul": 0.97
  }
}
```

Use the returned numbers to set routing thresholds in your application: for example, send a ticket to manual triage when the top department probability is below `0.8`, and treat a `score` above `1.5` as urgent.

The AI SDK (`ai@7.0.133` or later) names the yes/no question type `boolean` and returns `probability`. The TypeSafe SDKs and raw HTTP API use `noul` for both the question type and the response field.

## Next steps

- [Build a content moderation pipeline with Jev](/guides/jev-content-moderation): deploy a System One classification pipeline end to end
- [Evals](/docs/ai-gateway/recipes/evals): benchmark classification accuracy and latency across models and decision rubrics
- [Per-user cost and rate limits](/docs/ai-gateway/recipes/per-user-cost-rate-limits): enforce request and USD budget caps when classifying user-submitted traffic

<NeedHelp/>
