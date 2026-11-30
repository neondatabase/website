---
title: Classify text
subtitle: Route text into categories with a chat model or a decision model
summary: >-
  Classify support tickets, messages, and documents with structured output from
  a chat model, or with System One decision models that return calibrated
  probabilities and bill only for input tokens.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

Two endpoints on Neon AI Gateway classify text. A chat model with structured output returns the labels you define, plus any fields you ask for. A [System One decision model](/docs/ai-gateway/decisions) answers a fixed set of questions with probabilities and bills only for input tokens. Both examples use the same support ticket, so you can compare the two.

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
- TypeSafe SDK: `npm install @typesafe-ai/sdk dotenv` or `pip install typesafe-sdk python-dotenv`

## Option 1: Structured classification with a chat model

Send the ticket and a schema that lists the allowed values for each field. Enums keep the output inside the set, and `strict: true` makes the provider enforce the schema.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const { output } = await generateText({
  model: neon('gpt-5-mini'),
  output: Output.object({
    schema: z.object({
      department: z.enum(['billing', 'platform', 'general']),
      priority: z.enum(['low', 'normal', 'urgent']),
      needsEscalation: z.boolean(),
    }),
  }),
  system: `Classify support tickets.
- department: billing for invoices and charges, platform for database and connection issues, general for anything else.
- priority: urgent when the customer is blocked or has a deadline within two days, normal for work with a workaround, low for questions.
- needsEscalation: true when the customer asks for a fix by a specific deadline.`,
  prompt: ticket,
});

console.log(output);
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content: `Classify support tickets.
- department: billing for invoices and charges, platform for database and connection issues, general for anything else.
- priority: urgent when the customer is blocked or has a deadline within two days, normal for work with a workaround, low for questions.
- needsEscalation: true when the customer asks for a fix by a specific deadline.`,
    },
    { role: 'user', content: ticket },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'ticket_classification',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          department: { type: 'string', enum: ['billing', 'platform', 'general'] },
          priority: { type: 'string', enum: ['low', 'normal', 'urgent'] },
          needsEscalation: { type: 'boolean' },
        },
        required: ['department', 'priority', 'needsEscalation'],
        additionalProperties: false,
      },
    },
  },
  max_tokens: 1200,
});

const classification = JSON.parse(response.choices[0].message.content ?? '{}');

console.log(classification.department);
console.log(classification.priority);
console.log(classification.needsEscalation);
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

ticket = """Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then."""

response = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": """Classify support tickets.
- department: billing for invoices and charges, platform for database and connection issues, general for anything else.
- priority: urgent when the customer is blocked or has a deadline within two days, normal for work with a workaround, low for questions.
- needsEscalation: true when the customer asks for a fix by a specific deadline.""",
        },
        {"role": "user", "content": ticket},
    ],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "ticket_classification",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "department": {
                        "type": "string",
                        "enum": ["billing", "platform", "general"],
                    },
                    "priority": {"type": "string", "enum": ["low", "normal", "urgent"]},
                    "needsEscalation": {"type": "boolean"},
                },
                "required": ["department", "priority", "needsEscalation"],
                "additionalProperties": False,
            },
        },
    },
    max_tokens=1200,
)

classification = json.loads(response.choices[0].message.content or "{}")

print(classification["department"])
print(classification["priority"])
print(classification["needsEscalation"])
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
        "content": "Classify support tickets. department: billing for invoices and charges, platform for database and connection issues, general for anything else. priority: urgent when the customer is blocked or has a deadline within two days, normal for work with a workaround, low for questions. needsEscalation: true when the customer asks for a fix by a specific deadline."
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
            "department": { "type": "string", "enum": ["billing", "platform", "general"] },
            "priority": { "type": "string", "enum": ["low", "normal", "urgent"] },
            "needsEscalation": { "type": "boolean" }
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

The response is a JSON object you can store or route on:

```json
{ "department": "billing", "priority": "urgent", "needsEscalation": true }
```

Write the label definitions in the system prompt. "Urgent when the customer is blocked or has a deadline within two days" gives the model something to apply, where "urgent" alone leaves it guessing.

If you want a confidence number next to the label, add a numeric field to the schema and ask for a value between 0 and 1. Treat it as the model's estimate rather than a calibrated probability. When you need calibrated numbers, use option 2.

## Option 2: Classification with System One decision models

A decision model doesn't write a reply. You send the ticket as the `state` and a set of named questions, and it returns numbers: the option it picked with per-option probabilities, an expected level on a scale, or the probability of a yes.

Use `typesafeai-jev-1-14-0` (Jev 1.14) or `openjev-qwen35-4b` (OpenJev). Both are billed on input tokens only. [Decisions](/docs/ai-gateway/decisions) covers the endpoint, question types, and response fields.

<CodeTabs labels={["AI SDK", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { experimental_decide as decide } from 'ai';

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const { answers } = await decide({
  model: neon.decisionModel('typesafeai-jev-1-14-0'),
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
import 'dotenv/config';
import { choice, noul, score, TypeSafeClient } from '@typesafe-ai/sdk';

const client = new TypeSafeClient({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/typesafe`,
  defaultModel: 'typesafeai-jev-1-14-0',
});

const ticket = `Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then.`;

const { answers, usage } = await client.systemOne({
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
console.log(usage); // { input_tokens: 440, output_tokens: 71 }
```

```python shouldWrap
import os

from dotenv import load_dotenv
from typesafe_sdk import Choice, Noul, Score, TypeSafeClient

load_dotenv()

ticket = """Subject: Charged twice for the Team plan

Hi, I'm Alex Lopez. I upgraded to the Team plan on Friday and the invoice shows two charges of $69. Our renewal runs on Monday, so I need the extra charge refunded before then."""

with TypeSafeClient(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/typesafe",
    model="typesafeai-jev-1-14-0",
) as client:
    response = client.system_one(
        state=ticket,
        questions={
            "department": Choice(
                instructions="Which team should handle this ticket?",
                criteria={
                    "billing": "Invoices, charges, and plan changes",
                    "platform": "Database connections and limits",
                    "general": "Product questions",
                },
            ),
            "priority": Score(
                instructions="How urgent is this ticket?",
                criteria=["Low", "Normal", "Urgent"],
            ),
            "needsEscalation": Noul(
                instructions="Is the customer asking for a fix before a specific deadline?"
            ),
        },
    )

department = response.answers["department"]
print(department.choice)  # billing
print(department.confidence)  # 1.0
print(department.probabilities)  # {'billing': 1.0, 'platform': 0.0, 'general': 0.0}
print(response.answers["priority"].score)  # 1.96
print(response.answers["needsEscalation"].noul)  # 0.97
print(response.usage)  # input_tokens=440 output_tokens=71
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

The answers for this ticket look like this, with small variations between runs:

```json
{
  "department": {
    "choice": "billing",
    "probabilities": { "billing": 1.0, "platform": 0.0, "general": 0.0 }
  },
  "priority": { "score": 1.95, "legend": { "0": "Low", "1": "Normal", "2": "Urgent" } },
  "needsEscalation": { "noul": 0.97 }
}
```

Route on the numbers. Send a ticket to a person when the top department is below `0.8`, and treat a `score` above `1.5` as urgent.

The AI SDK calls the yes/no question type `boolean` and returns the answer as `probability`. The TypeSafe SDKs use `noul` and return `noul`. A `score` can land between two levels, so read `probabilities` when you need the full distribution.

## Which approach to choose

|             | Chat model with structured output                              | System One decision model                                            |
| ----------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| Output      | Labels, plus any fields you define                             | Probabilities for each question, with no generated text              |
| Flexibility | Any labels and fields, changed by editing the prompt or schema | Questions are fixed per request; each choice is one of your criteria |
| Cost        | Input and output tokens                                        | Input tokens only                                                    |
| Best for    | Rich records with a reason, a summary, or extracted fields     | High-volume routing where you threshold a number                     |

Use a chat model when the classification needs a reason, a summary, or extracted fields alongside the label. Use a decision model when you only need the label and a probability, or when you classify a large volume and want to pay for input tokens only.

## Gateway notes

- The chat examples use `gpt-5-mini`, which accepts `response_format` with a JSON schema on the chat completions endpoint. Check that a replacement model accepts the same field before you switch.
- Decision models are available only on `/typesafe/v1/systemone`. A decision model sent to `/v1/chat/completions` returns `400`.
- Both approaches share the 32 MiB request limit and the account rate limits in [Models](/docs/ai-gateway/models#rate-limits).

## Next steps

- [Task recipes](/docs/ai-gateway/recipes): more recipes for common tasks
- [Decisions](/docs/ai-gateway/decisions): question types, response fields, and image input
- [Build a content moderation pipeline with Jev](/guides/jev-content-moderation): thresholds for a full moderation flow
- [Models](/docs/ai-gateway/models): model catalog, rate limits, and pricing

<NeedHelp/>
