---
title: Vision, PDF, and audio input
subtitle: Send images, PDFs, and audio to models on Neon AI Gateway
summary: >-
  Send images, PDFs, and audio files to models on Neon AI Gateway. Images and
  PDFs are supported across Chat Completions, Anthropic Messages, Gemini, and
  the Responses API. Audio input is supported on Gemini models only.
enableTableOfContents: true
updatedOn: '2026-12-22T16:58:35.768Z'
---

Payload formats and model support depend on which API you call: images and PDFs work across multiple endpoints, while audio works on Gemini models through Chat Completions and the Gemini endpoint.

The examples cover the AI SDK, OpenAI SDKs, provider-native SDKs, and cURL.

## Supported inputs

The following table shows how each input type is handled across the supported endpoints and which models accept it.

| Input | Chat Completions                                                          | Anthropic Messages | Gemini       | Responses API | Models                                                                    |
| ----- | ------------------------------------------------------------------------- | ------------------ | ------------ | ------------- | ------------------------------------------------------------------------- |
| Image | `image_url`                                                               | `image` block      | `inlineData` | `input_image` | OpenAI, Anthropic, DeepSeek, Google, Meta, Moonshot AI, xAI, and Zhipu AI |
| PDF   | `file` block (for example, `gpt-6-sol`, `gpt-6-luna`, `gemini-3-8-flash`) | `document` block   | `inlineData` | `input_file`  | Anthropic, Google, and OpenAI                                             |
| Audio | `audio_url` (Gemini models)                                               | Not supported      | `inlineData` | Not supported | Gemini only                                                               |

The [Neon model catalog](https://neon.com/models.json) lists every model with `released: true` and is updated as new models are added, so check it before choosing a model.

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```bash
npm install ai@7 @neon/ai-sdk-provider
```

```bash
npm install openai zod
```

```bash
pip install openai
```

```bash
npm install @anthropic-ai/sdk
```

```bash
pip install anthropic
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

Keep sample `diagram.png`, `receipt.png`, `invoice.pdf`, and `sample.wav` files in the same directory to run the examples below.

## Images

Send an image alongside your text prompt using an `image_url` part with a base64-encoded `data:` URL.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const { text } = await generateText({
  model: neon('gpt-6-luna'),
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Describe what this image shows in one sentence.' },
        { type: 'file', data: readFileSync('diagram.png'), mediaType: 'image/png' },
      ],
    },
  ],
});

console.log(text);
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const imageUrl = `data:image/png;base64,${readFileSync('diagram.png').toString('base64')}`;

const response = await client.chat.completions.create({
  model: 'gpt-6-luna',
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Describe what this image shows in one sentence.' },
        { type: 'image_url', image_url: { url: imageUrl } },
      ],
    },
  ],
  max_tokens: 500,
});

console.log(response.choices[0].message.content);
```

```python shouldWrap
import base64
import os

from openai import OpenAI


client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with open("diagram.png", "rb") as f:
    image_url = f"data:image/png;base64,{base64.b64encode(f.read()).decode()}"

response = client.chat.completions.create(
    model="gpt-6-luna",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Describe what this image shows in one sentence."},
                {"type": "image_url", "image_url": {"url": image_url}},
            ],
        }
    ],
    max_tokens=500,
)

print(response.choices[0].message.content)
```

```bash shouldWrap
IMAGE_B64=$(base64 < diagram.png | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "gpt-6-luna",
  "messages": [
    {
      "role": "user",
      "content": [
        { "type": "text", "text": "Describe what this image shows in one sentence." },
        { "type": "image_url", "image_url": { "url": "data:image/png;base64,$IMAGE_B64" } }
      ]
    }
  ],
  "max_tokens": 500
}
EOF
```

</CodeTabs>

Match the MIME type to the file, whether you set it in a `data:` URL, `mediaType`, `media_type`, or `mimeType`. The gateway forwards each input to the model provider, so a wrong label can fail the request before the model sees the file. To send several images in one request, add an image part for each one.

### Provider-native SDKs for images (#image-provider-native-sdks)

The Anthropic Messages and Gemini endpoints accept images in their own format. Use these when your code already runs on those SDKs.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const imageBase64 = readFileSync('diagram.png').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-5-5',
  max_tokens: 512,
  messages: [
    {
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: imageBase64 } },
        { type: 'text', text: 'Describe what this image shows in one sentence.' },
      ],
    },
  ],
});

const block = message.content.find((part) => part.type === 'text');
if (block && block.type === 'text') console.log(block.text);
```

```python shouldWrap
import base64
import os

import anthropic


client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

with open("diagram.png", "rb") as f:
    image_base64 = base64.b64encode(f.read()).decode()

message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=512,
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": "image/png",
                        "data": image_base64,
                    },
                },
                {"type": "text", "text": "Describe what this image shows in one sentence."},
            ],
        }
    ],
)

print(next(block.text for block in message.content if block.type == "text"))
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: {
      Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    },
  },
});

const imageBase64 = readFileSync('diagram.png').toString('base64');

const response = await ai.models.generateContent({
  model: 'gemini-3-8-flash',
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        { text: 'Describe what this image shows in one sentence.' },
      ],
    },
  ],
});

console.log(response.text);
```

```python shouldWrap
import os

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

with open("diagram.png", "rb") as f:
    image_bytes = f.read()

response = client.models.generate_content(
    model="gemini-3-8-flash",
    contents=[
        types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
        "Describe what this image shows in one sentence.",
    ],
)

print(response.text)
```

</CodeTabs>

### Structured output from an image (#image-structured-output)

Combine an image with a JSON schema to get typed fields back instead of prose. This example reads a receipt with the OpenAI SDK and parses the result into a typed object. The schema and parsing helpers work the same way with the other endpoints; see [Structured output](/docs/ai-gateway/recipes/structured-output) for the full set of examples.

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const receiptSchema = z.object({
  merchant: z.string().describe('Name of the business that issued the receipt'),
  total: z.number().describe('Total amount charged, as a number without a currency symbol'),
  currency: z.string().describe('Three-letter currency code, such as USD'),
  date: z.string().describe('Receipt date in ISO 8601 format, such as 2026-03-14'),
});

const imageUrl = `data:image/png;base64,${readFileSync('receipt.png').toString('base64')}`;

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna', // or any catalog model that accepts images and structured output
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Extract the receipt fields from this image.' },
        { type: 'image_url', image_url: { url: imageUrl } },
      ],
    },
  ],
  response_format: zodResponseFormat(receiptSchema, 'receipt'),
  max_tokens: 500,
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

## PDFs

Send a PDF alongside your text prompt using a `file` part.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const { text } = await generateText({
  model: neon('gpt-6-sol'),
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'What is the invoice number and the total amount?' },
        { type: 'file', data: readFileSync('invoice.pdf'), mediaType: 'application/pdf' },
      ],
    },
  ],
});

console.log(text);
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const fileData = `data:application/pdf;base64,${readFileSync('invoice.pdf').toString('base64')}`;

const response = await client.chat.completions.create({
  model: 'gpt-6-sol',
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'What is the invoice number and the total amount?' },
        { type: 'file', file: { filename: 'invoice.pdf', file_data: fileData } },
      ],
    },
  ],
  max_tokens: 500,
});

console.log(response.choices[0].message.content);
```

```python shouldWrap
import base64
import os

from openai import OpenAI


client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with open("invoice.pdf", "rb") as f:
    file_data = f"data:application/pdf;base64,{base64.b64encode(f.read()).decode()}"

response = client.chat.completions.create(
    model="gpt-6-sol",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "What is the invoice number and the total amount?"},
                {
                    "type": "file",
                    "file": {"filename": "invoice.pdf", "file_data": file_data},
                },
            ],
        }
    ],
    max_tokens=500,
)

print(response.choices[0].message.content)
```

```bash shouldWrap
PDF_B64=$(base64 < invoice.pdf | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "gpt-6-sol",
  "messages": [
    {
      "role": "user",
      "content": [
        { "type": "text", "text": "What is the invoice number and the total amount?" },
        { "type": "file", "file": { "filename": "invoice.pdf", "file_data": "data:application/pdf;base64,$PDF_B64" } }
      ]
    }
  ],
  "max_tokens": 500
}
EOF
```

</CodeTabs>

<Admonition type="note">
Claude models reject the `file` part on `/v1/chat/completions` with a `400` error: `Content type in user messages can only be 'text', 'image_url', or 'document'.` Send a PDF to Claude through the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) with a `document` block. Or use `@neon/ai-sdk-provider`, which routes Claude models to that endpoint.
</Admonition>

### Provider-native SDKs for PDFs (#pdf-provider-native-sdks)

The Anthropic and Gemini endpoints take PDFs as native blocks. Anthropic reads a `document` block, and Gemini reads `application/pdf` with `inlineData`.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const pdfBase64 = readFileSync('invoice.pdf').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-5-5',
  max_tokens: 512,
  messages: [
    {
      role: 'user',
      content: [
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 },
        },
        { type: 'text', text: 'What is the invoice number and the total amount?' },
      ],
    },
  ],
});

const block = message.content.find((part) => part.type === 'text');
if (block && block.type === 'text') console.log(block.text);
```

```python shouldWrap
import base64
import os

import anthropic


client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

with open("invoice.pdf", "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=512,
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
                {"type": "text", "text": "What is the invoice number and the total amount?"},
            ],
        }
    ],
)

print(next(block.text for block in message.content if block.type == "text"))
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: {
      Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    },
  },
});

const pdfBase64 = readFileSync('invoice.pdf').toString('base64');

const response = await ai.models.generateContent({
  model: 'gemini-3-8-flash',
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
        { text: 'What is the invoice number and the total amount?' },
      ],
    },
  ],
});

console.log(response.text);
```

```python shouldWrap
import os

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

with open("invoice.pdf", "rb") as f:
    pdf_bytes = f.read()

response = client.models.generate_content(
    model="gemini-3-8-flash",
    contents=[
        types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf"),
        "What is the invoice number and the total amount?",
    ],
)

print(response.text)
```

</CodeTabs>

### OpenAI Responses API

The Responses endpoint takes a PDF as an `input_file` part with a `data:` URL in `file_data`. Use it when the rest of your code already calls `responses.create()`.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const fileData = `data:application/pdf;base64,${readFileSync('invoice.pdf').toString('base64')}`;

const response = await client.responses.create({
  model: 'gpt-6-sol',
  input: [
    {
      role: 'user',
      content: [
        { type: 'input_text', text: 'What is the invoice number and the total amount?' },
        { type: 'input_file', filename: 'invoice.pdf', file_data: fileData },
      ],
    },
  ],
});

console.log(response.output_text);
```

```bash shouldWrap
PDF_B64=$(base64 < invoice.pdf | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "gpt-6-sol",
  "input": [
    {
      "role": "user",
      "content": [
        { "type": "input_text", "text": "What is the invoice number and the total amount?" },
        { "type": "input_file", "filename": "invoice.pdf", "file_data": "data:application/pdf;base64,$PDF_B64" }
      ]
    }
  ]
}
EOF
```

</CodeTabs>

### Structured output from a PDF (#pdf-structured-output)

PDF extraction works particularly well with structured outputs. You can define a schema for the fields you want to extract, then have the model return the PDF's contents as structured data that can be parsed into a typed object. This is useful for extracting information from invoices, receipts, and other structured documents.

For a complete example that extracts invoice line items and validates the totals, see [Invoice and receipt extraction](/docs/ai-gateway/recipes/invoice-extraction).

## Audio

Audio input is available on Gemini models only. [Audio transcription](/docs/ai-gateway/recipes/audio-transcription#supported-models-and-formats) lists the supported models and the audio formats they accept, and also includes a [Chat Completions `audio_url` example](/docs/ai-gateway/recipes/audio-transcription#transcribe-over-chat-completions). Send the file as an `inlineData` part with an audio MIME type to the Gemini endpoint, and ask for a transcript or a description of the recording.

Use the provider-native SDKs or HTTP to send audio.

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: {
      Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    },
  },
});

const audioBase64 = readFileSync('sample.wav').toString('base64');

const response = await ai.models.generateContent({
  model: 'gemini-3-8-flash',
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'audio/wav', data: audioBase64 } },
        { text: 'Transcribe this audio word for word.' },
      ],
    },
  ],
});

console.log(response.text);
```

```python shouldWrap
import os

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

with open("sample.wav", "rb") as f:
    audio_bytes = f.read()

response = client.models.generate_content(
    model="gemini-3-8-flash",
    contents=[
        types.Part.from_bytes(data=audio_bytes, mime_type="audio/wav"),
        "Transcribe this audio word for word.",
    ],
)

print(response.text)
```

```bash shouldWrap
AUDIO_B64=$(base64 < sample.wav | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/gemini/v1beta/models/gemini-3-8-flash:generateContent" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "contents": [
    {
      "role": "user",
      "parts": [
        { "inlineData": { "mimeType": "audio/wav", "data": "$AUDIO_B64" } },
        { "text": "Transcribe this audio word for word." }
      ]
    }
  ]
}
EOF
```

</CodeTabs>

## Large files

Every request body is capped at 32 MiB, before and after decompression. Chat Completions returns `413 Request Entity Too Large` for larger payloads, while the Gemini endpoint returns an upstream error instead:

```json
{
  "error": {
    "message": "request body too large"
  }
}
```

Base64 adds about a third to the file size, so a 24 MiB file becomes a 32 MiB body. Keep the raw file well under the cap. To stay under the cap:

- **Images.** Resize to the resolution the task needs before you encode. A smaller image lowers input tokens and keeps the request under the cap.
- **PDFs.** Split multi-page documents into page ranges and send each range as its own request. Extract the pages you need rather than sending the whole file.
- **Audio.** Split long recordings into chunks under the cap, transcribe each chunk, and merge the segments. Keep a small overlap between chunks so a word split at the boundary still lands in one of them.

If a request fails, check the body size after base64 encoding.

## Next steps

- [Caption images](/docs/ai-gateway/recipes/caption): generate accessible alt text, tags, and scene descriptions from images
- [Image generation](/docs/ai-gateway/recipes/image-generation): generate images with OpenAI and Gemini models and save them to Neon Object Storage
- [Build an image processing API with Neon Functions, Sharp, and Neon AI Gateway](/guides/image-processing-api-neon-functions): resize and caption uploaded images in a deployed endpoint

<NeedHelp/>
