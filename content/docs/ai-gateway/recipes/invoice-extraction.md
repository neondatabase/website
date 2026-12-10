---
title: Invoice and receipt extraction
subtitle: Extract structured invoice fields from a PDF or image and validate the totals
summary: >-
  Extract structured invoice and receipt fields from a PDF or image with Neon
  AI Gateway. Enforce a strict schema across OpenAI, Anthropic, and Gemini
  endpoints, and verify the line item totals in code.
enableTableOfContents: true
updatedOn: '2026-12-05T07:41:27.438Z'
---

Extract line items from invoice PDFs or images, then verify that their calculated totals reconcile with the printed subtotal and grand total. The examples below enforce a strict schema to validate the model's extracted output and independently recompute the amounts in code to catch arithmetic errors.

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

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

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

Keep a sample `invoice.pdf` or `receipt.png` in the same directory. The primary examples detect the media type from the file extension and accept `.pdf`, `.png`, `.jpg`, and `.jpeg`. The provider-native examples read PDFs.

## Extract and validate an invoice

The following examples extract structured invoice fields from a PDF or image and validate the line item totals:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.number().int(),
  unitPriceCents: z.number().int(),
  lineTotalCents: z.number().int(),
});

const invoiceSchema = z.object({
  vendorName: z.string(),
  invoiceNumber: z.string(),
  issueDate: z.string(),
  currency: z.string(),
  subtotalCents: z.number().int(),
  taxCents: z.number().int(),
  totalCents: z.number().int(),
  lineItems: z.array(lineItemSchema),
});

type Invoice = z.infer<typeof invoiceSchema>;

function assertTotals(invoice: Invoice): void {
  const itemsTotal = invoice.lineItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const issues: string[] = [];

  if (itemsTotal !== invoice.subtotalCents) {
    issues.push(`line items total ${itemsTotal} but subtotal is ${invoice.subtotalCents}`);
  }

  const computedTotal = invoice.subtotalCents + invoice.taxCents;
  if (computedTotal !== invoice.totalCents) {
    issues.push(`subtotal plus tax is ${computedTotal} but total is ${invoice.totalCents}`);
  }

  if (issues.length > 0) {
    throw new Error(`Invoice needs review: ${issues.join('; ')}`);
  }
}

const filePath = process.argv[2] ?? 'invoice.pdf';
const lower = filePath.toLowerCase();
const mediaType = lower.endsWith('.pdf')
  ? 'application/pdf'
  : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
    ? 'image/jpeg'
    : 'image/png';

const { output } = await generateText({
  model: neon('gpt-6-luna'),
  output: Output.object({ schema: invoiceSchema }),
  instructions: `Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.`,
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Extract this invoice.' },
        { type: 'file', data: readFileSync(filePath), mediaType },
      ],
    },
  ],
});

assertTotals(output);
console.log(JSON.stringify(output, null, 2));
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.number().int(),
  unitPriceCents: z.number().int(),
  lineTotalCents: z.number().int(),
});

const invoiceSchema = z.object({
  vendorName: z.string(),
  invoiceNumber: z.string(),
  issueDate: z.string(),
  currency: z.string(),
  subtotalCents: z.number().int(),
  taxCents: z.number().int(),
  totalCents: z.number().int(),
  lineItems: z.array(lineItemSchema),
});

type Invoice = z.infer<typeof invoiceSchema>;

function assertTotals(invoice: Invoice): void {
  const itemsTotal = invoice.lineItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const issues: string[] = [];

  if (itemsTotal !== invoice.subtotalCents) {
    issues.push(`line items total ${itemsTotal} but subtotal is ${invoice.subtotalCents}`);
  }

  const computedTotal = invoice.subtotalCents + invoice.taxCents;
  if (computedTotal !== invoice.totalCents) {
    issues.push(`subtotal plus tax is ${computedTotal} but total is ${invoice.totalCents}`);
  }

  if (issues.length > 0) {
    throw new Error(`Invoice needs review: ${issues.join('; ')}`);
  }
}

const filePath = process.argv[2] ?? 'invoice.pdf';
const bytes = readFileSync(filePath);
const lower = filePath.toLowerCase();
const mediaType = lower.endsWith('.pdf')
  ? 'application/pdf'
  : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
    ? 'image/jpeg'
    : 'image/png';

const dataUrl = `data:${mediaType};base64,${bytes.toString('base64')}`;
const filePart: ChatCompletionContentPart =
  mediaType === 'application/pdf'
    ? { type: 'file', file: { filename: filePath, file_data: dataUrl } }
    : { type: 'image_url', image_url: { url: dataUrl } };

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna',
  messages: [
    {
      role: 'system',
      content: `Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.`,
    },
    {
      role: 'user',
      content: [{ type: 'text', text: 'Extract this invoice.' }, filePart],
    },
  ],
  response_format: zodResponseFormat(invoiceSchema, 'invoice'),
  max_tokens: 3000,
});

const choice = completion.choices[0];
if (!choice) {
  throw new Error('The model returned no completion choice.');
}
if (choice.message.refusal) {
  throw new Error(choice.message.refusal);
}
if (!choice.message.parsed) {
  throw new Error('The model returned an empty parsed response.');
}

assertTotals(choice.message.parsed);
console.log(JSON.stringify(choice.message.parsed, null, 2));
```

```python shouldWrap
import base64
import os
import sys

from openai import OpenAI
from pydantic import BaseModel, ConfigDict


client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)


class LineItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    description: str
    quantity: int
    unitPriceCents: int
    lineTotalCents: int


class Invoice(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vendorName: str
    invoiceNumber: str
    issueDate: str
    currency: str
    subtotalCents: int
    taxCents: int
    totalCents: int
    lineItems: list[LineItem]


def assert_totals(invoice: Invoice) -> None:
    issues = []

    items_total = sum(item.lineTotalCents for item in invoice.lineItems)
    if items_total != invoice.subtotalCents:
        issues.append(
            f"line items total {items_total} but subtotal is {invoice.subtotalCents}"
        )

    computed_total = invoice.subtotalCents + invoice.taxCents
    if computed_total != invoice.totalCents:
        issues.append(
            f"subtotal plus tax is {computed_total} but total is {invoice.totalCents}"
        )

    if issues:
        raise ValueError(f"Invoice needs review: {'; '.join(issues)}")


file_path = sys.argv[1] if len(sys.argv) > 1 else "invoice.pdf"
lower = file_path.lower()
media_type = (
    "application/pdf"
    if lower.endswith(".pdf")
    else "image/jpeg"
    if lower.endswith((".jpg", ".jpeg"))
    else "image/png"
)

with open(file_path, "rb") as f:
    encoded = base64.b64encode(f.read()).decode()

if media_type == "application/pdf":
    file_part = {
        "type": "file",
        "file": {
            "filename": file_path,
            "file_data": f"data:application/pdf;base64,{encoded}",
        },
    }
else:
    file_part = {
        "type": "image_url",
        "image_url": {"url": f"data:{media_type};base64,{encoded}"},
    }

response = client.chat.completions.parse(
    model="gpt-6-luna",
    messages=[
        {
            "role": "system",
            "content": """Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.""",
        },
        {
            "role": "user",
            "content": [{"type": "text", "text": "Extract this invoice."}, file_part],
        },
    ],
    response_format=Invoice,
    max_tokens=3000,
)

invoice = response.choices[0].message.parsed
assert invoice is not None

assert_totals(invoice)
print(invoice.model_dump_json(indent=2))
```

</CodeTabs>

Run a TypeScript example against a PDF or an image:

```bash
npx tsx extract-invoice.ts invoice.pdf
npx tsx extract-invoice.ts receipt.png
```

The output is the extracted invoice object:

```json
{
  "vendorName": "Harborview Office Supply",
  "invoiceNumber": "INV-2026-1042",
  "issueDate": "2026-11-14",
  "currency": "USD",
  "subtotalCents": 16400,
  "taxCents": 1353,
  "totalCents": 17753,
  "lineItems": [
    {
      "description": "Ergonomic task chair",
      "quantity": 4,
      "unitPriceCents": 3600,
      "lineTotalCents": 14400
    },
    {
      "description": "Desk cable tray",
      "quantity": 4,
      "unitPriceCents": 500,
      "lineTotalCents": 2000
    }
  ]
}
```

## What the validation catches

The model reads the printed values, but it does not reliably do arithmetic. `assertTotals` recomputes two relationships:

- Every line item's `lineTotalCents` adds up to `subtotalCents`.
- `subtotalCents` plus `taxCents` equals `totalCents`.

A document that prints `$177.00` as the total while the line items and tax add up to `$177.53` fails validation with a message that names the mismatch:

```text
Error: Invoice needs review: subtotal plus tax is 17753 but total is 17700
```

You can catch this error and route the invoice for human review, or log it for later investigation.

## Provider-native PDF extraction

You can also use the provider-native endpoints to extract structured invoice fields from a PDF:

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const invoiceSchema = z.object({
  vendorName: z.string(),
  invoiceNumber: z.string(),
  issueDate: z.string(),
  currency: z.string(),
  subtotalCents: z.number().int(),
  taxCents: z.number().int(),
  totalCents: z.number().int(),
  lineItems: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().int(),
      unitPriceCents: z.number().int(),
      lineTotalCents: z.number().int(),
    })
  ),
});

const pdfBase64 = readFileSync(process.argv[2] ?? 'invoice.pdf').toString('base64');

const message = await client.messages.parse({
  model: 'claude-sonnet-5-5',
  max_tokens: 3000,
  system: `Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.`,
  messages: [
    {
      role: 'user',
      content: [
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 },
        },
        { type: 'text', text: 'Extract this invoice.' },
      ],
    },
  ],
  output_config: {
    format: zodOutputFormat(invoiceSchema),
  },
});

console.log(JSON.stringify(message.parsed_output, null, 2));
```

```python shouldWrap
import base64
import os
import sys

import anthropic
from pydantic import BaseModel


client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)


class LineItem(BaseModel):
    description: str
    quantity: int
    unitPriceCents: int
    lineTotalCents: int


class Invoice(BaseModel):
    vendorName: str
    invoiceNumber: str
    issueDate: str
    currency: str
    subtotalCents: int
    taxCents: int
    totalCents: int
    lineItems: list[LineItem]


file_path = sys.argv[1] if len(sys.argv) > 1 else "invoice.pdf"
with open(file_path, "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

message = client.messages.parse(
    model="claude-sonnet-5-5",
    max_tokens=3000,
    system="""Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.""",
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "document",
                    "source": {
                        "type": "base64",
                        "media_type": "application/pdf",
                        "data": pdf_base64,
                    },
                },
                {"type": "text", "text": "Extract this invoice."},
            ],
        }
    ],
    output_format=Invoice,
)

assert message.parsed_output is not None
print(message.parsed_output.model_dump_json(indent=2))
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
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

const pdfBase64 = readFileSync(process.argv[2] ?? 'invoice.pdf').toString('base64');

const response = await client.models.generateContent({
  model: 'gemini-3-8-flash',
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
        { text: 'Extract this invoice.' },
      ],
    },
  ],
  config: {
    systemInstruction: `Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.`,
    responseMimeType: 'application/json',
    maxOutputTokens: 3000,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        vendorName: { type: Type.STRING },
        invoiceNumber: { type: Type.STRING },
        issueDate: { type: Type.STRING },
        currency: { type: Type.STRING },
        subtotalCents: { type: Type.INTEGER },
        taxCents: { type: Type.INTEGER },
        totalCents: { type: Type.INTEGER },
        lineItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              quantity: { type: Type.INTEGER },
              unitPriceCents: { type: Type.INTEGER },
              lineTotalCents: { type: Type.INTEGER },
            },
            required: ['description', 'quantity', 'unitPriceCents', 'lineTotalCents'],
          },
        },
      },
      required: [
        'vendorName',
        'invoiceNumber',
        'issueDate',
        'currency',
        'subtotalCents',
        'taxCents',
        'totalCents',
        'lineItems',
      ],
    },
  },
});

console.log(JSON.stringify(JSON.parse(response.text ?? '{}'), null, 2));
```

```python shouldWrap
import json
import os
import sys

from google import genai
from google.genai import types


client = genai.Client(
    api_key="placeholder",
    http_options=types.HttpOptions(
        api_version="v1beta",
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        headers={"Authorization": f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
    ),
)

file_path = sys.argv[1] if len(sys.argv) > 1 else "invoice.pdf"
with open(file_path, "rb") as f:
    pdf_bytes = f.read()

response = client.models.generate_content(
    model="gemini-3-8-flash",
    contents=[
        types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf"),
        "Extract this invoice.",
    ],
    config=types.GenerateContentConfig(
        system_instruction="""Extract the invoice fields from the document.
Return every amount as an integer number of cents, so $144.00 is 14400.
Use ISO 8601 for issueDate and the ISO 4217 code for currency.
Copy the vendor name and invoice number exactly as printed.
Include every line item.""",
        response_mime_type="application/json",
        max_output_tokens=3000,
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "vendorName": types.Schema(type=types.Type.STRING),
                "invoiceNumber": types.Schema(type=types.Type.STRING),
                "issueDate": types.Schema(type=types.Type.STRING),
                "currency": types.Schema(type=types.Type.STRING),
                "subtotalCents": types.Schema(type=types.Type.INTEGER),
                "taxCents": types.Schema(type=types.Type.INTEGER),
                "totalCents": types.Schema(type=types.Type.INTEGER),
                "lineItems": types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "description": types.Schema(type=types.Type.STRING),
                            "quantity": types.Schema(type=types.Type.INTEGER),
                            "unitPriceCents": types.Schema(type=types.Type.INTEGER),
                            "lineTotalCents": types.Schema(type=types.Type.INTEGER),
                        },
                        required=[
                            "description",
                            "quantity",
                            "unitPriceCents",
                            "lineTotalCents",
                        ],
                    ),
                ),
            },
            required=[
                "vendorName",
                "invoiceNumber",
                "issueDate",
                "currency",
                "subtotalCents",
                "taxCents",
                "totalCents",
                "lineItems",
            ],
        ),
    ),
)

print(json.dumps(json.loads(response.text), indent=2))
```

</CodeTabs>

## Next steps

- [Structured output](/docs/ai-gateway/recipes/structured-output): the schema and provider-native formats in more detail
- [Vision, PDF, and audio input](/docs/ai-gateway/recipes/multimodal-input): images, PDFs, and audio in one request
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): retry extraction on another model when a provider fails

<NeedHelp/>
