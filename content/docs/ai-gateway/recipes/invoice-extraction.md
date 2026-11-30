---
title: Invoice and receipt extraction
subtitle: Extract invoice fields from a PDF or image, check the totals, and save them to Postgres
summary: >-
  Build an invoice and receipt pipeline with Neon AI Gateway. Extract structured
  fields from a PDF or image with a strict schema, validate the line item math in
  code, and insert the invoice and line items into Postgres in one transaction.
enableTableOfContents: true
updatedOn: '2026-11-30T11:35:39.486Z'
---

Accounts payable teams get invoices as PDFs, phone photos, and scanned receipts. This recipe turns any of them into a row in Postgres. A vision model extracts the header fields and line items into a strict JSON schema, your code checks that the line items add up to the subtotal and that the subtotal plus tax equals the total, and a single transaction writes the invoice and its line items.

The sample document is from Northwind Cloud Ltd, invoice `INV-2026-1042`, with two line items, a `$164.00` subtotal, `$13.53` tax, and a `$177.53` total. The examples use `gpt-5-4`, which accepts both PDFs and images on `/v1/chat/completions`. The native examples use `claude-sonnet-4-6` and `gemini-3-flash`.

## Setup

Install the SDKs for the tabs you want to run:

```bash
npm install ai@7 @neon/ai-sdk-provider openai @anthropic-ai/sdk @google/genai zod pg dotenv tsx
```

```bash
pip install openai anthropic google-genai pydantic "psycopg[binary]" python-dotenv
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain the gateway values, and the [connection string docs](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

Keep a sample `invoice.pdf` or `receipt.png` in the same directory. The end-to-end examples detect the media type from the file extension and accept `.pdf`, `.png`, `.jpg`, and `.jpeg`. The provider-native examples read PDFs.

## Create the schema

Store money as integer cents. A `numeric` or floating point column invites rounding differences, and the model returns whole numbers in the schema anyway. The unique index on `(vendor_name, invoice_number)` is what makes a retried extraction safe: the same invoice updates the existing row instead of creating a second one.

```sql
CREATE TABLE IF NOT EXISTS invoices (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vendor_name      text NOT NULL,
  invoice_number   text NOT NULL,
  issue_date       date NOT NULL,
  currency         char(3) NOT NULL,
  subtotal_cents   integer NOT NULL,
  tax_cents        integer NOT NULL,
  total_cents      integer NOT NULL,
  raw_extraction   jsonb NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_vendor_number_uidx
  ON invoices (vendor_name, invoice_number);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id        bigint NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description       text NOT NULL,
  quantity          integer NOT NULL,
  unit_price_cents  integer NOT NULL,
  line_total_cents  integer NOT NULL
);

CREATE INDEX IF NOT EXISTS invoice_line_items_invoice_id_idx
  ON invoice_line_items (invoice_id);
```

The `raw_extraction` column keeps the full extracted object, so you can audit what the model read after you have transformed it into columns. The foreign key uses `ON DELETE CASCADE`, so deleting an invoice removes its line items.

## Extract, validate, and save

Each example takes the file path as an optional argument, builds a `data:` URL from the bytes, and sends it with a strict schema. PDFs go in a `file` part on chat completions, and images go in an `image_url` part. The response is parsed into typed values, checked against the math rules, and written to Postgres.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import pg from 'pg';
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

async function saveInvoice(invoice: Invoice): Promise<string> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO invoices (
         vendor_name, invoice_number, issue_date, currency,
         subtotal_cents, tax_cents, total_cents, raw_extraction
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (vendor_name, invoice_number) DO UPDATE SET
         issue_date = EXCLUDED.issue_date,
         currency = EXCLUDED.currency,
         subtotal_cents = EXCLUDED.subtotal_cents,
         tax_cents = EXCLUDED.tax_cents,
         total_cents = EXCLUDED.total_cents,
         raw_extraction = EXCLUDED.raw_extraction
       RETURNING id`,
      [
        invoice.vendorName,
        invoice.invoiceNumber,
        invoice.issueDate,
        invoice.currency,
        invoice.subtotalCents,
        invoice.taxCents,
        invoice.totalCents,
        JSON.stringify(invoice),
      ]
    );

    const invoiceId = rows[0].id;
    await client.query('DELETE FROM invoice_line_items WHERE invoice_id = $1', [invoiceId]);

    for (const item of invoice.lineItems) {
      await client.query(
        `INSERT INTO invoice_line_items (
           invoice_id, description, quantity, unit_price_cents, line_total_cents
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [invoiceId, item.description, item.quantity, item.unitPriceCents, item.lineTotalCents]
      );
    }

    await client.query('COMMIT');
    return invoiceId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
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

const { output } = await generateText({
  model: neon('gpt-5-4'),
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
        { type: 'file', data: new Uint8Array(bytes), mediaType },
      ],
    },
  ],
});

assertTotals(output);
const invoiceId = await saveInvoice(output);

console.log(JSON.stringify({ invoiceId, ...output }, null, 2));
```

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';
import pg from 'pg';
import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

type LineItem = {
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
};

type Invoice = {
  vendorName: string;
  invoiceNumber: string;
  issueDate: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  lineItems: LineItem[];
};

const invoiceSchema = {
  type: 'object',
  properties: {
    vendorName: { type: 'string' },
    invoiceNumber: { type: 'string' },
    issueDate: { type: 'string' },
    currency: { type: 'string' },
    subtotalCents: { type: 'integer' },
    taxCents: { type: 'integer' },
    totalCents: { type: 'integer' },
    lineItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          quantity: { type: 'integer' },
          unitPriceCents: { type: 'integer' },
          lineTotalCents: { type: 'integer' },
        },
        required: ['description', 'quantity', 'unitPriceCents', 'lineTotalCents'],
        additionalProperties: false,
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
  additionalProperties: false,
};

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

async function saveInvoice(invoice: Invoice): Promise<string> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO invoices (
         vendor_name, invoice_number, issue_date, currency,
         subtotal_cents, tax_cents, total_cents, raw_extraction
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (vendor_name, invoice_number) DO UPDATE SET
         issue_date = EXCLUDED.issue_date,
         currency = EXCLUDED.currency,
         subtotal_cents = EXCLUDED.subtotal_cents,
         tax_cents = EXCLUDED.tax_cents,
         total_cents = EXCLUDED.total_cents,
         raw_extraction = EXCLUDED.raw_extraction
       RETURNING id`,
      [
        invoice.vendorName,
        invoice.invoiceNumber,
        invoice.issueDate,
        invoice.currency,
        invoice.subtotalCents,
        invoice.taxCents,
        invoice.totalCents,
        JSON.stringify(invoice),
      ]
    );

    const invoiceId = rows[0].id;
    await client.query('DELETE FROM invoice_line_items WHERE invoice_id = $1', [invoiceId]);

    for (const item of invoice.lineItems) {
      await client.query(
        `INSERT INTO invoice_line_items (
           invoice_id, description, quantity, unit_price_cents, line_total_cents
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [invoiceId, item.description, item.quantity, item.unitPriceCents, item.lineTotalCents]
      );
    }

    await client.query('COMMIT');
    return invoiceId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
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

const response = await client.chat.completions.create({
  model: 'gpt-5-4',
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
  response_format: {
    type: 'json_schema',
    json_schema: { name: 'invoice', strict: true, schema: invoiceSchema },
  },
  max_tokens: 3000,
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

const extraction = JSON.parse(textOf(response.choices[0].message.content)) as Invoice;

assertTotals(extraction);
const invoiceId = await saveInvoice(extraction);

console.log(JSON.stringify({ invoiceId, ...extraction }, null, 2));
```

```python shouldWrap
import base64
import json
import os
import sys

import psycopg
from dotenv import load_dotenv
from openai import OpenAI
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict

load_dotenv()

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


def save_invoice(invoice: Invoice) -> int:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO invoices (
                  vendor_name, invoice_number, issue_date, currency,
                  subtotal_cents, tax_cents, total_cents, raw_extraction
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (vendor_name, invoice_number) DO UPDATE SET
                  issue_date = EXCLUDED.issue_date,
                  currency = EXCLUDED.currency,
                  subtotal_cents = EXCLUDED.subtotal_cents,
                  tax_cents = EXCLUDED.tax_cents,
                  total_cents = EXCLUDED.total_cents,
                  raw_extraction = EXCLUDED.raw_extraction
                RETURNING id
                """,
                (
                    invoice.vendorName,
                    invoice.invoiceNumber,
                    invoice.issueDate,
                    invoice.currency,
                    invoice.subtotalCents,
                    invoice.taxCents,
                    invoice.totalCents,
                    Jsonb(invoice.model_dump()),
                ),
            )
            invoice_id = cur.fetchone()[0]

            cur.execute(
                "DELETE FROM invoice_line_items WHERE invoice_id = %s", (invoice_id,)
            )

            for item in invoice.lineItems:
                cur.execute(
                    """
                    INSERT INTO invoice_line_items (
                      invoice_id, description, quantity, unit_price_cents, line_total_cents
                    )
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        invoice_id,
                        item.description,
                        item.quantity,
                        item.unitPriceCents,
                        item.lineTotalCents,
                    ),
                )

            return invoice_id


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
    model="gpt-5-4",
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
invoice_id = save_invoice(invoice)

print(json.dumps({"invoiceId": invoice_id, **invoice.model_dump()}, indent=2))
```

</CodeTabs>

Run the TypeScript example against a PDF or an image:

```bash
npx tsx extract-invoice.ts invoice.pdf
npx tsx extract-invoice.ts receipt.png
```

The output is the saved row plus the extracted fields:

```json
{
  "invoiceId": "1",
  "vendorName": "Northwind Cloud Ltd",
  "invoiceNumber": "INV-2026-1042",
  "issueDate": "2026-11-14",
  "currency": "USD",
  "subtotalCents": 16400,
  "taxCents": 1353,
  "totalCents": 17753,
  "lineItems": [
    {
      "description": "Managed Postgres compute",
      "quantity": 320,
      "unitPriceCents": 45,
      "lineTotalCents": 14400
    },
    {
      "description": "Object storage",
      "quantity": 250,
      "unitPriceCents": 8,
      "lineTotalCents": 2000
    }
  ]
}
```

## What the validation catches

The model reads the printed values, but it does not reliably do arithmetic. `assertTotals` recomputes two relationships:

- Every line item's `lineTotalCents` adds up to `subtotalCents`.
- `subtotalCents` plus `taxCents` equals `totalCents`.

A document that prints `$177.00` as the total while the line items and tax add up to `$177.53` stops before the insert with a message that names the mismatch:

```text
Error: Invoice needs review: subtotal plus tax is 17753 but total is 17700
```

Catch that error in your pipeline and send the document to a human review queue. The recipe doesn't write a row for a document that fails validation, so a bad total never becomes trusted data. You can also compare `unitPriceCents * quantity` with `lineTotalCents` for each item when your source documents include both values.

## Provider-native PDF extraction

The native endpoints accept PDFs without the OpenAI-compatible wrapper. Anthropic takes a `document` block and returns JSON through `output_config.format`. Gemini takes `inlineData` and returns JSON through `responseSchema`.

These examples reuse `assertTotals` and `saveInvoice` from the primary examples. For TypeScript, move the `LineItem` and `Invoice` types and those two functions into `save-invoice.ts`, and add `export` to each. For Python, move the models and functions into `save_invoice.py`.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { assertTotals, saveInvoice, type Invoice } from './save-invoice.js';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const pdfBase64 = readFileSync(process.argv[2] ?? 'invoice.pdf').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-4-6',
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
    format: {
      type: 'json_schema',
      schema: {
        type: 'object',
        properties: {
          vendorName: { type: 'string' },
          invoiceNumber: { type: 'string' },
          issueDate: { type: 'string' },
          currency: { type: 'string' },
          subtotalCents: { type: 'integer' },
          taxCents: { type: 'integer' },
          totalCents: { type: 'integer' },
          lineItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                description: { type: 'string' },
                quantity: { type: 'integer' },
                unitPriceCents: { type: 'integer' },
                lineTotalCents: { type: 'integer' },
              },
              required: ['description', 'quantity', 'unitPriceCents', 'lineTotalCents'],
              additionalProperties: false,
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
        additionalProperties: false,
      },
    },
  },
});

const text = message.content
  .filter((block) => block.type === 'text')
  .map((block) => block.text)
  .join('');

const invoice = JSON.parse(text) as Invoice;

assertTotals(invoice);
const invoiceId = await saveInvoice(invoice);

console.log(JSON.stringify({ invoiceId, ...invoice }, null, 2));
```

```python shouldWrap
import base64
import json
import os
import sys

import anthropic
from dotenv import load_dotenv

from save_invoice import Invoice, assert_totals, save_invoice

load_dotenv()

client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

file_path = sys.argv[1] if len(sys.argv) > 1 else "invoice.pdf"
with open(file_path, "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

message = client.messages.create(
    model="claude-sonnet-4-6",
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
    output_config={
        "format": {
            "type": "json_schema",
            "schema": {
                "type": "object",
                "properties": {
                    "vendorName": {"type": "string"},
                    "invoiceNumber": {"type": "string"},
                    "issueDate": {"type": "string"},
                    "currency": {"type": "string"},
                    "subtotalCents": {"type": "integer"},
                    "taxCents": {"type": "integer"},
                    "totalCents": {"type": "integer"},
                    "lineItems": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "description": {"type": "string"},
                                "quantity": {"type": "integer"},
                                "unitPriceCents": {"type": "integer"},
                                "lineTotalCents": {"type": "integer"},
                            },
                            "required": [
                                "description",
                                "quantity",
                                "unitPriceCents",
                                "lineTotalCents",
                            ],
                            "additionalProperties": False,
                        },
                    },
                },
                "required": [
                    "vendorName",
                    "invoiceNumber",
                    "issueDate",
                    "currency",
                    "subtotalCents",
                    "taxCents",
                    "totalCents",
                    "lineItems",
                ],
                "additionalProperties": False,
            },
        },
    },
)

text = "".join(block.text for block in message.content if block.type == "text")
invoice = Invoice.model_validate_json(text)

assert_totals(invoice)
invoice_id = save_invoice(invoice)

print(json.dumps({"invoiceId": invoice_id, **invoice.model_dump()}, indent=2))
```

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { GoogleGenAI, Type } from '@google/genai';
import { assertTotals, saveInvoice, type Invoice } from './save-invoice.js';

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
  model: 'gemini-3-flash',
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

const invoice = JSON.parse(response.text ?? '{}') as Invoice;

assertTotals(invoice);
const invoiceId = await saveInvoice(invoice);

console.log(JSON.stringify({ invoiceId, ...invoice }, null, 2));
```

```python shouldWrap
import json
import os
import sys

from dotenv import load_dotenv
from google import genai
from google.genai import types

from save_invoice import Invoice, assert_totals, save_invoice

load_dotenv()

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
    model="gemini-3-flash",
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

invoice = Invoice.model_validate(json.loads(response.text))
assert_totals(invoice)
invoice_id = save_invoice(invoice)

print(json.dumps({"invoiceId": invoice_id, **invoice.model_dump()}, indent=2))
```

</CodeTabs>

## Automate on upload

To run extraction when a document arrives, upload PDFs and receipts to a bucket and connect a `storage_object_created` trigger. The trigger invokes a Neon Function with `data.bucket_name` and `data.object_key`; the handler downloads the object, runs the same extraction and validation, and inserts the rows. The function runs for as long as the document takes to process, which matters for large scanned PDFs. See [Trigger on an object upload](/docs/compute/functions/triggers/object-storage) for the handler, bucket, prefix, and trigger setup. Keep the handler idempotent, because a trigger can deliver the same upload more than once.

## Gateway notes and gotchas

- **Use integer cents everywhere.** `$0.45` is `45`, and `$177.53` is `17753`. Convert once when you print or export, never in the middle of the math. The `cents` suffix assumes a currency with two minor-unit digits; currencies such as JPY have none, so adjust the schema name and scale for those.
- **Claude rejects the chat completions `file` block.** On `/v1/chat/completions`, `claude-sonnet-4-6` returns `400` with `Content type in user messages can only be 'text', 'image_url', or 'document'` when you send `{ type: "file" }`. Use the native [Anthropic Messages](/docs/ai-gateway/anthropic-messages) endpoint or `@neon/ai-sdk-provider` for Claude PDFs.
- **Gemini spends thinking tokens from the same budget.** On `/v1/chat/completions`, a small `max_tokens` can be consumed before the JSON starts. Omit it or leave room for thinking plus the response. The examples use 3000.
- **The request body limit is 32 MiB.** Base64 adds about a third to the file size, so a 25 MB PDF can cross the limit before the file does. Downsample large images and split very large PDFs.
- **Retries are safe with `ON CONFLICT`.** The unique index on `(vendor_name, invoice_number)` turns a repeated extraction into an update. The delete and reinsert of line items runs in the same transaction as the invoice upsert, so a partial write can't leave a mix of old and new line items.
- **Don't trust the model's arithmetic.** Extract the printed values, then compare them in code. A model can copy the right subtotal and the wrong total into the same response.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [Structured output](/docs/ai-gateway/recipes/structured-output): the schema and provider-native formats in more detail
- [Multimodal input](/docs/ai-gateway/recipes/multimodal-input): images, PDFs, and audio in one request
- [Trigger on an object upload](/docs/compute/functions/triggers/object-storage): run extraction when a file lands in Object Storage

<NeedHelp/>
