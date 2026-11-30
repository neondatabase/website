---
title: Vision, PDF, and audio input
subtitle: Send images, documents, and audio to models on Neon AI Gateway
summary: >-
  Send images, PDFs, and audio to models on Neon AI Gateway. The chat
  completions endpoint handles images and PDFs, the Anthropic and Gemini
  endpoints add native blocks, and audio input is available on Gemini models.
enableTableOfContents: true
updatedOn: '2026-11-30T08:59:09.307Z'
---

Models on Neon AI Gateway accept more than text. Send an image for a vision task, a PDF for document extraction, or an audio file for transcription. Each input type has endpoints that accept it and a set of models that support it. This page maps the combinations, then shows the same requests through the AI SDK, the OpenAI SDKs, and the provider-native SDKs.

## Compatibility

| Input | Chat completions                           | Anthropic Messages | Gemini       | Responses API | Models                                                                           |
| ----- | ------------------------------------------ | ------------------ | ------------ | ------------- | -------------------------------------------------------------------------------- |
| Image | `image_url`                                | `image` block      | `inlineData` | `input_image` | 53 released models (OpenAI, Anthropic, Google, Meta, Moonshot AI, xAI, Zhipu AI) |
| PDF   | `file` block (`gpt-5-4`, `gemini-3-flash`) | `document` block   | `inlineData` | `input_file`  | 40 released models (16 Anthropic, 12 Google, 12 OpenAI)                          |
| Audio | Not supported                              | Not supported      | `inlineData` | Not supported | 10 Gemini models                                                                 |

The counts come from the `released: true` entries in [`neon.com/models.json`](https://neon.com/models.json). The catalog changes as models are added, so check it before you build around a specific model.

Audio input is available on these Gemini models: `gemini-3-flash`, `gemini-3-1-flash-lite`, `gemini-3-1-pro`, `gemini-3-5-flash`, `gemini-3-5-flash-lite`, `gemini-3-6-flash`, `gemini-3-7-flash`, `gemini-3-8-flash`, `gemini-4-argon`, and `gemini-4-carbon`.

## Setup

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

You can also copy both from the **AI Gateway** tab of the **Connect** panel. Inside Neon Functions they're injected automatically. See [Authentication](/docs/ai-gateway/authentication) for credential scopes and branch binding.

Install the SDK for the examples you plan to run:

| SDK           | Install                                                    |
| ------------- | ---------------------------------------------------------- |
| AI SDK        | `npm install ai@7 @neon/ai-sdk-provider dotenv`            |
| OpenAI SDK    | `npm install openai dotenv`                                |
| Python        | `pip install openai python-dotenv`                         |
| Anthropic SDK | `npm install @anthropic-ai/sdk` or `pip install anthropic` |
| google-genai  | `npm install @google/genai` or `pip install google-genai`  |

## Image input

Send an image as a base64 `data:` URL in an `image_url` part, next to the text prompt. The OpenAI SDK and cURL accept a public HTTPS URL too, so you can skip the download for a remote image.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const { text } = await generateText({
  model: neon('gpt-5-mini'),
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
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const imageUrl = `data:image/png;base64,${readFileSync('diagram.png').toString('base64')}`;

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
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

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with open("diagram.png", "rb") as f:
    image_url = f"data:image/png;base64,{base64.b64encode(f.read()).decode()}"

response = client.chat.completions.create(
    model="gpt-5-mini",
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
  "model": "gpt-5-mini",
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

Set the MIME type in the `data:` URL to match the file. The gateway can still decode some mismatched labels, but a correct type avoids relying on detection. Image tokens depend on resolution, so resize a large photo before you encode it when you don't need the detail.

### Provider-native SDKs

The Anthropic Messages and Gemini endpoints accept images in their own format. Use these when your code already runs on those SDKs.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const imageBase64 = readFileSync('diagram.png').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-4-6',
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
from dotenv import load_dotenv

load_dotenv()

client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

with open("diagram.png", "rb") as f:
    image_base64 = base64.b64encode(f.read()).decode()

message = client.messages.create(
    model="claude-sonnet-4-6",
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

print(message.content[0].text)
```

```typescript shouldWrap
import 'dotenv/config';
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
  model: 'gemini-3-flash',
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

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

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
    model="gemini-3-flash",
    contents=[
        types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
        "Describe what this image shows in one sentence.",
    ],
)

print(response.text)
```

</CodeTabs>

Decision models accept images through a different field. See [Ask about an image](/docs/ai-gateway/decisions#ask-about-an-image) for the `assets` shape and the pixel-size rules.

## PDF input

Send a PDF as a `file` part on the chat completions endpoint. The examples use `gpt-5-4`, which reads the document directly. `gemini-3-flash` accepts the same part, so you can switch the `model` field without changing the request.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const { text } = await generateText({
  model: neon('gpt-5-4'),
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
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const fileData = `data:application/pdf;base64,${readFileSync('invoice.pdf').toString('base64')}`;

const response = await client.chat.completions.create({
  model: 'gpt-5-4',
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

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with open("invoice.pdf", "rb") as f:
    file_data = f"data:application/pdf;base64,{base64.b64encode(f.read()).decode()}"

response = client.chat.completions.create(
    model="gpt-5-4",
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
  "model": "gpt-5-4",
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

<Admonition type="warning">
Claude models reject the `file` part on `/v1/chat/completions` with a `400` whose message is `Content type in user messages can only be 'text', 'image_url', or 'document'.` Send a PDF to Claude through the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) with a `document` block, or through `@neon/ai-sdk-provider`, which routes Claude models to that endpoint. The `file` part works on `gpt-5-4` and `gemini-3-flash`.
</Admonition>

### Provider-native SDKs

The Anthropic and Gemini endpoints take PDFs as native blocks. Anthropic reads a `document` block, and Gemini reads `application/pdf` with `inlineData`.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const pdfBase64 = readFileSync('invoice.pdf').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-4-6',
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
from dotenv import load_dotenv

load_dotenv()

client = anthropic.Anthropic(
    auth_token=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

with open("invoice.pdf", "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

message = client.messages.create(
    model="claude-sonnet-4-6",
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

print(message.content[0].text)
```

```typescript shouldWrap
import 'dotenv/config';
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
  model: 'gemini-3-flash',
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

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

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
    model="gemini-3-flash",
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
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const fileData = `data:application/pdf;base64,${readFileSync('invoice.pdf').toString('base64')}`;

const response = await client.responses.create({
  model: 'gpt-5-4',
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
  "model": "gpt-5-4",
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

## Audio input

Audio input is available on the 10 Gemini models listed in [Compatibility](#compatibility). Send the file as an `inlineData` part with an audio MIME type to the Gemini endpoint, with a prompt that transcribes the speech or asks about the recording.

The OpenAI-style `input_audio` part on `/v1/chat/completions` returns `400 Invalid message format`, and Anthropic models don't accept audio. Use the Gemini endpoint for audio input.

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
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
  model: 'gemini-3-flash',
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

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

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
    model="gemini-3-flash",
    contents=[
        types.Part.from_bytes(data=audio_bytes, mime_type="audio/wav"),
        "Transcribe this audio word for word.",
    ],
)

print(response.text)
```

```bash shouldWrap
AUDIO_B64=$(base64 < sample.wav | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/gemini/v1beta/models/gemini-3-flash:generateContent" \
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

<Admonition type="note">
`@neon/ai-sdk-provider` 1.6.0 sends an audio file part to `/v1/chat/completions` as `input_audio`, which the gateway rejects with `400`. Use the google-genai SDK or HTTP for audio until the provider routes audio to the Gemini endpoint.
</Admonition>

## Files larger than 32 MiB

Every request body is capped at 32 MiB, before and after decompression. A body over the cap returns `413 Request Entity Too Large`:

```json
{
  "error": {
    "message": "request body too large"
  }
}
```

Base64 adds about a third to the file size, so a 24 MiB file becomes a 32 MiB body. Keep the raw file well under the cap. A few ways to do that:

- **Images.** Resize to the resolution the task needs before you encode. A smaller image lowers input tokens and keeps the request under the cap.
- **PDFs.** Split multi-page documents into page ranges and send each range as its own request. Extract the pages you need rather than sending the whole file.
- **Audio.** Split long recordings into chunks under the cap, transcribe each chunk, and merge the segments. Keep a small overlap between chunks so a word split at the boundary still lands in one of them.
- **Originals.** Store the full file in [Neon Object Storage](/docs/storage/objects) and send the model a resized image, a page range, or a chunk. The original stays available for download and audit.

When a request still fails, check the body size after base64 encoding rather than the file size on disk.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): every recipe on one page
- [Extract invoice data](/docs/ai-gateway/recipes/invoice-extraction): pull typed fields from a PDF
- [Audio transcription](/docs/ai-gateway/recipes/audio-transcription): store and search transcripts in Postgres
- [Caption images](/docs/ai-gateway/recipes/caption): generate alt text with a vision model
- [Gemini API](/docs/ai-gateway/gemini): the endpoint reference for the audio examples

<NeedHelp/>
